-- Each school's yearly fees: who sets them, what is charged, and to whom.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('parent', :'sa') as mom \gset
insert into classes (school_id, name, grade) values (:'sa', '4A', 4) returning id as c4 \gset
insert into classes (school_id, name, grade) values (:'sa', '5A', 5) returning id as c5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as s4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sa', 'Sipho', 'M', 'A-2', :'c5') returning id as s5 \gset
insert into students (school_id, first_name, last_name, admission_number) values (:'sa', 'New', 'M', 'A-3') returning id as s_none \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status) values (:'sa', 'Gone', 'M', 'A-4', :'c4', 'withdrawn');
insert into guardianships (parent_id, student_id) values (:'mom', :'s4'), (:'mom', :'s5');
-- Next year, so none of its payments have passed whenever this runs.
select extract(year from now())::int + 1 as y \gset

-- Setting it up
select tests.authenticate_as(:'admin_a');
insert into fee_structures (school_id, year, due_dates, created_by)
  values (:'sa', :y, array[make_date(:y, 1, 31), make_date(:y, 2, 28), make_date(:y, 3, 31)], :'admin_a') returning id as st \gset
select throws_ok(format('insert into fee_structures (school_id, year, due_dates, created_by) values (%L, 2050, array[date ''2051-01-31''], %L)', :'sa', :'admin_a'), '23514', null, 'due dates are in the year');
select throws_ok(format('insert into fee_structures (school_id, year, due_dates, created_by) values (%L, 2050, ''{}'', %L)', :'sa', :'admin_a'), '23514', null, 'and there is at least one');
insert into fee_structure_items (school_id, structure_id, description, grade, amount_cents, in_parts, created_by)
  values (:'sa', :'st', 'School fees', 4, 100000, true, :'admin_a') returning id as i4 \gset
insert into fee_structure_items (school_id, structure_id, description, grade, amount_cents, in_parts, created_by)
  values (:'sa', :'st', 'School fees', 5, 90000, true, :'admin_a') returning id as i5 \gset
insert into fee_structure_items (school_id, structure_id, description, grade, amount_cents, in_parts, created_by)
  values (:'sa', :'st', 'Registration', null, 5000, false, :'admin_a') returning id as ir \gset
select results_eq(format('select item_id, to_charge, each_cents, charged from fee_structure_summary(%L) order by each_cents', :'st'),
  format('values (%L::uuid, 3, 5000::bigint, 0), (%L, 1, 90000, 0), (%L, 1, 100000, 0)', :'ir', :'i5', :'i4'), 'the office sees who each fee goes to before charging');
select tests.clear_authentication();

-- Whose it is
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from fee_structures) + (select count(*)::int from fee_structure_items) + (select count(*)::int from fee_structure_summary(:'st')), 0, 'another school sees none of it');
select throws_ok(format('select charge_fee_structure(%L, gen_random_uuid(), 0)', :'st'), '42501', null, 'and cannot charge it');
select throws_ok(format('insert into fee_structures (school_id, year, due_dates, created_by) values (%L, 2050, array[date ''2050-01-31''], %L)', :'sa', :'admin_b'), '42501', null, 'or set one for this school');
select throws_ok(format('insert into fee_structure_items (school_id, structure_id, description, amount_cents, in_parts, created_by) values (%L, %L, ''x'', 500, true, %L)', :'sb', :'st', :'admin_b'), '23503', null, 'or add to this one');
update fee_structures set due_dates = array[make_date(:y, 6, 1)];
delete from fee_structure_items;
select tests.clear_authentication();
select is((select cardinality(due_dates) from fee_structures) + (select count(*)::int from fee_structure_items), 6, 'or change anything');
select tests.authenticate_as(:'teacher');
select is((select count(*)::int from fee_structures) + (select count(*)::int from fee_structure_items) + (select count(*)::int from fee_structure_summary(:'st')), 0, 'a teacher sees none of it');
select throws_ok(format('select charge_fee_structure(%L, gen_random_uuid(), 0)', :'st'), '42501', null, 'and charges nobody');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select count(*)::int from fee_structures) + (select count(*)::int from fee_structure_items), 0, 'nor does a parent');
select throws_ok(format('select charge_fee_structure(%L, gen_random_uuid(), 0)', :'st'), '42501', null, 'who charges nobody either');
select throws_ok(format('select * from fee_structure_due(%L)', :'st'), '42501', null, 'the list behind it is closed');
select tests.clear_authentication();

-- Charging
select gen_random_uuid() as run \gset
select tests.authenticate_as(:'admin_a');
select throws_ok(format('select charge_fee_structure(%L, gen_random_uuid(), 200000)', :'st'), 'P0001', 'The total has changed. Check the new one, then charge again.', 'not if the total is no longer what the office confirmed');
select is((select count(*)::int from fee_batches), 0, 'and then nobody is charged');
select is(charge_fee_structure(:'st', :'run', 205000), 3, 'every active learner is charged');
select throws_ok(format('select charge_fee_structure(%L, gen_random_uuid(), 0)', :'st'), 'P0001', 'There is nobody left to charge.', 'once');
select results_eq(format('select description, amount_cents, due_date from fee_entries where student_id = %L order by due_date, amount_cents', :'s4'),
  format($$values ('Registration'::text, 5000, make_date(%1$s, 1, 31)), ('School fees (1 of 3)', 33334, make_date(%1$s, 1, 31)),
    ('School fees (2 of 3)', 33333, make_date(%1$s, 2, 28)), ('School fees (3 of 3)', 33333, make_date(%1$s, 3, 31))$$, :y),
  'the year is split over the due dates to the cent, and a once-off fee is due on the first');
select is((select sum(amount_cents)::int from fee_entries where student_id = :'s_none'), 5000, 'a learner without a class gets only what the whole school pays');
update fee_structures set due_dates = array[make_date(:y, 6, 1)];
delete from fee_structure_items;
select is((select cardinality(due_dates) from fee_structures) + (select count(*)::int from fee_structure_items), 6, 'what has been charged stays as it is');
select tests.clear_authentication();
select results_eq(format('select first_names from fee_alert_recipients(%L)', :'run'), $$values (array['Lerato', 'Sipho'])$$, 'a parent gets one email for all of it');

-- Later in the year
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sa', 'Joins', 'Late', 'A-5', :'c4') returning id as late \gset
update students set class_id = :'c5' where id = :'s4';
delete from fee_entries where student_id = :'s5' and description = 'Registration';
select tests.authenticate_as(:'admin_a');
select is(charge_fee_structure(:'st', gen_random_uuid(), 105000), 1, 'only the learner who joined is charged: not one who changed grade, or whose fee was removed');
select is((select count(*)::int from fee_entries where student_id = :'late'), 4, 'with all their fees');
delete from fee_batches where item_id = :'i5';
delete from fee_structure_items where id = :'i5';
select is((select count(*)::int from fee_structure_items where id = :'i5'), 0, 'a fee can be changed once its charge is removed');
select tests.clear_authentication();
select is((select count(*)::int from audit_log where school_id = :'sa' and action in ('fee_structure.added', 'fee_structure_item.added', 'fee_structure_item.removed', 'fee_batch.added')), 10, 'all of it is in the audit log');

-- Payments that have passed (without the rule that keeps dates in the year, so this passes in any month)
delete from fee_batches;
alter table fee_structures drop constraint fee_structures_due_dates;
select (now() at time zone 'Africa/Johannesburg')::date as today \gset
update fee_structures set due_dates = array[:'today'::date - 1, :'today'::date + 30];
select tests.authenticate_as(:'admin_a');
select sum(to_charge * each_cents) as total from fee_structure_summary(:'st') \gset
select charge_fee_structure(:'st', gen_random_uuid(), :total);
select results_eq(format('select description, amount_cents, due_date from fee_entries where student_id = %L order by amount_cents', :'late'),
  format($$values ('Registration'::text, 5000, %1$L::date), ('School fees (2 of 2)', 50000, %1$L::date + 30)$$, :'today'),
  'are left out, and a once-off fee is due today');
select tests.clear_authentication();

-- One due date that has passed
delete from fee_batches;
update fee_structures set due_dates = array[:'today'::date - 1];
select tests.authenticate_as(:'admin_a');
select sum(to_charge * each_cents) as total from fee_structure_summary(:'st') \gset
select charge_fee_structure(:'st', gen_random_uuid(), :total);
select results_eq(format('select description, amount_cents, due_date from fee_entries where student_id = %L order by amount_cents', :'late'),
  format($$values ('Registration'::text, 5000, %1$L::date), ('School fees', 100000, %1$L::date)$$, :'today'),
  'is one payment, so a learner who joins later still owes it in full, today');
select tests.clear_authentication();

select * from finish();
rollback;
