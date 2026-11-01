-- Grade-specific teacher views (feature 4): phases, observation types, grade heads.
begin;
select plan(48);

select tests.create_school('Alpha', 'GVA') as sa \gset
select tests.create_school('Beta', 'GVB') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('teacher', :'sa') as head_a \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset
select tests.create_user('parent', :'sa') as parent_a \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5A', '2026-2027', 5, :'teacher_a') returning id as c5a \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 1A', '2026-2027', 1, :'teacher_a') returning id as c1a \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sa', 'Grade 6A', '2026-2027', 6) returning id as c6a \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sb', 'Grade 5B', '2026-2027', 5) returning id as c5b \gset

insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'Five', 'G-5', :'c5a') returning id as s5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'One', 'G-1', :'c1a') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Thandi', 'Six', 'G-6', :'c6a') returning id as s6 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Other', 'School', 'G-5B', :'c5b') returning id as s5b \gset

insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s5', :'teacher_a', 'behavioural', 'low', 'Grade 5 submitted', 'Staff only.', now(), 'submitted')
  returning id as inc5 \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s5', :'teacher_a', 'academic', 'low', 'Grade 5 draft', 'Staff only.', now(), 'draft')
  returning id as inc5_draft \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s6', :'teacher_a', 'other', 'low', 'Grade 6 submitted', 'Staff only.', now(), 'submitted')
  returning id as inc6 \gset

select id as t_toilet from observation_types where school_id = :'sa' and label = 'Toileting accident' \gset
select id as t_disrupt from observation_types where school_id = :'sa' and label = 'Disrupting the class' \gset
select id as t_else from observation_types where school_id = :'sa' and label = 'Something else' \gset
select id as t_b from observation_types where school_id = :'sb' and label = 'Disrupting the class' \gset
select id as p_foundation from school_phases where school_id = :'sa' and name = 'Foundation Phase' \gset
select id as p_intermediate from school_phases where school_id = :'sa' and name = 'Intermediate Phase' \gset

-- ---------------------------------------------------------------------------
-- Tables, RLS, defaults
-- ---------------------------------------------------------------------------
select has_table('public', 'school_phases', 'school_phases exists');
select has_table('public', 'observation_types', 'observation_types exists');
select has_table('public', 'grade_heads', 'grade_heads exists');
select has_column('public', 'incidents', 'observation_type_id', 'incidents.observation_type_id exists');
select is(
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.school_phases'::regclass, 'public.observation_types'::regclass, 'public.grade_heads'::regclass)),
  true, 'RLS is enabled on the new tables');

select results_eq(
  format($$select name, min_grade::int, max_grade::int from school_phases where school_id = %L order by min_grade$$, :'sb'),
  $$values ('Foundation Phase', 0, 3), ('Intermediate Phase', 4, 6), ('Senior Phase', 7, 9), ('FET Phase', 10, 12)$$,
  'a new school gets the four default phases');
select is(
  (select parent_wording_guidance from school_phases where school_id = :'sb' and name = 'Foundation Phase'),
  'Use short, simple sentences. Focus on what happened and what we''ll practise together.',
  'Foundation Phase has the default parent wording guidance');
select is(
  (select parent_wording_guidance from school_phases where school_id = :'sb' and name = 'FET Phase'),
  'Be direct and specific; the learner may read this too.',
  'FET Phase has the default parent wording guidance');
select is((select count(*)::int from observation_types where school_id = :'sb'), 19,
  'a new school gets the default observation types');
select is(
  (select t.category::text from observation_types t join school_phases p on p.id = t.phase_id
   where t.school_id = :'sb' and t.label = 'Toileting accident' and p.name = 'Foundation Phase'),
  'health', 'Foundation has "Toileting accident" as a health type');
select is(
  (select count(*)::int from observation_types where school_id = :'sb' and phase_id is null and label = 'Something else'),
  1, 'one default type applies to all phases');

-- ---------------------------------------------------------------------------
-- Phases and types: who reads, who writes
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select is((select count(*)::int from school_phases), 4, 'teacher reads only their school''s phases');
select is((select count(*)::int from observation_types where school_id = :'sb'), 0, 'teacher cannot read another school''s types');
select throws_ok(
  format($$insert into observation_types (school_id, label, category) values (%L, 'Teacher made', 'other')$$, :'sa'),
  '42501', null, 'teacher cannot add an observation type');
update school_phases set name = 'Renamed by teacher' where id = :'p_foundation';
select tests.clear_authentication();
select is((select name from school_phases where id = :'p_foundation'), 'Foundation Phase', 'teacher cannot rename a phase');

select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from school_phases), 0, 'parents read no phases');
select is((select count(*)::int from observation_types), 0, 'parents read no observation types');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select lives_ok(
  format($$insert into observation_types (school_id, phase_id, label, category, position) values (%L, %L, 'Kind words', 'positive', 9)$$,
         :'sa', :'p_foundation'),
  'admin adds an observation type');
select throws_ok(
  format($$insert into observation_types (school_id, label, category) values (%L, 'Wrong school', 'other')$$, :'sb'),
  '42501', null, 'admin cannot add a type to another school');
select throws_ok(
  format($$insert into observation_types (school_id, label, category) values (%L, %L, 'other')$$, :'sa', repeat('x', 41)),
  '23514', null, 'labels longer than 40 characters are rejected');
select throws_ok(
  format($$select public.update_school_phases('[{"id":"%s","name":"Foundation Phase","min_grade":0,"max_grade":4,"parent_wording_guidance":""}]')$$, :'p_foundation'),
  'P0001', 'phase grade ranges must not overlap', 'overlapping phase ranges are rejected');
select throws_ok(
  format($$select public.update_school_phases('[{"id":"%s","name":"Foundation Phase","min_grade":3,"max_grade":1,"parent_wording_guidance":""}]')$$, :'p_foundation'),
  '23514', null, 'a phase cannot end before it starts');
select throws_ok(
  format($$select public.update_school_phases('[{"id":"%s","name":"Foundation Phase","min_grade":0,"max_grade":13,"parent_wording_guidance":""}]')$$, :'p_foundation'),
  '23514', null, 'grades above 12 are rejected');
select lives_ok(
  format($$select public.update_school_phases('[
    {"id":"%s","name":"Intermediate","min_grade":3,"max_grade":6,"parent_wording_guidance":"Keep it friendly."},
    {"id":"%s","name":"Foundation","min_grade":0,"max_grade":2,"parent_wording_guidance":"Short sentences."}
  ]')$$, :'p_intermediate', :'p_foundation'),
  'admin edits several phases together (ranges may cross while saving)');
select tests.clear_authentication();
select results_eq(
  format($$select name, min_grade::int, max_grade::int, parent_wording_guidance from school_phases where id in (%L, %L) order by min_grade$$,
         :'p_foundation', :'p_intermediate'),
  $$values ('Foundation', 0, 2, 'Short sentences.'), ('Intermediate', 3, 6, 'Keep it friendly.')$$,
  'phase edits are saved');

select tests.authenticate_as(:'admin_b');
update observation_types set label = 'Hijacked' where id = :'t_disrupt';
select throws_ok(
  format($$select public.update_school_phases('[{"id":"%s","name":"Hijacked","min_grade":0,"max_grade":2,"parent_wording_guidance":""}]')$$, :'p_foundation'),
  '42501', null, 'admin cannot edit another school''s phases');
select tests.clear_authentication();
select is((select label from observation_types where id = :'t_disrupt'), 'Disrupting the class', 'admin cannot rename another school''s type');

-- ---------------------------------------------------------------------------
-- Grade heads
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select lives_ok(format($$insert into grade_heads (school_id, profile_id, grade) values (%L, %L, 5)$$, :'sa', :'head_a'),
  'admin makes a teacher head of Grade 5');
select throws_ok(format($$insert into grade_heads (school_id, profile_id, grade) values (%L, %L, 1)$$, :'sa', :'parent_a'),
  'P0001', 'a grade head must be a teacher of the same school', 'a parent cannot be a grade head');
select throws_ok(format($$insert into grade_heads (school_id, profile_id, grade) values (%L, %L, 1)$$, :'sb', :'teacher_b'),
  '42501', null, 'admin cannot assign grade heads in another school');
select tests.clear_authentication();
select throws_ok(format($$insert into grade_heads (school_id, profile_id, grade) values (%L, %L, 5)$$, :'sa', :'teacher_b'),
  'P0001', 'a grade head must be a teacher of the same school', 'a teacher of another school cannot head a grade here');
insert into grade_heads (school_id, profile_id, grade) values (:'sb', :'teacher_b', 5);

select tests.authenticate_as(:'head_a');
select results_eq('select name from classes order by name', $$values ('Grade 5A')$$, 'grade head reads the classes in their grade');
select results_eq('select admission_number from students order by admission_number', $$values ('G-5')$$,
  'grade head reads learners in their grade only');
select results_eq('select title from incidents order by title', $$values ('Grade 5 submitted')$$,
  'grade head reads non-draft incidents in their grade only');
select is((select count(*)::int from grade_heads), 1, 'grade head reads their own assignment');
update students set first_name = 'Changed' where id = :'s5';
update incidents set status = 'approved', parent_summary = 'Changed by the grade head.' where id = :'inc5';
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'positive', 'low', 'By head', 'Grade head insert.', now())$$, :'sa', :'s5', :'head_a'),
  '42501', null, 'grade head cannot log an incident for a learner they do not teach');
select tests.clear_authentication();
select is((select first_name from students where id = :'s5'), 'Lerato', 'grade head cannot change a learner');
select is((select status::text from incidents where id = :'inc5'), 'submitted', 'grade head cannot review an incident');

select tests.authenticate_as(:'teacher_a');
select is((select count(*)::int from grade_heads), 0, 'other teachers see no grade head rows');
select is((select count(*)::int from classes), 2, 'a class teacher still sees only their own classes');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_b');
select results_eq('select name from classes', $$values ('Grade 5B')$$,
  'a Grade 5 head in another school never reads this school''s Grade 5');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Observation types on incidents
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, observation_type_id)
           values (%L, %L, %L, 'behavioural', 'low', 'Mismatch', 'Category does not match.', now(), %L)$$, :'sa', :'s1', :'teacher_a', :'t_toilet'),
  'P0001', 'incident type must match the observation type''s category', 'a category that differs from the observation type is rejected');
select lives_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, observation_type_id)
           values (%L, %L, %L, 'health', 'low', 'Matches', 'Category matches.', now(), %L)$$, :'sa', :'s1', :'teacher_a', :'t_toilet'),
  'a Foundation type with the matching category is saved for a Foundation learner');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, observation_type_id)
           values (%L, %L, %L, 'health', 'low', 'Wrong phase', 'Foundation type, Grade 5 learner.', now(), %L)$$, :'sa', :'s5', :'teacher_a', :'t_toilet'),
  'P0001', 'that observation type is not used for this learner''s phase', 'a type from another phase is rejected');
select lives_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, observation_type_id)
           values (%L, %L, %L, 'other', 'low', 'All phases', 'A type for every phase.', now(), %L)$$, :'sa', :'s5', :'teacher_a', :'t_else'),
  'a type for all phases fits any learner');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, observation_type_id)
           values (%L, %L, %L, 'behavioural', 'low', 'Other school type', 'Type from another school.', now(), %L)$$, :'sa', :'s5', :'teacher_a', :'t_b'),
  'P0001', 'observation type must belong to the incident''s school', 'another school''s type is rejected');
select tests.clear_authentication();

update observation_types set active = false where id = :'t_disrupt';
select tests.authenticate_as(:'teacher_a');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, observation_type_id)
           values (%L, %L, %L, 'behavioural', 'low', 'Inactive', 'Type has been switched off.', now(), %L)$$, :'sa', :'s5', :'teacher_a', :'t_disrupt'),
  'P0001', 'that observation type is no longer in use', 'an inactive type cannot be chosen');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select throws_ok(
  format($$update incidents set observation_type_id = %L where id = %L$$, :'t_else', :'inc5'),
  'P0001', 'the observation type can only be changed by the reporter while the entry is a draft',
  'an admin cannot change the observation type of a submitted incident');
select tests.clear_authentication();

select * from finish();
rollback;
