-- Parents lose access to a learner once the school withdraws them, and get it back if the
-- learner is re-admitted. Parents of active learners in the same class are unaffected.
begin;
select plan(12);

select tests.create_school('Alpha', 'WLA') as sa \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select full_name as teacher_name from profiles where id = :'teacher' \gset
select tests.create_user('parent', :'sa') as parent_active \gset
select tests.create_user('parent', :'sa') as parent_gone \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher') returning id as c4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'Here', 'W-1', :'c4') returning id as s_active \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Dineo', 'Gone', 'W-2', :'c4', 'withdrawn') returning id as s_gone \gset
insert into guardianships (parent_id, student_id) values (:'parent_active', :'s_active'), (:'parent_gone', :'s_gone');

insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_active', :'teacher', 'positive', 'low', 'Here', 'Staff only.', now(), 'approved', 'Well done.')
  returning id as inc_active \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_gone', :'teacher', 'positive', 'low', 'Gone', 'Staff only.', now(), 'approved', 'Old news.')
  returning id as inc_gone \gset

select tests.authenticate_as(:'parent_gone');
select is((select count(*)::int from students), 0, 'parent cannot see a withdrawn learner');
select is((select count(*)::int from classes), 0, 'parent cannot see a withdrawn learner''s class');
select is(public.class_homeroom_name(:'c4'), null, 'parent cannot see a withdrawn learner''s homeroom teacher');
select is((select count(*)::int from parent_incidents), 0, 'parent cannot see a withdrawn learner''s updates');
select is(public.mark_incidents_read(array[:'inc_gone']::uuid[]), 0, 'parent records no reads of a withdrawn learner''s updates');
select throws_ok(
  format($$insert into incident_reads (incident_id, parent_id) values (%L, %L)$$, :'inc_gone', :'parent_gone'),
  '42501', null, 'parent cannot insert a read for a withdrawn learner''s update');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_active');
select is((select count(*)::int from students), 1, 'parent of an active learner still sees them');
select is((select count(*)::int from classes), 1, 'parent of an active learner still sees the class');
select is(public.class_homeroom_name(:'c4'), :'teacher_name', 'parent of an active learner still sees the homeroom teacher');
select is((select count(*)::int from parent_incidents), 1, 'parent of an active learner still sees their updates');
select tests.clear_authentication();

-- Re-admitting the learner restores access: the link to the parent was kept.
update students set status = 'active' where id = :'s_gone';
select tests.authenticate_as(:'parent_gone');
select is((select count(*)::int from students), 1, 'parent sees a re-admitted learner again');
select is((select count(*)::int from parent_incidents), 1, 'parent sees a re-admitted learner''s updates again');
select tests.clear_authentication();

select * from finish();
rollback;
