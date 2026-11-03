-- Grade-specific teacher views (features spec §4).
--   school_phases      per-school phases (grade ranges) with parent wording guidance
--   observation_types  per-school observation types, per phase or for all phases
--   incidents.observation_type_id  the type a teacher chose; incidents.type stays the category
--   grade_heads        teachers who may READ every class, learner and incident in a grade
-- Every school gets default phases and observation types: existing schools here, new schools
-- through the schools_seed_grade_defaults trigger.

-- ---------------------------------------------------------------------------
-- school_phases
-- ---------------------------------------------------------------------------
create table public.school_phases (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (pg_catalog.char_length(pg_catalog.btrim(name)) between 1 and 40),
  min_grade smallint not null check (min_grade between 0 and 12),
  max_grade smallint not null check (max_grade between 0 and 12),
  parent_wording_guidance text not null default ''
    check (pg_catalog.char_length(parent_wording_guidance) <= 500),
  created_at timestamptz not null default now(),
  constraint school_phases_range_check check (min_grade <= max_grade)
);
create index school_phases_school_id_idx on public.school_phases (school_id, min_grade);

-- Phases of one school never overlap. Checked at commit (deferred) so several phases can be
-- edited together; update_school_phases() forces the check before it returns.
create function public.school_phases_no_overlap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.school_phases p
    where p.school_id = new.school_id
      and p.id <> new.id
      and p.min_grade <= new.max_grade
      and new.min_grade <= p.max_grade
  ) then
    raise exception 'phase grade ranges must not overlap';
  end if;
  return null;
end $$;

create constraint trigger school_phases_no_overlap
  after insert or update of school_id, min_grade, max_grade on public.school_phases
  deferrable initially deferred
  for each row execute function public.school_phases_no_overlap();

create function public.school_phases_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.school_id is distinct from old.school_id then
    raise exception 'school_phases.school_id is immutable';
  end if;
  return new;
end $$;

create trigger school_phases_guard
  before update on public.school_phases
  for each row execute function public.school_phases_guard();

-- ---------------------------------------------------------------------------
-- observation_types (phase_id null = every phase)
-- ---------------------------------------------------------------------------
create table public.observation_types (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  phase_id uuid references public.school_phases (id),
  label text not null check (pg_catalog.char_length(pg_catalog.btrim(label)) between 1 and 40),
  category public.incident_type not null,
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index observation_types_school_id_idx on public.observation_types (school_id, phase_id, position);
create index observation_types_phase_id_idx on public.observation_types (phase_id);
create unique index observation_types_label_key on public.observation_types
  (school_id, coalesce(phase_id, '00000000-0000-0000-0000-000000000000'::uuid), pg_catalog.lower(pg_catalog.btrim(label)));

-- school_id is immutable and a type's phase belongs to the same school (all sessions).
create function public.observation_types_school_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.school_id is distinct from old.school_id then
    raise exception 'observation_types.school_id is immutable';
  end if;
  if new.phase_id is not null and not exists (
    select 1 from public.school_phases p where p.id = new.phase_id and p.school_id = new.school_id
  ) then
    raise exception 'observation type phase must belong to the same school';
  end if;
  return new;
end $$;

create trigger observation_types_school_consistency
  before insert or update of school_id, phase_id on public.observation_types
  for each row execute function public.observation_types_school_consistency();

-- ---------------------------------------------------------------------------
-- incidents.observation_type_id
-- ---------------------------------------------------------------------------
alter table public.incidents
  add column observation_type_id uuid references public.observation_types (id) on delete set null;
create index incidents_observation_type_id_idx on public.incidents (observation_type_id);

-- A chosen observation type must belong to the incident's school and its category must equal
-- incidents.type. When a type is newly chosen it must be active and fit the learner's phase
-- (phase_id null, or the learner's class grade lies in that phase). Only the reporter may
-- change it, while the incident is a draft or sent back (like the other content columns).
-- SECURITY DEFINER so the lookups see the type, phase and class whatever the caller's RLS.
-- (current_user is the owner here, so is_privileged_session() cannot be used; sessions with
-- no auth.uid() — service role, seed, fixtures — skip the reporter rule.)
create function public.incidents_observation_type_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_type record;
  v_grade smallint;
  v_changed boolean;
begin
  v_changed := tg_op = 'INSERT' or new.observation_type_id is distinct from old.observation_type_id;

  if tg_op = 'UPDATE' and new.observation_type_id is distinct from old.observation_type_id
     and auth.uid() is not null
     and not (auth.uid() = old.reported_by and old.status in ('draft', 'rejected')) then
    raise exception 'the observation type can only be changed by the reporter while the entry is a draft';
  end if;

  if new.observation_type_id is null then
    return new;
  end if;

  select t.school_id, t.category, t.active, t.phase_id into v_type
  from public.observation_types t where t.id = new.observation_type_id;
  if not found or v_type.school_id is distinct from new.school_id then
    raise exception 'observation type must belong to the incident''s school';
  end if;
  if v_type.category is distinct from new.type then
    raise exception 'incident type must match the observation type''s category';
  end if;

  if v_changed then
    if not v_type.active then
      raise exception 'that observation type is no longer in use';
    end if;
    if v_type.phase_id is not null then
      select c.grade into v_grade
      from public.students s join public.classes c on c.id = s.class_id
      where s.id = new.student_id;
      if v_grade is null or not exists (
        select 1 from public.school_phases p
        where p.id = v_type.phase_id and v_grade between p.min_grade and p.max_grade
      ) then
        raise exception 'that observation type is not used for this learner''s phase';
      end if;
    end if;
  end if;
  return new;
end $$;

-- Fires after incidents_guard (trigger names sort alphabetically), so school_id is final.
create trigger incidents_observation_type_check
  before insert or update of observation_type_id, type, student_id, school_id on public.incidents
  for each row execute function public.incidents_observation_type_check();

-- ---------------------------------------------------------------------------
-- grade_heads
-- ---------------------------------------------------------------------------
create table public.grade_heads (
  school_id uuid not null references public.schools (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  grade smallint not null check (grade between 0 and 12),
  created_at timestamptz not null default now(),
  primary key (profile_id, grade)
);
create index grade_heads_school_grade_idx on public.grade_heads (school_id, grade);

-- A grade head is a teacher of the same school (all sessions).
create function public.grade_heads_school_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = new.profile_id and p.school_id = new.school_id and p.role = 'teacher'
  ) then
    raise exception 'a grade head must be a teacher of the same school';
  end if;
  return new;
end $$;

create trigger grade_heads_school_consistency
  before insert or update on public.grade_heads
  for each row execute function public.grade_heads_school_consistency();

-- ---------------------------------------------------------------------------
-- RLS helpers
-- ---------------------------------------------------------------------------
-- Caller is an active teacher who heads this grade in their own school.
create function public.heads_grade(p_grade smallint) returns boolean
language sql stable security definer set search_path = public as $$
  select p_grade is not null and exists (
    select 1 from public.grade_heads gh
    join public.profiles p on p.id = gh.profile_id
    where gh.profile_id = auth.uid()
      and gh.grade = p_grade
      and gh.school_id = p.school_id
      and p.role = 'teacher'
      and p.status = 'active'
  )
$$;

-- Student is active and in a class (of the caller's school) whose grade the caller heads.
create function public.heads_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.students s
    join public.classes c on c.id = s.class_id
    where s.id = p_student
      and s.status = 'active'
      and c.school_id = public.auth_school()
      and public.heads_grade(c.grade)
  )
$$;

revoke execute on function public.heads_grade(smallint), public.heads_student(uuid) from public, anon;
grant execute on function public.heads_grade(smallint), public.heads_student(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Grade heads: read-only access to their grade (writes stay with the class teacher).
-- ---------------------------------------------------------------------------
create policy classes_grade_head_select on public.classes
  for select to authenticated
  using (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and public.heads_grade(grade)
  );

create policy students_grade_head_select on public.students
  for select to authenticated
  using (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and public.heads_student(id)
  );

create policy incidents_grade_head_select on public.incidents
  for select to authenticated
  using (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and status <> 'draft'
    and public.heads_student(student_id)
  );

-- ---------------------------------------------------------------------------
-- RLS on the new tables
-- ---------------------------------------------------------------------------
alter table public.school_phases enable row level security;
alter table public.observation_types enable row level security;
alter table public.grade_heads enable row level security;

revoke truncate, references, trigger on public.school_phases, public.observation_types, public.grade_heads
  from anon, authenticated;
revoke all on public.school_phases, public.observation_types, public.grade_heads from anon;

create policy school_phases_super_admin_select on public.school_phases
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy school_phases_admin_all on public.school_phases
  for all to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy school_phases_teacher_select on public.school_phases
  for select to authenticated
  using (public.auth_role() = 'teacher' and school_id = public.auth_school());

create policy observation_types_super_admin_select on public.observation_types
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy observation_types_admin_all on public.observation_types
  for all to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy observation_types_teacher_select on public.observation_types
  for select to authenticated
  using (public.auth_role() = 'teacher' and school_id = public.auth_school());

create policy grade_heads_super_admin_select on public.grade_heads
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy grade_heads_admin_all on public.grade_heads
  for all to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy grade_heads_teacher_select_own on public.grade_heads
  for select to authenticated
  using (public.auth_role() = 'teacher' and profile_id = auth.uid() and school_id = public.auth_school());

-- ---------------------------------------------------------------------------
-- update_school_phases: edit several phases of the caller's school in one transaction.
-- payload: [{"id", "name", "min_grade", "max_grade", "parent_wording_guidance"}, ...]
-- SECURITY INVOKER: RLS (school_phases_admin_all) decides which rows the caller may change.
-- ---------------------------------------------------------------------------
create function public.update_school_phases(payload jsonb) returns void
language plpgsql volatile set search_path = '' as $$
declare
  r record;
  v_count int;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'not authorized to change phases' using errcode = '42501';
  end if;
  if payload is null or pg_catalog.jsonb_typeof(payload) <> 'array' then
    raise exception 'payload must be a JSON array of phases' using errcode = '22023';
  end if;

  for r in
    select (e->>'id')::uuid as id,
           pg_catalog.btrim(coalesce(e->>'name', '')) as name,
           (e->>'min_grade')::smallint as min_grade,
           (e->>'max_grade')::smallint as max_grade,
           pg_catalog.btrim(coalesce(e->>'parent_wording_guidance', '')) as guidance
    from pg_catalog.jsonb_array_elements(payload) as e
  loop
    update public.school_phases
       set name = r.name, min_grade = r.min_grade, max_grade = r.max_grade,
           parent_wording_guidance = r.guidance
     where id = r.id and school_id = public.auth_school();
    get diagnostics v_count = row_count;
    if v_count = 0 then
      raise exception 'phase not found' using errcode = '42501';
    end if;
  end loop;

  set constraints public.school_phases_no_overlap immediate;
end $$;

revoke execute on function public.update_school_phases(jsonb) from public, anon, service_role;
grant execute on function public.update_school_phases(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Defaults for every school
-- ---------------------------------------------------------------------------
create function public.seed_school_grade_defaults(p_school uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_foundation uuid;
  v_intermediate uuid;
  v_senior uuid;
  v_fet uuid;
begin
  if exists (select 1 from public.school_phases where school_id = p_school) then
    return;
  end if;

  insert into public.school_phases (school_id, name, min_grade, max_grade, parent_wording_guidance)
  values (p_school, 'Foundation Phase', 0, 3,
          'Use short, simple sentences. Focus on what happened and what we''ll practise together.')
  returning id into v_foundation;
  insert into public.school_phases (school_id, name, min_grade, max_grade, parent_wording_guidance)
  values (p_school, 'Intermediate Phase', 4, 6,
          'Keep it clear and friendly. Say what happened, how your child responded and what we''ll do next.')
  returning id into v_intermediate;
  insert into public.school_phases (school_id, name, min_grade, max_grade, parent_wording_guidance)
  values (p_school, 'Senior Phase', 7, 9,
          'Be clear and factual. Describe the behaviour, not the learner, and say what support is planned.')
  returning id into v_senior;
  insert into public.school_phases (school_id, name, min_grade, max_grade, parent_wording_guidance)
  values (p_school, 'FET Phase', 10, 12,
          'Be direct and specific; the learner may read this too.')
  returning id into v_fet;

  insert into public.observation_types (school_id, phase_id, label, category, position) values
    (p_school, v_foundation,   'Sharing and kindness',   'positive',    1),
    (p_school, v_foundation,   'Listening in class',     'behavioural', 2),
    (p_school, v_foundation,   'Reading progress',       'academic',    3),
    (p_school, v_foundation,   'Toileting accident',     'health',      4),
    (p_school, v_foundation,   'Unsettled at drop-off',  'other',       5),
    (p_school, v_intermediate, 'Helping others',         'positive',    1),
    (p_school, v_intermediate, 'Disrupting the class',   'behavioural', 2),
    (p_school, v_intermediate, 'Homework not done',      'academic',    3),
    (p_school, v_intermediate, 'Feeling unwell',         'health',      4),
    (p_school, v_senior,       'Leadership',             'positive',    1),
    (p_school, v_senior,       'Late for class',         'behavioural', 2),
    (p_school, v_senior,       'Homework not submitted', 'academic',    3),
    (p_school, v_senior,       'Feeling unwell',         'health',      4),
    (p_school, v_fet,          'Leadership',             'positive',    1),
    (p_school, v_fet,          'Late for class',         'behavioural', 2),
    (p_school, v_fet,          'Homework not submitted', 'academic',    3),
    (p_school, v_fet,          'Missed assessment',      'academic',    4),
    (p_school, v_fet,          'Feeling unwell',         'health',      5),
    (p_school, null,           'Something else',         'other',       100);
end $$;

create function public.schools_seed_grade_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_school_grade_defaults(new.id);
  return null;
end $$;

create trigger schools_seed_grade_defaults
  after insert on public.schools
  for each row execute function public.schools_seed_grade_defaults();

select public.seed_school_grade_defaults(s.id) from public.schools s;

-- Trigger and seeding functions are never called directly by API roles.
revoke execute on function
  public.school_phases_no_overlap(), public.school_phases_guard(),
  public.observation_types_school_consistency(), public.incidents_observation_type_check(),
  public.grade_heads_school_consistency(), public.seed_school_grade_defaults(uuid),
  public.schools_seed_grade_defaults()
  from public, anon, authenticated, service_role;
