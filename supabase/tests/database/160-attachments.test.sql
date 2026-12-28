-- Attachments: bucket, attachments table (shape, integrity trigger, RLS, audit) and the
-- storage.objects policies' helpers and select policy.
begin;
select plan(64);

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_rep \gset
select tests.create_user('teacher', :'sa') as teacher_other \gset
select tests.create_user('teacher', :'sa') as teacher_head \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_other \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher_rep') returning id as c4 \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '5A', '2026-2027', 5, :'teacher_other') returning id as c5 \gset
insert into grade_heads (school_id, profile_id, grade) values (:'sa', :'teacher_head', 4);
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'Four', 'A-1', :'c4') returning id as s4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'Five', 'A-2', :'c5') returning id as s5 \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s4'), (:'parent_other', :'s5');

insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s4', :'teacher_rep', 'other', 'low', 'Draft', 'Staff only.', now(), 'draft')
  returning id as inc_draft \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'s4', :'teacher_rep', 'other', 'low', 'Submitted', 'Staff only.', now(), 'submitted')
  returning id as inc_sub \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s4', :'teacher_rep', 'positive', 'low', 'Approved', 'Staff only.', now(), 'approved', 'Well done.')
  returning id as inc_appr \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s5', :'teacher_other', 'positive', 'low', 'Other class', 'Staff only.', now(), 'approved', 'Nice.')
  returning id as inc_other \gset

insert into announcements (school_id, title, body, audience) values (:'sa', 'Whole school', 'For everyone.', 'school')
  returning id as a_school \gset
insert into announcements (school_id, title, body, audience, class_id) values (:'sa', '5A note', '5A only.', 'class', :'c5')
  returning id as a_c5 \gset

select format('%s/incident/%s/%s-one.png', :'sa', :'inc_draft', gen_random_uuid()) as p_draft1 \gset
select format('%s/incident/%s/%s-two.pdf', :'sa', :'inc_draft', gen_random_uuid()) as p_draft2 \gset
select format('%s/incident/%s/%s-sub.png', :'sa', :'inc_sub', gen_random_uuid()) as p_sub \gset
select format('%s/incident/%s/%s-shared.png', :'sa', :'inc_appr', gen_random_uuid()) as p_shared \gset
select format('%s/incident/%s/%s-hidden.pdf', :'sa', :'inc_appr', gen_random_uuid()) as p_hidden \gset
select format('%s/incident/%s/%s-other.png', :'sa', :'inc_other', gen_random_uuid()) as p_other \gset
select format('%s/announcement/%s/%s-school.pdf', :'sa', :'a_school', gen_random_uuid()) as p_school \gset
select format('%s/announcement/%s/%s-c5.pdf', :'sa', :'a_c5', gen_random_uuid()) as p_c5 \gset

-- ---------------------------------------------------------------------------
-- Shape, bucket and grants
-- ---------------------------------------------------------------------------
select has_table('public', 'attachments', 'attachments exists');
select ok((select relrowsecurity from pg_class where oid = 'public.attachments'::regclass), 'attachments has RLS on');
select ok(
  (select not b.public and b.file_size_limit = 5242880
          and b.allowed_mime_types @> array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
          and cardinality(b.allowed_mime_types) = 4
   from storage.buckets b where b.id = 'attachments'),
  'the attachments bucket is private, 5 MB, JPEG/PNG/WebP/PDF only');
select ok(not has_table_privilege('anon', 'public.attachments', 'select'), 'anon cannot read attachments');
select ok(has_column_privilege('authenticated', 'public.attachments', 'shared_with_parents', 'update'),
  'clients may update shared_with_parents');
select ok(not has_column_privilege('authenticated', 'public.attachments', 'file_name', 'update')
          and not has_column_privilege('authenticated', 'public.attachments', 'path', 'update'),
  'clients cannot update other columns');
select policies_are('storage', 'objects',
  array['attachments_objects_select', 'attachments_objects_insert', 'attachments_objects_delete',
        'learning_plans_objects_select', 'learning_plans_objects_insert', 'learning_plans_objects_delete'],
  'storage.objects has only the attachments and learning plans policies (no update policy)');

-- ---------------------------------------------------------------------------
-- Integrity (as postgres)
-- ---------------------------------------------------------------------------
select throws_ok(
  format($$insert into attachments (school_id, incident_id, announcement_id, path, file_name, size_bytes, mime_type)
           values (%L, %L, %L, %L, 'x.png', 10, 'image/png')$$, :'sa', :'inc_draft', :'a_school', :'p_draft1'),
  '23514', null, 'an attachment belongs to exactly one item');
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type)
           values (%L, %L, %L, 'x.png', 10, 'image/png')$$, :'sb', :'inc_draft', :'p_draft1'),
  'P0001', 'attachment school_id must match its item''s school', 'school must match the incident''s school');
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type)
           values (%L, %L, %L, 'x.png', 10, 'image/png')$$, :'sa', :'inc_draft', :'p_sub'),
  'P0001', 'attachment path must be {school}/{kind}/{item}/{uuid}-{name}', 'path must sit in the item''s folder');
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type)
           values (%L, %L, %L, 'x.gif', 10, 'image/gif')$$, :'sa', :'inc_draft', :'p_draft1'),
  '23514', null, 'only JPEG, PNG, WebP and PDF');
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type)
           values (%L, %L, %L, 'x.png', 5242881, 'image/png')$$, :'sa', :'inc_draft', :'p_draft1'),
  '23514', null, 'at most 5 MB');
select throws_ok(
  format($$insert into attachments (school_id, announcement_id, path, file_name, size_bytes, mime_type, shared_with_parents)
           values (%L, %L, %L, 'x.pdf', 10, 'application/pdf', true)$$, :'sa', :'a_school', :'p_school'),
  '23514', null, 'announcement files are never "shared with parents"');

-- Fixtures inserted as postgres.
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
  values (:'sa', :'inc_sub', :'p_sub', 'sub.png', 10, 'image/png', :'teacher_rep') returning id as att_sub \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by, shared_with_parents)
  values (:'sa', :'inc_appr', :'p_shared', 'shared.png', 10, 'image/png', :'teacher_rep', true) returning id as att_shared \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
  values (:'sa', :'inc_appr', :'p_hidden', 'hidden.pdf', 10, 'application/pdf', :'teacher_rep') returning id as att_hidden \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by, shared_with_parents)
  values (:'sa', :'inc_other', :'p_other', 'other.png', 10, 'image/png', :'teacher_other', true) returning id as att_other \gset
insert into attachments (school_id, announcement_id, path, file_name, size_bytes, mime_type, uploaded_by)
  values (:'sa', :'a_school', :'p_school', 'school.pdf', 10, 'application/pdf', :'admin_a') returning id as att_school \gset
insert into attachments (school_id, announcement_id, path, file_name, size_bytes, mime_type, uploaded_by)
  values (:'sa', :'a_c5', :'p_c5', 'c5.pdf', 10, 'application/pdf', :'admin_a') returning id as att_c5 \gset

select throws_ok(
  format($$update attachments set file_name = 'renamed.png' where id = %L$$, :'att_sub'),
  'P0001', 'Only the "Share with parents" setting of a file can change.', 'only shared_with_parents may change');

-- ---------------------------------------------------------------------------
-- Reporting teacher: draft files
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_rep');
select ok(public.attachment_upload_allowed(:'p_draft1'), 'reporter may upload an object for their draft');
select ok(not public.attachment_upload_allowed(:'p_sub'), 'reporter may not upload for a submitted incident');
select ok(not public.attachment_upload_allowed(replace(:'p_draft1', :'sa', :'sb')), 'not into another school''s folder');
select ok(not public.attachment_upload_allowed(replace(:'p_draft1', '-one.png', '-../x.png')), 'not with an unsafe name');
select ok(not public.attachment_upload_allowed(:'sa' || '/incident/' || :'inc_draft'), 'not with a short path');
select lives_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'one.png', 100, 'image/png', %L)$$, :'sa', :'inc_draft', :'p_draft1', :'teacher_rep'),
  'reporter adds a file to their draft');
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'two.pdf', 100, 'application/pdf', %L)$$, :'sa', :'inc_draft', :'p_draft2', :'teacher_other'),
  '42501', null, 'uploaded_by must be the caller');
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by, shared_with_parents)
           values (%L, %L, %L, 'two.pdf', 100, 'application/pdf', %L, true)$$, :'sa', :'inc_draft', :'p_draft2', :'teacher_rep'),
  '42501', null, 'teachers cannot share with parents');
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'more.png', 100, 'image/png', %L)$$,
         :'sa', :'inc_sub', format('%s/incident/%s/%s-more.png', :'sa', :'inc_sub', gen_random_uuid()), :'teacher_rep'),
  '42501', null, 'reporter cannot add files once submitted');
select throws_ok(
  format($$insert into attachments (school_id, announcement_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'x.pdf', 100, 'application/pdf', %L)$$,
         :'sa', :'a_school', format('%s/announcement/%s/%s-x.pdf', :'sa', :'a_school', gen_random_uuid()), :'teacher_rep'),
  '42501', null, 'teachers cannot add announcement files');
select is((select count(*)::int from attachments where incident_id = :'inc_draft'), 1, 'reporter sees their draft''s file');
select ok(public.attachment_path_deletable(:'p_draft1'), 'reporter may remove their own draft file');
select ok(not public.attachment_path_deletable(:'p_sub'), 'reporter may not remove a file once submitted');
update attachments set shared_with_parents = true where id = :'att_sub';
select tests.clear_authentication();
select is((select shared_with_parents from attachments where id = :'att_sub'), false, 'teachers cannot share an existing file');

-- Limit: 5 per item (as postgres; the trigger applies to every session).
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
select :'sa', :'inc_draft', format('%s/incident/%s/%s-n%s.png', :'sa', :'inc_draft', gen_random_uuid(), g), 'n.png', 10, 'image/png', :'teacher_rep'
from generate_series(1, 4) g;
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'six.png', 10, 'image/png', %L)$$, :'sa', :'inc_draft', :'p_draft2', :'teacher_rep'),
  'P0001', 'You can add up to 5 files.', 'an item has at most 5 files');
select tests.authenticate_as(:'teacher_rep');
select ok(not public.attachment_upload_allowed(:'p_draft2'), 'no object uploads once an item has 5 files');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Staff reads follow the incident's RLS
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_other');
select is((select count(*)::int from attachments where incident_id in (:'inc_draft', :'inc_sub', :'inc_appr')), 0,
  'a teacher of another class sees none of the class''s files');
select is((select count(*)::int from attachments where incident_id = :'inc_other'), 1, 'a teacher sees their own class''s files');
select ok(not public.attachment_upload_allowed(:'p_draft2'), 'a teacher of another class cannot upload to the draft');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_head');
select is((select count(*)::int from attachments where incident_id in (:'inc_sub', :'inc_appr')), 3, 'the grade head sees submitted and approved files');
select is((select count(*)::int from attachments where incident_id = :'inc_draft'), 0, 'the grade head does not see draft files');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from attachments where incident_id is not null), 4, 'admin sees every non-draft incident file of the school');
select is((select count(*)::int from attachments where announcement_id is not null), 2, 'admin sees every announcement file of the school');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from attachments), 0, 'another school''s admin sees nothing');
select ok(not public.attachment_upload_allowed(:'p_school'), 'another school''s admin cannot upload into this school');
update attachments set shared_with_parents = true where id = :'att_hidden';
select tests.clear_authentication();
select is((select shared_with_parents from attachments where id = :'att_hidden'), false, 'another school''s admin cannot share');

select tests.authenticate_as(:'teacher_b');
select is((select count(*)::int from attachments), 0, 'another school''s teacher sees nothing');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Parents: shared files on approved updates of their child only
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'parent_a');
select results_eq(
  'select file_name from attachments where incident_id is not null order by file_name',
  $$values ('shared.png'::text)$$,
  'parent sees only the shared file on their child''s approved update');
select is((select count(*)::int from attachments where announcement_id is not null), 1, 'parent sees files of announcements meant for them');
update attachments set shared_with_parents = true where id = :'att_hidden';
select throws_ok(
  format($$insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'p.png', 10, 'image/png', %L)$$,
         :'sa', :'inc_appr', format('%s/incident/%s/%s-p.png', :'sa', :'inc_appr', gen_random_uuid()), :'parent_a'),
  '42501', null, 'parents cannot add files');
select ok(not public.attachment_path_deletable(:'p_shared'), 'parents cannot remove files');
select tests.clear_authentication();
select is((select shared_with_parents from attachments where id = :'att_hidden'), false, 'parents cannot share files');

select tests.authenticate_as(:'parent_other');
select results_eq(
  'select file_name from attachments order by file_name',
  $$values ('c5.pdf'::text), ('other.png'::text), ('school.pdf'::text)$$,
  'another parent sees only their own child''s shared file and their announcements'' files');
select tests.clear_authentication();

-- A shared file stops showing when the update is withdrawn.
update incidents set status = 'withdrawn' where id = :'inc_other';
select tests.authenticate_as(:'parent_other');
select is((select count(*)::int from attachments where incident_id is not null), 0, 'withdrawn updates show no files to parents');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Admin shares and removes
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select lives_ok(format($$update attachments set shared_with_parents = true where id = %L$$, :'att_hidden'), 'admin shares a file');
select throws_ok(
  format($$update attachments set file_name = 'x.pdf' where id = %L$$, :'att_hidden'),
  '42501', null, 'admin cannot rename a file');
select ok(public.attachment_path_deletable(:'p_sub'), 'admin may remove an incident file');
select ok(public.attachment_upload_allowed(format('%s/announcement/%s/%s-new.pdf', :'sa', :'a_school', gen_random_uuid())),
  'admin may upload announcement files');
select lives_ok(format($$delete from attachments where id = %L$$, :'att_sub'), 'admin removes a file');
select tests.clear_authentication();
select is((select shared_with_parents from attachments where id = :'att_hidden'), true, 'the share was saved');
select is((select count(*)::int from attachments where id = :'att_sub'), 0, 'the file was removed');

select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from attachments where incident_id = :'inc_appr'), 2, 'parent now sees both shared files');
select tests.clear_authentication();

-- Teachers cannot delete files once submitted (RLS hides the row from delete).
select tests.authenticate_as(:'teacher_rep');
delete from attachments where id = :'att_shared';
select tests.clear_authentication();
select is((select count(*)::int from attachments where id = :'att_shared'), 1, 'reporter cannot remove a file after submitting');

-- ---------------------------------------------------------------------------
-- Audit
-- ---------------------------------------------------------------------------
select ok(exists (select 1 from audit_log where action = 'attachment.uploaded' and entity_id = :'att_sub'), 'uploads are audited');
select ok(exists (select 1 from audit_log where action = 'attachment.shared' and entity_id = :'att_hidden' and actor_id = :'admin_a'),
  'sharing is audited with the admin');
select ok(exists (select 1 from audit_log where action = 'attachment.deleted' and entity_id = :'att_sub' and actor_id = :'admin_a'),
  'removals are audited with who removed');

-- ---------------------------------------------------------------------------
-- storage.objects select policy (objects inserted as postgres)
-- ---------------------------------------------------------------------------
insert into storage.objects (bucket_id, name, owner_id) values
  ('attachments', :'p_shared', :'teacher_rep'),
  ('attachments', :'p_other', :'teacher_other'),
  ('attachments', :'p_draft2', :'teacher_rep');

select tests.authenticate_as(:'parent_a');
select results_eq(
  $$select name from storage.objects where bucket_id = 'attachments'$$,
  format($$values (%L::text)$$, :'p_shared'),
  'parent can read only the object of a file they can see');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_rep');
select is((select count(*)::int from storage.objects where bucket_id = 'attachments' and name in (:'p_shared', :'p_draft2')), 2,
  'reporter reads registered files they can see and their own unregistered upload');
select is((select count(*)::int from storage.objects where bucket_id = 'attachments' and name = :'p_other'), 0,
  'reporter cannot read another class''s object');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from storage.objects where bucket_id = 'attachments'), 0, 'another school''s admin reads no objects');
select tests.clear_authentication();

select * from finish();
rollback;
