-- Detentions and the earlier wording of incident reports: who can add, see and change them.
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
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher') returning id as c4 \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '5A', '2026-2027', 5, :'teacher_other') returning id as c5 \gset
insert into grade_heads (school_id, profile_id, grade) values (:'sa', :'head', 4);
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as s4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Gone', 'M', 'A-2', :'c4', 'withdrawn') returning id as gone \gset
insert into guardianships (parent_id, student_id) values (:'mom', :'s4');
select (now() at time zone 'Africa/Johannesburg')::date as today \gset
\set give 'insert into detentions (school_id, student_id, held_on, reason, created_by) values (%L, %L, %L::date + %s, %L, %L)'

-- Giving detention
select tests.authenticate_as(:'teacher');
select lives_ok(format(:'give', :'sa', :'s4', :'today', 0, 'Fighting', :'teacher'), 'a class teacher gives detention');
select lives_ok(format(:'give', :'sa', :'s4', :'today', 7, 'Late again', :'teacher'), 'also for next week');
select throws_ok(format(:'give', :'sa', :'s4', :'today', 0, ' ', :'teacher'), '23514', null, 'not without a reason');
select throws_ok(format(:'give', :'sa', :'s4', :'today', 0, 'x', :'admin_a'), '42501', null, 'not in someone else''s name');
select throws_ok(format(:'give', :'sa', :'gone', :'today', 0, 'x', :'teacher'), '42501', null, 'not to a learner who left');
select throws_ok(format(:'give', :'sa', :'s4', :'today', 4000, 'x', :'teacher'), '42501', null, 'not years ahead');
select throws_ok(format('insert into detentions (school_id, student_id, held_on, reason, created_by, created_at) values (%L, %L, %L, %L, %L, %L)',
  :'sa', :'s4', :'today', 'x', :'teacher', '2020-01-01'), '42501', null, 'the time it was written down cannot be chosen');
select throws_ok($$update detentions set reason = 'x'$$, '42501', null, 'the reason cannot be rewritten');
select throws_ok('delete from detentions', '42501', null, 'and nothing is deleted');
select id as d_now from detentions where reason = 'Fighting' \gset
select id as d_next from detentions where reason = 'Late again' \gset
select tests.clear_authentication();

select tests.authenticate_as(:'head');
select is((select count(*)::int from detentions), 2, 'the grade head sees them');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_other');
select is((select count(*)::int from detentions), 0, 'another class''s teacher does not');
select throws_ok(format(:'give', :'sa', :'s4', :'today', 0, 'x', :'teacher_other'), '42501', null, 'or give one');
select throws_ok(format('select record_detention(%L, %L, %L, %L)', :'d_now', 'attended', 'Me', ''), 'P0001', 'That detention could not be found.', 'or record one');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select count(*)::int from detentions), 0, 'a parent does not see them');
select throws_ok(format(:'give', :'sa', :'s4', :'today', 0, 'x', :'mom'), '42501', null, 'or give one');
select throws_ok(format('select record_detention(%L, %L, %L, %L)', :'d_now', 'attended', 'Me', ''), 'P0001', 'That detention could not be found.', 'or record one');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from detentions), 0, 'another school does not see them');
select throws_ok(format(:'give', :'sb', :'s4', :'today', 0, 'x', :'admin_b'), '42501', null, 'or give one to our learner');
select throws_ok(format('select record_detention(%L, %L, %L, %L)', :'d_now', 'cancelled', '', ''), 'P0001', 'That detention could not be found.', 'or record one');
select tests.clear_authentication();

-- What happened
select tests.authenticate_as(:'teacher');
select throws_ok(format('select record_detention(%L, %L, %L, %L)', :'d_next', 'attended', 'Mr K', ''), 'P0001', 'This detention has not happened yet.', 'not before the day');
select throws_ok(format('select record_detention(%L, %L, %L, %L)', :'d_now', 'attended', ' ', ''), 'P0001', 'Enter who supervised.', 'not without who supervised');
select throws_ok(format('select record_detention(%L, %L, %L, %L)', :'d_now', 'escaped', 'Mr K', ''), '23514', null, 'only a known outcome');
select lives_ok(format('select record_detention(%L, %L, %L, %L)', :'d_now', 'missed', 'Mr K', 'Went home'), 'the teacher records it');
select throws_ok(format('select record_detention(%L, %L, %L, %L)', :'d_now', 'attended', 'Mr K', ''), 'P0001',
  'This was already recorded. Ask an administrator to correct it.', 'but cannot change it afterwards');
select lives_ok(format('select record_detention(%L, %L, %L, %L)', :'d_next', 'cancelled', '', ''), 'one still to come can be cancelled');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select lives_ok(format('select record_detention(%L, %L, %L, %L)', :'d_now', 'attended', 'Mr K', 'Came late'), 'an admin corrects it');
select results_eq(format('select outcome, supervisor, note, recorded_by from detentions where id = %L', :'d_now'),
  format('values (%L, %L, %L, %L::uuid)', 'attended', 'Mr K', 'Came late', :'admin_a'), 'and it says who did');
select tests.clear_authentication();
select is((select array_agg(action order by id) from audit_log where entity_id = :'d_now'),
  array['detention.given', 'detention.missed', 'detention.attended'], 'every step is in the audit log');
select is((select details ->> 'from_note' from audit_log where entity_id = :'d_now' and action = 'detention.attended'), 'Went home', 'with what it said before');

-- Earlier wording of an incident report
select tests.authenticate_as(:'teacher');
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
  values (:'sa', :'s4', :'teacher', 'behavioural', 'high', 'Fight', 'He started it.', now()) returning id as inc \gset
update incidents set status = 'submitted' where id = :'inc';
select is((select count(*)::int from incident_versions), 0, 'nothing is kept while a report waits');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
update incidents set status = 'rejected', review_note = 'Only what you saw, please.' where id = :'inc';
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
update incidents set status = 'draft' where id = :'inc';
update incidents set description = 'I saw two learners pushing.', status = 'submitted' where id = :'inc';
select results_eq('select description, sent_back_note, sent_back_by from incident_versions',
  format('values (%L, %L, %L::uuid)', 'He started it.', 'Only what you saw, please.', :'admin_a'), 'the first wording is kept, with the reason and who sent it back');
select throws_ok($$update incident_versions set description = 'x'$$, '42501', null, 'it cannot be changed');
select throws_ok('delete from incident_versions', '42501', null, 'or deleted');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from incident_versions), 1, 'the admin sees it');
select throws_ok('delete from incident_versions', '42501', null, 'and cannot delete it either');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_other');
select is((select count(*)::int from incident_versions), 0, 'another class''s teacher does not');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select is((select count(*)::int from incident_versions), 0, 'nor a parent');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from incident_versions), 0, 'nor another school');
select tests.clear_authentication();

select * from finish();
rollback;
