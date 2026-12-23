-- Pending access cases for PR 1 (grade model) and PR 2 (RLS rewrite).
-- Table, column and helper names match the PR 1 DDL draft exactly:
--   teaching_assignments, grade_head_assignments, hod_assignments,
--   academic_years, grades, subjects, student_enrolments,
--   current_academic_year, teacher_class_ids, is_grade_head, is_hod_of_class,
--   can_view_class, can_view_student.
-- Keep this suite on TODO until those objects exist. Do not create them here.
begin;
select plan(16);

select tests.create_school('Pend Alpha', 'PDA') as sa \gset
select tests.create_user('super_admin', null) as super \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5A', '2026-2027', 5, :'teacher_a') returning id as c5a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, date_of_birth)
  values (:'sa', 'Amina', 'Ndlovu', 'PD-1', :'c5a', '2015-02-02') returning id as s5 \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s5', :'teacher_a', 'health', 'medium', 'Felt unwell', 'Clinic notes', now(), 'submitted')
  returning id as inc_health \gset

-- ----- PR 2: known holes on current main -----
select todo('TODO PR 2: super admin must not read health incident descriptions', 1);
select tests.authenticate_as(:'super');
select is_empty(format('select 1 from incidents where id = %L', :'inc_health'),
  'super admin cannot read a health incident');
select tests.clear_authentication();

select todo('TODO PR 2: super admin must not read learner date of birth', 1);
select tests.authenticate_as(:'super');
select is((select date_of_birth from students where id = :'s5'), null,
  'super admin cannot read date of birth');
select tests.clear_authentication();

select todo('TODO PR 2: revoke leftover anon table grants on core tables', 1);
select ok(not has_table_privilege('anon', 'public.students', 'select'),
  'anon has no SELECT grant on students');

select todo('TODO PR 2: fold consent into rewritten RLS rather than restrictive overlays', 1);
select ok(
  (select count(*) from pg_policy where polname like '%consent%') > 0,
  'consent restrictive policies exist until PR 2 rewrites RLS');

-- ----- PR 1: objects that must exist before the access cases can run -----
select todo('TODO PR 1: teaching_assignments is the teacher-to-class-and-subject source of truth', 1);
select has_table('public', 'teaching_assignments', 'teaching_assignments exists');

select todo('TODO PR 1: grade_head_assignments scopes grade heads to an academic year', 1);
select has_table('public', 'grade_head_assignments', 'grade_head_assignments exists');

select todo('TODO PR 1: hod_assignments scopes heads of department to a subject or phase and year', 1);
select has_table('public', 'hod_assignments', 'hod_assignments exists');

select todo('TODO PR 1: academic_years exists per school', 1);
select has_table('public', 'academic_years', 'academic_years exists');

select todo('TODO PR 1: grades exists per school', 1);
select has_table('public', 'grades', 'grades exists');

select todo('TODO PR 1: student_enrolments keeps class history across years', 1);
select has_table('public', 'student_enrolments', 'student_enrolments exists');

select todo('TODO PR 1: helper teacher_class_ids()', 1);
select has_function('public', 'teacher_class_ids', 'teacher_class_ids() exists');

select todo('TODO PR 1: helper is_grade_head(uuid)', 1);
select has_function('public', 'is_grade_head', array['uuid'], 'is_grade_head(uuid) exists');

select todo('TODO PR 1: helper is_hod_of_class(uuid)', 1);
select has_function('public', 'is_hod_of_class', array['uuid'], 'is_hod_of_class(uuid) exists');

select todo('TODO PR 1: helper can_view_class(uuid)', 1);
select has_function('public', 'can_view_class', array['uuid'], 'can_view_class(uuid) exists');

select todo('TODO PR 1: helper can_view_student(uuid)', 1);
select has_function('public', 'can_view_student', array['uuid'], 'can_view_student(uuid) exists');

select todo('TODO PR 1: helper current_academic_year(uuid)', 1);
select has_function('public', 'current_academic_year', array['uuid'], 'current_academic_year(uuid) exists');

select * from finish();
rollback;

-- ---------------------------------------------------------------------------
-- SWITCH ON AFTER PR 1 AND PR 2 (copy into an active suite; do not run yet).
-- These are the access cases the production gate must turn green.
--
-- Fixture sketch (second school in the test, not seed.sql):
--   academic_years: current year Y1 and previous year Y0 for school A and school B
--   grades: Grade 5 and Grade 8 rows
--   classes: 5A, 5B, 8A in Y1; 5A-Y0 archived/previous
--   subjects: MATH and HL offered on Grade 5 and Grade 8
--   teaching_assignments:
--     teacher_math -> 5A + MATH + Y1
--     teacher_math -> 8A + MATH + Y1
--     teacher_hl   -> 5A + HL + Y1
--     teacher_old  -> 5A-Y0 + MATH + Y0
--   grade_head_assignments: head_5 -> Grade 5 + Y1
--   hod_assignments: hod_math -> MATH + Y1; hod_phase -> intermediate phase + Y1
--
-- Subject / class teacher (teaching_assignments):
--   teacher_math sees learners in 5A and 8A (can_view_student / can_view_class)
--   teacher_math cannot see 5B learners
--   teacher_hl sees 5A, not 8A
--   teacher_old cannot can_view_class(5A-Y0) once Y1 is current
--   teacher cannot insert teaching_assignments for themselves
--
-- Grade head (grade_head_assignments + is_grade_head):
--   head_5 sees every class/learner in Grade 5 for Y1, read-only
--   head_5 cannot see Grade 8
--   head_5 cannot approve incidents or write attendance
--   a Y0 grade_head_assignment does not grant access in Y1
--
-- HOD (hod_assignments + is_hod_of_class):
--   hod_math sees MATH classes across grades (5A, 5B, 8A) read-only
--   hod_math cannot see a class whose grade does not offer MATH
--   hod_math cannot see HL-only records
--   phase HOD sees every class whose grades.phase_id matches, current year only
--   HOD of school A cannot see school B
--
-- Academic year:
--   current_academic_year(school) is the only year helpers honour
--   after is_current moves to Y2, Y1 assignments lose can_view_class
--   student_enrolments from Y0 do not grant a parent access after withdrawal
--
-- Cross-school:
--   admin/teacher/HOD/grade head of A cannot read B's teaching_assignments,
--   hod_assignments, grade_head_assignments, student_enrolments, grades
-- ---------------------------------------------------------------------------
