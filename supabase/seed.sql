-- LOCAL DEVELOPMENT ONLY. Never run against production (fixed UUIDs, a known password and
-- a known link-code pepper). Applied by `supabase db reset`. Prints nothing.
-- Fixed ids (ruling R5) are mirrored in tests/e2e/seed-ids.ts; keep the two in sync.
--   SJA users  ...0001-0006   school ...0010   classes ...0011-0013
--   students   ...0021-0040   incidents ...0051-0055   announcements ...0061-0063
--   student contacts ...0071
--   Riverside Primary (RVP): school ...0100  users ...0101-0104  classes ...0111-0113
--   RVP students ...0121-0126
-- Triggers create each school's 13 grades, CAPS grade_subjects and a current academic year.
-- The first class year (2026-2027) becomes current because the placeholder year has no classes.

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

-- Optional HOD example: Tina heads the Intermediate phase at SJA for the current year.
insert into public.hod_assignments (school_id, profile_id, phase_id, academic_year_id)
select '00000000-0000-4000-8000-000000000010',
       '00000000-0000-4000-8000-000000000004',
       p.id,
       y.id
  from public.phases p
  join public.academic_years y on y.school_id = '00000000-0000-4000-8000-000000000010' and y.is_current
 where p.code = 'intermediate';

-- ---------------------------------------------------------------------------
-- Second tenant: Riverside Primary (RVP). Isolation tests use these ids.
-- Combined coverage across phases: Grade RA (Foundation), Grade 4A (Intermediate),
-- Grade 10A (FET) with a Mathematics subject teacher.
-- ---------------------------------------------------------------------------
create temporary table seed_rvp_users (n int, role public.user_role, email text, full_name text) on commit drop;
insert into seed_rvp_users values
  (101, 'admin',   'admin@riverside.test',    'Rita Admin'),
  (102, 'teacher', 'teacher@riverside.test',  'Lebo Teacher'),
  (103, 'teacher', 'teacher2@riverside.test', 'Mandla Teacher'),
  (104, 'parent',  'parent@riverside.test',   'Asha Parent');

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
from seed_rvp_users
on conflict (id) do nothing;

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
join seed_rvp_users s on s.email = u.email
on conflict do nothing;

insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret)
select gen_random_uuid(), u.id, '', 'totp', 'verified', now(), now(), 'JBSWY3DPEHPK3PXP'
from auth.users u
join seed_rvp_users s on s.email = u.email
where s.role = 'admin';

insert into public.schools (id, name, slug, link_code_prefix)
values ('00000000-0000-4000-8000-000000000100', 'Riverside Primary', 'riverside-primary', 'RVP');

insert into public.profiles (id, school_id, role, full_name, email, status)
select format('00000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid,
       '00000000-0000-4000-8000-000000000100',
       role, full_name, email, 'active'
from seed_rvp_users;

insert into public.classes (id, school_id, name, academic_year, grade, homeroom_teacher_id) values
  ('00000000-0000-4000-8000-000000000111', '00000000-0000-4000-8000-000000000100', 'Grade RA',  '2026-2027', 0,  '00000000-0000-4000-8000-000000000102'),
  ('00000000-0000-4000-8000-000000000112', '00000000-0000-4000-8000-000000000100', 'Grade 4A',  '2026-2027', 4,  '00000000-0000-4000-8000-000000000103'),
  ('00000000-0000-4000-8000-000000000113', '00000000-0000-4000-8000-000000000100', 'Grade 10A', '2026-2027', 10, null);
insert into public.class_teachers (class_id, teacher_id) values
  ('00000000-0000-4000-8000-000000000111', '00000000-0000-4000-8000-000000000102'),
  ('00000000-0000-4000-8000-000000000112', '00000000-0000-4000-8000-000000000103'),
  ('00000000-0000-4000-8000-000000000113', '00000000-0000-4000-8000-000000000103');

insert into public.students (id, school_id, first_name, last_name, date_of_birth, admission_number, class_id) values
  ('00000000-0000-4000-8000-000000000121', '00000000-0000-4000-8000-000000000100', 'Ayo',    'Dlamini',  '2020-03-12', 'RVP-001', '00000000-0000-4000-8000-000000000111'),
  ('00000000-0000-4000-8000-000000000122', '00000000-0000-4000-8000-000000000100', 'Buhle',  'Nkosi',    '2020-07-01', 'RVP-002', '00000000-0000-4000-8000-000000000111'),
  ('00000000-0000-4000-8000-000000000123', '00000000-0000-4000-8000-000000000100', 'Cebo',   'Mahlangu', '2016-02-18', 'RVP-003', '00000000-0000-4000-8000-000000000112'),
  ('00000000-0000-4000-8000-000000000124', '00000000-0000-4000-8000-000000000100', 'Dineo',  'Molefe',   '2016-11-09', 'RVP-004', '00000000-0000-4000-8000-000000000112'),
  ('00000000-0000-4000-8000-000000000125', '00000000-0000-4000-8000-000000000100', 'Esi',    'Botha',    '2010-05-22', 'RVP-005', '00000000-0000-4000-8000-000000000113'),
  ('00000000-0000-4000-8000-000000000126', '00000000-0000-4000-8000-000000000100', 'Farai',  'Ncube',    '2010-09-30', 'RVP-006', '00000000-0000-4000-8000-000000000113');

insert into public.guardianships (parent_id, student_id, relationship) values
  ('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000121', 'mother');

insert into public.grade_heads (school_id, profile_id, grade) values
  ('00000000-0000-4000-8000-000000000100', '00000000-0000-4000-8000-000000000102', 0);

-- Mandla teaches Mathematics in Grade 10A and is HOD for FET Mathematics.
insert into public.teaching_assignments (school_id, teacher_id, class_id, subject_id, academic_year_id, is_homeroom)
select c.school_id, '00000000-0000-4000-8000-000000000103', c.id, s.id, c.academic_year_id, false
  from public.classes c
  join public.subjects s on s.school_id is null and s.code = 'MATH' and s.phase_id = (
    select g.phase_id from public.grades g where g.id = c.grade_id
  )
 where c.id = '00000000-0000-4000-8000-000000000113';

insert into public.hod_assignments (school_id, profile_id, subject_id, academic_year_id)
select '00000000-0000-4000-8000-000000000100',
       '00000000-0000-4000-8000-000000000103',
       s.id,
       y.id
  from public.subjects s
  join public.phases p on p.id = s.phase_id and p.code = 'fet'
  join public.academic_years y on y.school_id = '00000000-0000-4000-8000-000000000100' and y.is_current
 where s.school_id is null and s.code = 'MATH';

