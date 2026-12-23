-- Grade R–12 foundation: reference data, sync triggers, helpers, seed invariants.
begin;
select plan(90);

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
insert into public.students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'Khumalo', 'FHS-2', :'c5') returning id as s5 \gset
insert into public.grade_heads (school_id, profile_id, grade) values (:'sa', :'teacher_b', 5);
select id as g5 from public.grades where school_id = :'sa' and ordinal = 5 \gset
select id as g5b from public.grades where school_id = :'sb' and ordinal = 5 \gset

select tests.authenticate_as(:'teacher_a');
select ok(public.can_view_class(:'c5'), 'teacher can view a current-year class they teach');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_b');
select ok(public.is_grade_head(:'g5'), 'grade head is_grade_head for the current-year grade');
select ok(public.can_view_class(:'c5'), 'grade head can view a current-year class in their grade');
select ok(public.can_view_student(:'s5'), 'grade head can view a current-year learner in their grade');
select tests.clear_authentication();

-- Homeroom change drops the old homeroom assignment unless that teacher still teaches a subject.
select tests.create_user('teacher', :'sa') as teacher_c \gset
insert into public.classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 7H', '2026-2027', 7, :'teacher_a') returning id as c7h \gset
insert into public.classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 8H', '2026-2027', 8, :'teacher_a') returning id as c8h \gset
insert into public.teaching_assignments (school_id, teacher_id, class_id, subject_id, academic_year_id, is_homeroom)
select :'sa', :'teacher_a', :'c8h', s.id, c.academic_year_id, false
  from public.classes c
  join public.subjects s on s.school_id is null and s.code = 'MATH' and s.phase_id = public.caps_phase_for_ordinal(8::smallint)
 where c.id = :'c8h';

update public.classes set homeroom_teacher_id = :'teacher_c' where id = :'c7h';
update public.classes set homeroom_teacher_id = :'teacher_c' where id = :'c8h';

select tests.authenticate_as(:'teacher_a');
select ok(not public.can_view_class(:'c7h'), 'old homeroom teacher loses can_view_class when homeroom changes');
select ok(public.can_view_class(:'c8h'), 'old homeroom teacher who still teaches a subject keeps can_view_class');
select tests.clear_authentication();

insert into public.classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 9H', '2026-2027', 9, :'teacher_a') returning id as c9h \gset
update public.classes set homeroom_teacher_id = null where id = :'c9h';
select is(
  (select count(*)::int from public.teaching_assignments
    where class_id = :'c9h' and teacher_id = :'teacher_a'),
  0,
  'clearing the homeroom deletes the old teacher''s homeroom assignment row');

-- HOD and parent paths of can_view_class.
insert into public.hod_assignments (school_id, profile_id, subject_id, academic_year_id)
select :'sa', :'teacher_c', s.id, public.current_academic_year(:'sa')
  from public.subjects s
 where s.school_id is null and s.code = 'MATH' and s.phase_id = public.caps_phase_for_ordinal(5::smallint);
insert into public.guardianships (parent_id, student_id) values (:'parent_a', :'s5');

select tests.authenticate_as(:'teacher_c');
select ok(public.can_view_class(:'c5'), 'HOD can view a class whose grade offers their subject');
select ok(not public.can_view_class(:'c_r'), 'HOD cannot view a class whose grade does not offer their subject');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select ok(public.can_view_class(:'c5'), 'parent can view the class of their linked learner');
select ok(not public.can_view_class(:'c_r'), 'parent cannot view a class their child is not in');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select ok(
  (public.user_scope() -> 'class_ids') @> to_jsonb(:'c5'::text),
  'user_scope includes a class the teacher teaches');
select ok(
  (select count(*) from public.list_school_grades(true)) = 13,
  'list_school_grades returns the school''s active grades');
select throws_ok($$select 1 from public.phases$$, '42501', null, 'authenticated cannot read phases');
select throws_ok($$select 1 from public.grades$$, '42501', null, 'authenticated cannot read grades');
select throws_ok($$select 1 from public.academic_years$$, '42501', null, 'authenticated cannot read academic_years');
select throws_ok($$select 1 from public.subjects$$, '42501', null, 'authenticated cannot read subjects');
select throws_ok($$select 1 from public.grade_subjects$$, '42501', null, 'authenticated cannot read grade_subjects');
select throws_ok($$select 1 from public.student_enrolments$$, '42501', null, 'authenticated cannot read student_enrolments');
select throws_ok($$select 1 from public.teaching_assignments$$, '42501', null, 'authenticated cannot read teaching_assignments');
select throws_ok($$select 1 from public.grade_head_assignments$$, '42501', null, 'authenticated cannot read grade_head_assignments');
select throws_ok($$select 1 from public.hod_assignments$$, '42501', null, 'authenticated cannot read hod_assignments');
select tests.clear_authentication();

set local role anon;
select throws_ok($$select 1 from public.phases$$, '42501', null, 'anon cannot read phases');
select throws_ok($$select 1 from public.grades$$, '42501', null, 'anon cannot read grades');
select throws_ok($$select 1 from public.academic_years$$, '42501', null, 'anon cannot read academic_years');
select throws_ok($$select 1 from public.subjects$$, '42501', null, 'anon cannot read subjects');
select throws_ok($$select 1 from public.grade_subjects$$, '42501', null, 'anon cannot read grade_subjects');
select throws_ok($$select 1 from public.student_enrolments$$, '42501', null, 'anon cannot read student_enrolments');
select throws_ok($$select 1 from public.teaching_assignments$$, '42501', null, 'anon cannot read teaching_assignments');
select throws_ok($$select 1 from public.grade_head_assignments$$, '42501', null, 'anon cannot read grade_head_assignments');
select throws_ok($$select 1 from public.hod_assignments$$, '42501', null, 'anon cannot read hod_assignments');
reset role;

select tests.create_user('teacher', :'sa') as teacher_free \gset
select tests.authenticate_as(:'teacher_free');
select is(public.user_scope() -> 'class_ids', '[]'::jsonb, 'an unassigned teacher gets an empty class scope');
select is(public.user_scope() -> 'grade_ids', '[]'::jsonb, 'an unassigned teacher gets an empty grade scope');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_other');
select ok(
  not ((public.user_scope() -> 'class_ids') @> to_jsonb(:'c5'::text)),
  'user_scope does not include another school''s class');
select ok(
  not ((public.user_scope() -> 'grade_ids') @> to_jsonb(:'g5'::text)),
  'user_scope does not include another school''s grade');
select tests.clear_authentication();

-- Authenticated admin can rename a phase; the CAPS link is re-derived or cleared.
select tests.authenticate_as(:'admin_a');
select lives_ok(
  $$update public.school_phases set name = 'Senior Phase' where name = 'Intermediate Phase'$$,
  'school admin can rename a phase');
select lives_ok(
  $$update public.school_phases set name = 'Middle Years' where name = 'Senior Phase' and min_grade = 4$$,
  'school admin can rename a phase to a custom name');
select tests.clear_authentication();
select is(
  (select phase_id from public.school_phases where school_id = :'sa' and name = 'Middle Years'),
  null,
  'renaming a phase to a non-CAPS name clears phase_id');
select tests.authenticate_as(:'admin_a');
select lives_ok(
  $$update public.school_phases set name = 'Intermediate Phase' where name = 'Middle Years'$$,
  'school admin can rename a custom phase back to a CAPS name');
select tests.clear_authentication();
select is(
  (select phase_id from public.school_phases where school_id = :'sa' and name = 'Intermediate Phase' and min_grade = 4),
  (select id from public.phases where code = 'intermediate'),
  'renaming a phase to a CAPS name updates phase_id');

update public.academic_years set is_current = false where school_id = :'sa' and is_current;
update public.academic_years set is_current = true where school_id = :'sa' and label = '2027-2028';

select tests.authenticate_as(:'teacher_a');
select ok(not public.can_view_class(:'c5'), 'after the current year moves, last year''s teacher loses can_view_class');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_b');
select ok(not public.is_grade_head(:'g5'), 'after the current year moves, last year''s grade head loses is_grade_head');
select ok(not public.can_view_class(:'c5'), 'after the current year moves, last year''s grade head loses can_view_class');
select ok(not public.can_view_student(:'s5'), 'after the current year moves, last year''s grade head loses can_view_student');
select tests.clear_authentication();

-- Cross-school isolation on the helpers touched by this review.
select tests.authenticate_as(:'teacher_other');
select ok(not public.is_grade_head(:'g5'), 'a teacher at another school is not grade head of this school''s grade');
select ok(public.is_grade_head(:'g5b') is not true, 'a teacher is not grade head of their own school unless assigned');
select ok(not public.can_view_class(:'c5'), 'a teacher at another school cannot view this school''s class');
select is(
  (select count(*)::int from public.list_school_grades(false) g where g.school_id = :'sa'),
  0,
  'list_school_grades does not return another school''s grades');
select ok(
  (select count(*) from public.list_school_grades(false) g where g.school_id = :'sb') = 13,
  'list_school_grades returns the caller''s own school grades');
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

select tests.create_user('super_admin', null) as super \gset
select tests.authenticate_as(:'super');
select ok(
  (select count(distinct school_id) from public.list_school_grades(false)) >= 2,
  'super_admin list_school_grades includes school_id so rows from different schools stay distinct');
select tests.clear_authentication();

-- A class in a different year must not replace the calendar-year placeholder.
select tests.create_school('Placeholder School', 'PLS') as sp \gset
select label as placeholder from public.academic_years where school_id = :'sp' and is_current \gset
insert into public.classes (school_id, name, academic_year, grade)
  values (:'sp', 'Old Year', '2020-2021', 5);
select is(
  (select label from public.academic_years where school_id = :'sp' and is_current),
  :'placeholder',
  'inserting a class for a different year does not claim the placeholder year');
insert into public.classes (school_id, name, academic_year, grade)
  values (:'sp', 'Current Year', :'placeholder' || '-' || (:'placeholder'::int + 1)::text, 5);
select is(
  (select label from public.academic_years where school_id = :'sp' and is_current),
  :'placeholder' || '-' || (:'placeholder'::int + 1)::text,
  'inserting a class for the placeholder school year claims that year');

select * from finish();
rollback;
