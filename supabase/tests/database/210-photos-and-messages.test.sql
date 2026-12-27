-- Learner photos and teacher-parent messages: school switch, tenant isolation, who can send, see and remove.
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
select tests.create_user('parent', :'sa') as parent_other \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '4A', '2026-2027', 4, :'teacher') returning id as c4 \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', '5A', '2026-2027', 5, :'teacher_other') returning id as c5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'Four', 'A-1', :'c4') returning id as s4 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sipho', 'Five', 'A-2', :'c5') returning id as s5 \gset
insert into students (school_id, first_name, last_name, admission_number)
  values (:'sa', 'Nandi', 'Noclass', 'A-3') returning id as s_none \gset
insert into guardianships (parent_id, student_id)
  values (:'mom', :'s4'), (:'dad', :'s4'), (:'parent_other', :'s5'), (:'mom', :'s_none');

select format('%s/learner/%s/%s-one.jpg', :'sa', :'s4', gen_random_uuid()) as p1 \gset
select format('%s/learner/%s/%s-two.jpg', :'sa', :'s4', gen_random_uuid()) as p2 \gset
select format('%s/learner/%s/%s-five.jpg', :'sa', :'s5', gen_random_uuid()) as p5 \gset

-- ---------------------------------------------------------------------------
-- Switch off (the default): nothing can be sent
-- ---------------------------------------------------------------------------
select is((select direct_parent_contact from schools where id = :'sa'), false, 'direct contact is off by default');
select tests.authenticate_as(:'teacher');
select ok(not public.attachment_upload_allowed(:'p1'), 'no photo uploads while the switch is off');
select throws_ok(
  format($$insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'one.jpg', 10, 'image/jpeg', %L)$$, :'sa', :'s4', :'p1', :'teacher'),
  '42501', null, 'no photo rows while the switch is off');
select throws_ok(format($$select public.send_message(%L, %L, 'Hi')$$, :'s4', :'mom'), '42501', null, 'no messages while the switch is off');
update schools set direct_parent_contact = true where id = :'sa';
select tests.clear_authentication();
select is((select direct_parent_contact from schools where id = :'sa'), false, 'a teacher cannot turn the switch on');

select tests.authenticate_as(:'admin_b');
update schools set direct_parent_contact = true where id = :'sa';
select tests.clear_authentication();
select is((select direct_parent_contact from schools where id = :'sa'), false, 'another school''s admin cannot turn the switch on');

select tests.authenticate_as(:'admin_a');
update schools set direct_parent_contact = true where id = :'sa';
select tests.clear_authentication();
select is((select direct_parent_contact from schools where id = :'sa'), true, 'the school''s admin can turn the switch on');
select ok(exists (select 1 from audit_log where action = 'school.direct_parent_contact_changed' and actor_id = :'admin_a'),
  'changing the switch is audited');

-- ---------------------------------------------------------------------------
-- Photos: sending
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher');
select ok(public.attachment_upload_allowed(:'p1'), 'the class teacher may upload a photo');
select ok(not public.attachment_upload_allowed(:'p5'), 'not for a learner they do not teach');
select ok(not public.attachment_upload_allowed(replace(:'p1', :'sa', :'sb')), 'not into another school''s folder');
select lives_ok(
  format($$insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'one.jpg', 10, 'image/jpeg', %L)$$, :'sa', :'s4', :'p1', :'teacher'),
  'the class teacher sends a photo');
select throws_ok(
  format($$insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'five.jpg', 10, 'image/jpeg', %L)$$, :'sa', :'s5', :'p5', :'teacher'),
  '42501', null, 'a teacher cannot send a photo of a learner they do not teach');
select throws_ok(
  format($$insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'two.jpg', 10, 'image/jpeg', %L)$$, :'sa', :'s4', :'p2', :'teacher_other'),
  '42501', null, 'a photo is recorded under the teacher who sent it');
select throws_ok(
  format($$insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'two.pdf', 10, 'application/pdf', %L)$$, :'sa', :'s4', :'p2', :'teacher'),
  '23514', null, 'photos only, no PDFs');
select throws_ok(
  format($$insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type, uploaded_by)
           values (%L, %L, %L, 'x.jpg', 10, 'image/jpeg', %L)$$, :'sa', :'s4', :'p5', :'teacher'),
  'P0001', 'attachment path must be {school}/{kind}/{item}/{uuid}-{name}', 'the path must be in the learner''s folder');
select tests.clear_authentication();

select tests.authenticate_as(:'mom');
select ok(not public.attachment_upload_allowed(:'p2'), 'a parent cannot upload a photo');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Photos: seeing and removing
-- ---------------------------------------------------------------------------
insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type, uploaded_by)
  values (:'sa', :'s5', :'p5', 'five.jpg', 10, 'image/jpeg', :'teacher_other');
insert into storage.objects (bucket_id, name, owner_id) values
  ('attachments', :'p1', :'teacher'), ('attachments', :'p5', :'teacher_other');

select tests.authenticate_as(:'mom');
select results_eq('select file_name from attachments', $$values ('one.jpg'::text)$$, 'a parent sees only their own child''s photos');
select results_eq($$select name from storage.objects where bucket_id = 'attachments'$$,
  format('values (%L::text)', :'p1'), 'and can open only those files');
delete from attachments;
select tests.clear_authentication();
select is((select count(*)::int from attachments where student_id is not null), 2, 'a parent cannot remove photos');

select tests.authenticate_as(:'teacher_other');
select results_eq('select file_name from attachments', $$values ('five.jpg'::text)$$, 'a teacher sees only their own learners'' photos');
select ok(not public.attachment_path_deletable(:'p1'), 'and cannot remove another class''s photo');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from attachments), 0, 'another school''s admin sees no photos');
select ok(not public.attachment_path_deletable(:'p1'), 'and cannot remove them');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from attachments), 2, 'the school''s admin sees every photo');
select ok(public.attachment_path_deletable(:'p5'), 'and may remove any of them');
delete from attachments where path = :'p5';
select tests.clear_authentication();
select is((select count(*)::int from attachments where path = :'p5'), 0, 'an admin removes a photo');

select tests.authenticate_as(:'teacher');
select ok(public.attachment_path_deletable(:'p1'), 'a teacher may remove a photo they sent');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Messages: sending
-- ---------------------------------------------------------------------------
select ok(not has_table_privilege('authenticated', 'public.messages', 'insert')
          and not has_table_privilege('authenticated', 'public.messages', 'update')
          and not has_table_privilege('authenticated', 'public.messages', 'delete')
          and not has_table_privilege('anon', 'public.messages', 'select'),
  'messages are written only through functions');

select tests.authenticate_as(:'mom');
select lives_ok(format($$select public.send_message(%L, %L, '  Lerato is ill today.  ')$$, :'s4', :'mom'), 'a parent writes about their child');
select throws_ok(format($$select public.send_message(%L, %L, 'x')$$, :'s4', :'dad'), '42501', null, 'not in the other parent''s conversation');
select throws_ok(format($$select public.send_message(%L, %L, 'x')$$, :'s5', :'mom'), '42501', null, 'not about someone else''s child');
select throws_ok(format($$select public.send_message(%L, %L, 'x')$$, :'s_none', :'mom'), 'P0001', null, 'not when there is no teacher to read it');
select throws_ok(format($$select public.send_message(%L, %L, '   ')$$, :'s4', :'mom'), '23514', null, 'an empty message is refused');
select throws_ok(format($$select public.send_message(%L, %L, repeat('x', 2001))$$, :'s4', :'mom'), '23514', null, 'a message over 2000 characters is refused');
select tests.clear_authentication();
select is((select body from messages), 'Lerato is ill today.', 'the message is stored trimmed');
select ok((select from_parent and sender_id = :'mom' and school_id = :'sa' from messages), 'with its sender and school');
select id as m_until from messages \gset

select tests.authenticate_as(:'teacher_other');
select throws_ok(format($$select public.send_message(%L, %L, 'x')$$, :'s4', :'mom'), '42501', null, 'another class''s teacher cannot write');
select is((select count(*)::int from messages), 0, 'or read');
select is((select count(*)::int from public.message_threads(:'s4')), 0, 'or list the conversation');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_a');
select throws_ok(format($$select public.send_message(%L, %L, 'x')$$, :'s4', :'mom'), '42501', null, 'an admin reads but does not write');
select is((select count(*)::int from messages), 1, 'the school''s admin can read messages');
select public.mark_messages_read(:'s4', :'mom', :'m_until');
select tests.clear_authentication();
select is((select read_at from messages), null, 'an admin reading does not mark a message read');

-- ---------------------------------------------------------------------------
-- Messages: reading
-- ---------------------------------------------------------------------------
insert into messages (school_id, student_id, parent_id, sender_id, sender_name, from_parent, body, created_at)
  values (:'sa', :'s4', :'mom', :'mom', 'Mom', true, 'Later', now() + interval '1 second') returning id as m_later \gset
select tests.authenticate_as(:'teacher');
select is((select unread from public.message_threads(:'s4') where parent_id = :'mom'), 2, 'the teacher has two unread messages');
select is((select count(*)::int from public.message_threads()), 2, 'and one conversation per parent of their learners');
select public.mark_messages_read(:'s4', :'mom', :'m_until');
select is((select unread from public.message_threads(:'s4') where parent_id = :'mom'), 1, 'reading leaves a message that arrived after the page loaded');
select public.mark_messages_read(:'s4', :'mom', :'m_later');
select is((select unread from public.message_threads(:'s4') where parent_id = :'mom'), 0, 'and reading that clears it');
select lives_ok(format($$select public.send_message(%L, %L, 'Get well soon.')$$, :'s4', :'mom'), 'the teacher replies');
select tests.clear_authentication();

select tests.authenticate_as(:'mom');
select is((select count(*)::int from messages), 3, 'the parent sees the whole conversation');
select is((select unread from public.message_threads(:'s4')), 1, 'and one unread reply');
select tests.clear_authentication();

select tests.authenticate_as(:'dad');
select is((select count(*)::int from messages), 0, 'the other parent sees none of it');
select results_eq(format('select parent_id from public.message_threads(%L)', :'s4'), format('values (%L::uuid)', :'dad'),
  'and is listed only their own conversation');
select public.mark_messages_read(:'s4', :'mom', :'m_until');
select tests.clear_authentication();
select is((select count(*)::int from messages where read_at is null), 1, 'and cannot mark it read');

select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from messages), 0, 'another school''s admin reads no messages');
select is((select count(*)::int from public.message_threads()), 0, 'and lists no conversations');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Who is emailed
-- ---------------------------------------------------------------------------
select ok(not has_function_privilege('authenticated', 'public.message_alert_recipients(uuid)', 'execute')
          and not has_function_privilege('authenticated', 'public.photo_alert_recipients(uuid)', 'execute'),
  'nobody signed in can list email addresses');
select :'m_until' as m_mom \gset
select id as m_teacher from messages where not from_parent \gset
select id as photo from attachments where path = :'p1' \gset
select results_eq(format('select email from public.message_alert_recipients(%L)', :'m_mom'),
  format('select email from profiles where id = %L', :'teacher'), 'a parent''s message emails the class teacher');
select results_eq(format('select email from public.message_alert_recipients(%L)', :'m_teacher'),
  format('select email from profiles where id = %L', :'mom'), 'a reply emails only that parent');
select is((select count(*)::int from public.photo_alert_recipients(:'photo')), 2, 'a photo emails the learner''s parents');
update profiles set email_alerts = false where id = :'dad';
select is((select count(*)::int from public.photo_alert_recipients(:'photo')), 1, 'but not a parent who turned emails off');
insert into messages (school_id, student_id, parent_id, sender_id, sender_name, from_parent, body, created_at)
  values (:'sa', :'s4', :'mom', :'teacher', 'T', false, 'Again', now() + interval '1 minute') returning id as m_again \gset
select is((select count(*)::int from public.message_alert_recipients(:'m_again')), 0, 'no second email while the first is unread');
select is((select count(*)::int from public.message_alert_recipients(:'m_teacher')), 1, 'but the first still goes out when a second follows at once');
insert into attachments (school_id, student_id, path, file_name, size_bytes, mime_type, uploaded_by, created_at)
  values (:'sa', :'s4', :'p2', 'two.jpg', 10, 'image/jpeg', :'teacher', now() + interval '1 minute') returning id as photo2 \gset
select is((select count(*)::int from public.photo_alert_recipients(:'photo2')), 0, 'no second photo email within the hour');
update schools set parent_email_alerts = false where id = :'sa';
select is((select count(*)::int from public.message_alert_recipients(:'m_teacher'))
          + (select count(*)::int from public.photo_alert_recipients(:'photo')), 0, 'no parent emails while the school has them off');

-- Rate limit: mom has sent 2; 28 more reach 30 in 10 minutes.
insert into messages (school_id, student_id, parent_id, sender_id, sender_name, from_parent, body)
select :'sa', :'s4', :'mom', :'mom', 'Mom', true, 'n' || g from generate_series(1, 28) g;
select tests.authenticate_as(:'mom');
select throws_ok(format($$select public.send_message(%L, %L, 'one more')$$, :'s4', :'mom'), 'P0001',
  'You have sent a lot of messages. Please wait a few minutes.', 'sending is rate limited');
select tests.clear_authentication();

-- Unlinking a parent: no more email or access, but the admin keeps the record.
update schools set parent_email_alerts = true where id = :'sa';
delete from guardianships where parent_id = :'mom' and student_id = :'s4';
select is((select count(*)::int from public.message_alert_recipients(:'m_teacher')), 0, 'an unlinked parent is not emailed');
select tests.authenticate_as(:'teacher');
select is((select count(*)::int from public.message_threads(:'s4')), 1, 'the teacher no longer lists an unlinked parent');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from public.message_threads(:'s4') where parent_id = :'mom'), 1, 'the admin still does');
select tests.clear_authentication();
insert into guardianships (parent_id, student_id) values (:'mom', :'s4');

-- Withdrawing the learner ends the parents' access.
update students set status = 'withdrawn' where id = :'s4';
select tests.authenticate_as(:'mom');
select is((select count(*)::int from messages), 0, 'no messages once the learner is withdrawn');
select is((select count(*)::int from attachments), 0, 'no photos once the learner is withdrawn');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher');
select is((select count(*)::int from public.message_threads(:'s4')), 0, 'teachers lose the conversation too');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from public.message_threads(:'s4')), 2, 'the admin keeps the record');
select tests.clear_authentication();

select * from finish();
rollback;
