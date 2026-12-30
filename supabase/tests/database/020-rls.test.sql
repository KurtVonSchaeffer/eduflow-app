-- RLS: helper functions and policy matrix (spec §3).
begin;
select plan(55);

-- ---------------------------------------------------------------------------
-- Fixture (inserted as postgres, before any authentication)
-- ---------------------------------------------------------------------------
select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset

select tests.create_user('super_admin', null) as super \gset

-- School A
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sa', 'deactivated') as admin_a_off \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('teacher', :'sa') as teacher2_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
insert into classes (school_id, name, academic_year) values (:'sa', 'A1', '2026-2027') returning id as class1_a \gset
insert into classes (school_id, name, academic_year) values (:'sa', 'A2', '2026-2027') returning id as class2_a \gset
insert into class_teachers (class_id, teacher_id) values (:'class1_a', :'teacher_a');
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sam', 'One', 'A-1', :'class1_a') returning id as s1_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sue', 'Two', 'A-2', :'class2_a') returning id as s2_a \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s1_a');
insert into student_link_codes (student_id, code_hash, code_last4) values (:'s1_a', 'hash-a', 'ABCD');
insert into link_code_attempts (ip_hash) values ('ip-a');

-- incidents on S1 (school A) reported by teacher A, one per status
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
select :'sa', :'s1_a', :'teacher_a', 'behavioural', 'low', 'T-' || st, 'internal', now(), st::incident_status
from unnest(array['draft','submitted','approved','rejected','withdrawn']) as st;
select id as inc_draft_a from incidents where school_id = :'sa' and status = 'draft' \gset
select id as inc_submitted_a from incidents where school_id = :'sa' and status = 'submitted' \gset
-- incidents on S1 reported by teacher2 (unassigned)
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s1_a', :'teacher2_a', 'other', 'low', 'T2-submitted', 'internal', now(), 'submitted')
  returning id as inc_t2_submitted_a \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s1_a', :'teacher2_a', 'other', 'low', 'T2-draft', 'internal', now(), 'draft')
  returning id as inc_t2_draft_a \gset
insert into audit_log (school_id, action, entity) values (:'sa', 'test.a', 'test');

-- School B (same shape)
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset
select tests.create_user('teacher', :'sb') as teacher2_b \gset
select tests.create_user('parent', :'sb') as parent_b \gset
insert into classes (school_id, name, academic_year) values (:'sb', 'B1', '2026-2027') returning id as class1_b \gset
insert into classes (school_id, name, academic_year) values (:'sb', 'B2', '2026-2027') returning id as class2_b \gset
insert into class_teachers (class_id, teacher_id) values (:'class1_b', :'teacher_b');
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Bob', 'One', 'B-1', :'class1_b') returning id as s1_b \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Bea', 'Two', 'B-2', :'class2_b') returning id as s2_b \gset
insert into guardianships (parent_id, student_id) values (:'parent_b', :'s1_b');
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
select :'sb', :'s1_b', :'teacher_b', 'behavioural', 'low', 'B-' || st, 'internal', now(), st::incident_status
from unnest(array['draft','submitted','approved','rejected','withdrawn']) as st;
insert into audit_log (school_id, action, entity) values (:'sb', 'test.b', 'test');

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select is(auth_role(), 'teacher'::user_role, 'auth_role() returns caller role');
select is(auth_school(), :'sa'::uuid, 'auth_school() returns caller school');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a_off');
select is(auth_role(), null, 'auth_role() is null for non-active profile');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- admin
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select set_eq('select id from students', array[:'s1_a', :'s2_a']::uuid[],
  'admin A sees only school A students');
select is_empty(format('select 1 from students where id = %L', :'s1_b'),
  'admin A cannot see school B student');

delete from students where id = :'s1_a';
select results_eq('select count(*)::int from students', array[2],
  'admin cannot delete student (delete affects 0 rows)');

select is_empty($$select 1 from incidents where status = 'draft'$$,
  'admin does not see drafts');
select set_eq('select id from incidents',
  format($$select id from incidents where school_id = %L and status <> 'draft'$$, :'sa'),
  'admin sees all non-draft incidents of own school');

update incidents set title = 'admin-edit' where id = :'inc_draft_a';
select tests.clear_authentication();
select results_eq(format('select title from incidents where id = %L', :'inc_draft_a'),
  array['T-draft'], 'admin cannot update a draft incident (verified as postgres)');
select tests.authenticate_as(:'admin_a');

-- cross-school
select is_empty(format('select 1 from profiles where school_id = %L', :'sb'),
  'cross-school: admin A cannot read school B profiles');
select is_empty(format('select 1 from classes where school_id = %L', :'sb'),
  'cross-school: admin A cannot read school B classes');
select is_empty(format('select 1 from incidents where school_id = %L', :'sb'),
  'cross-school: admin A cannot read school B incidents');
select is_empty(format('select 1 from audit_log where school_id = %L', :'sb'),
  'cross-school: admin A cannot read school B audit_log');
-- guardian.linked comes from the Task 4 audit trigger on the fixture guardianship insert
select set_eq('select action from audit_log', array['test.a', 'guardian.linked', 'consent.grace_started'],
  'admin A reads own school audit_log');
select set_eq('select id from schools', array[:'sa']::uuid[],
  'admin A sees only own school');

-- profile updates
select throws_ok(format($$update profiles set email = 'x@y.z' where id = %L$$, :'teacher_a'),
  '42501', null, 'admin cannot update profile email column');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$, :'teacher_a'),
  '42501', null, 'admin cannot update profile role column');
update profiles set full_name = 'Renamed Teacher' where id = :'teacher_a';
select results_eq(format('select full_name from profiles where id = %L', :'teacher_a'),
  array['Renamed Teacher'], 'admin can update full_name of school profile');
update profiles set full_name = 'Hacked' where id = :'teacher_b';
select tests.clear_authentication();
select results_eq(format('select full_name from profiles where id = %L', :'teacher_b'),
  array['Test teacher'], 'admin cannot update profile in another school');

select tests.authenticate_as(:'admin_a_off');
select results_eq('select count(*)::int from students', array[0],
  'deactivated admin sees nothing (students)');
select results_eq('select count(*)::int from schools', array[0],
  'deactivated admin sees nothing (schools)');
select set_eq('select id from profiles', array[:'admin_a_off']::uuid[],
  'deactivated user can read own profile only');
select results_eq('select count(*)::int from profiles', array[1],
  'deactivated user sees exactly one profile');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- teacher
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select set_eq('select id from students', array[:'s1_a']::uuid[],
  'teacher sees only taught students');
select is_empty(format('select 1 from students where id = %L', :'s2_a'),
  'teacher cannot see untaught student');
select is_empty(format('select 1 from incidents where id = %L', :'inc_t2_draft_a'),
  'teacher cannot see other teachers'' drafts');
select isnt_empty(format('select 1 from incidents where id = %L', :'inc_draft_a'),
  'teacher sees own draft');
select isnt_empty(format('select 1 from incidents where id = %L', :'inc_t2_submitted_a'),
  'teacher sees other teacher''s submitted incident on taught student');
select is_empty(format('select 1 from profiles where id = %L', :'parent_a'),
  'teacher cannot see parent profiles');
select set_eq('select id from classes', array[:'class1_a']::uuid[],
  'teacher sees only own classes');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'x', 'y', now())$$, :'sa', :'s2_a', :'teacher_a'),
  '42501', null, 'teacher cannot insert incident for untaught student');
select lives_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'x', 'y', now())$$, :'sa', :'s1_a', :'teacher_a'),
  'teacher can insert draft incident for taught student');
update incidents set title = 'stolen' where id = :'inc_t2_submitted_a';
select tests.clear_authentication();
select results_eq(format('select title from incidents where id = %L', :'inc_t2_submitted_a'),
  array['T2-submitted'], 'teacher cannot update another teacher''s incident');

-- teacher removed from class
select tests.authenticate_as(:'admin_a');
delete from class_teachers where teacher_id = :'teacher_a';
select is_empty(format('select 1 from class_teachers where teacher_id = %L', :'teacher_a'),
  'admin can remove teacher from class');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select is_empty(format('select 1 from students where id = %L', :'s1_a'),
  'teacher removed from class loses student access');
select isnt_empty(format('select 1 from incidents where id = %L', :'inc_submitted_a'),
  'teacher removed from class still sees own reported incident');
select is_empty(format('select 1 from incidents where id = %L', :'inc_t2_submitted_a'),
  'teacher removed from class no longer sees other teacher''s incident');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- parent
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'parent_a');
select set_eq('select id from students', array[:'s1_a']::uuid[],
  'parent sees only guarded children');
select results_eq('select count(*)::int from incidents', array[0],
  'parent cannot select incidents table');
select set_eq('select id from profiles', array[:'parent_a']::uuid[],
  'parent sees only own profile');
update profiles set full_name = 'Hacked' where id = :'teacher2_a';
update profiles set full_name = 'Parent Renamed' where id = :'parent_a';
select throws_ok(format($$update profiles set email = 'x@y.z' where id = %L$$, :'parent_a'),
  '42501', null, 'parent cannot update own email');
select tests.clear_authentication();
select results_eq(format('select full_name from profiles where id = %L', :'teacher2_a'),
  array['Test teacher'], 'parent cannot update another profile');
select results_eq(format('select full_name from profiles where id = %L', :'parent_a'),
  array['Parent Renamed'], 'parent can update own full_name');

-- ---------------------------------------------------------------------------
-- super_admin
-- ---------------------------------------------------------------------------
-- all_students includes seed rows when present
select count(*)::int as all_students from students \gset
select tests.authenticate_as(:'super');
select results_eq('select count(*)::int from students', array[:all_students],
  'super_admin sees students of all schools');
select throws_ok(
  format($$insert into profiles (id, school_id, role, full_name, email) values (%L, %L, 'admin', 'X', 'x@y.z')$$,
    :'super', :'sa'),
  '42501', null, 'super_admin cannot insert profile');
select throws_ok(format('delete from profiles where id = %L', :'parent_b'),
  '42501', null, 'super_admin cannot delete profile');
select throws_ok(format($$update profiles set email = 'x@y.z' where id = %L$$, :'admin_b'),
  '42501', null, 'super_admin cannot update profile email column');
update profiles set full_name = 'SA Renamed' where id = :'admin_b';
select results_eq(format('select full_name from profiles where id = %L', :'admin_b'),
  array['SA Renamed'], 'super_admin can update profile full_name');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- link-code tables: no direct access for any API role
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select throws_ok('select * from student_link_codes', '42501', null,
  'nobody authenticated can read student_link_codes (admin)');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_a');
select throws_ok('select * from student_link_codes', '42501', null,
  'nobody authenticated can read student_link_codes (teacher)');
select throws_ok('select * from link_code_attempts', '42501', null,
  'nobody authenticated can read link_code_attempts (teacher)');
select tests.clear_authentication();
select tests.authenticate_as(:'parent_a');
select throws_ok('select * from student_link_codes', '42501', null,
  'nobody authenticated can read student_link_codes (parent)');
select tests.clear_authentication();
select tests.authenticate_as(:'super');
select throws_ok('select * from student_link_codes', '42501', null,
  'nobody authenticated can read student_link_codes (super_admin)');
select tests.clear_authentication();
set local role anon;
select throws_ok('select * from student_link_codes', '42501', null,
  'anon cannot read student_link_codes');
reset role;

-- TRUNCATE bypasses RLS, so it must not be granted (keep last: destructive if it succeeds)
select tests.authenticate_as(:'admin_a');
select throws_ok('truncate audit_log', '42501', null, 'authenticated cannot truncate tables');
select tests.clear_authentication();

select * from finish();
rollback;
