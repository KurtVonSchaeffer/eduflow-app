-- Attendance (school gaps §7): attendance table, RLS, save_register, audit_attendance_export,
-- schools.parent_absence_alerts and absence_alert_candidates.
begin;
select plan(57);

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('teacher', :'sa') as teacher_other \gset
select tests.create_user('teacher', :'sa') as head5 \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_other \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('admin', :'sa', 'deactivated') as admin_off \gset

select (now() at time zone 'Africa/Johannesburg')::date as today \gset
select ((now() at time zone 'Africa/Johannesburg')::date - 1) as yesterday \gset
select ((now() at time zone 'Africa/Johannesburg')::date + 1) as tomorrow \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5A', '2026-2027', 5, :'teacher_a') returning id as c5a \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sa', 'Grade 6A', '2026-2027', 6) returning id as c6a \gset
insert into classes (school_id, name, academic_year, grade, archived_at)
  values (:'sa', 'Grade 4A', '2025-2026', 4, now()) returning id as c_old \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sb', 'Beta 5', '2026-2027', 5) returning id as cb \gset
insert into class_teachers (class_id, teacher_id) values (:'c6a', :'teacher_other');
insert into grade_heads (school_id, grade, profile_id) values (:'sa', 5, :'head5');

insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Amara', 'Adeyemi', 'A-001', :'c5a') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Ben', 'Brown', 'A-002', :'c5a') returning id as s2 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Dana', 'Diaz', 'A-004', :'c5a', 'withdrawn') returning id as s_gone \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Chidi', 'Chukwu', 'A-003', :'c6a') returning id as s3 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Zola', 'Zulu', 'B-001', :'cb') returning id as sb1 \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s1'), (:'parent_other', :'s3');

-- ---------------------------------------------------------------------------
-- Shape and grants
-- ---------------------------------------------------------------------------
select has_table('public', 'attendance', 'attendance exists');
select col_type_is('public', 'attendance', 'status', 'attendance_status', 'status uses the attendance_status enum');
select has_column('public', 'schools', 'parent_absence_alerts', 'schools.parent_absence_alerts exists');
select is((select parent_absence_alerts from schools where id = :'sa'), false, 'absence alerts default to off');
select has_index('public', 'attendance', 'attendance_class_date_idx', 'index on (class_id, date)');
select has_index('public', 'attendance', 'attendance_student_date_idx', 'index on (student_id, date)');
select is(
  (select p.prosecdef and exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
   from pg_proc p where p.oid = 'public.save_register(uuid, date, jsonb)'::regprocedure),
  true, 'save_register is security definer with a pinned search_path');
select ok(not has_function_privilege('anon', 'public.save_register(uuid, date, jsonb)', 'execute'), 'anon cannot execute save_register');
select ok(has_function_privilege('authenticated', 'public.save_register(uuid, date, jsonb)', 'execute'), 'authenticated can execute save_register');
select ok(not has_function_privilege('authenticated', 'public.absence_alert_candidates(uuid, date, uuid[])', 'execute'),
  'authenticated cannot execute absence_alert_candidates');
select ok(has_function_privilege('service_role', 'public.absence_alert_candidates(uuid, date, uuid[])', 'execute'),
  'service role can execute absence_alert_candidates');
select ok(not has_table_privilege('authenticated', 'public.attendance', 'insert')
  and not has_table_privilege('authenticated', 'public.attendance', 'update')
  and not has_table_privilege('authenticated', 'public.attendance', 'delete'),
  'API roles cannot write attendance directly');
select ok(not has_table_privilege('anon', 'public.attendance', 'select'), 'anon cannot read attendance');

-- ---------------------------------------------------------------------------
-- Integrity trigger (as postgres)
-- ---------------------------------------------------------------------------
select throws_ok(
  format($$ insert into attendance (school_id, class_id, student_id, date, status) values (%L, %L, %L, %L, 'present') $$, :'sa', :'c6a', :'s1', :'yesterday'),
  'P0001', 'the learner is not in this class', 'a learner can''t be recorded in another class');
select throws_ok(
  format($$ insert into attendance (school_id, class_id, student_id, date, status) values (%L, %L, %L, %L, 'present') $$, :'sb', :'c5a', :'s1', :'yesterday'),
  'P0001', 'the class must belong to the same school', 'school must match the class');
select throws_ok(
  format($$ insert into attendance (school_id, class_id, student_id, date, status) values (%L, %L, %L, %L, 'present') $$, :'sa', :'c_old', :'s1', :'yesterday'),
  'P0001', 'This class is archived. Its registers can''t be changed.', 'archived classes take no registers');
select throws_ok(
  format($$ insert into attendance (school_id, class_id, student_id, date, status, note) values (%L, %L, %L, %L, 'late', repeat('x', 201)) $$, :'sa', :'c5a', :'s1', :'yesterday'),
  '23514', null, 'notes are capped at 200 characters');

-- ---------------------------------------------------------------------------
-- save_register: who may save
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'parent_a');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'today', :'s1'),
  '42501', null, 'a parent cannot save a register');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_other');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'today', :'s1'),
  '42501', null, 'a teacher cannot save a class they do not teach');
select tests.clear_authentication();

select tests.authenticate_as(:'head5');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'today', :'s1'),
  '42501', null, 'a grade head cannot save registers in their grade');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'today', :'s1'),
  '42501', null, 'another school''s admin cannot save this school''s register');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_off');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'today', :'s1'),
  '42501', null, 'a deactivated admin cannot save a register');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- save_register: validation (as the class teacher)
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'tomorrow', :'s1'),
  'P0001', 'A register can''t be taken for a future date.', 'future dates are refused');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'yesterday', :'s1'),
  'P0001', 'Teachers can only change today''s register. Ask the school office to correct an earlier day.',
  'a teacher cannot save an earlier day');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"asleep"}]') $$, :'c5a', :'today', :'s1'),
  '22023', null, 'an unknown status is refused');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"},{"student_id":"%s","status":"absent"}]') $$, :'c5a', :'today', :'s1', :'s1'),
  '22023', null, 'a learner listed twice is refused');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'today', :'s3'),
  '22023', null, 'a learner from another class is refused');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"present"}]') $$, :'c5a', :'today', :'s_gone'),
  '22023', null, 'a withdrawn learner is refused');
select throws_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"late","note":"%s"}]') $$, :'c5a', :'today', :'s1', repeat('x', 201)),
  '22023', null, 'a note over 200 characters is refused');
select throws_ok(format($$ select public.save_register(%L, %L, '[]') $$, :'c5a', :'today'),
  '22023', null, 'an empty register is refused');
select is((select count(*)::int from attendance), 0, 'refused saves wrote nothing');

-- ---------------------------------------------------------------------------
-- save_register: the class teacher saves today
-- ---------------------------------------------------------------------------
select is(
  public.save_register(:'c5a', :'today', format('[{"student_id":"%s","status":"absent"},{"student_id":"%s","status":"late","note":"  Bus was late  "}]', :'s1', :'s2')::jsonb),
  array[:'s1']::uuid[], 'the first save returns the learner newly marked absent');
select tests.clear_authentication();

select results_eq(
  format($$ select student_id, status::text, note, recorded_by, school_id from attendance where date = %L order by student_id = %L desc $$, :'today', :'s1'),
  format($$ values (%L::uuid, 'absent'::text, null::text, %L::uuid, %L::uuid), (%L::uuid, 'late', 'Bus was late', %L::uuid, %L::uuid) $$,
         :'s1', :'teacher_a', :'sa', :'s2', :'teacher_a', :'sa'),
  'rows are written with status, trimmed note, recorder and school');
select is(
  (select details from audit_log where action = 'attendance.register_saved' and entity_id = :'c5a'),
  format('{"date":"%s","rows":2,"present":0,"absent":1,"late":1,"excused":0}', :'today')::jsonb,
  'the save is audited with counts and no notes');

select tests.authenticate_as(:'teacher_a');
select is(
  public.save_register(:'c5a', :'today', format('[{"student_id":"%s","status":"absent"},{"student_id":"%s","status":"absent"}]', :'s1', :'s2')::jsonb),
  array[:'s2']::uuid[], 'saving again returns only learners not already absent');
select is(
  public.save_register(:'c5a', :'today', format('[{"student_id":"%s","status":"present"},{"student_id":"%s","status":"excused"}]', :'s1', :'s2')::jsonb),
  '{}'::uuid[], 'nobody newly absent returns an empty list');
select tests.clear_authentication();

select is((select count(*)::int from attendance where date = :'today'), 2, 're-saving updates rather than duplicates');
select is((select status::text from attendance where student_id = :'s2' and date = :'today'), 'excused', 'the latest status is kept');
select is((select note from attendance where student_id = :'s2' and date = :'today'), null, 'a cleared note is removed');

-- Admins may save any past date; archived classes refuse.
select tests.authenticate_as(:'admin_a');
select is(
  public.save_register(:'c5a', :'yesterday', format('[{"student_id":"%s","status":"absent","note":"Phoned in sick"}]', :'s1')::jsonb),
  array[:'s1']::uuid[], 'an admin can save an earlier day');
select throws_ok(format($$ select public.save_register(%L, %L, '[]') $$, :'c_old', :'today'),
  'P0001', 'This class is archived. Its registers can''t be changed.', 'archived classes take no registers');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- RLS: who reads what
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_other');
select lives_ok(format($$ select public.save_register(%L, %L, '[{"student_id":"%s","status":"late"}]') $$, :'c6a', :'today', :'s3'),
  'a teacher saves their own class''s register');
select is((select count(*)::int from attendance), 1, 'a teacher reads only their own classes'' rows');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select is((select count(*)::int from attendance), 3, 'the class teacher reads every row of their class');
select tests.clear_authentication();

select tests.authenticate_as(:'head5');
select is((select count(*)::int from attendance where class_id = :'c5a'), 3, 'a grade head reads rows of classes in their grade');
select is((select count(*)::int from attendance where class_id = :'c6a'), 0, 'a grade head does not read other grades');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from attendance where student_id = :'s1'), 2, 'a parent reads their own child''s rows');
select is((select count(*)::int from attendance where student_id <> :'s1'), 0, 'a parent reads no other learner''s rows');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from attendance), 4, 'an admin reads every row in their school');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from attendance), 0, 'another school''s admin reads nothing');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- audit_attendance_export
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select throws_ok($$ select public.audit_attendance_export('{}', 1) $$, '42501', null, 'a teacher cannot record an export');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select throws_ok($$ select public.audit_attendance_export('{}', 20001) $$, '22023', null, 'rows above the 20,000 cap are refused');
select lives_ok(format($$ select public.audit_attendance_export('{"from":"%s","to":"%s"}', 4) $$, :'yesterday', :'today'), 'an admin can record an export');
select tests.clear_authentication();
select is(
  (select details->>'rows' from audit_log where action = 'attendance.exported' and actor_id = :'admin_a' and school_id = :'sa'),
  '4', 'the export is audited for the admin''s school with the row count');

-- ---------------------------------------------------------------------------
-- School setting and absence_alert_candidates
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
update schools set parent_absence_alerts = true where id = :'sa';
select tests.clear_authentication();
select is((select parent_absence_alerts from schools where id = :'sa'), true, 'an admin can switch absence alerts on');
select is((select count(*)::int from audit_log where action = 'school.parent_absence_alerts_changed' and entity_id = :'sa'), 1,
  'switching absence alerts is audited');

select tests.authenticate_as_service_role();
select results_eq(
  format($$ select guardian_id, student_id, student_first_name, school_alerts, attendance_status::text
            from public.absence_alert_candidates(%L, %L, array[%L, %L]::uuid[]) $$, :'c5a', :'yesterday', :'s1', :'s2'),
  format($$ values (%L::uuid, %L::uuid, 'Amara'::text, true, 'absent'::text) $$, :'parent_a', :'s1'),
  'candidates are the guardians of the given learners with the school switch and status');
select tests.clear_authentication();

select * from finish();
rollback;
