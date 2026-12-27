-- Who is emailed about new homework and new fees: the right parents, once, and nobody else.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_user('admin', :'sa') as admin \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('parent', :'sa') as dad \gset
select tests.create_user('parent', :'sa') as other \gset
select email as mom_email from profiles where id = :'mom' \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher') returning id as c4 \gset
insert into classes (school_id, name, academic_year, grade) values (:'sa', '5A', '2026-2027', 5) returning id as c5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as lerato \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Ayanda', 'M', 'A-2', :'c4') returning id as ayanda \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'O', 'A-3', :'c5') returning id as sipho \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Gone', 'O', 'A-4', :'c4', 'withdrawn') returning id as gone \gset
insert into guardianships (parent_id, student_id)
  values (:'mom', :'lerato'), (:'mom', :'ayanda'), (:'dad', :'lerato'), (:'other', :'sipho'), (:'other', :'gone');

select ok(not has_function_privilege('authenticated', 'public.homework_alert_recipients(uuid)', 'execute')
          and not has_function_privilege('authenticated', 'public.fee_alert_recipients(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.homework_alert_recipients(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.fee_alert_recipients(uuid)', 'execute'),
  'nobody signed in or out can list email addresses');
select ok(has_function_privilege('service_role', 'public.homework_alert_recipients(uuid)', 'execute')
          and has_function_privilege('service_role', 'public.fee_alert_recipients(uuid)', 'execute'), 'the server can');

-- Homework
insert into homework (school_id, class_id, title, due_date) values (:'sa', :'c4', 'Maths', '2027-01-20') returning id as h1 \gset
select is((select count(*)::int from public.homework_alert_recipients(:'h1')), 2, 'homework emails each parent of the class once, not other classes or withdrawn learners');
select is((select first_names from public.homework_alert_recipients(:'h1') where email = :'mom_email'), array['Ayanda', 'Lerato'], 'naming all of that parent''s children in the class');
select is((select student_ids from public.homework_alert_recipients(:'h1') where email = :'mom_email'), array[:'ayanda', :'lerato']::uuid[], 'in the same order as their ids');
insert into homework (school_id, class_id, title, due_date, created_at)
  values (:'sa', :'c4', 'Reading', '2027-01-20', now() + interval '10 minutes') returning id as h2 \gset
select is((select count(*)::int from public.homework_alert_recipients(:'h2')), 0, 'no second email within the hour');
insert into homework (school_id, class_id, title, due_date, created_at)
  values (:'sa', :'c4', 'Art', '2027-01-20', now() + interval '3 hours') returning id as h3 \gset
select is((select count(*)::int from public.homework_alert_recipients(:'h3')), 2, 'but later homework emails again');

-- Fees
select gen_random_uuid() as batch \gset
select tests.authenticate_as(:'admin');
select is(public.charge_fees('school', null, null, 'Term 1', 1000, '2027-01-15', :'batch'), 3, 'a group charge under a chosen id');
select throws_ok(format($$select public.charge_fees('school', null, null, 'Term 1', 1000, '2027-01-15', %L)$$, :'batch'), '23505', null, 'the same id can''t be charged twice');
select tests.clear_authentication();
select is((select count(*)::int from public.fee_alert_recipients(:'batch')), 3, 'a group charge emails every parent once');
select is((select first_names from public.fee_alert_recipients(:'batch') where email = :'mom_email'), array['Ayanda', 'Lerato'], 'naming only their own children');
insert into fee_entries (school_id, student_id, amount_cents, description, entry_date, created_at)
  values (:'sa', :'lerato', 500, 'Outing', '2027-01-15', now() + interval '10 minutes') returning id as soon \gset
select is((select count(*)::int from public.fee_alert_recipients(:'soon')), 0, 'no second email within the hour');
insert into fee_entries (school_id, student_id, amount_cents, description, entry_date, created_at)
  values (:'sa', :'lerato', 500, 'Camp', '2027-01-15', now() + interval '3 hours') returning id as later \gset
select is((select count(*)::int from public.fee_alert_recipients(:'later')), 2, 'a later charge to one learner emails their parents');
insert into fee_entries (school_id, student_id, amount_cents, description, entry_date, created_at)
  values (:'sa', :'lerato', -500, 'Payment', '2027-01-15', now() + interval '9 hours') returning id as payment \gset
select is((select count(*)::int from public.fee_alert_recipients(:'payment')), 0, 'a payment emails nobody');

-- Switches
update profiles set email_alerts = false where id = :'dad';
select is((select count(*)::int from public.homework_alert_recipients(:'h1')), 1, 'not a parent who turned emails off');
select is((select count(*)::int from public.fee_alert_recipients(:'batch')), 2, 'for fees too');
update schools set parent_email_alerts = false where id = :'sa';
select is((select count(*)::int from public.homework_alert_recipients(:'h1')) + (select count(*)::int from public.fee_alert_recipients(:'batch')), 0,
  'nobody while the school has parent emails off');

select * from finish();
rollback;
