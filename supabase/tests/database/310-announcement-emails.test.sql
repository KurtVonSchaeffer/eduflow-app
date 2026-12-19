-- Announcement email queue: one row per parent, claimed in batches, resumable, never sent twice.
begin;
select plan(22);

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('parent', :'sa') as p1 \gset
select tests.create_user('parent', :'sa') as p2 \gset
select tests.create_user('parent', :'sa') as p3 \gset
select tests.create_user('parent', :'sa') as p_off \gset
select tests.create_user('parent', :'sa') as p_unconfirmed \gset
select tests.create_user('parent', :'sa', 'deactivated') as p_inactive \gset
update profiles set email_alerts = false where id = :'p_off';
update auth.users set email_confirmed_at = null where id = :'p_unconfirmed';

insert into students (school_id, first_name, last_name, admission_number)
  values (:'sa', 'Kid', 'One', 'A-1') returning id as kid \gset
insert into students (school_id, first_name, last_name, admission_number)
  values (:'sa', 'Kid', 'Two', 'A-2') returning id as kid2 \gset
insert into guardianships (parent_id, student_id) values
  (:'p1', :'kid'), (:'p1', :'kid2'), (:'p2', :'kid'), (:'p3', :'kid'), (:'p_off', :'kid'),
  (:'p_unconfirmed', :'kid'), (:'p_inactive', :'kid');
insert into announcements (school_id, title, body, audience) values (:'sa', 'News', 'Body', 'school') returning id as ann \gset

-- Access ----------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select throws_ok(format('select public.queue_announcement_emails(%L)', :'ann'), '42501', null, 'admin cannot queue directly');
select throws_ok(format('select * from public.claim_announcement_emails(%L, 5)', :'ann'), '42501', null, 'admin cannot claim');
select throws_ok(format('select public.retry_announcement_emails(%L)', :'ann'), '42501', null, 'admin cannot retry directly');
select throws_ok('select 1 from public.announcement_emails', '42501', null, 'admin cannot read the queue table');
select is_empty(format('select 1 from public.announcement_email_summary(array[%L]::uuid[])', :'ann'), 'no summary when nothing was emailed');
select tests.clear_authentication();

-- Queue -----------------------------------------------------------------------------
select tests.authenticate_as_service_role();
select is(public.queue_announcement_emails(:'ann'), 3, 'queues each eligible parent once');
select is(public.queue_announcement_emails(:'ann'), 0, 'queueing again adds nobody');
select is((select count(*)::int from announcement_emails where guardian_id in (:'p_off', :'p_unconfirmed', :'p_inactive')), 0,
  'parents who opted out, are unconfirmed or inactive are not queued');

-- Claim -----------------------------------------------------------------------------
select is((select count(*)::int from public.claim_announcement_emails(:'ann', 1)), 1, 'claims at most the limit');
select is((select count(*)::int from public.claim_announcement_emails(:'ann', 10)), 2, 'the next claim skips rows already claimed');
select is_empty(format('select 1 from public.claim_announcement_emails(%L, 10)', :'ann'), 'nothing is claimed twice');
update announcement_emails set status = 'sent', sent_at = now() where guardian_id = :'p1';
update announcement_emails set status = 'failed', error = 'x' where guardian_id = :'p2';
select is(public.retry_announcement_emails(:'ann'), 0, 'retry does nothing while a send may still be running');
select tests.clear_authentication();

-- Summary ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select results_eq(format('select total, sent, sending from public.announcement_email_summary(array[%L]::uuid[])', :'ann'),
  'values (3, 1, true)', 'summary while sending');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is_empty(format('select 1 from public.announcement_email_summary(array[%L]::uuid[])', :'ann'), 'another school''s admin sees no summary');
select tests.clear_authentication();
select tests.authenticate_as(:'p1');
select is_empty(format('select 1 from public.announcement_email_summary(array[%L]::uuid[])', :'ann'), 'a parent sees no summary');
select tests.clear_authentication();

-- Retry after the run has certainly ended ------------------------------------------------
update announcement_emails set queued_at = now() - interval '10 minutes';
select tests.authenticate_as(:'admin_a');
select results_eq(format('select total, sent, sending from public.announcement_email_summary(array[%L]::uuid[])', :'ann'),
  'values (3, 1, false)', 'a stopped run is not reported as sending');
select tests.clear_authentication();
select tests.authenticate_as_service_role();
select is(public.retry_announcement_emails(:'ann'), 2, 'retry requeues failed and interrupted emails, not sent ones');
select is(public.retry_announcement_emails(:'ann'), 0, 'a second click requeues nothing');
select tests.clear_authentication();

-- Opting out before the retry is honoured
update profiles set email_alerts = false where id = :'p3';
select tests.authenticate_as_service_role();
select results_eq(format('select guardian_id::text from public.claim_announcement_emails(%L, 10)', :'ann'),
  array[:'p2'::text], 'a parent who opted out since is not emailed');
select is((select count(*)::int from announcement_emails where guardian_id = :'p3'), 0, 'and leaves the queue');
select tests.clear_authentication();

select ok(not exists (select 1 from announcement_emails where guardian_id = :'p1' and status <> 'sent'), 'a sent email stays sent');
delete from announcements where id = :'ann';
select is((select count(*)::int from announcement_emails), 0, 'deleting the announcement removes its queue');

select * from finish();
rollback;
