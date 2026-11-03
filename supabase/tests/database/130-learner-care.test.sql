-- Learner contacts and medical notes (school gaps §3): integrity, the 6-contact limit, every
-- policy (admins RW; teachers and grade heads read; linked parents RW for active learners;
-- no super admin; withdrawn learners admins only) and audit rows without the health text.
begin;
select plan(75);

select tests.create_school('Alpha', 'LCA') as sa \gset
select tests.create_school('Beta', 'LCB') as sb \gset
select tests.create_user('super_admin', null) as super \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('teacher', :'sa') as head_a \gset
select tests.create_user('teacher', :'sa') as teacher_6 \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent_6 \gset
select tests.create_user('parent', :'sb') as parent_b \gset

insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 5A', '2026-2027', 5, :'teacher_a') returning id as c5a \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sa', 'Grade 6A', '2026-2027', 6, :'teacher_6') returning id as c6a \gset
insert into classes (school_id, name, academic_year, grade, homeroom_teacher_id)
  values (:'sb', 'Grade 5B', '2026-2027', 5, :'teacher_b') returning id as c5b \gset
insert into grade_heads (school_id, profile_id, grade) values (:'sa', :'head_a', 5);

insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Lerato', 'Five', 'LC-1', :'c5a') returning id as s5 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Thandi', 'Six', 'LC-2', :'c6a') returning id as s6 \gset
insert into students (school_id, first_name, last_name, admission_number, class_id, status)
  values (:'sa', 'Gone', 'Away', 'LC-3', :'c5a', 'withdrawn') returning id as sw \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Many', 'Contacts', 'LC-4', :'c5a') returning id as slimit \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sb', 'Other', 'School', 'LC-5', :'c5b') returning id as sbs \gset

insert into guardianships (parent_id, student_id) values
  (:'parent_a', :'s5'), (:'parent_a', :'sw'), (:'parent_6', :'s6'), (:'parent_b', :'sbs');

insert into student_contacts (school_id, student_id, name, relationship, phone, is_emergency, priority)
  values (:'sa', :'s5', 'Ngozi Five', 'Aunt', '082 555 0101', true, 1) returning id as c_s5 \gset
insert into student_contacts (school_id, student_id, name, relationship, phone)
  values (:'sa', :'sw', 'Withdrawn Contact', 'Father', '082 555 0102') returning id as c_sw \gset
insert into student_contacts (school_id, student_id, name, relationship, phone)
  values (:'sb', :'sbs', 'Beta Contact', 'Mother', '082 555 0103') returning id as c_sb \gset
insert into student_medical (student_id, school_id, allergies, conditions)
  values (:'s5', :'sa', 'Bee stings SEEDTEXT', 'Mild asthma');
insert into student_medical (student_id, school_id, allergies) values (:'sw', :'sa', 'Penicillin');
insert into student_medical (student_id, school_id, allergies) values (:'sbs', :'sb', 'Dust');

-- ---------------------------------------------------------------------------
-- Tables and RLS
-- ---------------------------------------------------------------------------
select has_table('public', 'student_contacts', 'student_contacts exists');
select has_table('public', 'student_medical', 'student_medical exists');
select is(
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.student_contacts'::regclass, 'public.student_medical'::regclass)),
  true, 'RLS is enabled on both tables');
select is(
  (select count(*)::int from pg_policies
   where schemaname = 'public' and tablename in ('student_contacts', 'student_medical')
     and (qual ilike '%super_admin%' or with_check ilike '%super_admin%')),
  0, 'no policy mentions super admins');

-- ---------------------------------------------------------------------------
-- Integrity
-- ---------------------------------------------------------------------------
select lives_ok(
  format($$insert into student_contacts (student_id, name, relationship, phone) values (%L, 'No School', 'Uncle', '011 555 0000')$$, :'s6'),
  'school_id may be left out on insert');
select is((select school_id from student_contacts where name = 'No School'), :'sa'::uuid, 'school_id is filled in from the learner');
select throws_ok(
  format($$insert into student_contacts (school_id, student_id, name, relationship, phone) values (%L, %L, 'Wrong', 'Uncle', '011')$$, :'sb', :'s5'),
  'P0001', 'school_id must match the learner''s school', 'school_id must match the learner''s school');
select throws_ok(
  format($$update student_contacts set school_id = %L where id = %L$$, :'sb', :'c_s5'),
  'P0001', 'student_contacts.school_id is immutable', 'contact school_id is immutable');
select throws_ok(
  format($$update student_contacts set student_id = %L where id = %L$$, :'s6', :'c_s5'),
  'P0001', 'student_contacts.student_id is immutable', 'contact student_id is immutable');
select throws_ok(
  format($$update student_medical set school_id = %L where student_id = %L$$, :'sb', :'s5'),
  'P0001', 'student_medical.school_id is immutable', 'medical school_id is immutable');
select throws_ok(
  format($$insert into student_contacts (student_id, name, relationship, phone) values (%L, %L, 'Aunt', '011')$$, :'s6', repeat('x', 81)),
  '23514', null, 'names longer than 80 characters are rejected');
select throws_ok(
  format($$insert into student_contacts (student_id, name, relationship, phone) values (%L, 'Rel', %L, '011')$$, :'s6', repeat('x', 41)),
  '23514', null, 'relationships longer than 40 characters are rejected');
select throws_ok(
  format($$insert into student_contacts (student_id, name, relationship, phone) values (%L, 'Letters', 'Aunt', 'call me')$$, :'s6'),
  '23514', null, 'phone numbers with letters are rejected');
select lives_ok(
  format($$insert into student_contacts (student_id, name, relationship, phone, alt_phone, email) values (%L, 'Lenient', 'Aunt', '+27 (0)82 555-0101', '021 555 0101', 'a@b.co')$$, :'s6'),
  'phone numbers may use digits, spaces, +, - and brackets');
select throws_ok(
  format($$insert into student_contacts (student_id, name, relationship, phone, notes) values (%L, 'Notes', 'Aunt', '011', %L)$$, :'s6', repeat('x', 301)),
  '23514', null, 'contact notes longer than 300 characters are rejected');
select throws_ok(
  format($$update student_medical set allergies = %L where student_id = %L$$, repeat('x', 501), :'s5'),
  '23514', null, 'allergies longer than 500 characters are rejected');
select throws_ok(
  format($$update student_medical set notes = %L where student_id = %L$$, repeat('x', 1001), :'s5'),
  '23514', null, 'medical notes longer than 1000 characters are rejected');
select throws_ok(
  format($$update student_medical set doctor_phone = 'doctor' where student_id = %L$$, :'s5'),
  '23514', null, 'a doctor''s phone number with letters is rejected');
delete from student_contacts where name in ('No School', 'Lenient');

-- Max 6 contacts per learner.
select lives_ok(
  format($$insert into student_contacts (student_id, name, relationship, phone, priority)
           select %L, 'Contact ' || g, 'Aunt', '011 555 000' || g, g from generate_series(1, 6) g$$, :'slimit'),
  'a learner can have 6 contacts');
select throws_ok(
  format($$insert into student_contacts (student_id, name, relationship, phone) values (%L, 'Seventh', 'Aunt', '011')$$, :'slimit'),
  'P0001', 'A learner can have up to 6 contacts.', 'a seventh contact is rejected');

-- ---------------------------------------------------------------------------
-- Admins: their school, any learner status
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from student_contacts where student_id = :'s5'), 1, 'admin reads a learner''s contacts');
select is((select count(*)::int from student_contacts where student_id = :'sw'), 1, 'admin reads a withdrawn learner''s contacts');
select is((select allergies from student_medical where student_id = :'s5'), 'Bee stings SEEDTEXT', 'admin reads medical notes');
select is((select count(*)::int from student_medical where student_id = :'sw'), 1, 'admin reads a withdrawn learner''s medical notes');
select is((select count(*)::int from student_contacts where school_id = :'sb'), 0, 'admin reads no contacts of another school');
select is((select count(*)::int from student_medical where school_id = :'sb'), 0, 'admin reads no medical notes of another school');
select lives_ok(
  format($$update student_contacts set phone = '082 555 0199' where id = %L$$, :'c_s5'),
  'admin edits a contact');
select lives_ok(
  format($$insert into student_contacts (school_id, student_id, name, relationship, phone) values (%L, %L, 'Admin Added', 'Gran', '011 555 0111')$$, :'sa', :'sw'),
  'admin adds a contact for a withdrawn learner');
select lives_ok(
  format($$update student_medical set medication = 'Inhaler' where student_id = %L$$, :'sw'),
  'admin edits a withdrawn learner''s medical notes');
select throws_ok(
  format($$insert into student_contacts (school_id, student_id, name, relationship, phone) values (%L, %L, 'Cross', 'Gran', '011')$$, :'sb', :'sbs'),
  '42501', null, 'admin cannot add a contact for another school''s learner');
select lives_ok(format($$delete from student_contacts where name = 'Admin Added'$$), 'admin deletes a contact');
select tests.clear_authentication();
select is((select updated_by from student_contacts where id = :'c_s5'), :'admin_a'::uuid, 'updated_by is the admin who edited');
select is((select count(*)::int from student_contacts where name = 'Admin Added'), 0, 'the deleted contact is gone');

select tests.authenticate_as(:'admin_b');
update student_contacts set phone = '000' where id = :'c_s5';
update student_medical set allergies = 'hijacked' where student_id = :'s5';
delete from student_contacts where id = :'c_s5';
select tests.clear_authentication();
select is((select phone from student_contacts where id = :'c_s5'), '082 555 0199', 'another school''s admin cannot edit or delete a contact');
select is((select allergies from student_medical where student_id = :'s5'), 'Bee stings SEEDTEXT', 'another school''s admin cannot edit medical notes');

-- ---------------------------------------------------------------------------
-- Teachers of the learner's class: read only, active learners only
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select is((select count(*)::int from student_contacts where student_id = :'s5'), 1, 'class teacher reads the learner''s contacts');
select is((select count(*)::int from student_medical where student_id = :'s5'), 1, 'class teacher reads the learner''s medical notes');
select is((select count(*)::int from student_contacts where student_id = :'sw'), 0, 'class teacher cannot read a withdrawn learner''s contacts');
select is((select count(*)::int from student_medical where student_id = :'sw'), 0, 'class teacher cannot read a withdrawn learner''s medical notes');
select is((select count(*)::int from student_contacts where student_id = :'s6'), 0, 'teacher cannot read contacts of another class');
select throws_ok(
  format($$insert into student_contacts (school_id, student_id, name, relationship, phone) values (%L, %L, 'Teacher', 'Aunt', '011')$$, :'sa', :'s5'),
  '42501', null, 'teacher cannot add a contact');
select throws_ok(
  format($$insert into student_medical (student_id, school_id) values (%L, %L)$$, :'slimit', :'sa'),
  '42501', null, 'teacher cannot add medical notes');
update student_contacts set phone = '000' where id = :'c_s5';
update student_medical set allergies = 'teacher edit' where student_id = :'s5';
delete from student_contacts where id = :'c_s5';
select tests.clear_authentication();
select is((select phone from student_contacts where id = :'c_s5'), '082 555 0199', 'teacher cannot edit or delete a contact');
select is((select allergies from student_medical where student_id = :'s5'), 'Bee stings SEEDTEXT', 'teacher cannot edit medical notes');

-- Grade head of Grade 5 (teaches no class): read only.
select tests.authenticate_as(:'head_a');
select is((select count(*)::int from student_contacts where student_id = :'s5'), 1, 'grade head reads contacts in their grade');
select is((select count(*)::int from student_medical where student_id = :'s5'), 1, 'grade head reads medical notes in their grade');
select is((select count(*)::int from student_contacts where student_id = :'sw'), 0, 'grade head cannot read a withdrawn learner''s contacts');
select is((select count(*)::int from student_medical where student_id = :'s6'), 0, 'grade head cannot read another grade''s medical notes');
select tests.clear_authentication();

-- Another class's teacher.
select tests.authenticate_as(:'teacher_6');
select is((select count(*)::int from student_contacts where student_id = :'s5'), 0, 'another class''s teacher cannot read the contacts');
select is((select count(*)::int from student_medical where student_id = :'s5'), 0, 'another class''s teacher cannot read the medical notes');
select tests.clear_authentication();

-- Another school's teacher.
select tests.authenticate_as(:'teacher_b');
select is((select count(*)::int from student_contacts where school_id = :'sa'), 0, 'another school''s teacher reads no contacts');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Linked parents: read and write for active learners
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'parent_a');
select is((select count(*)::int from student_contacts where student_id = :'s5'), 1, 'parent reads their child''s contacts');
select is((select count(*)::int from student_medical where student_id = :'s5'), 1, 'parent reads their child''s medical notes');
select lives_ok(
  format($$insert into student_contacts (school_id, student_id, name, relationship, phone, is_emergency, priority)
           values (%L, %L, 'Parent Added', 'Uncle', '083 555 0123', true, 2)$$, :'sa', :'s5'),
  'parent adds a contact');
select lives_ok(
  format($$update student_contacts set relationship = 'Grandfather' where name = 'Parent Added' and student_id = %L$$, :'s5'),
  'parent edits a contact');
select lives_ok(
  format($$insert into student_medical (student_id, school_id, allergies) values (%L, %L, 'Peanuts PARENTTEXT')
           on conflict (student_id) do update set allergies = excluded.allergies$$, :'s5', :'sa'),
  'parent saves medical notes');
select lives_ok(format($$delete from student_contacts where id = %L$$, :'c_s5'), 'parent deletes a contact');
select is((select count(*)::int from student_contacts where student_id = :'sw'), 0, 'parent cannot read a withdrawn child''s contacts');
select is((select count(*)::int from student_medical where student_id = :'sw'), 0, 'parent cannot read a withdrawn child''s medical notes');
select throws_ok(
  format($$insert into student_contacts (school_id, student_id, name, relationship, phone) values (%L, %L, 'W', 'Aunt', '011')$$, :'sa', :'sw'),
  '42501', null, 'parent cannot add a contact for a withdrawn child');
select is((select count(*)::int from student_contacts where student_id = :'s6'), 0, 'parent cannot read another child''s contacts');
select throws_ok(
  format($$insert into student_contacts (school_id, student_id, name, relationship, phone) values (%L, %L, 'Not mine', 'Aunt', '011')$$, :'sa', :'s6'),
  '42501', null, 'parent cannot add a contact for a child they are not linked to');
select throws_ok(
  format($$insert into student_medical (student_id, school_id, allergies) values (%L, %L, 'x')$$, :'slimit', :'sa'),
  '42501', null, 'parent cannot add medical notes for a child they are not linked to');
select tests.clear_authentication();
select is(
  (select relationship || '|' || updated_by::text from student_contacts where name = 'Parent Added'),
  'Grandfather|' || :'parent_a', 'parent edits are saved with the parent as updated_by');
select is(
  (select allergies || '|' || updated_by::text from student_medical where student_id = :'s5'),
  'Peanuts PARENTTEXT|' || :'parent_a', 'medical notes are saved with the parent as updated_by');
select is((select count(*)::int from student_contacts where id = :'c_s5'), 0, 'the parent''s delete took effect');

-- A parent of another school, linked to a learner there.
select tests.authenticate_as(:'parent_b');
select is((select count(*)::int from student_medical where school_id = :'sa'), 0, 'another school''s parent reads no medical notes');
select throws_ok(
  format($$insert into student_contacts (school_id, student_id, name, relationship, phone) values (%L, %L, 'Cross', 'Aunt', '011')$$, :'sa', :'s5'),
  '42501', null, 'another school''s parent cannot add a contact');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Super admins and anonymous callers
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'super');
select is((select count(*)::int from student_contacts), 0, 'super admin reads no contacts');
select is((select count(*)::int from student_medical), 0, 'super admin reads no medical notes');
select tests.clear_authentication();

set local role anon;
select throws_ok('select count(*) from public.student_medical', '42501', null, 'anonymous callers cannot read medical notes');
reset role;

-- ---------------------------------------------------------------------------
-- Audit: who changed what, never the text
-- ---------------------------------------------------------------------------
select is(
  (select array_agg(action order by id) from audit_log where entity = 'student_contact' and actor_id = :'parent_a'),
  array['student_contact.created', 'student_contact.updated', 'student_contact.deleted'],
  'parent contact changes are audited with the parent as actor');
select is(
  (select details->'changed' from audit_log where entity = 'student_contact' and actor_id = :'parent_a' and action = 'student_contact.updated'),
  '["relationship"]'::jsonb, 'a contact update records which fields changed');
select is(
  (select details from audit_log where entity = 'student_medical' and actor_id = :'parent_a' and action = 'student_medical.updated'),
  jsonb_build_object('student_id', :'s5'::uuid, 'changed', jsonb_build_array('allergies')),
  'a medical update records the learner and which fields changed');
select is(
  (select count(*)::int from audit_log
   where entity in ('student_contact', 'student_medical')
     and (details::text ilike '%PARENTTEXT%' or details::text ilike '%SEEDTEXT%' or details::text ilike '%asthma%'
          or details::text ilike '%Grandfather%' or details::text ilike '%083 555%')),
  0, 'audit details never copy health text or contact details');

select * from finish();
rollback;
