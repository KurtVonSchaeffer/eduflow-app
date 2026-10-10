-- Core schema: enums, tables, constraints, indexes, updated_at trigger.
create extension if not exists pgcrypto with schema extensions;

create type public.user_role as enum ('super_admin', 'admin', 'teacher', 'parent');
create type public.profile_status as enum ('invited', 'active', 'deactivated');
create type public.student_status as enum ('active', 'withdrawn');
create type public.incident_type as enum ('behavioural', 'academic', 'health', 'positive', 'other');
create type public.incident_severity as enum ('low', 'medium', 'high');
create type public.incident_status as enum ('draft', 'submitted', 'approved', 'rejected', 'withdrawn');

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  link_code_prefix text not null check (link_code_prefix ~ '^[A-Z]{2,5}$'),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  school_id uuid references public.schools (id),
  role public.user_role not null,
  full_name text not null,
  email text not null,
  status public.profile_status not null default 'invited',
  created_at timestamptz not null default now(),
  constraint profiles_super_admin_school_check
    check ((role = 'super_admin') = (school_id is null))
);
create index profiles_school_id_idx on public.profiles (school_id);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  name text not null,
  academic_year text,
  homeroom_teacher_id uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (school_id, name, academic_year)
);
create index classes_homeroom_teacher_id_idx on public.classes (homeroom_teacher_id);

create table public.class_teachers (
  class_id uuid not null references public.classes (id) on delete cascade,
  teacher_id uuid not null references public.profiles (id),
  primary key (class_id, teacher_id)
);
create index class_teachers_teacher_id_idx on public.class_teachers (teacher_id);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  first_name text not null,
  last_name text not null,
  date_of_birth date,
  admission_number text not null,
  class_id uuid references public.classes (id) on delete set null,
  status public.student_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (school_id, admission_number)
);
create index students_class_id_idx on public.students (class_id);

create table public.student_link_codes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id),
  code_hash text not null,
  code_last4 text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index student_link_codes_one_active
  on public.student_link_codes (student_id) where revoked_at is null;
create index student_link_codes_code_hash_idx on public.student_link_codes (code_hash);

create table public.guardianships (
  parent_id uuid not null references public.profiles (id),
  student_id uuid not null references public.students (id),
  relationship text,
  created_at timestamptz not null default now(),
  primary key (parent_id, student_id)
);
create index guardianships_student_id_idx on public.guardianships (student_id);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id),
  reported_by uuid not null references public.profiles (id),
  type public.incident_type not null,
  severity public.incident_severity not null,
  title text not null,
  description text not null,
  occurred_at timestamptz not null,
  status public.incident_status not null default 'draft',
  parent_summary text,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index incidents_school_status_idx on public.incidents (school_id, status);
create index incidents_student_id_idx on public.incidents (student_id);
create index incidents_reported_by_idx on public.incidents (reported_by);

create table public.link_code_attempts (
  id bigserial primary key,
  ip_hash text not null,
  attempted_at timestamptz not null default now(),
  succeeded boolean not null default false
);
create index link_code_attempts_ip_idx on public.link_code_attempts (ip_hash, attempted_at);

create table public.audit_log (
  id bigserial primary key,
  school_id uuid,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_school_created_idx on public.audit_log (school_id, created_at);

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger incidents_set_updated_at
  before update on public.incidents
  for each row execute function public.set_updated_at();
