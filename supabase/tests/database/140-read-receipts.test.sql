-- Read receipts: incident_reads / announcement_reads RLS, mark_incidents_read,
-- mark_announcements_read, incident_read_summary and announcement_seen_counts.
begin;
select plan(40);

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_4 \gset
select tests.create_user('teacher', :'sa') as teacher_6 \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_a2 \gset
select tests.create_user('parent', :'sa') as parent_6 \gset
select tests.create_user('parent', :'sa') as parent_gone \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher_4') returning id as c4 \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '6A', '2026-2027', 6, :'teacher_6') returning id as c6 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'Four', 'A-1', :'c4') returning id as s_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'Six', 'A-2', :'c6') returning id as s_6 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Dineo', 'Gone', 'A-3', :'c4', 'withdrawn') returning id as s_gone \gset
insert into guardianships (parent_id, student_id) values
  (:'parent_a', :'s_a'), (:'parent_a2', :'s_a'), (:'parent_6', :'s_6'), (:'parent_gone', :'s_gone');
update profiles set full_name = 'Amahle Parent' where id = :'parent_a';
update profiles set full_name = 'Bheki Parent' where id = :'parent_a2';

insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_a', :'teacher_4', 'positive', 'low', 'Approved', 'Staff only.', now(), 'approved', 'Well done.')
  returning id as inc_a \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_a', :'teacher_4', 'positive', 'low', 'Approved two', 'Staff only.', now(), 'approved', 'Good.')
  returning id as inc_a2 \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s_a', :'teacher_4', 'other', 'low', 'Waiting', 'Staff only.', now(), 'submitted')
  returning id as inc_submitted \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_6', :'teacher_6', 'positive', 'low', 'Other family', 'Staff only.', now(), 'approved', 'Nice.')
  returning id as inc_6 \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s_gone', :'teacher_4', 'positive', 'low', 'Withdrawn learner', 'Staff only.', now(), 'approved', 'Old.')
  returning id as inc_gone \gset

insert into announcements (school_id, title, body, audience) values (:'sa', 'Whole school', 'For everyone.', 'school')
  returning id as a_school \gset
insert into announcements (school_id, title, body, audience, grade) values (:'sa', 'Grade 4 trip', 'Grade 4 only.', 'grade', 4)
  returning id as a_g4 \gset
insert into announcements (school_id, title, body, audience, class_id) values (:'sa', '6A note', '6A only.', 'class', :'c6')
  returning id as a_c6 \gset
insert into announcements (school_id, title, body, audience) values (:'sb', 'Beta news', 'Beta only.', 'school')
  returning id as a_beta \gset

-- ---------------------------------------------------------------------------
-- Shape and grants
-- ---------------------------------------------------------------------------
select has_table('public', 'incident_reads', 'incident_reads exists');
select has_table('public', 'announcement_reads', 'announcement_reads exists');
select col_is_pk('public', 'incident_reads', array['incident_id', 'parent_id'], 'incident_reads key is (incident_id, parent_id)');
select col_is_pk('public', 'announcement_reads', array['announcement_id', 'profile_id'], 'announcement_reads key is (announcement_id, profile_id)');
select ok(not has_table_privilege('anon', 'public.incident_reads', 'select'), 'anon cannot read incident_reads');
select ok(not has_table_privilege('authenticated', 'public.incident_reads', 'update')
          and not has_table_privilege('authenticated', 'public.incident_reads', 'delete'),
  'clients cannot update or delete incident reads');
select ok(not has_table_privilege('authenticated', 'public.announcement_reads', 'update')
          and not has_table_privilege('authenticated', 'public.announcement_reads', 'delete'),
  'clients cannot update or delete announcement reads');
select ok(not has_column_privilege('authenticated', 'public.incident_reads', 'read_at', 'insert'),
  'clients cannot choose read_at');
select ok(not has_function_privilege('anon', 'public.mark_incidents_read(uuid[])', 'execute'),
  'anon cannot mark incidents read');

-- ---------------------------------------------------------------------------
-- Parent marks incidents
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'parent_a');
select is(
  public.mark_incidents_read(array[:'inc_a', :'inc_submitted', :'inc_6', :'inc_gone']::uuid[]),
  1, 'parent marks only their own child''s approved update');
select is((select count(*)::int from incident_reads), 1, 'parent sees only their own read');
select throws_ok(
  format($$insert into incident_reads (incident_id, parent_id) values (%L, %L)$$, :'inc_6', :'parent_a'),
  '42501', null, 'parent cannot insert a read for another family''s update');
select throws_ok(
  format($$insert into incident_reads (incident_id, parent_id) values (%L, %L)$$, :'inc_submitted', :'parent_a'),
  '42501', null, 'parent cannot insert a read for an unapproved update');
select throws_ok(
  format($$insert into incident_reads (incident_id, parent_id) values (%L, %L)$$, :'inc_a2', :'parent_a2'),
  '42501', null, 'parent cannot insert a read as another parent');
select lives_ok(
  format($$insert into incident_reads (incident_id, parent_id) values (%L, %L)$$, :'inc_a2', :'parent_a'),
  'parent can insert their own read for their child''s approved update');
select tests.clear_authentication();

-- First read wins
update incident_reads set read_at = '2026-10-01 08:00+02' where incident_id = :'inc_a' and parent_id = :'parent_a';
select tests.authenticate_as(:'parent_a');
select is(public.mark_incidents_read(array[:'inc_a']::uuid[]), 0, 'marking again inserts nothing');
select tests.clear_authentication();
select is(
  (select read_at from incident_reads where incident_id = :'inc_a' and parent_id = :'parent_a'),
  '2026-10-01 08:00+02'::timestamptz, 'the first read time is kept');

select tests.authenticate_as(:'parent_gone');
select is(public.mark_incidents_read(array[:'inc_gone', :'inc_a']::uuid[]), 1, 'a parent of a withdrawn learner records the updates they can still see, and no others');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_4');
select is(public.mark_incidents_read(array[:'inc_a']::uuid[]), 0, 'teachers do not record incident reads');
select is((select count(*)::int from incident_reads), 0, 'teachers cannot see incident reads');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a2');
select is((select count(*)::int from incident_reads), 0, 'another parent of the same child does not see the reads');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Admin summary
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from incident_reads), 3, 'admin reads all reads for their school''s incidents');
select results_eq(
  format($$select parent_id, full_name, read_at from public.incident_read_summary(%L)$$, :'inc_a'),
  format($$values (%L::uuid, 'Amahle Parent'::text, '2026-10-01 08:00+02'::timestamptz), (%L::uuid, 'Bheki Parent'::text, null::timestamptz)$$,
         :'parent_a', :'parent_a2'),
  'summary lists every linked parent, read first, unread with no time');
select is((select count(*)::int from public.incident_read_summary(:'inc_6')), 1, 'summary of an unread update lists its parent');
select throws_ok(
  format($$insert into incident_reads (incident_id, parent_id) values (%L, %L)$$, :'inc_6', :'admin_a'),
  '42501', null, 'admin cannot insert incident reads');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from public.incident_read_summary(:'inc_a')), 0, 'another school''s admin gets no summary');
select is((select count(*)::int from incident_reads), 0, 'another school''s admin sees no reads');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from public.incident_read_summary(:'inc_a')), 0, 'parents get no summary');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Announcements
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'parent_a');
select is(
  public.mark_announcements_read(array[:'a_school', :'a_g4', :'a_c6', :'a_beta']::uuid[]),
  2, 'parent marks only announcements meant for them');
select throws_ok(
  format($$insert into announcement_reads (announcement_id, profile_id) values (%L, %L)$$, :'a_c6', :'parent_a'),
  '42501', null, 'parent cannot insert a read for an announcement not meant for them');
select is(public.mark_announcements_read(array[:'a_school']::uuid[]), 0, 'announcement first read wins');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_6');
select is(public.mark_announcements_read(array[:'a_school', :'a_g4', :'a_c6']::uuid[]), 2, 'grade 6 parent marks school and 6A');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_6');
select is(public.mark_announcements_read(array[:'a_school', :'a_g4', :'a_c6', :'a_beta']::uuid[]), 2, 'teacher marks only announcements meant for them');
select is((select count(*)::int from announcement_reads), 2, 'teacher sees only their own announcement reads');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select is(public.mark_announcements_read(array[:'a_school']::uuid[]), 0, 'admins do not record announcement reads');
select is((select count(*)::int from announcement_reads), 6, 'admin reads all announcement reads for their school');
select results_eq(
  format($$select announcement_id, parents from public.announcement_seen_counts(array[%L, %L, %L, %L]::uuid[]) order by parents desc, announcement_id$$,
         :'a_school', :'a_g4', :'a_c6', :'a_beta'),
  format($$select * from (values (%L::uuid, 2), (%L::uuid, 1), (%L::uuid, 1)) v(id, n) order by n desc, id$$,
         :'a_school', :'a_g4', :'a_c6'),
  'seen counts count parents only, for own-school announcements');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from public.announcement_seen_counts(array[:'a_school']::uuid[])), 0,
  'another school''s admin gets no seen counts');
select is((select count(*)::int from announcement_reads), 0, 'another school''s admin sees no announcement reads');
select tests.clear_authentication();

-- Cascades
delete from announcements where id = :'a_school';
select is((select count(*)::int from announcement_reads where announcement_id = :'a_school'), 0, 'deleting an announcement removes its reads');

select * from finish();
rollback;
