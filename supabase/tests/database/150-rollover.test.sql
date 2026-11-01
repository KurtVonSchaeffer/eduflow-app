-- Year-end rollover (school gaps, feature 5): classes.archived_at, archive guards and rollover_year(payload).
begin;
select plan(34);

select vault.create_secret('test-pepper-' || gen_random_uuid()::text, 'link_code_pepper')
where not exists (select 1 from vault.secrets where name = 'link_code_pepper');

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5A', '2026-2027', 5, :'teacher_a') returning id as c5a \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sa', 'Grade 5B', '2026-2027', 5) returning id as c5b \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sa', 'Grade 12A', '2026-2027', 12) returning id as c12a \gset
insert into class_teachers (class_id, teacher_id) values (:'c5a', :'teacher_a');

insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Amara', 'Adeyemi', 'A-001', :'c5a') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Ben', 'Brown', 'A-002', :'c5a') returning id as s2 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Chidi', 'Chukwu', 'A-003', :'c5b') returning id as s3 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Dana', 'Diaz', 'A-004', :'c5a', 'withdrawn') returning id as s_gone \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Eli', 'Evans', 'A-012', :'c12a') returning id as s12 \gset

insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s1', :'teacher_a', 'positive', 'low', 'Helped a classmate', 'Kind.', now(), 'submitted')
  returning id as inc1 \gset
insert into announcements (school_id, title, body, audience, class_id)
  values (:'sa', '5A note', '5A only.', 'class', :'c5a') returning id as ann5a \gset

select tests.authenticate_as(:'admin_a');
select public.generate_link_code(:'s12') as code12 \gset
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Shape and grants
-- ---------------------------------------------------------------------------
select has_column('public', 'classes', 'archived_at', 'classes.archived_at exists');
select col_is_null('public', 'classes', 'archived_at', 'classes.archived_at is optional');
select is(
  (select p.prosecdef and exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
   from pg_proc p where p.oid = 'public.rollover_year(jsonb)'::regprocedure),
  true, 'rollover_year is security definer with a pinned search_path');
select ok(not has_function_privilege('anon', 'public.rollover_year(jsonb)', 'execute'), 'anon cannot execute rollover_year');
select ok(has_function_privilege('authenticated', 'public.rollover_year(jsonb)', 'execute'), 'authenticated can execute rollover_year');

-- ---------------------------------------------------------------------------
-- Who may roll over
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2027-2028","classes":[{"class_id":"%s","leaving":true}]}') $$, :'c5a'),
  '42501', null, 'teacher cannot roll over');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2027-2028","classes":[{"class_id":"%s","leaving":true}]}') $$, :'c5a'),
  '42501', null, 'parent cannot roll over');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2027-2028","classes":[{"class_id":"%s","leaving":true}]}') $$, :'c5a'),
  '22023', null, 'another school''s admin cannot roll over this school''s classes');
select tests.clear_authentication();

select is((select count(*)::int from classes where school_id = :'sa' and archived_at is not null), 0,
  'refused rollovers archived nothing');
select is((select count(*)::int from students where school_id = :'sa' and status = 'withdrawn'), 1,
  'refused rollovers withdrew nobody');

-- ---------------------------------------------------------------------------
-- Validation
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2027-2029","classes":[{"class_id":"%s","leaving":true}]}') $$, :'c5a'),
  '22023', null, 'non-consecutive years are rejected');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2027/28","classes":[{"class_id":"%s","leaving":true}]}') $$, :'c5a'),
  '22023', null, 'a badly formatted year is rejected');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2026-2027","classes":[{"class_id":"%s","leaving":true}]}') $$, :'c5a'),
  '22023', null, 'a class cannot roll into its own year');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2027-2028","classes":[{"class_id":"%s","leaving":true},{"class_id":"%s","leaving":true}]}') $$, :'c5a', :'c5a'),
  '22023', null, 'a class listed twice is rejected');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2027-2028","classes":[{"class_id":"%s","move_to":{"name":"Grade 6A","grade":6}},{"class_id":"%s","move_to":{"name":"grade 6a","grade":7}}]}') $$, :'c5a', :'c5b'),
  '22023', null, 'classes merging into one new class must agree on its grade');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2027-2028","classes":[{"class_id":"%s"}]}') $$, :'c5a'),
  '22023', null, 'a class without a target is rejected');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Admin rollover: 5A and 5B merge into a new Grade 6A, Grade 12A leaves
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select is(
  public.rollover_year(format($${"academic_year":"2027-2028","classes":[
    {"class_id":"%s","move_to":{"name":"Grade 6A","grade":6}},
    {"class_id":"%s","move_to":{"name":"grade 6a","grade":6}},
    {"class_id":"%s","leaving":true}
  ]}$$, :'c5a', :'c5b', :'c12a')::jsonb),
  '{"academic_year":"2027-2028","classes_created":1,"learners_moved":3,"learners_withdrawn":1,"classes_archived":3}'::jsonb,
  'admin rollover returns the counts');
select tests.clear_authentication();

select id as c6a from classes where school_id = :'sa' and academic_year = '2027-2028' \gset
select is((select name || ' / ' || grade from classes where id = :'c6a'), 'Grade 6A / 6',
  'the new class is created once, with the first spelling and the grade');
select is((select count(*)::int from students where class_id = :'c6a' and status = 'active'), 3,
  'active learners of both old classes moved to the new class');
select is((select class_id from students where id = :'s_gone'), :'c5a'::uuid,
  'an already withdrawn learner stays in the old class');
select is((select count(*)::int from classes where id in (:'c5a', :'c5b', :'c12a') and archived_at is not null), 3,
  'every listed class is archived');
select is((select status::text from students where id = :'s12'), 'withdrawn', 'leaving learners are withdrawn');
select is((select count(*)::int from student_link_codes where student_id = :'s12' and revoked_at is null), 0,
  'leaving learners'' link codes are cancelled');
select is((select class_id from students where id = :'s12'), :'c12a'::uuid, 'leaving learners keep their old class');
select is(
  (select homeroom_teacher_id is null and not exists (select 1 from class_teachers ct where ct.class_id = :'c6a')
   from classes where id = :'c6a'),
  true, 'teachers are not carried over to the new class');
select ok(
  (select i.student_id = :'s1'::uuid from incidents i where i.id = :'inc1')
  and (select a.class_id = :'c5a'::uuid from announcements a where a.id = :'ann5a'),
  'history still points at the learner and the old class');
select is(
  (select details from audit_log where school_id = :'sa' and action = 'classes.rolled_over'),
  '{"academic_year":"2027-2028","classes_created":1,"learners_moved":3,"learners_withdrawn":1,"classes_archived":3}'::jsonb,
  'one classes.rolled_over audit row with the counts');

-- ---------------------------------------------------------------------------
-- Archived classes are frozen
-- ---------------------------------------------------------------------------
select throws_ok(
  format($$ update students set class_id = %L where id = %L $$, :'c5a', :'s1'),
  'P0001', null, 'an archived class cannot receive learners');
select throws_ok(
  format($$ insert into students (school_id, first_name, last_name, admission_number, class_id) values (%L, 'New', 'Learner', 'A-999', %L) $$, :'sa', :'c5b'),
  'P0001', null, 'a new learner cannot be placed in an archived class');
select throws_ok(
  format($$ update classes set name = 'Renamed' where id = %L $$, :'c5a'),
  'P0001', null, 'an archived class cannot be edited');
select throws_ok(
  format($$ insert into class_teachers (class_id, teacher_id) values (%L, %L) $$, :'c5b', :'teacher_a'),
  'P0001', null, 'an archived class cannot get teachers');

select tests.authenticate_as(:'admin_a');
select throws_ok(
  format($$ select public.rollover_year('{"academic_year":"2028-2029","classes":[{"class_id":"%s","leaving":true}]}') $$, :'c5a'),
  '22023', null, 'an archived class cannot be rolled over again');

-- Un-archiving by an admin is allowed; the restored class can then roll into the existing new class.
update classes set archived_at = null where id = :'c5b';
select is((select archived_at from classes where id = :'c5b'), null, 'an admin can un-archive a class');
select is(
  public.rollover_year(format($${"academic_year":"2027-2028","classes":[
    {"class_id":"%s","move_to":{"name":"Grade 6A","grade":6}}
  ]}$$, :'c5b')::jsonb),
  '{"academic_year":"2027-2028","classes_created":0,"learners_moved":0,"learners_withdrawn":0,"classes_archived":1}'::jsonb,
  'an existing class in the new year is reused, not duplicated');
select tests.clear_authentication();

select * from finish();
rollback;
