-- Integrity triggers (spec §3): incident state machine, profile guard,
-- school consistency, audit log.
begin;
select plan(62);

-- ---------------------------------------------------------------------------
-- Fixture (inserted as postgres = privileged session, before any authentication)
-- ---------------------------------------------------------------------------
select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset

select tests.create_user('super_admin', null) as super \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('teacher', :'sa') as teacher2_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset

insert into classes (school_id, name, academic_year) values (:'sa', 'A1', '2026-2027') returning id as class_a \gset
insert into classes (school_id, name, academic_year) values (:'sb', 'B1', '2026-2027') returning id as class_b \gset
insert into class_teachers (class_id, teacher_id) values (:'class_a', :'teacher_a');
insert into class_teachers (class_id, teacher_id) values (:'class_b', :'teacher_b');
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sam', 'One', 'A-1', :'class_a') returning id as s_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sue', 'Two', 'A-2', :'class_a') returning id as s2_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Bob', 'One', 'B-1', :'class_b') returning id as s_b \gset

-- Privileged sessions may insert incidents in any status (ruling R2).
create function pg_temp.mk_incident(p_school uuid, p_student uuid, p_reporter uuid, p_status text, p_title text)
returns uuid language sql as $$
  insert into public.incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (p_school, p_student, p_reporter, 'behavioural', 'low', p_title, 'internal', now(), p_status::public.incident_status)
  returning id
$$;
select pg_temp.mk_incident(:'sa', :'s_a', :'teacher_a', 'draft', 'draft1') as inc_draft \gset
select pg_temp.mk_incident(:'sa', :'s_a', :'teacher_a', 'draft', 'draft2') as inc_draft2 \gset
select pg_temp.mk_incident(:'sa', :'s_a', :'teacher_a', 'submitted', 'sub1') as inc_sub \gset
select pg_temp.mk_incident(:'sa', :'s_a', :'teacher_a', 'submitted', 'sub2') as inc_sub2 \gset
select pg_temp.mk_incident(:'sa', :'s_a', :'teacher_a', 'approved', 'appr1') as inc_appr \gset
select pg_temp.mk_incident(:'sa', :'s_a', :'teacher_a', 'withdrawn', 'wd1') as inc_wd \gset
select pg_temp.mk_incident(:'sa', :'s_a', :'teacher_a', 'rejected', 'rej1') as inc_rej \gset
update incidents set review_note = 'please fix' where id = :'inc_rej';

-- ---------------------------------------------------------------------------
-- Incident state machine: reporter transitions
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select lives_ok(format($$update incidents set status = 'submitted' where id = %L$$, :'inc_draft'),
  'teacher submits own draft');
select results_eq(format('select status::text from incidents where id = %L', :'inc_draft'),
  array['submitted'], 'teacher submits own draft: status is submitted');

select throws_ok(format($$update incidents set status = 'approved' where id = %L$$, :'inc_draft2'),
  'P0001', 'invalid incident transition: draft -> approved', 'teacher cannot approve');
select throws_ok(format($$update incidents set status = 'withdrawn' where id = %L$$, :'inc_draft2'),
  'P0001', 'invalid incident transition: draft -> withdrawn', 'teacher cannot withdraw own draft');

select lives_ok(format($$update incidents set title = 'draft2 edited', description = 'more' where id = %L$$, :'inc_draft2'),
  'reporter can edit content of own draft');
select throws_ok(format($$update incidents set review_note = 'self-approved' where id = %L$$, :'inc_draft2'),
  'P0001', null, 'reporter cannot set review_note');

select lives_ok(format($$update incidents set status = 'draft', title = 'rej1 fixed' where id = %L$$, :'inc_rej'),
  'reporter moves rejected incident back to draft');
select results_eq(format($$select status::text || ':' || review_note from incidents where id = %L$$, :'inc_rej'),
  array['draft:please fix'], 'rejected -> draft keeps review_note for history');

-- immutable columns
select throws_ok(format($$update incidents set student_id = %L where id = %L$$, :'s2_a', :'inc_draft2'),
  'P0001', null, 'student_id immutable');
select throws_ok(format($$update incidents set reported_by = %L where id = %L$$, :'teacher2_a', :'inc_draft2'),
  'P0001', null, 'reported_by immutable');

-- teacher insert forces draft and reporter
select lives_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at,
                                  status, reviewed_by, reviewed_at, review_note)
           values (%L, %L, %L, 'other', 'low', 'forced', 'd', now(), 'approved', %L, now(), 'ok')$$,
         :'sb', :'s_a', :'teacher2_a', :'admin_a'),
  'teacher insert forces draft and reporter: insert succeeds');

-- approved incident content is frozen (teacher): RLS hides it, so the row must be unchanged
update incidents set description = 'teacher edit' where id = :'inc_appr';
select tests.clear_authentication();

select results_eq(
  $$select status::text, reported_by, school_id, reviewed_by, reviewed_at, review_note from incidents where title = 'forced'$$,
  format($$values ('draft'::text, %L::uuid, %L::uuid, null::uuid, null::timestamptz, null::text)$$, :'teacher_a', :'sa'),
  'teacher insert forces draft and reporter: stored as draft, reporter = caller, school from student');
select results_eq(format('select description from incidents where id = %L', :'inc_appr'),
  array['internal'], 'approved incident content is frozen: teacher update of description has no effect');

-- ---------------------------------------------------------------------------
-- Incident state machine: admin transitions
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select throws_ok(format($$update incidents set status = 'approved', parent_summary = '   ' where id = %L$$, :'inc_sub'),
  'P0001', null, 'approve rejects blank parent_summary');
select throws_ok(format($$update incidents set status = 'approved' where id = %L$$, :'inc_sub'),
  'P0001', null, 'approve rejects null parent_summary');
select lives_ok(
  format($$update incidents set status = 'approved', parent_summary = 'All good.', reviewed_by = %L,
           reviewed_at = '2000-01-01' where id = %L$$, :'teacher_a', :'inc_sub'),
  'approve with parent_summary succeeds');
select results_eq(
  format('select reviewed_by, reviewed_at = now() from incidents where id = %L', :'inc_sub'),
  format('values (%L::uuid, true)', :'admin_a'),
  'approve sets reviewed_by = admin and reviewed_at = now() even if client set other values');

select throws_ok(format($$update incidents set status = 'rejected', review_note = '  ' where id = %L$$, :'inc_sub2'),
  'P0001', null, 'reject requires note (blank)');
select throws_ok(format($$update incidents set status = 'rejected', review_note = null where id = %L$$, :'inc_sub2'),
  'P0001', null, 'reject requires note (null)');
select lives_ok(format($$update incidents set status = 'rejected', review_note = 'Add detail.' where id = %L$$, :'inc_sub2'),
  'reject with note succeeds');
select results_eq(format('select reviewed_by from incidents where id = %L', :'inc_sub2'),
  array[:'admin_a'::uuid], 'reject sets reviewed_by = admin');

select throws_ok(format($$update incidents set title = 'admin edit' where id = %L$$, :'inc_appr'),
  'P0001', null, 'approved incident content is frozen: admin update of title fails');
select throws_ok(format($$update incidents set status = 'submitted' where id = %L$$, :'inc_appr'),
  'P0001', 'invalid incident transition: approved -> submitted', 'admin cannot move approved back to submitted');
select lives_ok(format($$update incidents set status = 'withdrawn' where id = %L$$, :'inc_appr'),
  'approved -> withdrawn by admin');
select throws_ok(format($$update incidents set status = 'approved' where id = %L$$, :'inc_wd'),
  'P0001', 'invalid incident transition: withdrawn -> approved', 'withdrawn -> approved fails');
select throws_ok(format($$update incidents set status = 'draft' where id = %L$$, :'inc_sub2'),
  'P0001', 'invalid incident transition: rejected -> draft', 'admin cannot move rejected back to draft (reporter only)');
select throws_ok(format($$update incidents set school_id = %L where id = %L$$, :'sb', :'inc_draft'),
  'P0001', null, 'school_id immutable');
select tests.clear_authentication();

-- privileged insert must still be school-consistent
select throws_ok(format($$select pg_temp.mk_incident(%L, %L, %L, 'draft', 'x')$$, :'sb', :'s_a', :'teacher_a'),
  'P0001', null, 'incident school must match student school');

-- ---------------------------------------------------------------------------
-- Profile guard
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'parent_a');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$, :'parent_a'),
  '42501', null, 'parent cannot change own role');
select throws_ok(format($$update profiles set status = 'deactivated' where id = %L$$, :'parent_a'),
  'P0001', null, 'parent cannot change own status');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select throws_ok(format($$update profiles set status = 'invited' where id = %L$$, :'teacher_a'),
  'P0001', null, 'teacher cannot change own status');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$, :'teacher_a'),
  '42501', null, 'admin cannot change role');
select lives_ok(format($$update profiles set status = 'deactivated' where id = %L$$, :'teacher2_a'),
  'admin can change status of own-school profile');
select tests.clear_authentication();

select tests.authenticate_as(:'super');
select throws_ok(format($$update profiles set status = 'deactivated' where id = %L$$, :'admin_b'),
  'P0001', null, 'super_admin cannot change status (service role only)');
select tests.clear_authentication();

-- Defence in depth: even if the column grants were widened, the trigger blocks.
grant update (role, school_id, email) on public.profiles to authenticated;
select tests.authenticate_as(:'parent_a');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$, :'parent_a'),
  'P0001', null, 'parent cannot change own role (trigger, widened grant)');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$, :'teacher_a'),
  'P0001', null, 'admin cannot change role (trigger, widened grant)');
select throws_ok(format($$update profiles set school_id = %L where id = %L$$, :'sb', :'teacher_a'),
  'P0001', null, 'admin cannot change school_id (trigger, widened grant)');
select throws_ok(format($$update profiles set email = 'x@y.z' where id = %L$$, :'teacher_a'),
  'P0001', null, 'admin cannot change email (trigger, widened grant)');
select tests.clear_authentication();
revoke update (role, school_id, email) on public.profiles from authenticated;

select tests.authenticate_as_service_role();
select lives_ok(format($$update profiles set role = 'admin' where id = %L$$, :'teacher2_a'),
  'service role can change role');
select tests.clear_authentication();
select results_eq(format('select role::text from profiles where id = %L', :'teacher2_a'),
  array['admin'], 'service role can change role: stored');
-- restore for later fixtures
select tests.authenticate_as_service_role();
update profiles set role = 'teacher', status = 'active' where id = :'teacher2_a';
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- School consistency
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select throws_ok(format($$update students set class_id = %L where id = %L$$, :'class_b', :'s2_a'),
  'P0001', null, 'student cannot join other school''s class');
select throws_ok(format($$update students set school_id = %L where id = %L$$, :'sb', :'s2_a'),
  'P0001', null, 'students.school_id immutable');
select throws_ok(format($$insert into class_teachers (class_id, teacher_id) values (%L, %L)$$, :'class_a', :'teacher_b'),
  'P0001', null, 'class_teachers: teacher must belong to class school');
select tests.clear_authentication();

select throws_ok(
  format($$insert into students (school_id, first_name, last_name, admission_number, class_id) values (%L, 'X', 'Y', 'B-9', %L)$$,
    :'sb', :'class_a'),
  'P0001', null, 'student insert into other school''s class rejected (privileged session too)');
select throws_ok(format($$insert into class_teachers (class_id, teacher_id) values (%L, %L)$$, :'class_a', :'parent_a'),
  'P0001', null, 'class_teachers: parent cannot be a class teacher');
select lives_ok(format($$insert into class_teachers (class_id, teacher_id) values (%L, %L)$$, :'class_a', :'admin_a'),
  'class_teachers: admin of class school can be a class teacher');
select throws_ok(format($$update classes set school_id = %L where id = %L$$, :'sb', :'class_a'),
  'P0001', null, 'classes.school_id immutable');
select throws_ok(format($$update classes set homeroom_teacher_id = %L where id = %L$$, :'teacher_b', :'class_a'),
  'P0001', null, 'classes: homeroom teacher must belong to class school');
select lives_ok(format($$update classes set homeroom_teacher_id = %L where id = %L$$, :'teacher2_a', :'class_a'),
  'classes: own-school teacher can be homeroom teacher');

-- cross-school homeroom grants nothing (teaches_class hardened with auth_school())
alter table public.classes disable trigger classes_school_consistency;
update classes set homeroom_teacher_id = :'teacher_b' where id = :'class_a';
alter table public.classes enable trigger classes_school_consistency;
select tests.authenticate_as(:'teacher_b');
select is(teaches_class(:'class_a'), false, 'cross-school homeroom grants nothing (teaches_class)');
select is(teaches_student(:'s_a'), false, 'cross-school homeroom grants nothing (teaches_student)');
select tests.clear_authentication();
update classes set homeroom_teacher_id = :'teacher2_a' where id = :'class_a';

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------
select results_eq(
  format($$select actor_id, entity, school_id, details->>'from', details->>'to' from audit_log
           where action = 'incident.approved' and entity_id = %L$$, :'inc_sub'),
  format($$values (%L::uuid, 'incident'::text, %L::uuid, 'submitted'::text, 'approved'::text)$$, :'admin_a', :'sa'),
  'audit rows written: incident.approved with actor = admin');
select results_eq(
  format($$select actor_id from audit_log where action = 'incident.submitted' and entity_id = %L$$, :'inc_draft'),
  array[:'teacher_a'::uuid], 'audit rows written: incident.submitted with actor = teacher');
select isnt_empty(
  format($$select 1 from audit_log where action = 'incident.withdrawn' and entity_id = %L$$, :'inc_appr'),
  'audit rows written: incident.withdrawn');
select isnt_empty(
  format($$select 1 from audit_log where action = 'profile.status_changed' and entity_id = %L and actor_id = %L$$,
    :'teacher2_a', :'admin_a'),
  'audit rows written: profile.status_changed by admin');
select isnt_empty(
  format($$select 1 from audit_log where action = 'profile.role_changed' and entity_id = %L$$, :'teacher2_a'),
  'audit rows written: profile.role_changed by service role');

select tests.authenticate_as(:'admin_a');
update students set status = 'withdrawn' where id = :'s2_a';
select tests.clear_authentication();
select isnt_empty(
  format($$select 1 from audit_log where action = 'student.withdrawn' and entity_id = %L and actor_id = %L$$,
    :'s2_a', :'admin_a'),
  'audit rows written: student.withdrawn');

insert into guardianships (parent_id, student_id) values (:'parent_a', :'s_a');
select isnt_empty(
  format($$select 1 from audit_log where action = 'guardian.linked' and entity_id = %L
           and school_id = %L and details->>'parent_id' = %L$$, :'s_a', :'sa', :'parent_a'),
  'audit rows written: guardian.linked');
select tests.authenticate_as(:'admin_a');
delete from guardianships where parent_id = :'parent_a' and student_id = :'s_a';
select tests.clear_authentication();
select isnt_empty(
  format($$select 1 from audit_log where action = 'guardian.unlinked' and entity_id = %L and actor_id = %L$$,
    :'s_a', :'admin_a'),
  'audit rows written: guardian.unlinked');

select tests.authenticate_as(:'admin_a');
select throws_ok($$update audit_log set action = 'tampered'$$, '42501', null,
  'audit_log update as admin is denied');
select throws_ok($$delete from audit_log$$, '42501', null,
  'audit_log delete as admin is denied');
select throws_ok(format($$insert into audit_log (school_id, action, entity) values (%L, 'fake', 'x')$$, :'sa'),
  '42501', null, 'audit_log insert as admin is denied');
select tests.clear_authentication();

select * from finish();
rollback;
