-- POPIA: consent, export, deletion, RLS on the new tables.
begin;
select plan(59);

select vault.create_secret('test-pepper-' || gen_random_uuid()::text, 'link_code_pepper')
where not exists (select 1 from vault.secrets where name = 'link_code_pepper');

select tests.create_school('Alpha', 'POP') as sa \gset
select tests.create_school('Beta', 'POB') as sb \gset
select tests.end_consent_grace(:'sa');
select tests.end_consent_grace(:'sb');
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_other \gset
select tests.create_user('parent', :'sb') as parent_b \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5A', '2026-2027', 5, :'teacher_a') returning id as c5a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Amina', 'Ndlovu', 'P-1', :'c5a') returning id as s1 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Bongi', 'Khumalo', 'P-2', :'c5a') returning id as s2 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Other', 'School', 'P-B', null) returning id as sb1 \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s1'), (:'parent_other', :'s2'), (:'parent_b', :'sb1');

select has_table('public', 'learner_consents', 'learner_consents exists');
select has_table('public', 'data_subject_requests', 'data_subject_requests exists');
select ok((select relrowsecurity from pg_class where oid = 'public.learner_consents'::regclass), 'learner_consents has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.data_subject_requests'::regclass), 'data_subject_requests has RLS');

-- Without consent, authenticated writes of non-essential data fail.
select tests.authenticate_as(:'admin_a');
select throws_ok(
  format($$update students set date_of_birth = '2015-01-01' where id = %L$$, :'s1'),
  '42501', null, 'admin cannot store a date of birth before consent');
select throws_ok(
  format($$insert into student_medical (student_id, school_id, allergies) values (%L, %L, 'Nuts')$$, :'s1', :'sa'),
  '42501', null, 'admin cannot store medical notes before consent');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'x', 'y', now())$$, :'sa', :'s1', :'teacher_a'),
  '42501', null, 'teacher cannot log an incident before consent');
select tests.clear_authentication();

-- Parent records consent for own child only.
select tests.authenticate_as(:'parent_a');
select lives_ok(
  format($$select public.record_learner_consent(%L, public.current_privacy_notice_version())$$, :'s1'),
  'parent records consent for own child');
select throws_ok(
  format($$select public.record_learner_consent(%L, public.current_privacy_notice_version())$$, :'s2'),
  '42501', null, 'parent cannot consent for another child');
select tests.clear_authentication();

-- Signup helper is service-role only: anon and authenticated must not forge consent.
select ok(not has_function_privilege('anon',
  'public.record_learner_consent_for_parent(uuid,uuid,text)', 'execute'),
  'anon has no execute on record_learner_consent_for_parent');
select ok(not has_function_privilege('authenticated',
  'public.record_learner_consent_for_parent(uuid,uuid,text)', 'execute'),
  'authenticated has no execute on record_learner_consent_for_parent');
select ok(has_function_privilege('service_role',
  'public.record_learner_consent_for_parent(uuid,uuid,text)', 'execute'),
  'service_role can execute record_learner_consent_for_parent');
select tests.authenticate_as(:'parent_other');
select throws_ok(
  format($$select public.record_learner_consent_for_parent(%L::uuid, %L::uuid, '2026-12-23')$$,
    :'s2', :'parent_other'),
  '42501',
  'permission denied for function record_learner_consent_for_parent',
  'authenticated cannot call the signup consent function');
select tests.clear_authentication();
set local role anon;
select throws_ok(
  format($$select public.record_learner_consent_for_parent(%L::uuid, %L::uuid, '2026-12-23')$$,
    :'s2', :'parent_other'),
  '42501',
  'permission denied for function record_learner_consent_for_parent',
  'anon cannot call the signup consent function');
reset role;
select is(
  (select count(*)::int from learner_consents where student_id = :'s2'),
  0,
  'failed signup consent calls write no consent row');

select ok(public.learner_has_consent(:'s1'), 'consent is active');
select is(
  (select notice_version from learner_consents where student_id = :'s1' and withdrawn_at is null),
  public.current_privacy_notice_version(),
  'consent stores the notice version');
select is(
  (select guardian_id from learner_consents where student_id = :'s1' and withdrawn_at is null),
  :'parent_a'::uuid,
  'consent stores who consented');

select tests.authenticate_as(:'admin_a');
select lives_ok(format($$update students set date_of_birth = '2015-01-01' where id = %L$$, :'s1'),
  'admin can store a date of birth after consent');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select lives_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'After consent', 'y', now())$$, :'sa', :'s1', :'teacher_a'),
  'teacher can log an incident after consent');
select tests.clear_authentication();
select id as inc_s1 from incidents where student_id = :'s1' and title = 'After consent' \gset
update incidents set status = 'approved', parent_summary = 'Shared.' where id = :'inc_s1';
select format('%s/incident/%s/%s-note.pdf', :'sa', :'inc_s1', gen_random_uuid()) as p_s1 \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, shared_with_parents, uploaded_by)
  values (:'sa', :'inc_s1', :'p_s1', 'note.pdf', 12, 'application/pdf', true, :'teacher_a');
insert into storage.objects (bucket_id, name, owner_id) values ('attachments', :'p_s1', :'teacher_a');

-- RLS: parents see own child's consent; admins see own school; other school sees nothing.
select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from learner_consents), 1, 'parent sees own child consent');
select tests.clear_authentication();
select tests.authenticate_as(:'parent_other');
select is((select count(*)::int from learner_consents), 0, 'parent cannot see another child consent');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from learner_consents where student_id = :'s1'), 1, 'admin sees own school consent');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from learner_consents), 0, 'other school admin sees no consent rows');
select tests.clear_authentication();

-- Export and deletion request.
select tests.authenticate_as(:'parent_a');
select ok(
  (public.export_learner_data(:'s1') -> 'learner' ->> 'first_name') = 'Amina',
  'parent export includes the learner');
select lives_ok(format($$select public.request_learner_deletion(%L)$$, :'s1'), 'parent requests deletion');
select throws_ok(format($$select public.export_learner_data(%L)$$, :'s2'),
  '42501', null, 'parent cannot export another child');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_b');
select is((select count(*)::int from data_subject_requests), 0, 'other school parent sees no requests');
select tests.clear_authentication();

select id as req from deletion_requests where student_id = :'s1' and status = 'pending' \gset
select tests.authenticate_as(:'admin_b');
select throws_ok(format($$select public.approve_learner_deletion(%L)$$, :'req'),
  'P0001', null, 'other school admin cannot action deletion');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select lives_ok(format($$select public.start_learner_deletion(%L)$$, :'req'), 'school admin starts deletion');
select tests.clear_authentication();
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'attachments' and name = :'p_s1';
select tests.authenticate_as(:'admin_a');
select lives_ok(format($$select public.approve_learner_deletion(%L)$$, :'req'), 'school admin finishes deletion');
select tests.clear_authentication();

select is((select count(*)::int from students where id = :'s1'), 0,
  'deleted learner is removed');
select ok(
  exists (select 1 from audit_log where action = 'learner_deletion.approved' and entity_id = :'s1'),
  'deletion is audited');
select is((select count(*)::int from attachments where path = :'p_s1'), 0,
  'deletion removes the attachment row');

-- The file queue still hides a path once anonymising deletion has removed its row.
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Queue', 'Learner', 'P-Q', :'c5a') returning id as sq \gset
select tests.grant_consent(:'sq', :'admin_a');
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'sq', :'teacher_a', 'other', 'low', 'Queued file', 'y', now(), 'approved', 'Shared.')
  returning id as inc_q \gset
select format('%s/incident/%s/%s-note.pdf', :'sa', :'inc_q', gen_random_uuid()) as p_q \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, shared_with_parents, uploaded_by)
  values (:'sa', :'inc_q', :'p_q', 'note.pdf', 12, 'application/pdf', true, :'teacher_a');
insert into storage.objects (bucket_id, name, owner_id) values ('attachments', :'p_q', :'teacher_a');
insert into data_subject_requests (school_id, student_id, requested_by, kind)
  values (:'sa', :'sq', :'admin_a', 'deletion') returning id as req_q \gset
select tests.authenticate_as(:'admin_a');
select lives_ok(format($$select public.action_learner_deletion(%L)$$, :'req_q'), 'school admin queues files while anonymising');
select tests.clear_authentication();
select ok(
  exists (select 1 from attachment_deletion_queue where path = :'p_q' and removed_at is null),
  'deletion queues the file path');
select tests.authenticate_as(:'teacher_a');
select is((select count(*)::int from storage.objects where bucket_id = 'attachments' and name = :'p_q'), 0,
  'uploader cannot read a file queued for deletion');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select lives_ok(
  format($$select public.mark_attachment_deletion_failed(%L, 'storage delete failed')$$, :'p_q'),
  'admin records a failed storage removal');
select tests.clear_authentication();
select is(
  (select last_error from attachment_deletion_queue where path = :'p_q' and removed_at is null),
  'storage delete failed',
  'failed storage removal is recorded on the queue');

-- Withdraw consent stops further non-essential processing.
select tests.grant_consent(:'s2', :'admin_a');
select tests.authenticate_as(:'parent_other');
select lives_ok(format($$select public.withdraw_learner_consent(%L)$$, :'s2'), 'parent withdraws consent');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_a');
select throws_ok(
  format($$insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
           values (%L, %L, %L, 'other', 'low', 'x', 'y', now())$$, :'sa', :'s2', :'teacher_a'),
  '42501', null, 'teacher cannot log an incident after consent is withdrawn');
select tests.clear_authentication();

-- Reads: DOB column is not selectable; parent attachment reads need processing allowed.
select tests.authenticate_as(:'teacher_a');
select throws_ok('select date_of_birth from students', '42501', null,
  'teacher cannot read the date_of_birth column directly');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_other');
select is(public.student_date_of_birth(:'s2'), null, 'parent cannot read DOB after grace without consent');
select tests.clear_authentication();

-- Parent without consent, outside grace, cannot read a shared attachment.
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status, parent_summary)
  values (:'sa', :'s2', :'teacher_a', 'other', 'low', 'Shared title', 'SECRET DESCRIPTION', now(), 'approved', 'Parent summary')
  returning id as inc_s2 \gset
select format('%s/incident/%s/%s-shared.pdf', :'sa', :'inc_s2', gen_random_uuid()) as p_s2 \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type, shared_with_parents, uploaded_by)
  values (:'sa', :'inc_s2', :'p_s2', 'shared.pdf', 12, 'application/pdf', true, :'teacher_a');
insert into storage.objects (bucket_id, name, owner_id) values ('attachments', :'p_s2', :'teacher_a');
select tests.authenticate_as(:'parent_other');
select is((select count(*)::int from attachments where path = :'p_s2'), 0,
  'parent without consent cannot read the attachment row');
select is((select count(*)::int from storage.objects where bucket_id = 'attachments' and name = :'p_s2'), 0,
  'parent without consent cannot read the storage object');
select tests.clear_authentication();

-- Parent export omits staff-only incident fields.
select tests.grant_consent(:'s2', :'admin_a');
update incidents set review_note = 'SECRET NOTE' where id = :'inc_s2';
select tests.authenticate_as(:'parent_other');
select ok(public.export_learner_data(:'s2')::text not like '%SECRET DESCRIPTION%',
  'parent export does not include incident description');
select ok(public.export_learner_data(:'s2')::text not like '%SECRET NOTE%',
  'parent export does not include review notes');
select ok(public.export_learner_data(:'s2') ? 'updates', 'parent export uses parent-visible updates');
select tests.clear_authentication();

-- Attendance is essential: a register saves even when a learner has no consent after grace.
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'No', 'Consent', 'P-3', :'c5a') returning id as s3 \gset
select tests.authenticate_as(:'teacher_a');
select lives_ok(
  format($$select public.save_register(%L, (now() at time zone 'Africa/Johannesburg')::date,
    %L::jsonb)$$, :'c5a', format('[{"student_id":"%s","status":"present"}]', :'s3')),
  'attendance register saves for a learner without consent');
select tests.clear_authentication();

-- Grace: before the end date, unconsented processing is allowed.
select tests.create_school('Grace', 'GRC') as sg \gset
select ok(
  (select consent_grace_ends_on = (now() at time zone 'Africa/Johannesburg')::date + 30 from schools where id = :'sg'),
  'new school grace ends in 30 days');
select ok(
  exists (select 1 from audit_log where school_id = :'sg' and action = 'consent.grace_started'),
  'grace start is audited');

-- Two guardians must not produce two active consent rows.
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Two', 'Guardians', 'P-4', :'c5a') returning id as s4 \gset
insert into guardianships (parent_id, student_id) values (:'parent_a', :'s4'), (:'parent_other', :'s4');
insert into learner_consents (school_id, student_id, guardian_id, recorded_by, notice_version)
select distinct on (s.id)
  s.school_id, s.id, g.parent_id, coalesce(g.parent_id, :'admin_a'), public.current_privacy_notice_version()
from students s
left join guardianships g on g.student_id = s.id
where s.id = :'s4'
  and not exists (
    select 1 from learner_consents c where c.student_id = s.id and c.withdrawn_at is null
  )
order by s.id, g.created_at, g.parent_id;
select is((select count(*)::int from learner_consents where student_id = :'s4' and withdrawn_at is null), 1,
  'seed-style consent insert writes one row when a learner has two guardians');

-- Signup redeem+consent is atomic: a consent failure leaves the code usable.
select ok(not has_function_privilege('anon',
  'public.complete_parent_signup(text,uuid,text,text)', 'execute'),
  'anon has no execute on complete_parent_signup');
select ok(not has_function_privilege('authenticated',
  'public.complete_parent_signup(text,uuid,text,text)', 'execute'),
  'authenticated has no execute on complete_parent_signup');
select ok(has_function_privilege('service_role',
  'public.complete_parent_signup(text,uuid,text,text)', 'execute'),
  'service_role can execute complete_parent_signup');
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Link', 'Code', 'P-5', :'c5a') returning id as s5 \gset
select tests.create_user('parent', :'sa') as parent_signup \gset
select tests.authenticate_as(:'admin_a');
select public.generate_link_code(:'s5') as signup_code \gset
select tests.clear_authentication();
select tests.authenticate_as_service_role();
select throws_ok(
  format($$select public.complete_parent_signup(%L, %L, 'signup-fail', 'not-the-notice')$$,
    :'signup_code', :'parent_signup'),
  '22023',
  'Please read and accept the current privacy notice.',
  'signup consent failure raises');
select tests.clear_authentication();
select is((select count(*)::int from guardianships where parent_id = :'parent_signup'), 0,
  'failed signup consent leaves no guardianship');
select tests.authenticate_as_service_role();
select is(
  public.complete_parent_signup(:'signup_code', :'parent_signup', 'signup-ok', public.current_privacy_notice_version()),
  :'s5'::uuid,
  'the same link code still completes signup after a consent failure');
select tests.clear_authentication();
select ok(public.learner_has_consent(:'s5'), 'successful signup records consent');

select * from finish();
rollback;
