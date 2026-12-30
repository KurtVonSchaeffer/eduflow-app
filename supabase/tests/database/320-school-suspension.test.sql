-- Suspending a school: who may, that nothing can be written from then on, and what still works.
begin;
select no_plan();
select set_config('storage.allow_delete_query', 'true', true) as allow_delete \gset

select vault.create_secret('test-pepper-' || gen_random_uuid()::text, 'link_code_pepper')
where not exists (select 1 from vault.secrets where name = 'link_code_pepper');

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('super_admin', null) as boss \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('parent', :'sa') as mom \gset
insert into classes (school_id, name, grade, homeroom_teacher_id) values (:'sa', '4A', 4, :'teacher') returning id as c4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as s1 \gset
insert into guardianships (parent_id, student_id) values (:'mom', :'s1');
insert into fundraisers (school_id, name, goal_cents, last_day, how_to_pay, created_by)
  values (:'sa', 'Fun run', 500000, '2027-03-12', 'Cash', :'admin_a') returning id as f \gset
update schools set direct_parent_contact = true, parent_email_alerts = true where id = :'sa';
insert into fee_entries (school_id, student_id, amount_cents, description, entry_date, due_date, created_by)
  values (:'sa', :'s1', 100000, 'School fees', current_date - 60, current_date - 30, :'admin_a');
insert into announcements (school_id, created_by, title, body, audience) values (:'sa', :'admin_a', 'Hello', 'All', 'school') returning id as an \gset
select :'sa' || '/announcement/' || :'an' || '/' || gen_random_uuid() || '-kept.pdf' as kept, :'sa' || '/announcement/' || :'an' || '/' || gen_random_uuid() || '-left.pdf' as leftover \gset
insert into storage.objects (bucket_id, name, owner_id) values ('attachments', :'kept', :'admin_a'), ('attachments', :'leftover', :'admin_a');
insert into attachments (school_id, announcement_id, path, file_name, size_bytes, mime_type, uploaded_by)
  values (:'sa', :'an', :'kept', 'kept.pdf', 10, 'application/pdf', :'admin_a');
select (now() at time zone 'Africa/Johannesburg')::date as today \gset

-- No table is forgotten
select is(
  (select array_agg(t.tablename::text order by t.tablename::text collate "C") from pg_tables t
   where t.schemaname = 'public' and not exists (
     select 1 from pg_trigger g where g.tgname = 'school_writable' and g.tgrelid = format('public.%I', t.tablename)::regclass)),
  array['announcement_emails', 'announcement_reads', 'audit_log', 'auth_attempts', 'deletion_requests', 'demo_requests',
    'guardianships', 'incident_notifications', 'incident_reads', 'link_code_attempts', 'push_subscriptions',
    'staff_notifications', 'student_contacts', 'student_medical'],
  'every other table refuses changes from a suspended school: add the school_writable trigger to a new one');

-- Who may suspend
select tests.authenticate_as(:'admin_a');
select throws_ok(format('update schools set read_only_from = current_date where id = %L', :'sa'), 'P0001',
  'only school settings can be changed by a school admin', 'a school admin does not set it');
select tests.clear_authentication();
select tests.authenticate_as(:'boss');
update schools set read_only_from = :'today'::date + 1 where id = :'sa';
select tests.clear_authentication();
select is((select read_only_from from schools where id = :'sa'), :'today'::date + 1, 'a super-admin does');
select is((select count(*)::int from audit_log where action = 'school.read_only_from_changed' and school_id = :'sa' and actor_id = :'boss'), 1, 'and it is recorded');

-- The CRM's API uses the service key, so its changes are recorded with nobody's name
set local role service_role;
update schools set read_only_from = :'today'::date + 2 where id = :'sb';
reset role;
select is((select details ->> 'to' from audit_log where action = 'school.read_only_from_changed' and school_id = :'sb' and actor_id is null),
  (:'today'::date + 2)::text, 'the CRM may suspend a school too, and it is recorded');
update schools set read_only_from = null where id = :'sb';

-- Warning period
select tests.authenticate_as(:'teacher');
select lives_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4',
  jsonb_build_array(jsonb_build_object('student_id', :'s1', 'amount_cents', 5000))), 'until that day everything works');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select throws_ok(format('update schools set read_only_from = null where id = %L', :'sa'), 'P0001',
  'only school settings can be changed by a school admin', 'and the school cannot call it off');
select tests.clear_authentication();
select tests.authenticate_as(:'boss');
update schools set read_only_from = :'today' where id = :'sa';
select tests.clear_authentication();

-- View-only
\set refused 'Your school is view-only at the moment, so nothing can be added or changed.'
select tests.authenticate_as(:'teacher');
select is((select count(*)::int from students), 1, 'a teacher still reads');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4',
  jsonb_build_array(jsonb_build_object('student_id', :'s1', 'amount_cents', 1))), 'P0001', :'refused', 'but saves nothing through a function');
select throws_ok(format('select save_register(%L, %L, %L)', :'c4', :'today',
  jsonb_build_array(jsonb_build_object('student_id', :'s1', 'status', 'absent'))), 'P0001', :'refused', 'nor attendance');
select throws_ok('insert into incidents default values', 'P0001', :'refused', 'nor an incident');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'learning-plans', :'sa' || '/' || :'teacher' || '/x.pdf'),
  'P0001', :'refused', 'nor a file');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select throws_ok(format('delete from fundraisers where id = %L', :'f'), 'P0001', :'refused', 'an admin deletes nothing');
select is((select count(*)::int from fee_balances() where overdue_cents > 0), 1, 'an admin still sees who owes fees');
select throws_ok('select remind_fees()', 'P0001', :'refused', 'but reminds nobody');
select throws_ok(format('delete from storage.objects where name = %L', :'kept'), 'P0001', :'refused', 'nor an attached file');
select lives_ok(format('delete from storage.objects where name = %L', :'leftover'), 'but an upload that was never attached is cleaned up');
select is((select count(*)::int from storage.objects where name = :'leftover'), 0, 'and is gone');
select throws_ok(format('update schools set parent_email_alerts = not parent_email_alerts where id = %L', :'sa'), 'P0001', :'refused', 'changes no setting');
select throws_ok(format('update schools set read_only_from = null where id = %L', :'sa'), 'P0001', :'refused', 'and cannot restore the school');
select throws_ok(format('select generate_link_code(%L)', :'s1'), 'P0001', :'refused', 'nor make a link code');
select lives_ok('select audit_incident_export(''{}'', 0)', 'exports still work');
select lives_ok(format('update profiles set status = %L where id = %L', 'deactivated', :'teacher'), 'and so does closing a staff account');
select throws_ok(format('update profiles set status = %L where id = %L', 'active', :'teacher'), 'P0001', :'refused', 'but not reopening it');
select tests.clear_authentication();

select tests.authenticate_as(:'mom');
select throws_ok('insert into absence_reports default values', 'P0001', :'refused', 'a parent reports no absence');
select throws_ok(format('select send_message(%L, %L, %L)', :'s1', :'mom', 'Hi'), 'P0001', :'refused', 'and sends no message');
select lives_ok('select accept_privacy_policy(''2026-12-28'')', 'but accepts the privacy policy');
select lives_ok(format('select request_learner_deletion(%L)', :'s1'), 'and asks for deletion');
select tests.clear_authentication();

-- Deletion goes through, and opens nothing else
select id as req from deletion_requests where student_id = :'s1' \gset
select tests.authenticate_as(:'admin_a');
select lives_ok(format('select start_learner_deletion(%L)', :'req'), 'the school starts deleting the learner');
select throws_ok(format('delete from fundraisers where id = %L', :'f'), 'P0001', :'refused', 'which lets nothing else through');
select lives_ok(format('select approve_learner_deletion(%L)', :'req'), 'and finishes');
select throws_ok(format('delete from fundraisers where id = %L', :'f'), 'P0001', :'refused', 'and is still view-only after');
select tests.clear_authentication();
select is((select count(*)::int from students where id = :'s1'), 0, 'the learner is gone');

-- Another school, and restoring
select tests.authenticate_as(:'admin_b');
select lives_ok(format('insert into classes (school_id, name, grade) values (%L, %L, 4)', :'sb', '4B'), 'another school is unaffected');
select tests.clear_authentication();
select tests.authenticate_as(:'boss');
update schools set read_only_from = null where id = :'sa';
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select lives_ok(format('delete from fundraisers where id = %L', :'f'), 'once restored, changes work again');
select tests.clear_authentication();

select * from finish();
rollback;
