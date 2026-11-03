-- Staff notifications: staff_notifications RLS and grants, staff opting out, and the
-- service-role-only candidate/record functions.
begin;
select plan(29);

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sa') as admin_a2 \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('teacher', :'sa') as teacher_a2 \gset
select tests.create_user('parent', :'sa') as parent_a \gset
update auth.users set email_confirmed_at = null where id = :'admin_a2';
update profiles set full_name = 'Tom Teacher' where id = :'teacher_a';

insert into classes (school_id, name, academic_year, homeroom_teacher_id)
  values (:'sa', 'A1', '2026-2027', :'teacher_a') returning id as class_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'One', 'A-1', :'class_a') returning id as s_a \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s_a');

insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s_a', :'teacher_a', 'other', 'low', 'Waiting', 'Staff only.', now(), 'submitted')
  returning id as inc_submitted \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, review_note)
  values (:'sa', :'s_a', :'teacher_a', 'other', 'low', 'Needs work', 'Staff only.', now(), 'rejected', 'Add the time.')
  returning id as inc_rejected \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_a', :'teacher_a', 'positive', 'low', 'Shared', 'Staff only.', now(), 'approved', 'Well done.')
  returning id as inc_approved \gset
insert into staff_notifications (school_id, incident_id, recipient_id, kind, status)
  values (:'sa', :'inc_approved', :'teacher_a', 'approved', 'sent');

-- Schema ----------------------------------------------------------------------
select has_table('public', 'staff_notifications', 'staff_notifications exists');
select ok((select relrowsecurity from pg_class where oid = 'public.staff_notifications'::regclass), 'RLS is on');
select col_not_null('public', 'staff_notifications', 'kind', 'kind is required');

-- Staff turn their own alerts off ------------------------------------------------
select tests.authenticate_as(:'teacher_a2');
select lives_ok(format($$update profiles set email_alerts = false where id = %L$$, :'teacher_a2'),
  'teacher can turn their own alerts off');
select tests.clear_authentication();
select is((select email_alerts from profiles where id = :'teacher_a2'), false, 'teacher alerts are now off');

select tests.authenticate_as(:'admin_a2');
select lives_ok(format($$update profiles set email_alerts = false where id = %L$$, :'admin_a2'),
  'admin can turn their own alerts off');
select throws_ok(format($$update profiles set email_alerts = false where id = %L$$, :'teacher_a'),
  'P0001', 'email alerts can only be changed by the account holder', 'admin cannot change a teacher''s alerts');
select tests.clear_authentication();
select is((select email_alerts from profiles where id = :'admin_a2'), false, 'admin alerts are now off');
update profiles set email_alerts = true where id = :'admin_a2';

-- staff_notifications RLS -----------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from staff_notifications), 1, 'admin reads own school''s staff notifications');
select throws_ok(format($$insert into staff_notifications (school_id, incident_id, recipient_id, kind) values (%L, %L, %L, 'submitted')$$,
  :'sa', :'inc_submitted', :'admin_a'), '42501', null, 'admin cannot insert staff notifications');
select throws_ok(format($$update staff_notifications set status = 'failed' where incident_id = %L$$, :'inc_approved'),
  '42501', null, 'admin cannot update staff notifications');
select throws_ok(format($$delete from staff_notifications where incident_id = %L$$, :'inc_approved'),
  '42501', null, 'admin cannot delete staff notifications');
select throws_ok(format($$select * from public.staff_alert_candidates(%L, 'submitted')$$, :'inc_submitted'),
  '42501', null, 'admin cannot list staff alert candidates');
select throws_ok(format($$select * from public.record_staff_notifications(%L, 'submitted', array[%L]::uuid[])$$, :'inc_submitted', :'admin_a'),
  '42501', null, 'admin cannot record staff notifications');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from staff_notifications), 0, 'admin of another school reads none');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select is((select count(*)::int from staff_notifications), 0, 'teacher reads none, even their own');
select throws_ok(format($$select * from public.staff_alert_candidates(%L, 'approved')$$, :'inc_approved'),
  '42501', null, 'teacher cannot list staff alert candidates');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from staff_notifications), 0, 'parent reads none');
select tests.clear_authentication();

-- Service role functions ----------------------------------------------------------
select tests.authenticate_as_service_role();
select is(
  (select array_agg(c.recipient_id order by c.recipient_id) from public.staff_alert_candidates(:'inc_submitted', 'submitted') c),
  (select array_agg(x order by x) from unnest(array[:'admin_a', :'admin_a2']::uuid[]) x),
  'submitted: candidates are the admins of the incident''s school only');
select ok(
  (select c.email_alerts and c.email_confirmed and c.profile_status = 'active' and c.incident_status = 'submitted'
          and c.student_first_name = 'Lerato' and c.teacher_name = 'Tom Teacher' and c.school_name = 'Alpha'
          and c.full_name = 'Test admin' and c.email like 'admin-%'
   from public.staff_alert_candidates(:'inc_submitted', 'submitted') c where c.recipient_id = :'admin_a'),
  'candidate carries the facts needed to decide and to write the email');
select ok(
  (select not c.email_confirmed from public.staff_alert_candidates(:'inc_submitted', 'submitted') c where c.recipient_id = :'admin_a2'),
  'candidate shows an unconfirmed email');
select is(
  (select array_agg(c.recipient_id) from public.staff_alert_candidates(:'inc_rejected', 'changes_requested') c),
  array[:'teacher_a']::uuid[], 'changes_requested: the only candidate is the reporting teacher');
select is(
  (select c.incident_status::text from public.staff_alert_candidates(:'inc_rejected', 'changes_requested') c),
  'rejected', 'changes_requested candidate shows the incident status');
select is(
  (select array_agg(c.recipient_id) from public.staff_alert_candidates(:'inc_approved', 'approved') c),
  array[:'teacher_a']::uuid[], 'approved: the only candidate is the reporting teacher');

select is(
  (select array_agg(r.recipient_id) from public.record_staff_notifications(:'inc_submitted', 'submitted', array[:'admin_a', :'admin_b', :'teacher_a']::uuid[]) r),
  array[:'admin_a']::uuid[], 'record logs only real candidates for the event');
select is(
  (select count(*)::int from public.record_staff_notifications(:'inc_submitted', 'submitted', array[:'admin_a']::uuid[])),
  1, 'a later event for the same incident and recipient is logged again (no unique constraint)');
select is(
  (select count(*)::int from public.record_staff_notifications(:'inc_submitted', 'approved', array[:'teacher_a']::uuid[])),
  0, 'nothing is logged when the incident is not in the event''s status');
select throws_ok(format($$insert into staff_notifications (school_id, incident_id, recipient_id, kind) values (%L, %L, %L, 'submitted')$$,
  :'sa', :'inc_submitted', :'admin_a'), '42501', null, 'service role cannot insert staff notifications directly');
select lives_ok(format($$update staff_notifications set status = 'sent', error = null where incident_id = %L$$, :'inc_submitted'),
  'service role records the send outcome');
select tests.clear_authentication();

select * from finish();
rollback;
