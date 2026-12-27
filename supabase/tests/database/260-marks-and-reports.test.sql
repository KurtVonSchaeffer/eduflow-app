-- Marks and report cards: who writes and reads them, what a report works out, and that it stays as released.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('teacher', :'sa') as teacher_other \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('parent', :'sa') as other \gset
update auth.users set email_confirmed_at = now() where id in (:'mom', :'other');
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher') returning id as c4 \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '5A', '2026-2027', 5, :'teacher_other') returning id as c5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'O', 'A-2', :'c4') returning id as s2 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Zane', 'P', 'A-3', :'c5') returning id as s5 \gset
insert into guardianships (parent_id, student_id) values (:'mom', :'s1'), (:'other', :'s2');

-- Setting assessments
select tests.authenticate_as(:'teacher');
insert into assessments (school_id, class_id, term, subject, title, out_of, date, created_by)
  values (:'sa', :'c4', 1, 'Maths', 'Test 1', 50, '2027-02-01', :'teacher') returning id as a1 \gset
insert into assessments (school_id, class_id, term, subject, title, out_of, date, created_by)
  values (:'sa', :'c4', 1, 'maths ', 'Quiz', 10, '2027-02-08', :'teacher') returning id as a2 \gset
select throws_ok(format('insert into assessments (school_id, class_id, term, subject, title, out_of, date, created_by) values (%L, %L, 1, %L, %L, 10, %L, %L)',
  :'sa', :'c5', 'x', 'x', '2027-02-01', :'teacher'), '42501', null, 'a teacher sets none for a class they don''t teach');

-- Saving marks
select lives_ok(format('select save_marks(%L, false, %L)', :'a1',
  jsonb_build_array(jsonb_build_object('student_id', :'s1', 'mark', 40), jsonb_build_object('student_id', :'s2', 'mark', 25.5))), 'the teacher saves marks');
select lives_ok(format('select save_marks(%L, false, %L)', :'a2',
  jsonb_build_array(jsonb_build_object('student_id', :'s1', 'mark', 2), jsonb_build_object('student_id', :'s2', 'mark', null))), 'and leaves out a learner who missed it');
select throws_ok(format('select save_marks(%L, false, %L)', :'a2', jsonb_build_array(jsonb_build_object('student_id', :'s1', 'mark', 11))),
  'P0001', 'Marks must be between 0 and 10.', 'no mark above the total');
select throws_ok(format('select save_marks(%L, false, %L)', :'a2', jsonb_build_array(jsonb_build_object('student_id', :'s5', 'mark', 1))),
  'P0001', null, 'no marks for a learner of another class');
select throws_ok(format('insert into marks values (%L, %L, 50)', :'a1', :'s1'), '42501', null, 'marks can''t be written around the checks');
select throws_ok(format('update assessments set shared = true where id = %L', :'a1'), '42501', null, 'nor sharing');
select lives_ok(format('select save_report_comments(%L, 1::smallint, %L)', :'c4',
  jsonb_build_array(jsonb_build_object('student_id', :'s1', 'comment', ' Works hard. '))), 'the teacher writes a comment');
select throws_ok(format('select release_reports(%L, 1::smallint)', :'c4'), '42501', null, 'but does not release reports');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_other');
select is((select count(*)::int from marks), 0, 'another class''s teacher sees no marks');
select is((select count(*)::int from assessments), 0, 'or assessments');
select is((select count(*)::int from report_preview(:'c4', 1::smallint)), 0, 'or averages');
select throws_ok(format('select save_marks(%L, true, %L)', :'a1', '[]'), '42501', null, 'and saves none');
select throws_ok(format('select save_report_comments(%L, 1::smallint, %L)', :'c4', '[]'), '42501', null, 'or comments');
select tests.clear_authentication();

-- Sharing one assessment with parents
select tests.authenticate_as(:'mom');
select is((select count(*)::int from marks), 0, 'a parent sees no mark until it is shared');
select is((select count(*)::int from report_comments), 0, 'or a comment until the report is released');
select throws_ok(format('select save_marks(%L, true, %L)', :'a1', '[]'), '42501', null, 'and can''t share it themselves');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
select save_marks(:'a1', true, '[]');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select array_agg(mark) from marks), array[40.0], 'then only their own child''s mark');
select is((select array_agg(title) from assessments), array['Test 1'], 'and only that assessment');
select is((select count(*)::int from report_preview(:'c4', 1::smallint)), 0, 'never the class''s averages');
select tests.clear_authentication();

-- Releasing
select tests.authenticate_as(:'admin_b');
select throws_ok(format('select release_reports(%L, 1::smallint)', :'c4'), '42501', null, 'another school''s admin releases nothing');
select is((select count(*)::int from marks), 0, 'and sees nothing');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select throws_ok(format('select release_reports(%L, 2::smallint)', :'c4'), 'P0001', null, 'nothing to release without marks');
select release_reports(:'c4', 1::smallint) as rel \gset
select tests.clear_authentication();
select is((select array_agg(first_names[1] order by first_names[1]) from report_alert_recipients(:'rel')), array['Lerato', 'Sipho'], 'each parent is told about their own child');

select tests.authenticate_as(:'mom');
select is((select count(*)::int from report_cards), 1, 'a parent sees only their own child''s report');
select is((select subjects from report_cards), '[{"subject": "Maths", "percent": 70}]'::jsonb, '42 of 60, with "Maths" and "maths " as one subject');
select is((select comment from report_cards), 'Works hard.', 'with the comment');
delete from report_cards;
select throws_ok(format('select * from report_alert_recipients(%L)', :'rel'), '42501', null, 'and can''t list the parents');
select tests.clear_authentication();
select is((select subjects from report_cards where student_id = :'s2'), '[{"subject": "Maths", "percent": 51}]'::jsonb, 'a missed quiz does not count against a learner');

select tests.authenticate_as(:'teacher');
select save_marks(:'a1', true, jsonb_build_array(jsonb_build_object('student_id', :'s1', 'mark', 50)));
select save_marks(:'a1', true, jsonb_build_array(jsonb_build_object('student_id', :'s2', 'mark', null)));
select tests.clear_authentication();
select is((select count(*)::int from report_cards where student_id = :'s2'), 1, 'removing a learner''s marks leaves their released report');
select tests.authenticate_as(:'mom');
select is((select subjects -> 0 ->> 'percent' from report_cards), '70', 'a later change leaves the released report as it was');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select release_reports(:'c4', 1::smallint);
select is((select subjects -> 0 ->> 'percent' from report_cards where student_id = :'s1'), '87', 'until it is released again');
select is((select count(*)::int from report_cards where student_id = :'s2'), 0, 'which also takes back the report of a learner with no marks left');
select tests.clear_authentication();
update students set class_id = :'c5' where id = :'s1';
select tests.authenticate_as(:'teacher');
select save_marks(:'a1', true, jsonb_build_array(jsonb_build_object('student_id', :'s2', 'mark', 30)));
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select release_reports(:'c4', 1::smallint);
select is((select count(*)::int from report_cards where student_id = :'s1'), 1, 'a learner who moved to another class keeps their report');
select tests.clear_authentication();
update classes set academic_year = null where id = :'c4';
select tests.authenticate_as(:'admin_a');
select throws_ok(format('select release_reports(%L, 1::smallint)', :'c4'), 'P0001',
  'This class has no academic year. Edit the class to add one, then release the reports.', 'a class without a year says what to fix');
delete from report_cards;
select tests.clear_authentication();
select is((select count(*)::int from report_cards), 0, 'the admin takes reports back');

update classes set archived_at = now() where id = :'c4';
select tests.authenticate_as(:'teacher');
select throws_ok(format('select save_marks(%L, true, %L)', :'a1', '[]'), 'P0001', null, 'an archived class''s marks stay as they are');
select tests.clear_authentication();

select * from finish();
rollback;
