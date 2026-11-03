-- School announcements: constraints, admin management, teacher/parent visibility by
-- audience, audit entries and the service-role-only email candidate function.
begin;
select plan(43);

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_g4 \gset
select tests.create_user('teacher', :'sa') as teacher_g6 \gset
select tests.create_user('teacher', :'sa') as teacher_none \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset
select tests.create_user('parent', :'sa') as parent_4a \gset
select tests.create_user('parent', :'sa') as parent_4b \gset
select tests.create_user('parent', :'sa') as parent_6 \gset
select tests.create_user('parent', :'sa') as parent_withdrawn \gset
select tests.create_user('parent', :'sb') as parent_b \gset
select tests.create_user('super_admin', null) as super \gset

-- Alpha: 4A and 4B are Grade 4, 6A is Grade 6. teacher_g4 teaches 4A (homeroom), teacher_g6 teaches 6A (class_teachers).
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher_g4') returning id as c4a \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sa', '4B', '2026-2027', 4) returning id as c4b \gset
insert into classes (school_id, name, academic_year, grade)
  values (:'sa', '6A', '2026-2027', 6) returning id as c6a \gset
insert into class_teachers (class_id, teacher_id) values (:'c6a', :'teacher_g6');
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sb', 'B4', '2026-2027', 4, :'teacher_b') returning id as cb \gset

insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Ayanda', 'Four', 'A-1', :'c4a') returning id as s4a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Bongi', 'Four', 'A-2', :'c4b') returning id as s4b \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Cebo', 'Six', 'A-3', :'c6a') returning id as s6 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Dineo', 'Gone', 'A-4', :'c4a', 'withdrawn') returning id as s_gone \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Elias', 'Beta', 'B-1', :'cb') returning id as s_b \gset
insert into guardianships (parent_id, student_id) values
  (:'parent_4a', :'s4a'), (:'parent_4b', :'s4b'), (:'parent_6', :'s6'),
  (:'parent_withdrawn', :'s_gone'), (:'parent_b', :'s_b');

-- Fixtures inserted as postgres (privileged): one of each audience in Alpha, one in Beta.
insert into announcements (school_id, title, body, audience) values (:'sa', 'Whole school', 'For everyone.', 'school')
  returning id as a_school \gset
insert into announcements (school_id, title, body, audience, grade) values (:'sa', 'Grade 4 trip', 'Grade 4 only.', 'grade', 4)
  returning id as a_g4 \gset
insert into announcements (school_id, title, body, audience, class_id) values (:'sa', '6A note', '6A only.', 'class', :'c6a')
  returning id as a_c6a \gset
insert into announcements (school_id, title, body, audience, class_id) values (:'sa', '4B note', '4B only.', 'class', :'c4b')
  returning id as a_c4b \gset
insert into announcements (school_id, title, body, audience) values (:'sb', 'Beta news', 'Beta only.', 'school')
  returning id as a_beta \gset

-- Constraints -------------------------------------------------------------------
select has_table('public', 'announcements', 'announcements table exists');
select throws_ok(format($$insert into announcements (school_id, title, body, audience, grade) values (%L, 'x', 'y', 'school', 4)$$, :'sa'),
  '23514', null, 'school-wide announcement cannot have a grade');
select throws_ok(format($$insert into announcements (school_id, title, body, audience) values (%L, 'x', 'y', 'grade')$$, :'sa'),
  '23514', null, 'grade announcement needs a grade');
select throws_ok(format($$insert into announcements (school_id, title, body, audience, grade, class_id) values (%L, 'x', 'y', 'class', 4, %L)$$, :'sa', :'c4a'),
  '23514', null, 'class announcement cannot also have a grade');
select throws_ok(format($$insert into announcements (school_id, title, body, audience, grade) values (%L, 'x', 'y', 'grade', 13)$$, :'sa'),
  '23514', null, 'grade must be 0-12');
select throws_ok(format($$insert into announcements (school_id, title, body) values (%L, %L, 'y')$$, :'sa', repeat('t', 121)),
  '23514', null, 'title is at most 120 characters');
select throws_ok(format($$insert into announcements (school_id, title, body) values (%L, 'x', %L)$$, :'sa', repeat('b', 2001)),
  '23514', null, 'body is at most 2000 characters');
select throws_ok(format($$insert into announcements (school_id, title, body) values (%L, '   ', 'y')$$, :'sa'),
  '23514', null, 'title cannot be blank');
select throws_ok(format($$insert into announcements (school_id, title, body, audience, class_id) values (%L, 'x', 'y', 'class', %L)$$, :'sa', :'cb'),
  'P0001', 'announcement class must belong to the announcement''s school', 'class must belong to the same school');

-- Admin management --------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from announcements), 4, 'admin reads all of their school''s announcements');
select lives_ok(format($$insert into announcements (school_id, title, body, audience, grade, pinned) values (%L, 'Admin made', 'Hello.', 'grade', 6, true)$$, :'sa'),
  'admin can create an announcement');
select is((select created_by from announcements where title = 'Admin made'), :'admin_a'::uuid, 'created_by is the admin');
select lives_ok(format($$update announcements set title = 'Admin edited', pinned = false where id = %L$$, :'a_school'),
  'admin can edit an announcement');
select is((select title from announcements where id = :'a_school'), 'Admin edited', 'edit is saved');
select throws_ok(format($$update announcements set created_by = %L where id = %L$$, :'admin_b', :'a_school'),
  'P0001', 'announcements.created_by is immutable', 'admin cannot change created_by');
select throws_ok(format($$insert into announcements (school_id, title, body) values (%L, 'Other school', 'No.')$$, :'sb'),
  '42501', null, 'admin cannot create for another school');
select lives_ok(format($$delete from announcements where id = %L$$, :'a_c4b'), 'admin can delete an announcement');
select is((select count(*)::int from announcements where id = :'a_c4b'), 0, 'deleted announcement is gone');
select tests.clear_authentication();

select is((select count(*)::int from audit_log where school_id = :'sa' and entity = 'announcement' and actor_id = :'admin_a'),
  3, 'create, edit and delete are audited');
select is((select array_agg(action order by id) from audit_log where entity = 'announcement' and actor_id = :'admin_a'),
  array['announcement.created', 'announcement.updated', 'announcement.deleted'], 'audit actions are named');

-- Admin of another school -------------------------------------------------------
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from announcements where school_id = :'sa'), 0, 'admin of another school reads none');
update announcements set title = 'Hijacked' where id = :'a_g4';
delete from announcements where id = :'a_g4';
select tests.clear_authentication();
select is((select title from announcements where id = :'a_g4'), 'Grade 4 trip', 'admin of another school cannot edit or delete');

-- Teachers ------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_g4');
select is((select array_agg(title order by title) from announcements),
  array['Admin edited', 'Grade 4 trip'], 'Grade 4 teacher reads school-wide and Grade 4');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_g6');
select is((select array_agg(title order by title) from announcements),
  array['6A note', 'Admin edited', 'Admin made'], 'Grade 6 teacher reads school-wide, Grade 6 and their class');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_none');
select is((select array_agg(title) from announcements), array['Admin edited'], 'teacher with no classes reads school-wide only');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_b');
select is((select array_agg(title) from announcements), array['Beta news'], 'teacher of another school reads only their own school''s');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_g4');
select throws_ok(format($$insert into announcements (school_id, title, body) values (%L, 'Teacher made', 'No.')$$, :'sa'),
  '42501', null, 'teacher cannot create announcements');
update announcements set title = 'Teacher edit' where id = :'a_g4';
delete from announcements where id = :'a_g4';
select tests.clear_authentication();
select is((select title from announcements where id = :'a_g4'), 'Grade 4 trip', 'teacher cannot edit or delete');

-- Parents -------------------------------------------------------------------------
select tests.authenticate_as(:'parent_4a');
select is((select array_agg(title order by title) from announcements),
  array['Admin edited', 'Grade 4 trip'], 'parent of a Grade 4 child reads school-wide and Grade 4');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_4b');
select is((select array_agg(title order by title) from announcements),
  array['Admin edited', 'Grade 4 trip'], 'parent in another Grade 4 class reads the Grade 4 announcement');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_6');
select is((select array_agg(title order by title) from announcements),
  array['6A note', 'Admin edited', 'Admin made'], 'parent of a 6A child reads school-wide, Grade 6 and 6A');
select is((select count(*)::int from announcements where id = :'a_g4'), 0, 'parent of another grade cannot read the Grade 4 announcement');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_4a');
select is((select count(*)::int from announcements where id = :'a_c6a'), 0, 'parent of another class cannot read a class announcement');
select throws_ok(format($$insert into announcements (school_id, title, body) values (%L, 'Parent made', 'No.')$$, :'sa'),
  '42501', null, 'parent cannot create announcements');
update announcements set title = 'Parent edit' where id = :'a_g4';
delete from announcements where id = :'a_g4';
select tests.clear_authentication();
select is((select title from announcements where id = :'a_g4'), 'Grade 4 trip', 'parent cannot edit or delete');

select tests.authenticate_as(:'parent_withdrawn');
select is((select count(*)::int from announcements), 0, 'parent of a withdrawn learner reads none');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_b');
select is((select array_agg(title) from announcements), array['Beta news'], 'parent at another school reads only that school''s');
select tests.clear_authentication();

-- Super-admin -----------------------------------------------------------------------
select tests.authenticate_as(:'super');
select ok((select count(*)::int from announcements where id in (:'a_g4', :'a_beta')) = 2, 'super-admin reads every school''s announcements');
select tests.clear_authentication();

-- Email candidates (service role only) ------------------------------------------------
select tests.authenticate_as(:'admin_a');
select throws_ok(format($$select * from public.announcement_email_candidates(%L)$$, :'a_g4'),
  '42501', null, 'admin cannot list email candidates');
select tests.clear_authentication();

select tests.authenticate_as_service_role();
select is((select array_agg(guardian_id order by guardian_id) from public.announcement_email_candidates(:'a_g4')),
  (select array_agg(x order by x) from unnest(array[:'parent_4a', :'parent_4b']::uuid[]) x),
  'grade candidates are guardians of active learners in that grade');
select is((select array_agg(guardian_id) from public.announcement_email_candidates(:'a_c6a')),
  array[:'parent_6']::uuid[], 'class candidates are guardians of that class');
select is((select count(*)::int from public.announcement_email_candidates(:'a_school')), 3,
  'school-wide candidates are every guardian of an active learner in the school');
select ok((select bool_and(c.title = 'Admin edited' and c.school_alerts and c.email_alerts and c.email_confirmed)
           from public.announcement_email_candidates(:'a_school') c), 'candidates carry title and opt-out facts');
select tests.clear_authentication();

select * from finish();
rollback;
