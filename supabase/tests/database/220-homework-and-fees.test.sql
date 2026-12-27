-- Homework and school fees: who can set, charge, see and remove, within one school only.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('teacher', :'sa') as teacher_other \gset
select tests.create_user('teacher', :'sa') as head \gset
select tests.create_user('parent', :'sa') as parent \gset
select tests.create_user('parent', :'sa') as parent_other \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher') returning id as c4 \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '5A', '2026-2027', 5, :'teacher_other') returning id as c5 \gset
insert into grade_heads (school_id, profile_id, grade) values (:'sa', :'head', 4);
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'Four', 'A-1', :'c4') returning id as s4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'Five', 'A-2', :'c5') returning id as s5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Gone', 'Left', 'A-3', :'c4', 'withdrawn') returning id as s_gone \gset
insert into students (school_id, first_name, last_name, admission_number)
  values (:'sb', 'Beta', 'Learner', 'B-1') returning id as s_beta \gset
insert into guardianships (parent_id, student_id) values (:'parent', :'s4'), (:'parent_other', :'s5');

-- ---------------------------------------------------------------------------
-- Homework
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher');
select lives_ok(format($$insert into homework (school_id, class_id, title, due_date, created_by)
  values (%L, %L, 'Maths p.12', '2027-01-20', %L)$$, :'sa', :'c4', :'teacher'), 'a class teacher sets homework');
select throws_ok(format($$insert into homework (school_id, class_id, title, due_date, created_by)
  values (%L, %L, 'x', '2027-01-20', %L)$$, :'sa', :'c5', :'teacher'), '42501', null, 'not for another class');
select throws_ok(format($$insert into homework (school_id, class_id, title, due_date, created_by)
  values (%L, %L, 'x', '2027-01-20', %L)$$, :'sa', :'c4', :'head'), '42501', null, 'not in someone else''s name');
select throws_ok(format($$insert into homework (school_id, class_id, title, due_date, created_by)
  values (%L, %L, '  ', '2027-01-20', %L)$$, :'sa', :'c4', :'teacher'), '23514', null, 'not without a title');
select tests.clear_authentication();

select tests.authenticate_as(:'head');
select is((select count(*)::int from homework), 0, 'a grade head who does not teach the class does not see it');
select throws_ok(format($$insert into homework (school_id, class_id, title, due_date, created_by)
  values (%L, %L, 'x', '2027-01-20', %L)$$, :'sa', :'c4', :'head'), '42501', null, 'or set it');
select tests.clear_authentication();

select tests.authenticate_as(:'parent');
select is((select count(*)::int from homework), 1, 'a parent sees their child''s homework');
delete from homework;
select throws_ok(format($$insert into homework (school_id, class_id, title, due_date, created_by)
  values (%L, %L, 'x', '2027-01-20', %L)$$, :'sa', :'c4', :'parent'), '42501', null, 'a parent cannot set homework');
select tests.clear_authentication();
select is((select count(*)::int from homework), 1, 'or remove it');

select tests.authenticate_as(:'parent_other');
select is((select count(*)::int from homework), 0, 'a parent of another class does not see it');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_other');
select is((select count(*)::int from homework), 0, 'nor does another class''s teacher');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
delete from homework;
select tests.clear_authentication();
select is((select count(*)::int from homework), 0, 'the class teacher removes it');

-- ---------------------------------------------------------------------------
-- Fees: charging
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a', 'aal1');
select throws_ok($$select public.charge_fees('school', null, null, 'Term 1', 100, '2027-01-15')$$, '42501', null,
  'an admin without their code cannot charge');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select is(public.charge_fees('school', null, null, 'Term 1 fees', 150000, '2027-01-15'), 2, 'the whole school: active learners only');
select is(public.charge_fees('grade', 4::smallint, null, 'Camp', 50000, '2027-02-01'), 1, 'one grade');
select is(public.charge_fees('class', null, :'c5', 'Outing', 20000, '2027-02-01'), 1, 'one class');
select throws_ok($$select public.charge_fees('grade', 9::smallint, null, 'x', 100, '2027-01-15')$$, 'P0001',
  'There are no active learners to charge.', 'an empty group is refused');
select throws_ok($$select public.charge_fees('school', null, null, 'x', -100, '2027-01-15')$$, 'P0001',
  'Enter an amount above zero.', 'a negative charge is refused');
select lives_ok(format($$insert into fee_entries (school_id, student_id, amount_cents, description, entry_date, created_by)
  values (%L, %L, -120000, 'Payment', '2027-01-20', %L)$$, :'sa', :'s4', :'admin_a'), 'an admin records a payment');
select throws_ok(format($$insert into fee_entries (school_id, student_id, amount_cents, description, entry_date, created_by)
  values (%L, %L, -100, 'Payment', '2027-01-20', %L)$$, :'sa', :'s_beta', :'admin_a'), '42501', null, 'not for another school''s learner');
select is((select balance_cents from public.fee_balances() where student_id = :'s4'), 80000::bigint, 'balance = charged less paid');
select is((select count(*)::int from public.fee_balances()), 2, 'every learner who owes is listed');
update schools set fee_payment_details = 'Bank: Test' where id = :'sa';
select tests.clear_authentication();
select ok(exists (select 1 from audit_log where action = 'school.fee_payment_details_changed' and actor_id = :'admin_a'),
  'changing where parents pay is audited');

-- ---------------------------------------------------------------------------
-- Fees: seeing
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'parent');
select is((select sum(amount_cents)::int from fee_entries), 80000, 'a parent sees only their own child''s account');
select is((select count(*)::int from public.fee_balances()), 0, 'and not the school''s list');
select is((select count(*)::int from fee_batches), 0, 'or its batches');
select throws_ok(format($$insert into fee_entries (school_id, student_id, amount_cents, description, entry_date, created_by)
  values (%L, %L, -100, 'Payment', '2027-01-20', %L)$$, :'sa', :'s4', :'parent'), '42501', null, 'a parent cannot record a payment');
select throws_ok($$select public.charge_fees('school', null, null, 'x', 100, '2027-01-15')$$, '42501', null, 'or charge fees');
delete from fee_entries;
select tests.clear_authentication();
select is((select count(*)::int from fee_entries), 5, 'or remove anything');

select tests.authenticate_as(:'teacher');
select is((select count(*)::int from fee_entries), 0, 'teachers see no fees');
select is((select count(*)::int from public.fee_balances()), 0, 'or balances');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from fee_entries), 0, 'another school''s admin sees no fees');
select is((select count(*)::int from public.fee_balances()), 0, 'or balances');
delete from fee_batches;
select tests.clear_authentication();
select is((select count(*)::int from fee_batches), 3, 'and cannot remove a charge');

-- ---------------------------------------------------------------------------
-- Fees: undoing
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
delete from fee_batches where description = 'Term 1 fees';
delete from fee_entries where description = 'Payment';
select tests.clear_authentication();
select is((select count(*)::int from fee_entries), 2, 'removing a batch removes its lines');
select is((select count(*)::int from audit_log where action = 'fee_batch.removed'), 1, 'a batch removal is audited once');
select ok((select details->'student_ids' @> pg_catalog.jsonb_build_array(:'s4', :'s5') from audit_log where action = 'fee_batch.removed'),
  'with every learner it had charged');
select is((select count(*)::int from audit_log where action = 'fee_entry.removed'), 1, 'and a single line on its own');

select * from finish();
rollback;
