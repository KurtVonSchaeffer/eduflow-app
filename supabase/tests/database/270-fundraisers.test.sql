-- Fundraisers: who adds them, who records money, and that parents only ever get the school total.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('teacher', :'sa') as teacher_other \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('parent', :'sb') as parent_b \gset
insert into classes (school_id, name, grade, homeroom_teacher_id) values (:'sa', '4A', 4, :'teacher') returning id as c4 \gset
insert into classes (school_id, name, grade, homeroom_teacher_id) values (:'sa', '5A', 5, :'teacher_other') returning id as c5 \gset
insert into classes (school_id, name, grade, homeroom_teacher_id) values (:'sb', '4B', 4, :'teacher_b') returning id as cb \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'O', 'A-2', :'c4') returning id as s2 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Zane', 'P', 'A-3', :'c5') returning id as s5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Thandi', 'B', 'B-1', :'cb') returning id as sb1 \gset
insert into guardianships (parent_id, student_id) values (:'mom', :'s1'), (:'parent_b', :'sb1');

-- Adding one
select tests.authenticate_as(:'admin_a');
insert into fundraisers (school_id, name, goal_cents, last_day, how_to_pay, created_by)
  values (:'sa', 'Fun run', 500000, '2027-03-12', 'Cash in an envelope', :'admin_a') returning id as f \gset
select throws_ok(format('insert into fundraisers (school_id, name, goal_cents, last_day, how_to_pay, created_by) values (%L, %L, 100, %L, %L, %L)',
  :'sb', 'x', '2027-03-12', 'x', :'admin_a'), '42501', null, 'an admin adds none to another school');
select throws_ok(format('insert into fundraisers (school_id, name, goal_cents, last_day, how_to_pay, created_by) values (%L, %L, 0, %L, %L, %L)',
  :'sa', 'x', '2027-03-12', 'x', :'admin_a'), '23514', null, 'a goal is above zero');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4', '[]'), '42501', null, 'admins leave recording to the class teacher');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a', 'aal1');
select is((select count(*)::int from fundraisers), 0, 'an admin without the second factor sees none');
select is((select count(*)::int from fundraiser_totals()), 0, 'or its total');
select tests.clear_authentication();

-- Recording money
select tests.authenticate_as(:'teacher');
select throws_ok(format('insert into fundraisers (school_id, name, goal_cents, last_day, how_to_pay, created_by) values (%L, %L, 100, %L, %L, %L)',
  :'sa', 'x', '2027-03-12', 'x', :'teacher'), '42501', null, 'a teacher adds no fundraiser');
select lives_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4',
  jsonb_build_array(jsonb_build_object('student_id', :'s1', 'amount_cents', 5000), jsonb_build_object('student_id', :'s2', 'amount_cents', 2050))), 'a teacher records their class''s money');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c5', '[]'), '42501', null, 'but not another class''s');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4', jsonb_build_array(jsonb_build_object('student_id', :'s5', 'amount_cents', 100))),
  'P0001', null, 'nor another class''s learner');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4', jsonb_build_array(jsonb_build_object('student_id', :'s1', 'amount_cents', -1))),
  '23514', null, 'nor an amount below zero');
select throws_ok(format('insert into fundraiser_amounts (fundraiser_id, class_id, student_id, amount_cents) values (%L, %L, %L, 1)', :'f', :'c5', :'s5'),
  '42501', null, 'and not around the checks');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_other');
select is((select count(*)::int from fundraiser_amounts), 0, 'another class''s teacher sees none of the amounts');
select is((select array_agg(class_name) from fundraiser_class_totals(:'f')), array['5A'], 'and only their own class''s total');
select save_fundraiser_amounts(:'f', :'c5', jsonb_build_array(jsonb_build_object('student_id', :'s5', 'amount_cents', 1000)));
select tests.clear_authentication();

-- What each person sees
select tests.authenticate_as(:'admin_a');
select results_eq(format('select class_name, total_cents from fundraiser_class_totals(%L)', :'f'), $$values ('4A', 7050::bigint), ('5A', 1000::bigint)$$, 'the admin sees every class');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select array_agg(name) from fundraisers), array['Fun run'], 'a parent sees the fundraiser');
select is((select total_cents from fundraiser_totals()), 8050::bigint, 'and the school total');
select is((select count(*)::int from fundraiser_amounts), 0, 'but no amounts, not even their own child''s');
select is((select count(*)::int from fundraiser_class_totals(:'f')), 0, 'or class totals');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4', '[]'), '42501', null, 'and records nothing');
delete from fundraisers;
select is((select count(*)::int from fundraisers), 1, 'or removes anything');
select tests.clear_authentication();
select is((select count(*)::int from fee_entries), 0, 'a donation is not on any fee account');

-- Another school
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from fundraisers), 0, 'another school''s admin sees no fundraiser');
select is((select count(*)::int from fundraiser_amounts), 0, 'or amounts');
select is((select count(*)::int from fundraiser_totals()), 0, 'or totals');
select is((select count(*)::int from fundraiser_class_totals(:'f')), 0, 'or class totals');
delete from fundraisers;
select tests.clear_authentication();
select is((select count(*)::int from fundraisers), 1, 'and removes nothing');
select tests.authenticate_as(:'teacher_b');
select is((select count(*)::int from fundraiser_totals()), 0, 'another school''s teacher sees no total');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'cb', jsonb_build_array(jsonb_build_object('student_id', :'sb1', 'amount_cents', 100))),
  '42501', null, 'and can''t add to it, even for their own class');
select tests.clear_authentication();
select tests.authenticate_as(:'parent_b');
select is((select count(*)::int from fundraisers), 0, 'nor does another school''s parent');
select is((select count(*)::int from fundraiser_totals()), 0, 'or its total');
select tests.clear_authentication();

-- Changing a class's money: a blank removes it
select tests.authenticate_as(:'teacher');
select save_fundraiser_amounts(:'f', :'c4', jsonb_build_array(jsonb_build_object('student_id', :'s1', 'amount_cents', 6000), jsonb_build_object('student_id', :'s2', 'amount_cents', null)));
select is((select array_agg(amount_cents) from fundraiser_amounts), array[6000], 'saving again replaces amounts, and a blank removes one');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher');
select save_fundraiser_amounts(:'f', :'c4', jsonb_build_array(jsonb_build_object('student_id', :'s2', 'amount_cents', 300)));
select save_fundraiser_amounts(:'f', :'c4', jsonb_build_array(jsonb_build_object('student_id', :'s2', 'amount_cents', null)));
select is((select array_agg(amount_cents) from fundraiser_amounts), array[6000], 'a learner left out of a save keeps their amount');
select tests.clear_authentication();
select is((select array_agg(distinct details) from audit_log where action = 'fundraiser_amounts.saved' and details ->> 'class_id' = :'c4'),
  array[jsonb_build_object('class_id', :'c4')], 'the audit log names the class, not what each learner brought');

-- A learner who leaves
update students set status = 'withdrawn' where id = :'s1';
select tests.authenticate_as(:'teacher');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4', jsonb_build_array(jsonb_build_object('student_id', :'s1', 'amount_cents', 1))),
  'P0001', null, 'nothing is recorded for a withdrawn learner');
select is((select total_cents from fundraiser_totals()), 7000::bigint, 'but what they brought still counts');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select count(*)::int from fundraisers), 0, 'their parent no longer sees the fundraiser');
select is((select count(*)::int from fundraiser_totals()), 0, 'or the total');
select tests.clear_authentication();

-- An archived class
update classes set archived_at = now() where id = :'c4';
select tests.authenticate_as(:'teacher');
select throws_ok(format('select save_fundraiser_amounts(%L, %L, %L)', :'f', :'c4', '[]'), 'P0001', 'This class is archived. Its amounts can''t be changed.', 'an archived class''s amounts stay as they are');
select tests.clear_authentication();
insert into classes (school_id, name, archived_at) values (:'sa', 'Old', now());
select tests.authenticate_as(:'admin_a');
select is((select array_agg(class_name) from fundraiser_class_totals(:'f')), array['4A', '5A'], 'an archived class is listed only with the money it brought');

-- Removing it
delete from fundraisers where id = :'f';
select is((select count(*)::int from fundraiser_amounts), 0, 'removing a fundraiser removes its amounts');
select is((select count(*)::int from audit_log where action = 'fundraiser.removed'), 1, 'and the audit log keeps a record');
select tests.clear_authentication();

select * from finish();
rollback;
