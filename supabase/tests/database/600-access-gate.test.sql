-- Production access gate: what each role can and cannot read or write.
-- Second school lives in this fixture, not in seed.sql.
begin;
select plan(39);

select vault.create_secret('test-pepper-' || gen_random_uuid()::text, 'link_code_pepper')
where not exists (select 1 from vault.secrets where name = 'link_code_pepper');

select tests.create_school('Gate Alpha', 'GAA') as sa \gset
select tests.create_school('Gate Beta', 'GAB') as sb \gset
select tests.create_user('super_admin', null) as super \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_5a \gset
select tests.create_user('teacher', :'sa') as teacher_5b \gset
select tests.create_user('teacher', :'sa') as head_5 \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_b \gset
select tests.create_user('parent', :'sb') as parent_beta \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5A', '2026-2027', 5, :'teacher_5a') returning id as c5a \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5B', '2026-2027', 5, :'teacher_5b') returning id as c5b \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sa', 'Grade 6A', '2026-2027', 6) returning id as c6a \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sb', 'Grade 5A', '2026-2027', 5, :'teacher_b') returning id as cb \gset
insert into class_teachers (class_id, teacher_id) values
  (:'c5a', :'teacher_5a'), (:'c5b', :'teacher_5b'), (:'cb', :'teacher_b');
insert into grade_heads (school_id, profile_id, grade) values (:'sa', :'head_5', 5);

insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Ann', 'FiveA', 'GA-1', :'c5a') returning id as s5a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Ben', 'FiveB', 'GA-2', :'c5b') returning id as s5b \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Cara', 'SixA', 'GA-3', :'c6a') returning id as s6a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Dan', 'Gone', 'GA-4', :'c5a', 'withdrawn') returning id as s_gone \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Eve', 'Beta', 'GB-1', :'cb') returning id as s_beta \gset
insert into guardianships (parent_id, student_id) values
  (:'parent_a', :'s5a'), (:'parent_a', :'s_gone'), (:'parent_b', :'s5b'), (:'parent_beta', :'s_beta');

insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s5a', :'teacher_5a', 'behavioural', 'low', '5A submitted', 'Staff 5A', now(), 'submitted', null)
  returning id as inc_5a_sub \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s5a', :'teacher_5a', 'positive', 'low', '5A approved', 'Staff 5A', now(), 'approved', 'Well done.')
  returning id as inc_5a_ok \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s5b', :'teacher_5b', 'academic', 'low', '5B submitted', 'Staff 5B', now(), 'submitted')
  returning id as inc_5b \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s6a', :'teacher_5a', 'other', 'low', '6A submitted', 'Staff 6A', now(), 'submitted')
  returning id as inc_6a \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sb', :'s_beta', :'teacher_b', 'positive', 'low', 'Beta approved', 'Staff B', now(), 'approved', 'Hi')
  returning id as inc_beta \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s5a', :'teacher_5a', 'health', 'medium', 'Felt unwell', 'Health detail', now(), 'submitted')
  returning id as inc_health \gset

insert into student_medical (student_id, school_id, allergies) values (:'s5a', :'sa', 'Peanuts'), (:'s5b', :'sa', 'Dust'), (:'s_beta', :'sb', 'Bee');
insert into attendance (school_id, class_id, student_id, date, status)
  values (:'sa', :'c5a', :'s5a', current_date, 'present'),
         (:'sa', :'c5b', :'s5b', current_date, 'absent'),
         (:'sb', :'cb', :'s_beta', current_date, 'present');

insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by, shared_with_parents)
  values (:'sa', :'inc_5a_ok', format('%s/incident/%s/%s-shared.png', :'sa', :'inc_5a_ok', gen_random_uuid()),
          'shared.png', 10, 'image/png', :'teacher_5a', true)
  returning id as att_shared \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by, shared_with_parents)
  values (:'sa', :'inc_5a_ok', format('%s/incident/%s/%s-hidden.pdf', :'sa', :'inc_5a_ok', gen_random_uuid()),
          'hidden.pdf', 10, 'application/pdf', :'teacher_5a', false)
  returning id as att_hidden \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
  values (:'sb', :'inc_beta', format('%s/incident/%s/%s-beta.png', :'sb', :'inc_beta', gen_random_uuid()),
          'beta.png', 10, 'image/png', :'teacher_b');

-- teacher 5A vs 5B
select tests.authenticate_as(:'teacher_5a');
select set_eq('select id from students', array[:'s5a']::uuid[], 'teacher 5A sees only 5A learners');
select is_empty(format('select 1 from students where id = %L', :'s5b'), 'teacher 5A cannot see 5B learner');
select is_empty(format('select 1 from incidents where id = %L', :'inc_5b'), 'teacher 5A cannot see 5B incident');
select is_empty(format('select 1 from student_medical where student_id = %L', :'s5b'), 'teacher 5A cannot see 5B medical');
select is_empty(format('select 1 from attendance where student_id = %L', :'s5b'), 'teacher 5A cannot see 5B attendance');
select is_empty(format('select 1 from attachments where incident_id = %L', :'inc_5b'), 'teacher 5A cannot see 5B attachments');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'x', 'y', now())$$, :'sa', :'s5b', :'teacher_5a'),
  '42501', null, 'teacher 5A cannot log an incident for a 5B learner');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_5b');
select set_eq('select id from students', array[:'s5b']::uuid[], 'teacher 5B sees only 5B learners');
select tests.clear_authentication();

-- grade head: read grade 5, not grade 6, no writes
select tests.authenticate_as(:'head_5');
select set_eq('select id from students', array[:'s5a', :'s5b']::uuid[], 'grade head sees grade 5 learners');
select is_empty(format('select 1 from students where id = %L', :'s6a'), 'grade head cannot see grade 6 learner');
select isnt_empty(format('select 1 from incidents where id = %L', :'inc_5a_sub'), 'grade head sees grade 5 submitted incident');
select is_empty(format('select 1 from incidents where id = %L', :'inc_6a'), 'grade head cannot see grade 6 incident');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'x', 'y', now())$$, :'sa', :'s5b', :'head_5'),
  '42501', null, 'grade head cannot log an incident for a class they do not teach');
update incidents set status = 'approved', parent_summary = 'Nope' where id = :'inc_5a_sub';
select tests.clear_authentication();
select is((select status::text from incidents where id = :'inc_5a_sub'), 'submitted', 'grade head cannot approve an incident');

-- incident approval bypass
select tests.authenticate_as(:'teacher_5a');
update incidents set status = 'approved', parent_summary = 'Self approved' where id = :'inc_5a_sub';
update incidents set title = 'edited submitted' where id = :'inc_5a_sub';
select tests.clear_authentication();
select is((select status::text from incidents where id = :'inc_5a_sub'), 'submitted', 'teacher cannot self-approve a submitted incident');
select is((select title from incidents where id = :'inc_5a_sub'), '5A submitted', 'teacher cannot edit a submitted incident');

-- parents
select tests.authenticate_as(:'parent_a');
select set_eq('select id from students', array[:'s5a']::uuid[], 'parent sees own active child only');
select is_empty(format('select 1 from students where id = %L', :'s5b'), 'parent cannot read another family''s child');
select is_empty(format('select 1 from students where id = %L', :'s_gone'), 'parent cannot read a withdrawn child');
select is((select count(*)::int from parent_incidents where student_id = :'s5b'), 0, 'parent cannot read another child''s updates');
select results_eq('select file_name from attachments order by file_name', $$values ('shared.png'::text)$$,
  'parent sees only the shared file on their child''s approved update');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_b');
select is_empty(format('select 1 from attachments where id = %L', :'att_shared'), 'other parent cannot see the first child''s shared file');
select tests.clear_authentication();

-- cross-school
select tests.authenticate_as(:'admin_a');
select is_empty(format('select 1 from students where id = %L', :'s_beta'), 'admin A cannot read school B learner');
select is_empty(format('select 1 from incidents where id = %L', :'inc_beta'), 'admin A cannot read school B incident');
select is_empty(format('select 1 from attachments where school_id = %L', :'sb'), 'admin A cannot read school B attachments');
select throws_ok(format($$select public.generate_link_code(%L)$$, :'s_beta'),
  '42501', null, 'admin A cannot issue a link code for school B');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is_empty(format('select 1 from students where school_id = %L', :'sa'), 'admin B cannot read school A learners');
select tests.clear_authentication();

select tests.authenticate_as(:'super');
select ok((select count(*)::int from students where id in (:'s5a', :'s_beta')) = 2, 'super admin sees learners across schools');
select tests.clear_authentication();

-- privilege escalation
select tests.authenticate_as(:'teacher_5a');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$, :'teacher_5a'),
  '42501', null, 'teacher cannot change own role');
select throws_ok(format($$update profiles set school_id = %L where id = %L$$, :'sb', :'teacher_5a'),
  '42501', null, 'teacher cannot change own school');
select throws_ok(
  format($$insert into class_teachers (class_id, teacher_id) values (%L, %L)$$, :'c5b', :'teacher_5a'),
  '42501', null, 'teacher cannot self-assign to another class');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$, :'parent_a'),
  '42501', null, 'parent cannot change own role');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select throws_ok(format($$update profiles set role = 'super_admin' where id = %L$$, :'admin_a'),
  '42501', null, 'admin cannot promote self to super admin');
select tests.clear_authentication();

-- aal1 admin
select tests.authenticate_as(:'admin_a', 'aal1');
select is((select count(*)::int from students), 0, 'aal1 admin sees no learners');
select is((select count(*)::int from incidents), 0, 'aal1 admin sees no incidents');
select tests.clear_authentication();

-- anon
set local role anon;
select throws_ok('select id from students', '42501', null, 'anon cannot read students');
select is((select count(*)::int from incidents), 0, 'anon sees no incidents');
select throws_ok('select * from student_medical', '42501', null, 'anon cannot read medical notes');
select throws_ok('select * from learner_consents', '42501', null, 'anon cannot read consents');
reset role;

select * from finish();
rollback;
