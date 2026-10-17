-- class_homeroom_name: parents learn only the homeroom teacher's name of their own child's class.
begin;
select plan(5);

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_other \gset
select tests.create_user('admin', :'sb') as admin_b \gset
update profiles set full_name = 'Mrs Homeroom' where id = :'teacher_a';
insert into classes (school_id, name, academic_year, homeroom_teacher_id)
  values (:'sa', 'A1', '2026-2027', :'teacher_a') returning id as class_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Kid', 'One', 'A-1', :'class_a') returning id as s_a \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s_a');

select tests.authenticate_as(:'parent_a');
select is(public.class_homeroom_name(:'class_a'), 'Mrs Homeroom', 'guardian sees the homeroom teacher name');
select is((select count(*)::int from profiles where id = :'teacher_a'), 0, 'guardian still cannot read the teacher profile row');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_other');
select is(public.class_homeroom_name(:'class_a'), null, 'unrelated parent gets null');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select is(public.class_homeroom_name(:'class_a'), 'Mrs Homeroom', 'staff of the school see it');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is(public.class_homeroom_name(:'class_a'), null, 'other school gets null');
select tests.clear_authentication();

select * from finish();
rollback;
