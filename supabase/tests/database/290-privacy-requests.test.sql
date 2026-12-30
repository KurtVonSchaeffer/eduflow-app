-- Privacy: accepting the policy, asking for a child's records to be deleted, and what a deletion reaches.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('parent', :'sa') as dad \gset
select tests.create_user('parent', :'sa') as other \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher') returning id as c4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'M', 'A-1', :'c4') returning id as kid \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Thabo', 'N', 'A-2', :'c4') returning id as classmate \gset
insert into guardianships (parent_id, student_id) values (:'mom', :'kid'), (:'dad', :'kid'), (:'other', :'classmate');

-- Accepting the privacy policy
select tests.authenticate_as(:'mom');
select lives_ok($$select accept_privacy_policy('2026-12-29')$$, 'a parent accepts the policy');
select results_eq('select privacy_version, privacy_accepted_at is not null from guardianships', $$values ('2026-12-29', true)$$, 'and it is kept with the date');
select lives_ok($$select accept_privacy_policy('2026-12-29')$$, 'accepting again changes nothing');
select throws_ok($$select accept_privacy_policy('soon')$$, '23514', null, 'only a dated version');
update guardianships set privacy_version = '2030-01-01';
select is((select privacy_version from guardianships), '2026-12-29', 'a parent cannot write it directly');
select tests.clear_authentication();
select is((select count(*)::int from guardianships where privacy_version is not null), 1, 'nobody else has accepted');
select is((select count(*)::int from audit_log where action = 'privacy_policy.accepted' and actor_id = :'mom' and entity_id = :'kid'), 1, 'the audit log has it once');
select tests.authenticate_as(:'teacher');
select throws_ok($$select accept_privacy_policy('2026-12-29')$$, '42501', null, 'only parents accept');
select tests.clear_authentication();
select ok(not has_function_privilege('anon', 'public.accept_privacy_policy(text)', 'execute'), 'not signed out');

-- Something about the learner in every table that can hold it
insert into student_link_codes (student_id, code_hash) values (:'kid', 'hash-1');
insert into student_contacts (school_id, student_id, name, relationship, phone) values (:'sa', :'kid', 'Aunt', 'Aunt', '0821234567');
insert into student_medical (school_id, student_id, allergies) values (:'sa', :'kid', 'Peanuts');
insert into attendance (school_id, class_id, student_id, date, status) values (:'sa', :'c4', :'kid', '2026-11-02', 'absent'), (:'sa', :'c4', :'classmate', '2026-11-02', 'present');
insert into absence_reports (school_id, student_id, from_date, to_date, reason) values (:'sa', :'kid', '2026-11-02', '2026-11-02', 'Flu');
insert into messages (school_id, student_id, parent_id, sender_id, sender_name, from_parent, body) values (:'sa', :'kid', :'mom', :'mom', 'Mom', true, 'Hello');
insert into fee_entries (school_id, student_id, amount_cents, description, entry_date) values (:'sa', :'kid', 5000, 'Lerato tour', '2026-11-02');
insert into detentions (school_id, student_id, held_on, reason, created_by, outcome, supervisor, note)
  values (:'sa', :'kid', '2026-11-02', 'Late', :'teacher', 'missed', 'Mr K', 'Lerato went home') returning id as det \gset
update detentions set outcome = 'attended', note = '' where id = :'det';
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, status)
  values (:'sa', :'kid', :'teacher', 'behavioural', 'low', 'Fight', 'x', now(), 'submitted') returning id as inc \gset
update incidents set status = 'rejected', reviewed_by = :'admin_a', review_note = 'No' where id = :'inc';
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
  values (:'sa', :'kid', :'teacher', 'behavioural', 'low', 'Draft', 'x', now()) returning id as draft \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at)
  values (:'sa', :'classmate', :'teacher', 'positive', 'low', 'Kind', 'x', now());
select :'sa' || '/incident/' || :'draft' || '/11111111-1111-4111-8111-111111111111-lerato.png' as file_draft \gset
select :'sa' || '/learner/' || :'kid' || '/22222222-2222-4222-8222-222222222222-lerato.png' as file_photo \gset
insert into attachments (school_id, incident_id, path, file_name, size_bytes, mime_type) values (:'sa', :'draft', :'file_draft', 'lerato.png', 10, 'image/png');
insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type) values (:'sa', :'kid', :'file_photo', 'lerato.png', 10, 'image/png');
select :'sa' || '/learner/' || :'kid' || '/33333333-3333-4333-8333-333333333333-loose.png' as file_loose \gset
insert into storage.objects (bucket_id, name) values ('attachments', :'file_draft'), ('attachments', :'file_photo'), ('attachments', :'file_loose'),
  ('attachments', :'sa' || '/learner/' || :'classmate' || '/44444444-4444-4444-8444-444444444444-thabo.png');
insert into assessments (school_id, class_id, term, subject, title, out_of, date) values (:'sa', :'c4', 1, 'Maths', 'Test', 10, '2026-11-02') returning id as test \gset
insert into marks (assessment_id, student_id, mark) values (:'test', :'kid', 7), (:'test', :'classmate', 8);
insert into report_comments (class_id, student_id, term, comment) values (:'c4', :'kid', 1, 'Good');
insert into report_cards (release_id, school_id, class_id, student_id, term, class_name, academic_year, subjects, comment)
  values (gen_random_uuid(), :'sa', :'c4', :'kid', 1, '4A', '2026-2027', '[]', 'Good');
insert into fundraisers (school_id, name, goal_cents, last_day, how_to_pay) values (:'sa', 'Fun run', 100, '2026-12-01', 'Cash') returning id as fun \gset
insert into fundraiser_amounts (fundraiser_id, class_id, student_id, amount_cents) values (:'fun', :'c4', :'kid', 50);
insert into permission_slips (school_id, title, details, on_date, answer_by, audience) values (:'sa', 'Zoo', 'By bus', '2026-12-01', '2026-11-20', 'school') returning id as slip \gset
insert into slip_answers (slip_id, student_id, allowed, parent_name) values (:'slip', :'kid', true, 'Mom');
insert into fee_arrangements (school_id, student_id) values (:'sa', :'kid');
insert into learner_consents (school_id, student_id, guardian_id, recorded_by, notice_version)
  values (:'sa', :'kid', :'mom', :'mom', '2026-12-23');
insert into data_subject_requests (school_id, student_id, requested_by, kind, status, completed_at, completed_by)
  values (:'sa', :'kid', :'mom', 'export', 'completed', now(), :'mom');
insert into attachment_deletion_queue (school_id, student_id, path)
  values (:'sa', :'kid', :'sa' || '/learner/' || :'kid' || '/queued.png');

insert into fee_batches (school_id, description, charged_to, amount_cents, entry_date, learners, student_ids)
  values (:'sa', 'Tour', '4A', 100, '2026-11-02', 2, array[:'kid', :'classmate']::uuid[]), (:'sa', 'Removed', '4A', 100, '2026-11-02', 2, array[:'kid', :'classmate']::uuid[]);
delete from fee_batches where school_id = :'sa' and description = 'Removed';

-- Tables with a student_id and how many rows each has for one learner. A table added later must be
-- given a row above, which proves a deletion reaches it.
create function pg_temp.rows_about(p_student uuid) returns table (tab text, n bigint) language plpgsql as $$
begin
  for tab in select c.table_name from information_schema.columns c
    join information_schema.tables t using (table_schema, table_name)
    where c.table_schema = 'public' and c.column_name = 'student_id' and t.table_type = 'BASE TABLE'
  loop
    execute format('select count(*) from public.%I where student_id = $1', tab) into n using p_student;
    return next;
  end loop;
end $$;

-- Asking
select tests.authenticate_as(:'other');
select throws_ok(format('select request_learner_deletion(%L)', :'kid'), '42501', null, 'not for someone else''s child');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select throws_ok(format('select request_learner_deletion(%L)', :'kid'), '42501', null, 'only a parent asks');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select lives_ok(format('select request_learner_deletion(%L)', :'kid'), 'a parent asks');
select throws_ok(format('select request_learner_deletion(%L)', :'kid'), 'P0001', 'The school has already been asked and still has to decide.', 'once at a time');
select id as req from deletion_requests \gset
select throws_ok(format('select approve_learner_deletion(%L)', :'req'), 'P0001', 'That request could not be found, or was already decided.', 'a parent cannot approve it');
select throws_ok($$update deletion_requests set status = 'approved'$$, '42501', null, 'or change it');
select tests.clear_authentication();
select tests.authenticate_as(:'dad');
select is((select count(*)::int from deletion_requests), 1, 'the other parent sees it');
select tests.clear_authentication();
select tests.authenticate_as(:'other');
select is((select count(*)::int from deletion_requests), 0, 'another family does not');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
select is((select count(*)::int from deletion_requests), 0, 'nor a teacher');
select throws_ok(format('select start_learner_deletion(%L)', :'req'), 'P0001', null, 'who cannot list the files');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from deletion_requests), 0, 'nor another school');
select throws_ok(format('select refuse_learner_deletion(%L, %L)', :'req', 'No'), 'P0001', null, 'which cannot refuse it');
select throws_ok(format('select start_learner_deletion(%L)', :'req'), 'P0001', null, 'or list the files');
select throws_ok(format('select approve_learner_deletion(%L)', :'req'), 'P0001', null, 'or approve it');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a', 'aal1');
select throws_ok(format('select approve_learner_deletion(%L)', :'req'), 'P0001', null, 'nor an admin without their two-factor code');
select tests.clear_authentication();

-- Refusing
select tests.authenticate_as(:'admin_a');
select throws_ok(format('select refuse_learner_deletion(%L, %L)', :'req', ' '), 'P0001', 'Give the parent a reason.', 'not without a reason');
select lives_ok(format('select refuse_learner_deletion(%L, %L)', :'req', 'Lerato has a hearing.'), 'the school refuses');
select throws_ok(format('select approve_learner_deletion(%L)', :'req'), 'P0001', null, 'and that is decided');
select tests.clear_authentication();
select tests.authenticate_as(:'mom');
select results_eq('select status, reason from deletion_requests', $$values ('refused', 'Lerato has a hearing.')$$, 'the parent reads why');
select lives_ok(format('select request_learner_deletion(%L)', :'kid'), 'and can ask again later');
select tests.clear_authentication();
select id as req2 from deletion_requests where status = 'pending' \gset

-- Approving
select is_empty(format('select tab from pg_temp.rows_about(%L) where n = 0', :'kid'), 'this test has a row about the learner in every table');
select tests.authenticate_as(:'admin_a');
select is((select array_agg(f order by f) from unnest(start_learner_deletion(:'req2')) f), array[:'file_draft', :'file_photo', :'file_loose'], 'every file is listed, also on a draft the admin cannot open and one never finished');
select throws_ok(format('select approve_learner_deletion(%L)', :'req2'), 'P0001', 'Not every file is removed yet. Please try again.', 'nothing is deleted while a file is left');
select throws_ok(format('select refuse_learner_deletion(%L, %L)', :'req2', 'No'), 'P0001', 'Deleting has already started, so it can only be finished.', 'once files may be gone it cannot be refused');
select is(cardinality(start_learner_deletion(:'req2')), 3, 'but it can be started again after a failure');
select tests.clear_authentication();
select is((select count(*)::int from students where id = :'kid'), 1, 'the learner is still there');
set local storage.allow_delete_query = 'true';
delete from storage.objects where name in (:'file_draft', :'file_photo', :'file_loose');
select tests.authenticate_as(:'admin_a');
select lives_ok(format('select approve_learner_deletion(%L)', :'req2'), 'the school approves');
select tests.clear_authentication();
select is((select count(*)::int from students where id = :'kid'), 0, 'the learner is gone');
select is_empty(format('select tab from pg_temp.rows_about(%L) where n > 0', :'kid'), 'and so is every row about them');
select is((select count(*)::int from attachments), 0, 'their files on reports too');
select is_empty(format($$select action, details from audit_log where details::text ~* 'lerato|%s|%s|%s'$$, :'kid', :'inc', :'draft'), 'the audit log keeps no details about them');
select is((select count(*)::int from audit_log where action = 'learner_deletion.approved' and actor_id = :'admin_a'), 1, 'only who deleted it and when');
select results_eq('select status, student_id, reason from deletion_requests order by status', $$values ('approved', null::uuid, ''), ('refused', null, '')$$, 'the requests stay, without the learner');
select results_eq('select first_name from students where school_id = ' || quote_literal(:'sa'), array['Thabo'], 'the classmate stays');
select is((select count(*)::int from marks where student_id = :'classmate') + (select count(*)::int from attendance where student_id = :'classmate')
  + (select count(*)::int from incidents where student_id = :'classmate'), 3, 'with their own records');
select is((select count(*)::int from storage.objects where name like '%thabo.png'), 1, 'and their own photo');
select is((select student_ids from fee_batches where school_id = :'sa'), array[:'classmate']::uuid[], 'a class fee lists only the classmate');
select is((select count(*)::int from audit_log where school_id = :'sa' and details -> 'student_ids' = jsonb_build_array(:'classmate') and details ->> 'description' in ('Tour', 'Removed')), 3,
  'and so does its history, also of a fee that was removed');
\set put 'insert into storage.objects (bucket_id, name) values (''attachments'', %L)'
select throws_ok(format(:'put', :'file_photo'), 'P0001', 'That learner or report no longer exists.', 'an upload that finishes late is not stored');
select throws_ok(format(:'put', :'file_draft'), 'P0001', 'That learner or report no longer exists.', 'nor one for their report');
select lives_ok(format(:'put', :'sa' || '/learner/' || :'classmate' || '/55555555-5555-4555-8555-555555555555-b.png'), 'the classmate''s still are');
select ok(not has_function_privilege('authenticated', 'public.learner_files(uuid, uuid)', 'execute'), 'nobody can list a learner''s files directly');
select is((select count(*)::int from profiles where id in (:'mom', :'dad')), 2, 'and the parents keep their accounts');

select * from finish();
rollback;
