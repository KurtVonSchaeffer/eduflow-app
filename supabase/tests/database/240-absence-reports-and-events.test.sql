-- Absence reports from parents, and the school calendar: who can add, see and remove.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('teacher', :'sa') as teacher_other \gset
select tests.create_user('teacher', :'sa') as head \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('parent', :'sa') as dad \gset
select tests.create_user('parent', :'sa') as other \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher') returning id as c4 \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '5A', '2026-2027', 5, :'teacher_other') returning id as c5 \gset
insert into classes (school_id, name, academic_year, grade) values (:'sb', 'B1', '2026-2027', 4) returning id as c_beta \gset
insert into grade_heads (school_id, profile_id, grade) values (:'sa', :'head', 4);
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as s4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'O', 'A-2', :'c5') returning id as s5 \gset
insert into guardianships (parent_id, student_id) values (:'mom', :'s4'), (:'dad', :'s4'), (:'other', :'s5');
select (now() at time zone 'Africa/Johannesburg')::date as today \gset

-- Absence reports
select tests.authenticate_as(:'mom');
select lives_ok(format('insert into absence_reports (school_id, student_id, from_date, to_date, reason, reported_by) values (%L, %L, %L, %L, %L, %L)',
  :'sa', :'s4', :'today', :'today', 'Fever', :'mom'), 'a parent reports their child away today');
select throws_ok(format('insert into absence_reports (school_id, student_id, from_date, to_date, reported_by) values (%L, %L, %L, %L, %L)',
  :'sa', :'s4', :'today', :'today', :'mom'), '23505', null, 'not twice from the same day');
select throws_ok(format('insert into absence_reports (school_id, student_id, from_date, to_date, reported_by) values (%L, %L, %L::date - 1, %L, %L)',
  :'sa', :'s4', :'today', :'today', :'mom'), '42501', null, 'not for a day that has passed');
select throws_ok(format('insert into absence_reports (school_id, student_id, from_date, to_date, reported_by) values (%L, %L, %L::date + 5, %L::date + 4, %L)',
  :'sa', :'s4', :'today', :'today', :'mom'), '23514', null, 'not ending before it starts');
select throws_ok(format('insert into absence_reports (school_id, student_id, from_date, to_date, reported_by) values (%L, %L, %L, %L, %L)',
  :'sa', :'s5', :'today', :'today', :'mom'), '42501', null, 'not for someone else''s child');
select throws_ok(format('insert into absence_reports (school_id, student_id, from_date, to_date, reported_by) values (%L, %L, %L::date + 1, %L::date + 1, %L)',
  :'sa', :'s4', :'today', :'today', :'dad'), '42501', null, 'not in the other parent''s name');
select tests.clear_authentication();

select tests.authenticate_as(:'dad');
select is((select count(*)::int from absence_reports), 1, 'the other parent sees it');
delete from absence_reports;
select tests.clear_authentication();
select is((select count(*)::int from absence_reports), 1, 'but cannot take it back');
select tests.authenticate_as(:'other');
select is((select count(*)::int from absence_reports), 0, 'an unrelated parent does not see it');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
select is((select reason from absence_reports), 'Fever', 'the class teacher sees it');
select throws_ok(format('insert into absence_reports (school_id, student_id, from_date, to_date, reported_by) values (%L, %L, %L::date + 1, %L::date + 1, %L)',
  :'sa', :'s4', :'today', :'today', :'teacher'), '42501', null, 'but does not report');
select tests.clear_authentication();
select tests.authenticate_as(:'head');
select is((select count(*)::int from absence_reports), 1, 'so does the grade head');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_other');
select is((select count(*)::int from absence_reports), 0, 'another class''s teacher does not');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from absence_reports), 1, 'the school office sees it');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from absence_reports), 0, 'another school does not');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
delete from absence_reports;
select tests.clear_authentication();
select is((select count(*)::int from absence_reports), 0, 'the parent who reported it takes it back');

-- Calendar
select tests.authenticate_as(:'admin_a');
insert into school_events (school_id, title, starts_on, ends_on, created_by) values (:'sa', 'Sports day', :'today', :'today', :'admin_a');
insert into school_events (school_id, title, starts_on, ends_on, audience, grade, created_by) values (:'sa', 'Grade 4 camp', :'today', :'today', 'grade', 4, :'admin_a');
insert into school_events (school_id, title, starts_on, ends_on, audience, class_id, created_by) values (:'sa', '5A play', :'today', :'today', 'class', :'c5', :'admin_a');
select throws_ok(format('insert into school_events (school_id, title, starts_on, ends_on, created_by) values (%L, %L, %L, %L, %L)',
  :'sb', 'x', :'today', :'today', :'admin_a'), '42501', null, 'not in another school''s calendar');
select throws_ok(format('insert into school_events (school_id, title, starts_on, ends_on, audience, class_id, created_by) values (%L, %L, %L, %L, %L, %L, %L)',
  :'sa', 'x', :'today', :'today', 'class', :'c_beta', :'admin_a'), '42501', null, 'or for another school''s class');
select is((select count(*)::int from school_events), 3, 'the admin sees every event');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select array_agg(title order by title) from school_events), array['Grade 4 camp', 'Sports day'], 'a parent sees the school''s and their child''s grade''s events');
select throws_ok(format('insert into school_events (school_id, title, starts_on, ends_on, created_by) values (%L, %L, %L, %L, %L)',
  :'sa', 'x', :'today', :'today', :'mom'), '42501', null, 'but cannot add one');
delete from school_events;
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_other');
select is((select array_agg(title order by title) from school_events), array['5A play', 'Sports day'], 'a teacher sees the school''s and their class''s events');
delete from school_events;
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from school_events), 0, 'another school sees none');
delete from school_events;
select tests.clear_authentication();
select is((select count(*)::int from school_events), 3, 'and only the school''s admin removes them');
select tests.authenticate_as(:'admin_a');
delete from school_events where title = '5A play';
select is((select count(*)::int from school_events), 2, 'the admin removes one');
select tests.clear_authentication();

select * from finish();
rollback;
