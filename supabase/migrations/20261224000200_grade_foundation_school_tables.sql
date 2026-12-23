-- Grade R–12 foundation, part 2: per-school grades, academic years, grade_subjects.

create table public.grades (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools (id) on delete cascade,
  ordinal         smallint not null check (ordinal between 0 and 12),
  code            text not null,
  label           text not null,
  phase_id        uuid not null references public.phases (id),
  school_phase_id uuid references public.school_phases (id) on delete set null,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  unique (school_id, ordinal),
  unique (id, school_id),
  constraint grades_code_check  check (code = case when ordinal = 0 then 'R' else ordinal::text end),
  constraint grades_label_check check (pg_catalog.char_length(pg_catalog.btrim(label)) between 1 and 40)
);
create index grades_school_phase_idx on public.grades (school_id, phase_id);
create index grades_school_phase_id_idx on public.grades (school_phase_id);

create table public.academic_years (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null references public.schools (id) on delete cascade,
  label      text not null check (pg_catalog.char_length(pg_catalog.btrim(label)) between 1 and 20),
  starts_on  date not null,
  ends_on    date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (school_id, label),
  unique (id, school_id),
  constraint academic_years_dates_check check (starts_on <= ends_on)
);
create unique index academic_years_one_current_idx
  on public.academic_years (school_id) where is_current;
create index academic_years_school_id_idx on public.academic_years (school_id);

create table public.grade_subjects (
  school_id  uuid not null references public.schools (id) on delete cascade,
  grade_id   uuid not null,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (grade_id, subject_id),
  foreign key (grade_id, school_id) references public.grades (id, school_id) on delete cascade
);
create index grade_subjects_subject_idx on public.grade_subjects (subject_id);
create index grade_subjects_school_idx on public.grade_subjects (school_id);

create function public.ensure_academic_year(p_school uuid, p_label text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_label text := pg_catalog.btrim(coalesce(p_label, ''));
  v_id uuid;
  v_start date;
  v_end date;
  v_year int;
begin
  if v_label = '' then
    v_label := pg_catalog.to_char(pg_catalog.now(), 'YYYY');
  end if;

  select y.id into v_id
    from public.academic_years y
   where y.school_id = p_school and y.label = v_label;
  if found then
    return v_id;
  end if;

  if v_label ~ '^\d{4}-\d{4}$' then
    v_year := pg_catalog.split_part(v_label, '-', 1)::int;
    v_start := pg_catalog.make_date(v_year, 1, 1);
    v_end := pg_catalog.make_date(v_year, 12, 31);
  elsif v_label ~ '^\d{4}$' then
    v_year := v_label::int;
    v_start := pg_catalog.make_date(v_year, 1, 1);
    v_end := pg_catalog.make_date(v_year, 12, 31);
  else
    v_start := pg_catalog.date_trunc('year', pg_catalog.now())::date;
    v_end := (v_start + interval '1 year' - interval '1 day')::date;
  end if;

  insert into public.academic_years (school_id, label, starts_on, ends_on, is_current)
  values (
    p_school, v_label, v_start, v_end,
    not exists (select 1 from public.academic_years y where y.school_id = p_school and y.is_current)
  )
  returning id into v_id;
  return v_id;
end $$;

create function public.current_academic_year(p_school uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select y.id from public.academic_years y
   where y.school_id = p_school and y.is_current
   limit 1
$$;

-- Insert grades 0–12 for a school. Does not create a year or subjects.
create function public.seed_school_grades(p_school uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.grades (school_id, ordinal, code, label, phase_id, school_phase_id, is_active)
  select p_school,
         g.ordinal,
         case when g.ordinal = 0 then 'R' else g.ordinal::text end,
         case when g.ordinal = 0 then 'Grade R' else 'Grade ' || g.ordinal::text end,
         public.caps_phase_for_ordinal(g.ordinal::smallint),
         (select sp.id from public.school_phases sp
           where sp.school_id = p_school
             and g.ordinal between sp.min_grade and sp.max_grade
           order by sp.min_grade
           limit 1),
         true
    from pg_catalog.generate_series(0, 12) as g(ordinal)
  on conflict (school_id, ordinal) do nothing;
end $$;

create function public.grade_subjects_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_grade record;
  v_subject record;
begin
  select g.school_id, g.phase_id into v_grade from public.grades g where g.id = new.grade_id;
  select s.school_id, s.phase_id into v_subject from public.subjects s where s.id = new.subject_id;
  if v_grade.school_id is distinct from new.school_id then
    raise exception 'grade subject must belong to the grade''s school';
  end if;
  if v_subject.school_id is not null and v_subject.school_id is distinct from new.school_id then
    raise exception 'subject must be a catalogue subject or belong to the same school';
  end if;
  if v_subject.phase_id is distinct from v_grade.phase_id then
    raise exception 'subject phase must match the grade''s phase';
  end if;
  return new;
end $$;

create trigger grade_subjects_consistency
  before insert or update on public.grade_subjects
  for each row execute function public.grade_subjects_consistency();

create function public.academic_years_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.school_id is distinct from old.school_id then
    raise exception 'academic_years.school_id is immutable';
  end if;
  return new;
end $$;

create trigger academic_years_guard
  before update on public.academic_years
  for each row execute function public.academic_years_guard();

create function public.grades_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.school_id is distinct from old.school_id then
    raise exception 'grades.school_id is immutable';
  end if;
  return new;
end $$;

create trigger grades_guard
  before update on public.grades
  for each row execute function public.grades_guard();

revoke execute on function
  public.ensure_academic_year(uuid, text),
  public.seed_school_grades(uuid),
  public.grade_subjects_consistency(),
  public.academic_years_guard(),
  public.grades_guard()
  from public, anon, authenticated, service_role;

-- current_academic_year is granted with the other helpers in part 6.
revoke execute on function public.current_academic_year(uuid) from public, anon;
