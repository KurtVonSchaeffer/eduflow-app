-- Grade R–12 foundation, part 1: CAPS reference phases and the national subjects catalogue.
-- phases and catalogue subjects are national reference data (no school_id). school_phases
-- stays the school's editable copy and gains a nullable link to the CAPS phase.

create table public.phases (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code in ('foundation', 'intermediate', 'senior', 'fet')),
  name        text not null,
  min_ordinal smallint not null check (min_ordinal between 0 and 12),
  max_ordinal smallint not null check (max_ordinal between 0 and 12),
  sort_order  smallint not null unique,
  constraint phases_range_check check (min_ordinal <= max_ordinal)
);

insert into public.phases (id, code, name, min_ordinal, max_ordinal, sort_order) values
  ('b0000000-0000-4000-8000-000000000001', 'foundation',   'Foundation Phase',   0,  3, 1),
  ('b0000000-0000-4000-8000-000000000002', 'intermediate', 'Intermediate Phase', 4,  6, 2),
  ('b0000000-0000-4000-8000-000000000003', 'senior',       'Senior Phase',       7,  9, 3),
  ('b0000000-0000-4000-8000-000000000004', 'fet',          'FET Phase',         10, 12, 4);

create function public.caps_phase_for_ordinal(p_ordinal smallint) returns uuid
language sql stable set search_path = '' as $$
  select p.id from public.phases p where p_ordinal between p.min_ordinal and p.max_ordinal
$$;

alter table public.school_phases
  add column phase_id uuid references public.phases (id);

update public.school_phases sp
   set phase_id = p.id
  from public.phases p
 where pg_catalog.lower(sp.name) = pg_catalog.lower(p.name);

create index school_phases_phase_id_idx on public.school_phases (phase_id);

-- Keep the CAPS link in sync when a school phase is renamed to a CAPS name.
create function public.school_phases_link_caps() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.phase_id is null then
    select p.id into new.phase_id
      from public.phases p
     where pg_catalog.lower(p.name) = pg_catalog.lower(new.name);
  end if;
  return new;
end $$;

create trigger school_phases_link_caps
  before insert or update of name, phase_id on public.school_phases
  for each row execute function public.school_phases_link_caps();

-- school_id null = national CAPS catalogue row; otherwise a school's own subject.
create table public.subjects (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid references public.schools (id) on delete cascade,
  phase_id   uuid not null references public.phases (id),
  code       text not null check (code ~ '^[A-Z0-9_]{2,20}$'),
  name       text not null check (pg_catalog.char_length(pg_catalog.btrim(name)) between 1 and 80),
  is_caps    boolean not null default false,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  constraint subjects_caps_is_catalogue check (not is_caps or school_id is null)
);
create unique index subjects_catalogue_code_idx
  on public.subjects (phase_id, code) where school_id is null;
create unique index subjects_school_code_idx
  on public.subjects (school_id, phase_id, code) where school_id is not null;
create unique index subjects_school_name_idx
  on public.subjects (school_id, phase_id, pg_catalog.lower(pg_catalog.btrim(name))) where school_id is not null;
create index subjects_phase_idx on public.subjects (phase_id);
create index subjects_school_id_idx on public.subjects (school_id);

-- CAPS catalogue. Same code may appear in more than one phase (HL, MATH, …).
insert into public.subjects (school_id, phase_id, code, name, is_caps) values
  -- Foundation
  (null, 'b0000000-0000-4000-8000-000000000001', 'HL',   'Home Language', true),
  (null, 'b0000000-0000-4000-8000-000000000001', 'FAL',  'First Additional Language', true),
  (null, 'b0000000-0000-4000-8000-000000000001', 'MATH', 'Mathematics', true),
  (null, 'b0000000-0000-4000-8000-000000000001', 'LS',   'Life Skills', true),
  -- Intermediate
  (null, 'b0000000-0000-4000-8000-000000000002', 'HL',      'Home Language', true),
  (null, 'b0000000-0000-4000-8000-000000000002', 'FAL',     'First Additional Language', true),
  (null, 'b0000000-0000-4000-8000-000000000002', 'MATH',    'Mathematics', true),
  (null, 'b0000000-0000-4000-8000-000000000002', 'NS_TECH', 'Natural Sciences and Technology', true),
  (null, 'b0000000-0000-4000-8000-000000000002', 'SS',      'Social Sciences', true),
  (null, 'b0000000-0000-4000-8000-000000000002', 'LS',      'Life Skills', true),
  -- Senior
  (null, 'b0000000-0000-4000-8000-000000000003', 'HL',   'Home Language', true),
  (null, 'b0000000-0000-4000-8000-000000000003', 'FAL',  'First Additional Language', true),
  (null, 'b0000000-0000-4000-8000-000000000003', 'MATH', 'Mathematics', true),
  (null, 'b0000000-0000-4000-8000-000000000003', 'NS',   'Natural Sciences', true),
  (null, 'b0000000-0000-4000-8000-000000000003', 'SS',   'Social Sciences', true),
  (null, 'b0000000-0000-4000-8000-000000000003', 'TECH', 'Technology', true),
  (null, 'b0000000-0000-4000-8000-000000000003', 'EMS',  'Economic and Management Sciences', true),
  (null, 'b0000000-0000-4000-8000-000000000003', 'LO',   'Life Orientation', true),
  (null, 'b0000000-0000-4000-8000-000000000003', 'CA',   'Creative Arts', true),
  -- FET compulsory + common electives
  (null, 'b0000000-0000-4000-8000-000000000004', 'HL',     'Home Language', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'FAL',    'First Additional Language', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'MATH',   'Mathematics', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'MLIT',   'Mathematical Literacy', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'LO',     'Life Orientation', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'ACC',    'Accounting', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'BSTD',   'Business Studies', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'ECON',   'Economics', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'PSCI',   'Physical Sciences', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'LSCI',   'Life Sciences', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'GEO',    'Geography', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'HIST',   'History', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'CAT',    'Computer Applications Technology', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'IT',     'Information Technology', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'EGD',    'Engineering Graphics and Design', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'AGRSCI', 'Agricultural Sciences', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'TRSM',   'Tourism', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'CNSMR',  'Consumer Studies', true),
  (null, 'b0000000-0000-4000-8000-000000000004', 'HOSP',   'Hospitality Studies', true);

revoke execute on function public.caps_phase_for_ordinal(smallint), public.school_phases_link_caps()
  from public, anon, authenticated, service_role;
