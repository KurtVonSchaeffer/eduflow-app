-- Parent email alerts: settings columns, who may change them, incident_notifications RLS,
-- and the service-role-only candidate/claim functions.
begin;
select plan(32);

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_a2 \gset
select tests.create_user('parent', :'sa') as parent_other \gset
select tests.create_user('super_admin', null) as super \gset
insert into classes (school_id, name, academic_year, homeroom_teacher_id)
  values (:'sa', 'A1', '2026-2027', :'teacher_a') returning id as class_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'One', 'A-1', :'class_a') returning id as s_a \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s_a'), (:'parent_a2', :'s_a');
update auth.users set email_confirmed_at = null where id = :'parent_a2';

insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_a', :'teacher_a', 'positive', 'low', 'Claimable', 'Staff only.', now(), 'approved', 'Well done.')
  returning id as inc_claim \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_a', :'teacher_a', 'positive', 'low', 'Already sent', 'Staff only.', now(), 'approved', 'Good.')
  returning id as inc_sent \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s_a', :'teacher_a', 'other', 'low', 'Waiting', 'Staff only.', now(), 'submitted')
  returning id as inc_submitted \gset
insert into incident_notifications (school_id, incident_id, guardian_id, status, sent_at)
  values (:'sa', :'inc_sent', :'parent_a', 'sent', now());

-- Defaults ------------------------------------------------------------------
select is((select parent_email_alerts from schools where id = :'sb'), true, 'school alerts default on');
select is((select email_alerts from profiles where id = :'parent_other'), true, 'parent alerts default on');
select col_not_null('public', 'incident_notifications', 'guardian_id', 'guardian_id is required');

-- Personal toggle -------------------------------------------------------------
select tests.authenticate_as(:'parent_a');
select lives_ok(format($$update profiles set email_alerts = false where id = %L$$, :'parent_a'),
  'parent can turn their own alerts off');
select is((select email_alerts from profiles where id = :'parent_a'), false, 'own alerts are now off');
update profiles set email_alerts = false where id = :'parent_a2';
select tests.clear_authentication();
select is((select email_alerts from profiles where id = :'parent_a2'), true, 'parent cannot change another parent''s alerts');

select tests.authenticate_as(:'admin_a');
select throws_ok(format($$update profiles set email_alerts = false where id = %L$$, :'parent_a2'),
  'P0001', 'email alerts can only be changed by the account holder', 'admin cannot change a parent''s alerts');
select lives_ok(format($$update profiles set status = 'active' where id = %L$$, :'parent_a2'),
  'admin can still update other profile columns');
select tests.clear_authentication();

-- School toggle ---------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select lives_ok(format($$update schools set parent_email_alerts = false where id = %L$$, :'sa'),
  'admin can switch their school''s alerts off');
select is((select parent_email_alerts from schools where id = :'sa'), false, 'school alerts are now off');
select throws_ok(format($$update schools set name = 'Renamed' where id = %L$$, :'sa'),
  'P0001', 'only school settings can be changed by a school admin', 'admin cannot rename the school');
select throws_ok(format($$update schools set slug = 'renamed' where id = %L$$, :'sa'),
  'P0001', 'only school settings can be changed by a school admin', 'admin cannot change the slug');
select tests.clear_authentication();
select is((select count(*)::int from audit_log where school_id = :'sa' and action = 'school.parent_email_alerts_changed'),
  1, 'school alert change is audited');

select tests.authenticate_as(:'admin_b');
update schools set parent_email_alerts = true where id = :'sa';
select tests.clear_authentication();
select is((select parent_email_alerts from schools where id = :'sa'), false, 'admin of another school cannot change it');

select tests.authenticate_as(:'teacher_a');
update schools set parent_email_alerts = true where id = :'sa';
select tests.clear_authentication();
select tests.authenticate_as(:'parent_other');
update schools set parent_email_alerts = true where id = :'sa';
select tests.clear_authentication();
select is((select parent_email_alerts from schools where id = :'sa'), false, 'teachers and parents cannot change school alerts');

select tests.authenticate_as(:'super');
select lives_ok(format($$update schools set name = 'Alpha Academy', parent_email_alerts = true where id = %L$$, :'sa'),
  'super-admin keeps full school access');
select tests.clear_authentication();

-- incident_notifications RLS ----------------------------------------------------
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from incident_notifications where incident_id = :'inc_sent'), 1, 'admin reads own school''s notifications');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from incident_notifications), 0, 'admin of another school reads none');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select is((select count(*)::int from incident_notifications), 0, 'teacher reads none');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from incident_notifications), 0, 'parent reads none, even their own');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select throws_ok(format($$insert into incident_notifications (school_id, incident_id, guardian_id) values (%L, %L, %L)$$,
  :'sa', :'inc_claim', :'parent_a'), '42501', null, 'admin cannot insert notifications');
select throws_ok(format($$update incident_notifications set status = 'failed' where incident_id = %L$$, :'inc_sent'),
  '42501', null, 'admin cannot update notifications');
select throws_ok(format($$select public.claim_incident_notifications(%L, array[%L]::uuid[])$$, :'inc_claim', :'parent_a'),
  '42501', null, 'admin cannot claim notifications');
select throws_ok(format($$select * from public.incident_alert_candidates(%L)$$, :'inc_claim'),
  '42501', null, 'admin cannot list alert candidates');
select tests.clear_authentication();

-- Service role functions ----------------------------------------------------------
select tests.authenticate_as_service_role();
select is((select count(*)::int from public.incident_alert_candidates(:'inc_sent')), 2,
  'candidates list every guardian of the learner');
select ok(
  (select not c.email_alerts and c.email_confirmed and c.already_notified and c.student_first_name = 'Lerato'
          and c.school_name = 'Alpha Academy' and c.school_alerts and c.incident_status = 'approved'
   from public.incident_alert_candidates(:'inc_sent') c where c.guardian_id = :'parent_a'),
  'candidate shows alerts off, confirmed, already notified');
select ok(
  (select c.email_alerts and not c.email_confirmed and not c.already_notified and c.profile_status = 'active'
   from public.incident_alert_candidates(:'inc_sent') c where c.guardian_id = :'parent_a2'),
  'candidate shows an unconfirmed email');
select is(
  (select array_agg(g) from public.claim_incident_notifications(:'inc_claim', array[:'parent_a', :'parent_other']::uuid[]) g),
  array[:'parent_a']::uuid[], 'claim records only real guardians of the learner');
select is(
  (select count(*)::int from public.claim_incident_notifications(:'inc_claim', array[:'parent_a']::uuid[])),
  0, 'a second claim for the same incident and guardian returns nothing');
select is(
  (select count(*)::int from public.claim_incident_notifications(:'inc_submitted', array[:'parent_a']::uuid[])),
  0, 'nothing is claimed for an incident that is not approved');
select throws_ok(format($$insert into incident_notifications (school_id, incident_id, guardian_id) values (%L, %L, %L)$$,
  :'sa', :'inc_submitted', :'parent_a'), '42501', null, 'service role cannot insert notifications directly');
select lives_ok(format($$update incident_notifications set status = 'sent', sent_at = now() where incident_id = %L$$, :'inc_claim'),
  'service role records the send outcome');
select tests.clear_authentication();

select * from finish();
rollback;
