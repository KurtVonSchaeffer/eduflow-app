-- Permission slips: who asks, who answers, who sees the answers, and when answering closes.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('teacher', :'sa') as teacher_other \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('parent', :'sa') as dad \gset
select tests.create_user('parent', :'sa') as other_parent \gset
select tests.create_user('parent', :'sb') as parent_b \gset
insert into classes (school_id, name, grade, homeroom_teacher_id) values (:'sa', '4A', 4, :'teacher') returning id as c4 \gset
insert into classes (school_id, name, grade, homeroom_teacher_id) values (:'sa', '5A', 5, :'teacher_other') returning id as c5 \gset
insert into classes (school_id, name, grade) values (:'sb', '4B', 4) returning id as cb \gset
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sa', 'Sipho', 'O', 'A-2', :'c4') returning id as s2 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sa', 'Zane', 'P', 'A-3', :'c5') returning id as s5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id) values (:'sb', 'Thandi', 'B', 'B-1', :'cb') returning id as sb1 \gset
insert into guardianships (parent_id, student_id) values (:'mom', :'s1'), (:'dad', :'s1'), (:'other_parent', :'s5'), (:'parent_b', :'sb1');
select (now() at time zone 'Africa/Johannesburg')::date as today \gset
select :'today'::date + 7 as later, :'today'::date - 1 as yesterday \gset

create function pg_temp.ask(p_school uuid, p_by uuid, p_audience text, p_grade int, p_class uuid, p_answer_by date, p_title text default 'Zoo') returns uuid
language sql as $$
  insert into public.permission_slips (school_id, title, details, on_date, answer_by, audience, grade, class_id, created_by)
  values (p_school, p_title, 'By bus, home by 15:00', p_answer_by + 1, p_answer_by, p_audience::public.announcement_audience, p_grade::smallint, p_class, p_by) returning id
$$;

-- Asking
select tests.authenticate_as(:'teacher');
select pg_temp.ask(:'sa', :'teacher', 'class', null, :'c4', :'later') as zoo \gset
select throws_ok(format('select pg_temp.ask(%L, %L, %L, null, %L, %L)', :'sa', :'teacher', 'class', :'c5', :'later'), '42501', null, 'a teacher asks no other class');
select throws_ok(format('select pg_temp.ask(%L, %L, %L, 4, null, %L)', :'sa', :'teacher', 'grade', :'later'), '42501', null, 'nor a whole grade');
select throws_ok(format('select pg_temp.ask(%L, %L, %L, null, null, %L)', :'sa', :'teacher', 'school', :'later'), '42501', null, 'nor the school');
select throws_ok(format('select pg_temp.ask(%L, %L, %L, null, %L, %L)', :'sa', :'teacher', 'class', :'c4', :'yesterday'), '42501', null, 'nor with a day to answer that has passed');
select throws_ok(format('update permission_slips set title = %L', 'x'), '42501', null, 'and no slip can be changed afterwards');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select pg_temp.ask(:'sa', :'admin_a', 'grade', 5, null, :'later', 'Museum') as museum \gset
select throws_ok(format('select pg_temp.ask(%L, %L, %L, null, null, %L)', :'sb', :'admin_a', 'school', :'later'), '42501', null, 'an admin asks no other school');
select throws_ok(format('select pg_temp.ask(%L, %L, %L, null, %L, %L)', :'sa', :'admin_a', 'class', :'cb', :'later'), '42501', null, 'or another school''s class');
select throws_ok(format('insert into permission_slips (school_id, title, details, on_date, answer_by, audience, created_by) values (%L, %L, %L, %L, %L, %L, %L)',
  :'sa', 'x', 'x', :'today', :'later', 'school', :'admin_a'), '23514', null, 'the answer is needed before the day itself');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select throws_ok(format('select pg_temp.ask(%L, %L, %L, null, %L, %L)', :'sa', :'mom', 'class', :'c4', :'later'), '42501', null, 'a parent asks nobody');

-- Answering
select results_eq('select title, first_name, allowed from parent_slips()', $$values ('Zoo', 'Lerato', null::boolean)$$, 'a parent gets only the slips for their own child');
select is((select count(*)::int from permission_slips), 0, 'and reads no other slip');
select throws_ok(format('select answer_slip(%L, %L, true)', :'zoo', :'s2'), '42501', null, 'a parent can''t answer for another child');
select throws_ok(format('select answer_slip(%L, %L, true)', :'museum', :'s1'), '42501', null, 'or a slip that is not for their child');
select throws_ok(format('insert into slip_answers (slip_id, student_id, allowed, parent_name) values (%L, %L, true, %L)', :'zoo', :'s1', 'x'), '42501', null, 'or around the checks');
select throws_ok(format('select answer_slip(%L, %L, null)', :'zoo', :'s1'), '23502', null, 'an answer is yes or no');
select lives_ok(format('select answer_slip(%L, %L, true)', :'zoo', :'s1'), 'a parent says yes');
select lives_ok(format('select answer_slip(%L, %L, true)', :'zoo', :'s1'), 'twice is fine');
select results_eq('select allowed, answered_by_you from parent_slips()', $$values (true, true)$$, 'and sees their answer');
select is((select title from permission_slips), 'Zoo', 'an answered slip can be read for their own copy');
select throws_ok('select parent_name from slip_answers', '42501', null, 'without the name of who answered');
select tests.clear_authentication();
select tests.authenticate_as(:'dad');
select results_eq('select allowed, answered_by_you from parent_slips()', $$values (true, false)$$, 'the other parent sees it was answered');
select answer_slip(:'zoo', :'s1', false);
select tests.clear_authentication();
select is((select array_agg((details ->> 'allowed') order by created_at, id) from audit_log where action = 'permission_slip.answered' and entity_id = :'zoo' and actor_id = :'mom'), array['true'], 'the audit log keeps the first answer once');
select is((select count(*)::int from audit_log where action = 'permission_slip.answered' and entity_id = :'zoo' and actor_id = :'dad'), 1, 'and the change');
select is((select count(*)::int from slip_answers where slip_id = :'zoo'), 1, 'with one answer per learner');
select tests.authenticate_as(:'parent_b');
select throws_ok(format('select answer_slip(%L, %L, true)', :'zoo', :'s1'), '42501', null, 'another school''s parent answers nothing');
select is((select count(*)::int from parent_slips()), 0, 'and sees nothing');
select tests.clear_authentication();

-- Seeing the answers
select tests.authenticate_as(:'teacher');
select results_eq(format('select first_name, allowed, has_parent from slip_roster(%L, %L)', :'zoo', :'c4'),
  $$values ('Lerato', false, true), ('Sipho', null, false)$$, 'the teacher sees who answered, and who has no parent on EduFlow');
select is((select waiting from slip_waiting(:'c4')), 1, 'and how many still have to');
select is((select count(*)::int from slip_roster(:'zoo')), 0, 'but not the whole list');
select is((select count(*)::int from slip_roster(:'museum', :'c5')), 0, 'nor another class');
select is((select count(*)::int from slip_answers), 0, 'nor the answers directly');
select is((select count(*)::int from permission_slips), 1, 'nor a slip for a grade they do not teach');
select throws_ok('select * from slip_learners', '42501', null, 'the list of learners behind it is closed');
select throws_ok(format('select * from slip_alert_recipients(%L)', :'zoo'), '42501', null, 'and so are parents'' email addresses');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_other');
delete from permission_slips;
select is((select count(*)::int from permission_slips), 1, 'a teacher sees a slip for their grade but can''t remove the office''s');
select is((select count(*)::int from slip_roster(:'zoo', :'c4')), 0, 'or see another class''s answers');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select count(*)::int from slip_roster(:'zoo', :'c4')) + (select count(*)::int from slip_roster(:'zoo')), 0, 'a parent sees no list');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from permission_slips) + (select count(*)::int from slip_roster(:'zoo')) + (select count(*)::int from slip_waiting()), 0, 'another school sees nothing');
delete from permission_slips;
select tests.clear_authentication();
select is((select count(*)::int from permission_slips where school_id = :'sa'), 2, 'and removes nothing');
select tests.authenticate_as(:'admin_a', 'aal1');
select is((select count(*)::int from slip_roster(:'zoo')), 0, 'an admin without the second factor sees nothing');
select tests.clear_authentication();

-- Emails
update schools set parent_email_alerts = true where id = :'sa';
select is((select count(*)::int from slip_alert_recipients(:'zoo')), 0, 'nobody is emailed about a learner with an answer');
insert into guardianships (parent_id, student_id) values (:'dad', :'s2'), (:'mom', :'s2');
select is((select array_agg(distinct first_names[1]) from slip_alert_recipients(:'zoo')), array['Sipho'], 'only about the one without');
select is((select count(*)::int from slip_alert_recipients(:'zoo')), 2, 'both parents');
update profiles set email_alerts = false where id = :'dad';
select is((select count(*)::int from slip_alert_recipients(:'zoo')), 1, 'unless they turned emails off');

-- Reminding
select tests.authenticate_as(:'teacher');
select throws_ok(format('select remind_slip(%L)', :'zoo'), 'P0001', 'Parents were already emailed today. You can send a reminder tomorrow.', 'no reminder on the day it was sent');
select throws_ok(format('select remind_slip(%L)', :'museum'), '42501', null, 'a teacher reminds nobody about the office''s slip');
select throws_ok('update permission_slips set reminded_at = null', '42501', null, 'or around the limit');
select tests.clear_authentication();
update permission_slips set created_at = now() - interval '2 days';
select tests.authenticate_as(:'teacher_other');
select throws_ok(format('select remind_slip(%L)', :'zoo'), '42501', null, 'another class''s teacher sends no reminder');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select throws_ok(format('select remind_slip(%L)', :'zoo'), '42501', null, 'nor does another school');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select throws_ok(format('select remind_slip(%L)', :'zoo'), '42501', null, 'nor a parent');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
select is(remind_slip(:'zoo'), 1, 'the class''s teacher reminds who has not answered');
select throws_ok(format('select remind_slip(%L)', :'zoo'), 'P0001', 'Parents were already emailed today. You can send a reminder tomorrow.', 'once a day');
select tests.clear_authentication();
update schools set parent_email_alerts = false where id = :'sa';
select tests.authenticate_as(:'admin_a');
select throws_ok(format('select remind_slip(%L)', :'museum'), 'P0001', 'There is nobody to email: parent emails are off, or no parent has an account.', 'the office is told when no email would go out');
select tests.clear_authentication();
select is((select count(*)::int from permission_slips where reminded_at is not null), 1, 'and it does not count as sent');
delete from guardianships where student_id = :'s2';

-- Closing: the day to answer passed, then the day itself, then the learner left the class
update permission_slips set answer_by = :'yesterday', on_date = :'today' where id = :'zoo';
select tests.authenticate_as(:'mom');
select throws_ok(format('select answer_slip(%L, %L, true)', :'zoo', :'s1'), 'P0001', 'The time to answer has passed. Please contact the school.', 'nobody answers late');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
select throws_ok(format('select remind_slip(%L)', :'zoo'), 'P0001', 'The time to answer has passed.', 'or is reminded to');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select count(*)::int from parent_slips()), 1, 'but the slip stays until the day is over');
select tests.clear_authentication();
update permission_slips set on_date = :'yesterday' where id = :'zoo';
update students set status = 'withdrawn' where id = :'s1';
select tests.authenticate_as(:'mom');
select is((select count(*)::int from parent_slips()), 0, 'afterwards it is gone from the parent''s list');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select results_eq(format('select first_name, allowed from slip_roster(%L)', :'zoo'), $$values ('Lerato', false)$$, 'the office keeps the answer after the learner left');
delete from permission_slips where id = :'zoo';
select tests.clear_authentication();
select is((select count(*)::int from slip_answers), 0, 'removing a slip removes its answers');
select is((select count(*)::int from audit_log where entity_id = :'zoo' and action = 'permission_slip.answered'), 2, 'but not the audit log');

select * from finish();
rollback;
