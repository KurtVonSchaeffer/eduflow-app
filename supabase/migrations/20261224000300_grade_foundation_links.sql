-- Grade R–12 foundation, part 3: class links, enrolments, teaching assignments, staff scopes.

alter table public.classes
  add column grade_id uuid,
  add column academic_year_id uuid;

alter table public.classes
  add constraint classes_id_school_key unique (id, school_id);

alter table public.classes
  add constraint classes_grade_fk foreign key (grade_id, school_id)
    references public.grades (id, school_id),
  add constraint classes_academic_year_fk foreign key (academic_year_id, school_id)
    references public.academic_years (id, school_id);

create index classes_grade_id_idx on public.classes (grade_id);
create index classes_academic_year_id_idx on public.classes (academic_year_id);

alter table public.students
  add constraint students_id_school_key unique (id, school_id);

create type public.enrolment_status as enum ('enrolled', 'transferred', 'promoted', 'withdrawn', 'completed');

create table public.student_enrolments (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null references public.schools (id) on delete cascade,
  student_id       uuid not null references public.students (id) on delete cascade,
  class_id         uuid not null,
  academic_year_id uuid not null,
  status           public.enrolment_status not null default 'enrolled',
  started_on       date not null default current_date,
  ended_on         date,
  created_at       timestamptz not null default now(),
  foreign key (class_id, school_id) references public.classes (id, school_id),
  foreign key (academic_year_id, school_id) references public.academic_years (id, school_id),
  foreign key (student_id, school_id) references public.students (id, school_id),
  constraint student_enrolments_dates_check check (ended_on is null or ended_on >= started_on),
  constraint student_enrolments_open_check check ((status = 'enrolled') = (ended_on is null))
);
create unique index student_enrolments_one_open_idx
  on public.student_enrolments (student_id, academic_year_id) where status = 'enrolled';
create index student_enrolments_class_idx on public.student_enrolments (class_id) where status = 'enrolled';
create index student_enrolments_student_idx on public.student_enrolments (student_id, academic_year_id);
create index student_enrolments_school_year_idx on public.student_enrolments (school_id, academic_year_id);

create table public.teaching_assignments (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null references public.schools (id) on delete cascade,
  teacher_id       uuid not null references public.profiles (id) on delete cascade,
  class_id         uuid not null,
  subject_id       uuid references public.subjects (id),
  academic_year_id uuid not null,
  is_homeroom      boolean not null default false,
  created_at       timestamptz not null default now(),
  foreign key (class_id, school_id) references public.classes (id, school_id) on delete cascade,
  foreign key (academic_year_id, school_id) references public.academic_years (id, school_id),
  constraint teaching_assignments_homeroom_no_subject check (not is_homeroom or subject_id is null)
);
create unique index teaching_assignments_key
  on public.teaching_assignments (teacher_id, class_id, coalesce(subject_id, '00000000-0000-0000-0000-000000000000'::uuid));
create unique index teaching_assignments_one_homeroom_idx
  on public.teaching_assignments (class_id) where is_homeroom;
create index teaching_assignments_teacher_year_idx on public.teaching_assignments (teacher_id, academic_year_id);
create index teaching_assignments_class_idx on public.teaching_assignments (class_id);
create index teaching_assignments_subject_idx on public.teaching_assignments (subject_id);
create index teaching_assignments_school_year_idx on public.teaching_assignments (school_id, academic_year_id);

create table public.grade_head_assignments (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null references public.schools (id) on delete cascade,
  profile_id       uuid not null references public.profiles (id) on delete cascade,
  grade_id         uuid not null,
  academic_year_id uuid not null,
  created_at       timestamptz not null default now(),
  foreign key (grade_id, school_id) references public.grades (id, school_id) on delete cascade,
  foreign key (academic_year_id, school_id) references public.academic_years (id, school_id),
  unique (profile_id, grade_id, academic_year_id)
);
create index grade_head_assignments_grade_year_idx on public.grade_head_assignments (grade_id, academic_year_id);
create index grade_head_assignments_school_idx on public.grade_head_assignments (school_id);

create table public.hod_assignments (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null references public.schools (id) on delete cascade,
  profile_id       uuid not null references public.profiles (id) on delete cascade,
  subject_id       uuid references public.subjects (id) on delete cascade,
  phase_id         uuid references public.phases (id),
  academic_year_id uuid not null,
  created_at       timestamptz not null default now(),
  foreign key (academic_year_id, school_id) references public.academic_years (id, school_id),
  constraint hod_assignments_scope_check check (pg_catalog.num_nonnulls(subject_id, phase_id) = 1)
);
create unique index hod_assignments_subject_key
  on public.hod_assignments (profile_id, subject_id, academic_year_id) where subject_id is not null;
create unique index hod_assignments_phase_key
  on public.hod_assignments (profile_id, phase_id, academic_year_id) where phase_id is not null;
create index hod_assignments_school_year_idx on public.hod_assignments (school_id, academic_year_id);

create function public.teaching_assignments_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_class record;
  v_teacher record;
  v_subject record;
begin
  select c.school_id, c.academic_year_id into v_class from public.classes c where c.id = new.class_id;
  if v_class.school_id is distinct from new.school_id then
    raise exception 'teaching assignment school must match the class';
  end if;
  if v_class.academic_year_id is null then
    raise exception 'teaching assignment class must belong to an academic year';
  end if;
  new.academic_year_id := v_class.academic_year_id;

  select p.school_id, p.role into v_teacher from public.profiles p where p.id = new.teacher_id;
  if v_teacher.school_id is distinct from new.school_id
     or v_teacher.role not in ('teacher', 'admin') then
    raise exception 'a teaching assignment must be a teacher or admin of the same school';
  end if;

  if new.subject_id is not null then
    select s.school_id into v_subject from public.subjects s where s.id = new.subject_id;
    if not found then
      raise exception 'subject not found';
    end if;
    if v_subject.school_id is not null and v_subject.school_id is distinct from new.school_id then
      raise exception 'subject must be a catalogue subject or belong to the same school';
    end if;
  end if;
  return new;
end $$;

create trigger teaching_assignments_consistency
  before insert or update on public.teaching_assignments
  for each row execute function public.teaching_assignments_consistency();

create function public.grade_head_assignments_consistency() returns trigger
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

create trigger grade_head_assignments_consistency
  before insert or update on public.grade_head_assignments
  for each row execute function public.grade_head_assignments_consistency();

create function public.hod_assignments_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_subject record;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = new.profile_id and p.school_id = new.school_id and p.role = 'teacher'
  ) then
    raise exception 'a head of department must be a teacher of the same school';
  end if;
  if new.subject_id is not null then
    select s.school_id into v_subject from public.subjects s where s.id = new.subject_id;
    if not found then
      raise exception 'subject not found';
    end if;
    if v_subject.school_id is not null and v_subject.school_id is distinct from new.school_id then
      raise exception 'subject must be a catalogue subject or belong to the same school';
    end if;
  end if;
  return new;
end $$;

create trigger hod_assignments_consistency
  before insert or update on public.hod_assignments
  for each row execute function public.hod_assignments_consistency();

create function public.student_enrolments_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_class record;
  v_student record;
begin
  select c.school_id, c.academic_year_id into v_class from public.classes c where c.id = new.class_id;
  select s.school_id into v_student from public.students s where s.id = new.student_id;
  if v_class.school_id is distinct from new.school_id
     or v_student.school_id is distinct from new.school_id then
    raise exception 'enrolment school must match the class and the learner';
  end if;
  if v_class.academic_year_id is distinct from new.academic_year_id then
    raise exception 'enrolment year must match the class year';
  end if;
  return new;
end $$;

create trigger student_enrolments_consistency
  before insert or update on public.student_enrolments
  for each row execute function public.student_enrolments_consistency();

revoke execute on function
  public.teaching_assignments_consistency(),
  public.grade_head_assignments_consistency(),
  public.hod_assignments_consistency(),
  public.student_enrolments_consistency()
  from public, anon, authenticated, service_role;
