-- Bulk learner CSV import (feature 1): classes.grade and import_students(payload).
begin;
select plan(31);

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('admin', :'sa', 'deactivated') as admin_off \gset

insert into classes (school_id, name, academic_year, grade)
  values (:'sa', 'Grade 5A', '2026-2027', 5) returning id as c5a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Amara', 'Adeyemi', 'A-001', :'c5a') returning id as s_existing \gset

-- ---------------------------------------------------------------------------
-- classes.grade
-- ---------------------------------------------------------------------------
select has_column('public', 'classes', 'grade', 'classes.grade exists');
select col_is_null('public', 'classes', 'grade', 'classes.grade is optional');
select throws_ok(
  format($$insert into classes (school_id, name, grade) values (%L, 'Too high', 13)$$, :'sa'),
  '23514', null, 'grade above 12 is rejected');
select lives_ok(
  format($$insert into classes (school_id, name, grade) values (%L, 'Reception', 0)$$, :'sa'),
  'grade 0 (Grade R) is allowed');

-- ---------------------------------------------------------------------------
-- Function shape and grants
-- ---------------------------------------------------------------------------
select is(
  (select p.prosecdef and exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
   from pg_proc p where p.oid = 'public.import_students(jsonb)'::regprocedure),
  true, 'import_students is security definer with a pinned search_path');
select ok(not has_function_privilege('anon', 'public.import_students(jsonb)', 'execute'), 'anon cannot execute import_students');
select ok(has_function_privilege('authenticated', 'public.import_students(jsonb)', 'execute'), 'authenticated can execute import_students');

-- ---------------------------------------------------------------------------
-- Who may import
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select throws_ok(
  $$ select public.import_students('[{"admission_number":"T-1","first_name":"T","last_name":"T"}]') $$,
  '42501', null, 'teacher cannot import');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select throws_ok(
  $$ select public.import_students('[{"admission_number":"P-1","first_name":"P","last_name":"P"}]') $$,
  '42501', null, 'parent cannot import');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_off');
select throws_ok(
  $$ select public.import_students('[{"admission_number":"D-1","first_name":"D","last_name":"D"}]') $$,
  '42501', null, 'deactivated admin cannot import');
select tests.clear_authentication();

select is((select count(*)::int from students where admission_number in ('T-1', 'P-1', 'D-1')), 0,
  'refused imports wrote nothing');

-- ---------------------------------------------------------------------------
-- Admin import: one existing learner, two new, one new class with a grade
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select is(
  public.import_students($$[
    {"admission_number":"a-001","first_name":"Amara","last_name":"Adeyemi-Smith","date_of_birth":"","class_name":"grade 5a","grade":null},
    {"admission_number":"A-100","first_name":"Lerato","last_name":"Mokoena","date_of_birth":"2016-03-14","class_name":"Grade 4C","grade":4},
    {"admission_number":"A-101","first_name":"Sipho","last_name":"Dlamini","date_of_birth":"","class_name":"Grade 4C","grade":"4"}
  ]$$::jsonb),
  '{"created":2,"updated":1,"unchanged":0,"classes_created":1}'::jsonb,
  'admin import returns the counts');
select tests.clear_authentication();

select is((select last_name from students where id = :'s_existing'), 'Adeyemi-Smith',
  'existing learner matched by admission number (case-insensitive) and updated');
select is((select class_id from students where id = :'s_existing'), :'c5a'::uuid,
  'existing class matched by name, case-insensitive');
select is((select count(*)::int from students where school_id = :'sa' and admission_number = 'A-001'), 1,
  'no duplicate learner created');
select is((select grade::int from classes where school_id = :'sa' and name = 'Grade 4C'), 4,
  'missing class is created with the row grade');
select is((select academic_year from classes where school_id = :'sa' and name = 'Grade 4C'), '2026-2027',
  'new class uses the school''s latest academic year');
select is(
  (select count(*)::int from students s join classes c on c.id = s.class_id
   where s.admission_number in ('A-100', 'A-101') and c.name = 'Grade 4C' and s.status = 'active'),
  2, 'new learners are active and placed in the new class');
select is((select date_of_birth from students where admission_number = 'A-100'), '2016-03-14'::date,
  'date of birth is stored');
select is(
  (select details from audit_log where school_id = :'sa' and action = 'students.imported'),
  '{"created":2,"updated":1,"unchanged":0,"classes_created":1,"rows":3}'::jsonb,
  'one students.imported audit row with the counts');

-- ---------------------------------------------------------------------------
-- Re-import: unchanged rows, blanks keep current values, withdrawn stays withdrawn
-- ---------------------------------------------------------------------------
update students set status = 'withdrawn' where admission_number = 'A-101';

select tests.authenticate_as(:'admin_a');
select is(
  public.import_students($$[
    {"admission_number":"A-100","first_name":"Lerato","last_name":"Mokoena","date_of_birth":"2016-03-14","class_name":"Grade 4C","grade":4},
    {"admission_number":"A-101","first_name":"Sipho","last_name":"Dlamini-Zulu","date_of_birth":"","class_name":"","grade":null}
  ]$$::jsonb),
  '{"created":0,"updated":1,"unchanged":1,"classes_created":0}'::jsonb,
  're-import counts unchanged and updated rows');
select tests.clear_authentication();

select is((select status::text from students where admission_number = 'A-101'), 'withdrawn',
  'withdrawn learner stays withdrawn');
select is((select last_name from students where admission_number = 'A-101'), 'Dlamini-Zulu',
  'withdrawn learner is still updated');
select is((select c.name from students s join classes c on c.id = s.class_id where s.admission_number = 'A-101'), 'Grade 4C',
  'blank class keeps the current class');

-- ---------------------------------------------------------------------------
-- All or nothing
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select throws_ok(
  $$ select public.import_students('[
    {"admission_number":"A-200","first_name":"Good","last_name":"Row","class_name":"Grade 7A","grade":7},
    {"admission_number":"A-201","first_name":"","last_name":"Bad"}
  ]') $$,
  '22023', null, 'a bad row fails the whole import');
select throws_ok(
  $$ select public.import_students('[
    {"admission_number":"A-300","first_name":"One","last_name":"Row"},
    {"admission_number":"a-300","first_name":"Two","last_name":"Row"}
  ]') $$,
  '22023', null, 'duplicate admission numbers in one file are rejected');
select tests.clear_authentication();

select is((select count(*)::int from students where admission_number in ('A-200', 'A-201', 'A-300')), 0,
  'failed imports added no learners');
select is((select count(*)::int from classes where name = 'Grade 7A'), 0, 'failed import created no class');
select is((select count(*)::int from audit_log where action = 'students.imported' and school_id = :'sa'), 2,
  'failed imports wrote no audit row');

-- ---------------------------------------------------------------------------
-- Another school's admin only ever writes to their own school
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_b');
select lives_ok(
  $$ select public.import_students('[{"admission_number":"A-001","first_name":"Other","last_name":"School","class_name":"Grade 5A","grade":5}]') $$,
  'another school''s admin imports into their own school');
select tests.clear_authentication();

select results_eq(
  format($$select first_name, last_name, class_id from students where school_id = %L and admission_number = 'A-001'$$, :'sa'),
  format($$values ('Amara'::text, 'Adeyemi-Smith'::text, %L::uuid)$$, :'c5a'),
  'other school admin cannot change this school''s learners or classes');

select * from finish();
rollback;
