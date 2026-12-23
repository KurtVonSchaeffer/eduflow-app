-- LOCAL DEVELOPMENT ONLY. Never run against production (fixed UUIDs, a known password and
-- a known link-code pepper). Applied by `supabase db reset`. Prints nothing.
-- Fixed ids (ruling R5) are mirrored in tests/e2e/seed-ids.ts; keep the two in sync.
--   users      ...0001-0009   school ...0010   classes ...0011-0013
--   students   ...0021-0040   incidents ...0051-0055   announcements ...0061-0063
--   student contacts ...0071

-- Link-code pepper (idempotent).
select vault.create_secret('local-dev-pepper-not-for-production', 'link_code_pepper')
where not exists (select 1 from vault.secrets where name = 'link_code_pepper');

-- Auth users + identities + profiles. Password for every seed user: Password123!
create temporary table seed_users (n int, role public.user_role, email text, full_name text) on commit drop;
insert into seed_users values
  (1, 'super_admin', 'superadmin@stjude.test', 'Sam Super'),
  (2, 'admin',       'admin@stjude.test',      'Ada Admin'),
  (3, 'teacher',     'teacher@stjude.test',    'Tom Teacher'),
  (4, 'teacher',     'teacher2@stjude.test',   'Tina Teacher'),
  (5, 'parent',      'parent@stjude.test',     'Pat Parent'),
  (6, 'parent',      'parent2@stjude.test',    'Priya Parent');

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, reauthentication_token, phone_change, phone_change_token
)
select '00000000-0000-0000-0000-000000000000',
       format('00000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid,
       'authenticated', 'authenticated', email,
       extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb,
       jsonb_build_object('full_name', full_name),
       now(), now(), '', '', '', '', '', '', '', ''
from seed_users
on conflict (id) do nothing;

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
join seed_users s on s.email = u.email
on conflict do nothing;

-- Administrators sign in with a second factor. Add this key to an authenticator app: JBSWY3DPEHPK3PXP
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
select gen_random_uuid(), u.id, '', 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP'
from auth.users u
join seed_users s on s.email = u.email
where s.role in ('admin', 'super_admin');

insert into public.schools (id, name, slug, link_code_prefix)
values ('00000000-0000-4000-8000-000000000010', 'Saint Jude''s Academy', 'saint-judes', 'SJA');

insert into public.profiles (id, school_id, role, full_name, email, status)
select format('00000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid,
       case when role = 'super_admin' then null else '00000000-0000-4000-8000-000000000010'::uuid end,
       role, full_name, email, 'active'
from seed_users;

-- Classes: 1 -> teacher, 2 -> teacher2, 3 unassigned.
insert into public.classes (id, school_id, name, academic_year, grade, homeroom_teacher_id) values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000010', 'Grade 5A', '2026-2027', 5, '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000010', 'Grade 5B', '2026-2027', 5, '00000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000010', 'Grade 6A', '2026-2027', 6, null);
insert into public.class_teachers (class_id, teacher_id) values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000004');

-- 20 students: 21-27 class 1 (7), 28-34 class 2 (7), 35-40 class 3 (6). Admission SJA-001..SJA-020.
insert into public.students (id, school_id, first_name, last_name, date_of_birth, admission_number, class_id)
select format('00000000-0000-4000-8000-%s', lpad((20 + g)::text, 12, '0'))::uuid,
       '00000000-0000-4000-8000-000000000010',
       (array['Amara','Ben','Chidi','Dana','Eli','Fatima','Gabe','Hana','Ife','Jon',
              'Kemi','Liam','Mia','Noah','Ola','Piper','Quinn','Ravi','Sofia','Tayo'])[g],
       (array['Adeyemi','Brown','Chukwu','Diaz','Evans','Farouk','Green','Hughes','Ibrahim','Jones',
              'Kamau','Lee','Mensah','Nwosu','Okafor','Patel','Quartey','Reyes','Smith','Tanaka'])[g],
       date '2015-01-15' + (g * 37),
       'SJA-' || lpad(g::text, 3, '0'),
       case when g <= 7 then '00000000-0000-4000-8000-000000000011'::uuid
            when g <= 14 then '00000000-0000-4000-8000-000000000012'::uuid
            else '00000000-0000-4000-8000-000000000013'::uuid end
from generate_series(1, 20) g;

-- Guardianships: parent -> student 21 (Amara Adeyemi, SJA-001, class 1);
--                parent2 -> student 28 (Hana Hughes, SJA-008, class 2).
insert into public.guardianships (parent_id, student_id, relationship) values
  ('00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000021', 'mother'),
  ('00000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000028', 'father');

-- Incidents on class-1 students, reported by teacher, one per status.
insert into public.incidents
  (id, school_id, student_id, reported_by, type, severity, title, description, occurred_at, status,
   parent_summary, reviewed_by, reviewed_at, review_note)
values
  ('00000000-0000-4000-8000-000000000051', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000021',
   '00000000-0000-4000-8000-000000000003', 'academic', 'low', 'Draft: missing homework',
   'Homework not submitted for the third time this month.', now() - interval '5 days', 'draft',
   null, null, null, null),
  ('00000000-0000-4000-8000-000000000052', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000022',
   '00000000-0000-4000-8000-000000000003', 'behavioural', 'medium', 'Disruption during assembly',
   'Repeatedly talking during assembly after two warnings.', now() - interval '4 days', 'submitted',
   null, null, null, null),
  ('00000000-0000-4000-8000-000000000053', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000021',
   '00000000-0000-4000-8000-000000000003', 'positive', 'low', 'Helped a new classmate',
   'Showed a new student around the school and shared lunch.', now() - interval '3 days', 'approved',
   'Amara was kind and welcoming to a new classmate this week.',
   '00000000-0000-4000-8000-000000000002', now() - interval '2 days', null),
  ('00000000-0000-4000-8000-000000000054', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000023',
   '00000000-0000-4000-8000-000000000003', 'health', 'medium', 'Felt unwell in class',
   'Complained of a headache and was sent to the nurse.', now() - interval '3 days', 'rejected',
   null, '00000000-0000-4000-8000-000000000002', now() - interval '2 days', 'Please add the time and what the nurse advised.'),
  ('00000000-0000-4000-8000-000000000055', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000024',
   '00000000-0000-4000-8000-000000000003', 'other', 'low', 'Withdrawn: wrong student',
   'Logged against the wrong student; withdrawn by the reporter.', now() - interval '6 days', 'withdrawn',
   null, null, null, null);

-- Announcements (fictional): one pinned school-wide, one for Grade 5, one for Grade 6A.
insert into public.announcements (id, school_id, title, body, audience, grade, class_id, pinned, created_by, created_at) values
  ('00000000-0000-4000-8000-000000000061', '00000000-0000-4000-8000-000000000010', 'Term 4 starts on Tuesday',
   E'School opens at 07:30 on Tuesday.\nAftercare runs as usual from the first day.', 'school', null, null, true,
   '00000000-0000-4000-8000-000000000002', now() - interval '6 days'),
  ('00000000-0000-4000-8000-000000000062', '00000000-0000-4000-8000-000000000010', 'Grade 5 museum outing',
   E'Grade 5 visits the science museum next Friday.\nPlease send a packed lunch and a water bottle.', 'grade', 5, null, false,
   '00000000-0000-4000-8000-000000000002', now() - interval '3 days'),
  ('00000000-0000-4000-8000-000000000063', '00000000-0000-4000-8000-000000000010', 'Grade 6A library books',
   'Please return library books by Thursday so the class can choose new ones.', 'class', null, '00000000-0000-4000-8000-000000000013', false,
   '00000000-0000-4000-8000-000000000002', now() - interval '1 day');

-- Grade heads: teacher2 (Tina, homeroom of Grade 5B) heads Grade 5, so she can read Grade 5A too.
-- Phases and observation types are seeded for the school by the schools_seed_grade_defaults trigger.
insert into public.grade_heads (school_id, profile_id, grade) values
  ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000004', 5);

-- Learner care (fictional): one emergency contact and medical notes for Amara (students[0]).
insert into public.student_contacts (id, school_id, student_id, name, relationship, phone, alt_phone, email, is_emergency, priority, notes) values
  ('00000000-0000-4000-8000-000000000071', '00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000021',
   'Ngozi Adeyemi', 'Aunt', '082 555 0101', null, null, true, 1, 'Works nearby; can collect within 20 minutes.');
insert into public.student_medical (student_id, school_id, conditions, medication, doctor_name, doctor_phone) values
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000010',
   'Mild asthma.', 'Asthma pump, kept in the school bag.', 'Dr P. Naidoo', '021 555 0199');

-- Local seed: every learner has consent on file so the demo school can run.
-- Parent-linked learners record the linked parent; others are recorded by the admin.
insert into public.learner_consents (school_id, student_id, guardian_id, recorded_by, notice_version)
select distinct on (s.id)
  s.school_id, s.id, g.parent_id, coalesce(g.parent_id, '00000000-0000-4000-8000-000000000002'), '2026-12-23'
from public.students s
left join public.guardianships g on g.student_id = s.id
where not exists (
  select 1 from public.learner_consents c where c.student_id = s.id and c.withdrawn_at is null
)
order by s.id, g.created_at, g.parent_id;
