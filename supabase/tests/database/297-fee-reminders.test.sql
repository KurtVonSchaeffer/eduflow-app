-- Fee due dates, what parents are told, and who the office can remind.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('parent', :'sa') as other_parent \gset
insert into classes (school_id, name, grade, homeroom_teacher_id) values (:'sa', '4A', 4, :'teacher') returning id as c4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sa', 'Sipho', 'O', 'A-2', :'c4') returning id as s2 \gset
insert into students (school_id, first_name, last_name, admission_number) values (:'sb', 'Thandi', 'B', 'B-1') returning id as sb1 \gset
insert into guardianships (parent_id, student_id) values (:'mom', :'s1'), (:'other_parent', :'s2');
select (now() at time zone 'Africa/Johannesburg')::date as today \gset
select :'today'::date - 40 as charged, :'today'::date - 1 as yesterday, :'today'::date + 10 as soon, :'today'::date + 30 as later \gset

-- Each school has its own bank details
update schools set fee_payment_details = name || ' bank account';
select tests.authenticate_as(:'mom');
select is((select array_agg(fee_payment_details) from schools), array['Alpha bank account'], 'a parent sees only their own school''s bank details');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
update schools set fee_payment_details = 'Changed';
select tests.clear_authentication();
select is((select fee_payment_details from schools where id = :'sa'), 'Alpha bank account', 'and another school''s office can''t change them');

-- Charging with a due date
select tests.authenticate_as(:'admin_a');
select is(charge_fees('school', null, null, 'Old fee', 10000, :'charged'), 2, 'the app already live can still charge without one');
select is((select count(*)::int from fee_balances() where overdue_cents > 0), 0, 'and that is never overdue');
select charge_fees('school', null, null, 'Term 1', 50000, :'charged', gen_random_uuid(), :'yesterday');
select charge_fees('school', null, null, 'Term 2', 30000, :'charged', gen_random_uuid(), :'soon');
select charge_fees('school', null, null, 'Term 3', 20000, :'charged', gen_random_uuid(), :'later');
select throws_ok(format('select charge_fees(%L, null, null, %L, 100, %L, gen_random_uuid(), %L)', 'school', 'x', :'today', :'yesterday'), '23514', null, 'nothing is due before it is charged');
select throws_ok(format('insert into fee_entries (school_id, student_id, amount_cents, description, entry_date, due_date, created_by) values (%L, %L, -100, %L, %L, %L, %L)',
  :'sa', :'s1', 'x', :'today', :'later', :'admin_a'), '23514', null, 'a payment has no due date');
select is((select overdue_cents from fee_balances() where student_id = :'s1'), 50000::bigint, 'what was due by yesterday is overdue');
select tests.clear_authentication();

-- What a parent is told
select tests.authenticate_as(:'mom');
select results_eq('select first_name, overdue_cents, next_due, next_cents from parent_fees_due()',
  format('values (%L::text, 50000::bigint, %L::date, 30000::bigint)', 'Lerato', :'soon'), 'a parent sees what is overdue and what is due soon, for their own child');
select tests.clear_authentication();
insert into fee_entries (school_id, student_id, amount_cents, description, entry_date) values (:'sa', :'s1', -20000, 'Payment', :'today');
select tests.authenticate_as(:'mom');
select results_eq('select overdue_cents, next_cents from parent_fees_due()', $$values (30000::bigint, 30000::bigint)$$, 'a payment covers the earliest fee first');
select tests.clear_authentication();
insert into fee_entries (school_id, student_id, amount_cents, description, entry_date) values (:'sa', :'s1', -40000, 'Payment', :'today');
select tests.authenticate_as(:'mom');
select results_eq('select overdue_cents, next_cents from parent_fees_due()', $$values (0::bigint, 20000::bigint)$$, 'then the next one');
select tests.clear_authentication();
insert into fee_entries (school_id, student_id, amount_cents, description, entry_date) values (:'sa', :'s1', -20000, 'Payment', :'today');
select tests.authenticate_as(:'mom');
select is((select count(*)::int from parent_fees_due()), 0, 'and nothing is said about a fee that is weeks away');
select is((select count(*)::int from fee_arrangements) + (select count(*)::int from fee_reminders), 0, 'a parent sees no arrangements or reminders');
select throws_ok('select remind_fees()', '42501', null, 'and sends none');
select throws_ok(format('insert into fee_arrangements (school_id, student_id, created_by) values (%L, %L, %L)', :'sa', :'s1', :'mom'), '42501', null, 'or gives themselves an arrangement');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
select is((select count(*)::int from parent_fees_due()) + (select count(*)::int from fee_balances()) + (select count(*)::int from fee_arrangements), 0, 'a teacher sees nothing about fees');
select throws_ok('select remind_fees()', '42501', null, 'and sends no reminder');
select throws_ok('select * from overdue_fees', '42501', null, 'the list behind it is closed');
select tests.clear_authentication();

-- Reminding
update schools set parent_email_alerts = false;
select tests.authenticate_as(:'admin_a');
select throws_ok('select remind_fees()', 'P0001', 'There is nobody to email: parent emails are off, or no parent with overdue fees has an account.', 'the office is told when no email would go out');
select throws_ok(format('insert into fee_reminders (school_id, parents) values (%L, 1)', :'sa'), '42501', null, 'and can''t record one by hand');
select throws_ok(format('select * from fee_reminder_recipients(%L)', :'sa'), '42501', null, 'or read the addresses');
select tests.clear_authentication();
update schools set parent_email_alerts = true;
select is((select array_agg(first_names[1]) from fee_reminder_recipients(:'sa')), array['Sipho'], 'only parents with something overdue are emailed');

select tests.authenticate_as(:'admin_b');
select throws_ok(format('insert into fee_arrangements (school_id, student_id, created_by) values (%L, %L, %L)', :'sb', :'s2', :'admin_b'), '42501', null, 'another school makes no arrangement for this learner');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select lives_ok(format('insert into fee_arrangements (school_id, student_id, created_by) values (%L, %L, %L)', :'sa', :'s2', :'admin_a'), 'the office notes an arrangement');
select ok((select arrangement from fee_balances() where student_id = :'s2'), 'and sees it with the balance');
select tests.clear_authentication();
select is((select count(*)::int from fee_reminder_recipients(:'sa')), 0, 'that family is not reminded');
select tests.authenticate_as(:'other_parent');
select is((select count(*)::int from parent_fees_due()), 0, 'or shown a notice');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
delete from fee_arrangements;
select throws_ok('select remind_fees()', 'P0001', null, 'another school reminds nobody here');
select tests.clear_authentication();
select is((select count(*)::int from fee_arrangements), 1, 'and ends no arrangement');

select tests.authenticate_as(:'admin_a');
delete from fee_arrangements where student_id = :'s2';
select is(remind_fees(), 1, 'the office reminds parents');
select throws_ok('select remind_fees()', 'P0001', 'A reminder is already going out. Try again in 10 minutes.', 'one at a time');
select throws_ok('select * from fee_reminder_emails', '42501', null, 'and can''t read or change who was emailed');
select is((select parents from fee_reminders), 1, 'and sees when it did');
select tests.clear_authentication();
select is((select count(*)::int from audit_log where school_id = :'sa' and action in ('fee_arrangement.added', 'fee_arrangement.removed', 'fee_reminder.added')), 3, 'all of it is in the audit log');
update fee_reminders set created_at = now() - interval '11 minutes';
select tests.authenticate_as(:'admin_a');
select is(remind_fees(), 1, 'a parent whose email failed can be reminded again');
select tests.clear_authentication();
update fee_reminders set created_at = now() - interval '11 minutes';
insert into fee_reminder_emails (school_id, parent_id) values (:'sa', :'other_parent');
select tests.authenticate_as(:'admin_a');
select throws_ok('select remind_fees()', 'P0001', 'Parents were already reminded in the last 7 days.', 'one whose email went out can''t, for a week');
select tests.clear_authentication();
update fee_reminder_emails set sent_at = now() - interval '8 days';
select is((select array_agg(parent_id) from fee_reminder_recipients(:'sa')), array[:'other_parent'::uuid], 'after that they can');
update students set status = 'withdrawn' where id = :'s2';
select is((select count(*)::int from fee_reminder_recipients(:'sa')), 0, 'parents of a learner who left are not reminded');

select * from finish();
rollback;
