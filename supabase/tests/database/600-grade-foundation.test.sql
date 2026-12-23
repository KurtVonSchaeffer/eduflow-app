-- Grade R–12 foundation: reference data, sync triggers, helpers, seed invariants.
begin;
select plan(40);

select is((select count(*)::int from public.phases), 4, 'four CAPS phases');
select is((select min_ordinal || '-' || max_ordinal from public.phases where code = 'foundation'), '0-3', 'Foundation R-3');
select is((select min_ordinal || '-' || max_ordinal from public.phases where code = 'intermediate'), '4-6', 'Intermediate 4-6');
select is((select min_ordinal || '-' || max_ordinal from public.phases where code = 'senior'), '7-9', 'Senior 7-9');
select is((select min_ordinal || '-' || max_ordinal from public.phases where code = 'fet'), '10-12', 'FET 10-12');

select tests.create_school('Foundation High', 'FHS') as sa \gset
select tests.create_school('Other School', 'OTH') as sb \gset

select is((select count(*)::int from public.grades where school_id = :'sa'), 13, 'new school gets 13 grades');
select is((select count(*)::int from public.academic_years where school_id = :'sa' and is_current), 1, 'new school has one current year');
select ok((select count(*) from public.grade_subjects where school_id = :'sa') > 0, 'new school gets CAPS grade_subjects');

select throws_ok(
  format($$insert into public.grades (school_id, ordinal, code, label, phase_id) values (%L, 5, '5', 'Grade 5', public.caps_phase_for_ordinal(5::smallint))$$, :'sa'),
  '23505', null, 'grades unique per school and ordinal');
select throws_ok(
  format($$insert into public.grades (school_id, ordinal, code, label, phase_id) values (%L, 13, '13', 'Grade 13', public.caps_phase_for_ordinal(0::smallint))$$, :'sa'),
  '23514', null, 'ordinal outside 0-12 rejected');
select throws_ok(
  format($$insert into public.grades (school_id, ordinal, code, label, phase_id) values (%L, 4, '5', 'Grade 4', public.caps_phase_for_ordinal(4::smallint))$$, :'sa'),
  '23514', null, 'grade code must match ordinal');

select throws_ok(
  format($$insert into public.academic_years (school_id, label, starts_on, ends_on, is_current)
          values (%L, '2027-2028', '2027-01-01', '2027-12-31', true)$$, :'sa'),
  '23505', null, 'two current academic years rejected');

select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('teacher', :'sa') as teacher_b \gset
select tests.create_user('teacher', :'sb') as teacher_other \gset
select tests.create_user('parent', :'sa') as parent_a \gset

insert into public.classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade RA', '2026-2027', 0, :'teacher_a') returning id as c_r \gset
select is(
  (select g.ordinal from public.classes c join public.grades g on g.id = c.grade_id where c.id = :'c_r'),
  0::smallint, 'class grade 0 sets grade_id to Grade R');
select is(
  (select y.label from public.classes c join public.academic_years y on y.id = c.academic_year_id where c.id = :'c_r'),
  '2026-2027', 'class academic_year label creates the year');

update public.classes set grade = 1 where id = :'c_r';
select is(
  (select g.ordinal from public.classes c join public.grades g on g.id = c.grade_id where c.id = :'c_r'),
  1::smallint, 'changing classes.grade updates grade_id');
update public.classes set grade = 0 where id = :'c_r';

insert into public.classes (school_id, name, academic_year, grade)
  values (:'sa', 'Grade 5A', '2026-2027', 5) returning id as c5 \gset
insert into public.classes (school_id, name, academic_year, grade)
  values (:'sa', 'Grade 6A', '2027-2028', 6) returning id as c6 \gset
insert into public.classes (school_id, name, academic_year, grade)
  values (:'sb', 'Grade 5B', '2026-2027', 5) returning id as c5b \gset

select throws_ok(
  format($$update public.classes set grade_id = (select id from public.grades where school_id = %L and ordinal = 5) where id = %L$$, :'sb', :'c5'),
  '23503', null, 'class cannot point at another school''s grade');
select throws_ok(
  format($$update public.classes set academic_year_id = (select id from public.academic_years where school_id = %L limit 1) where id = %L$$, :'sb', :'c5'),
  '23503', null, 'class cannot point at another school''s year');

insert into public.students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'Mokoena', 'FHS-1', :'c_r') returning id as s1 \gset
select is((select count(*)::int from public.student_enrolments where student_id = :'s1' and status = 'enrolled'), 1,
  'student insert creates an open enrolment');

update public.students set class_id = :'c5' where id = :'s1';
select is((select status::text from public.student_enrolments where student_id = :'s1' and class_id = :'c_r'),
  'transferred', 'moving class within a year closes the old enrolment as transferred');
select is((select class_id from public.student_enrolments where student_id = :'s1' and status = 'enrolled'),
  :'c5'::uuid, 'moving class opens an enrolment on the new class');

update public.students set class_id = :'c6' where id = :'s1';
select is((select status::text from public.student_enrolments where student_id = :'s1' and class_id = :'c5'),
  'promoted', 'moving to a later year closes the old enrolment as promoted');

update public.students set status = 'withdrawn' where id = :'s1';
select is((select status::text from public.student_enrolments where student_id = :'s1' and class_id = :'c6'),
  'withdrawn', 'withdrawal closes the open enrolment as withdrawn');

insert into public.class_teachers (class_id, teacher_id) values (:'c5', :'teacher_a');
select is((select count(*)::int from public.teaching_assignments where class_id = :'c5' and teacher_id = :'teacher_a' and subject_id is null),
  1, 'class_teachers insert mirrors a teaching assignment');
delete from public.class_teachers where class_id = :'c5' and teacher_id = :'teacher_a';
select is((select count(*)::int from public.teaching_assignments where class_id = :'c5' and teacher_id = :'teacher_a' and subject_id is null and not is_homeroom),
  0, 'class_teachers delete removes the mirrored assignment');

select is((select count(*)::int from public.teaching_assignments where class_id = :'c_r' and is_homeroom),
  1, 'homeroom teacher is a homeroom assignment');
update public.classes set homeroom_teacher_id = :'teacher_b' where id = :'c_r';
select is((select teacher_id from public.teaching_assignments where class_id = :'c_r' and is_homeroom),
  :'teacher_b'::uuid, 'changing homeroom updates the homeroom assignment');

insert into public.grade_heads (school_id, profile_id, grade) values (:'sa', :'teacher_a', 5);
select is((select count(*)::int from public.grade_head_assignments a
            join public.grades g on g.id = a.grade_id
           where a.profile_id = :'teacher_a' and g.ordinal = 5),
  1, 'grade_heads insert mirrors a current-year assignment');
delete from public.grade_heads where profile_id = :'teacher_a' and grade = 5;
select is((select count(*)::int from public.grade_head_assignments a
            join public.grades g on g.id = a.grade_id
           where a.profile_id = :'teacher_a' and g.ordinal = 5),
  0, 'grade_heads delete removes the current-year assignment');

select throws_ok(
  format($$insert into public.hod_assignments (school_id, profile_id, academic_year_id)
          values (%L, %L, public.current_academic_year(%L))$$, :'sa', :'teacher_a', :'sa'),
  '23514', null, 'HOD assignment requires a subject or a phase');
select throws_ok(
  format($$insert into public.hod_assignments (school_id, profile_id, subject_id, phase_id, academic_year_id)
          values (%L, %L, (select id from public.subjects where school_id is null and code = 'MATH' and phase_id = public.caps_phase_for_ordinal(5::smallint)),
                  public.caps_phase_for_ordinal(5::smallint), public.current_academic_year(%L))$$, :'sa', :'teacher_a', :'sa'),
  '23514', null, 'HOD assignment cannot set both subject and phase');

-- Helpers honour the current year: last year's teacher loses access after the year moves.
insert into public.class_teachers (class_id, teacher_id) values (:'c5', :'teacher_a');
select tests.authenticate_as(:'teacher_a');
select ok(public.can_view_class(:'c5'), 'teacher can view a current-year class they teach');
select tests.clear_authentication();

update public.academic_years set is_current = false where school_id = :'sa' and is_current;
update public.academic_years set is_current = true where school_id = :'sa' and label = '2027-2028';

select tests.authenticate_as(:'teacher_a');
select ok(not public.can_view_class(:'c5'), 'after the current year moves, last year''s teacher loses can_view_class');
select tests.clear_authentication();

-- Seed tenants (present after db reset). Skip counts if seed was not applied.
select is((select count(*)::int from public.classes where school_id = '00000000-0000-4000-8000-000000000010'), 3,
  'SJA seed still has 3 classes');
select is((select count(*)::int from public.student_enrolments e
            join public.students s on s.id = e.student_id
           where e.school_id = '00000000-0000-4000-8000-000000000010' and e.status = 'enrolled' and s.status = 'active'),
  20, 'SJA seed has 20 open enrolments');
select is((select count(*)::int from public.teaching_assignments
           where school_id = '00000000-0000-4000-8000-000000000010' and subject_id is null),
  2, 'SJA seed has 2 subject-null teaching assignments');
select is((select count(*)::int from public.grade_head_assignments
           where school_id = '00000000-0000-4000-8000-000000000010'),
  1, 'SJA seed has 1 grade-head assignment');
select is((select count(*)::int from public.grades where school_id = '00000000-0000-4000-8000-000000000010' and is_active),
  13, 'SJA has Grade R-12 active');
select is((select count(*)::int from public.schools where slug = 'riverside-primary'), 1, 'second seed school exists');
select is((select count(*)::int from public.classes where school_id = '00000000-0000-4000-8000-000000000100'), 3,
  'Riverside seed has 3 classes across phases');

select tests.authenticate_as(:'teacher_other');
select is((select count(*)::int from public.teacher_class_ids() t where t = :'c5'), 0,
  'a teacher at another school does not see this school''s class ids');
select tests.clear_authentication();

select * from finish();
rollback;
