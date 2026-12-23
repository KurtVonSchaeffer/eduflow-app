-- POPIA: consent, export, deletion, RLS on the new tables.
begin;
select plan(30);

drop trigger if exists tests_autogrant_consent on public.students;

select tests.create_school('Alpha', 'POP') as sa \gset
select tests.create_school('Beta', 'POB') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_other \gset
select tests.create_user('parent', :'sb') as parent_b \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5A', '2026-2027', 5, :'teacher_a') returning id as c5a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Amina', 'Ndlovu', 'P-1', :'c5a') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Bongi', 'Khumalo', 'P-2', :'c5a') returning id as s2 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Other', 'School', 'P-B', null) returning id as sb1 \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s1'), (:'parent_other', :'s2'), (:'parent_b', :'sb1');

select has_table('public', 'learner_consents', 'learner_consents exists');
select has_table('public', 'data_subject_requests', 'data_subject_requests exists');
select ok((select relrowsecurity from pg_class where oid = 'public.learner_consents'::regclass), 'learner_consents has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.data_subject_requests'::regclass), 'data_subject_requests has RLS');

-- Without consent, authenticated writes of non-essential data fail.
select tests.authenticate_as(:'admin_a');
select throws_ok(
  format($$update students set date_of_birth = '2015-01-01' where id = %L$$, :'s1'),
  '42501', null, 'admin cannot store a date of birth before consent');
select throws_ok(
  format($$insert into student_medical (student_id, school_id, allergies) values (%L, %L, 'Nuts')$$, :'s1', :'sa'),
  '42501', null, 'admin cannot store medical notes before consent');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'x', 'y', now())$$, :'sa', :'s1', :'teacher_a'),
  '42501', null, 'teacher cannot log an incident before consent');
select tests.clear_authentication();

-- Parent records consent for own child only.
select tests.authenticate_as(:'parent_a');
select lives_ok(
  format($$select public.record_learner_consent(%L, public.current_privacy_notice_version())$$, :'s1'),
  'parent records consent for own child');
select throws_ok(
  format($$select public.record_learner_consent(%L, public.current_privacy_notice_version())$$, :'s2'),
  '42501', null, 'parent cannot consent for another child');
select tests.clear_authentication();

select ok(public.learner_has_consent(:'s1'), 'consent is active');
select is(
  (select notice_version from learner_consents where student_id = :'s1' and withdrawn_at is null),
  public.current_privacy_notice_version(),
  'consent stores the notice version');
select is(
  (select guardian_id from learner_consents where student_id = :'s1' and withdrawn_at is null),
  :'parent_a'::uuid,
  'consent stores who consented');

select tests.authenticate_as(:'admin_a');
select lives_ok(format($$update students set date_of_birth = '2015-01-01' where id = %L$$, :'s1'),
  'admin can store a date of birth after consent');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select lives_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'After consent', 'y', now())$$, :'sa', :'s1', :'teacher_a'),
  'teacher can log an incident after consent');
select tests.clear_authentication();

-- RLS: parents see own child's consent; admins see own school; other school sees nothing.
select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from learner_consents), 1, 'parent sees own child consent');
select tests.clear_authentication();
select tests.authenticate_as(:'parent_other');
select is((select count(*)::int from learner_consents), 0, 'parent cannot see another child consent');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from learner_consents where student_id = :'s1'), 1, 'admin sees own school consent');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from learner_consents), 0, 'other school admin sees no consent rows');
select tests.clear_authentication();

-- Export and deletion request.
select tests.authenticate_as(:'parent_a');
select ok(
  (public.export_learner_data(:'s1') -> 'learner' ->> 'first_name') = 'Amina',
  'parent export includes the learner');
select lives_ok(format($$select public.request_learner_deletion(%L)$$, :'s1'), 'parent requests deletion');
select throws_ok(format($$select public.export_learner_data(%L)$$, :'s2'),
  '42501', null, 'parent cannot export another child');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_b');
select is((select count(*)::int from data_subject_requests), 0, 'other school parent sees no requests');
select tests.clear_authentication();

select id as req from deletion_requests where student_id = :'s1' and status = 'pending' \gset
select tests.authenticate_as(:'admin_b');
select throws_ok(format($$select public.approve_learner_deletion(%L)$$, :'req'),
  '42501', null, 'other school admin cannot action deletion');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select lives_ok(format($$select public.start_learner_deletion(%L)$$, :'req'), 'school admin starts deletion');
select lives_ok(format($$select public.approve_learner_deletion(%L)$$, :'req'), 'school admin finishes deletion');
select tests.clear_authentication();

select is((select count(*)::int from students where id = :'s1'), 0,
  'deleted learner is removed');
select ok(
  exists (select 1 from audit_log where action = 'learner_deletion.approved' and entity_id = :'s1'),
  'deletion is audited');

-- Withdraw consent stops further non-essential processing.
select tests.grant_consent(:'s2', :'admin_a');
select tests.authenticate_as(:'parent_other');
select lives_ok(format($$select public.withdraw_learner_consent(%L)$$, :'s2'), 'parent withdraws consent');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_a');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'x', 'y', now())$$, :'sa', :'s2', :'teacher_a'),
  '42501', null, 'teacher cannot log an incident after consent is withdrawn');
select tests.clear_authentication();

select * from finish();
rollback;
