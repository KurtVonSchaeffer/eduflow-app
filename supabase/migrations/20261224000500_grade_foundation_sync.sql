-- Grade R–12 foundation, part 5: keep legacy columns and new tables in sync.
-- Triggers are named so they run after existing consistency / archive checks.

create function public.seed_school_grade_subjects(p_school uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.grade_subjects (school_id, grade_id, subject_id)
  select g.school_id, g.id, s.id
    from public.grades g
    join public.subjects s on s.phase_id = g.phase_id and s.school_id is null and s.is_caps
   where g.school_id = p_school
     and g.is_active
     and (
       g.ordinal between 0 and 9
       or (g.ordinal between 10 and 12 and s.code in ('HL', 'FAL', 'MATH', 'MLIT', 'LO'))
     )
  on conflict do nothing;
end $$;

create function public.seed_school_grade_foundation(p_school uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_school_grades(p_school);
  if public.current_academic_year(p_school) is null then
    perform public.ensure_academic_year(p_school, pg_catalog.to_char(pg_catalog.now(), 'YYYY'));
  end if;
  perform public.seed_school_grade_subjects(p_school);
end $$;

-- Keep the existing phase/observation defaults, then seed grades, a current year and subjects.
create or replace function public.seed_school_grade_defaults(p_school uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_foundation uuid;
  v_intermediate uuid;
  v_senior uuid;
  v_fet uuid;
begin
  if not exists (select 1 from public.school_phases where school_id = p_school) then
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
  end if;

  perform public.seed_school_grade_foundation(p_school);
end $$;

-- classes: mirror grade <-> grade_id and academic_year <-> academic_year_id.
create function public.classes_sync_grade_model() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_grade_changed boolean;
  v_grade_id_changed boolean;
  v_year_changed boolean;
  v_year_id_changed boolean;
begin
  if tg_op = 'INSERT' then
    v_grade_changed := true;
    v_grade_id_changed := new.grade_id is not null;
    v_year_changed := true;
    v_year_id_changed := new.academic_year_id is not null;
  else
    v_grade_changed := new.grade is distinct from old.grade;
    v_grade_id_changed := new.grade_id is distinct from old.grade_id;
    v_year_changed := new.academic_year is distinct from old.academic_year;
    v_year_id_changed := new.academic_year_id is distinct from old.academic_year_id;
  end if;

  if new.grade is null and (tg_op = 'INSERT' or v_grade_changed) and not v_grade_id_changed then
    new.grade_id := null;
  elsif v_grade_id_changed and not v_grade_changed and new.grade_id is not null then
    select g.ordinal into new.grade
      from public.grades g
     where g.id = new.grade_id and g.school_id = new.school_id;
  elsif new.grade is not null then
    select g.id into new.grade_id
      from public.grades g
     where g.school_id = new.school_id and g.ordinal = new.grade;
    if new.grade_id is null then
      perform public.seed_school_grades(new.school_id);
      select g.id into new.grade_id
        from public.grades g
       where g.school_id = new.school_id and g.ordinal = new.grade;
    end if;
  end if;

  if new.grade_id is not null
     and (tg_op = 'INSERT' or v_grade_changed or v_grade_id_changed)
     and exists (
       select 1 from public.grades g
        where g.id = new.grade_id and g.is_active = false
     )
     and not (
       tg_op = 'UPDATE'
       and old.grade_id is not distinct from new.grade_id
     ) then
    raise exception 'that grade is not offered by this school';
  end if;

  if v_year_id_changed and not v_year_changed and new.academic_year_id is not null then
    select y.label into new.academic_year
      from public.academic_years y
     where y.id = new.academic_year_id and y.school_id = new.school_id;
  elsif new.academic_year is not null and pg_catalog.btrim(new.academic_year) <> '' then
    new.academic_year_id := public.ensure_academic_year(new.school_id, new.academic_year);
  else
    if public.current_academic_year(new.school_id) is null then
      perform public.ensure_academic_year(new.school_id, pg_catalog.to_char(pg_catalog.now(), 'YYYY'));
    end if;
    new.academic_year_id := public.current_academic_year(new.school_id);
  end if;

  return new;
end $$;

create trigger classes_zz_sync_grade_model
  before insert or update of grade, academic_year, grade_id, academic_year_id, school_id
  on public.classes
  for each row execute function public.classes_sync_grade_model();

-- Un-archiving must also leave the new FK columns unchanged.
create or replace function public.classes_archive_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.archived_at is not null then
    if new.archived_at is null
       and (new.name, new.academic_year, new.grade, new.homeroom_teacher_id, new.school_id, new.created_at,
            new.grade_id, new.academic_year_id)
           is not distinct from
           (old.name, old.academic_year, old.grade, old.homeroom_teacher_id, old.school_id, old.created_at,
            old.grade_id, old.academic_year_id) then
      return new;
    end if;
    raise exception 'This class is archived. Restore it before making changes.';
  end if;
  return new;
end $$;

create function public.classes_sync_homeroom_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old uuid;
begin
  if new.academic_year_id is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    v_old := old.homeroom_teacher_id;
  end if;

  update public.teaching_assignments
     set is_homeroom = false
   where class_id = new.id and is_homeroom;

  -- Drop the previous homeroom row unless that teacher still teaches a subject
  -- or remains a class teacher. teacher_class_ids() counts any assignment row.
  if v_old is not null and v_old is distinct from new.homeroom_teacher_id then
    if not exists (
      select 1 from public.teaching_assignments a
       where a.class_id = new.id and a.teacher_id = v_old and a.subject_id is not null
    ) and not exists (
      select 1 from public.class_teachers ct
       where ct.class_id = new.id and ct.teacher_id = v_old
    ) then
      delete from public.teaching_assignments
       where class_id = new.id and teacher_id = v_old and subject_id is null;
    end if;
  end if;

  if new.homeroom_teacher_id is not null
     and exists (
       select 1 from public.profiles p
        where p.id = new.homeroom_teacher_id
          and p.school_id = new.school_id
          and p.role in ('teacher', 'admin')
     ) then
    update public.teaching_assignments
       set is_homeroom = true
     where class_id = new.id
       and teacher_id = new.homeroom_teacher_id
       and subject_id is null;
    if not found then
      insert into public.teaching_assignments (
        school_id, teacher_id, class_id, subject_id, academic_year_id, is_homeroom
      ) values (
        new.school_id, new.homeroom_teacher_id, new.id, null, new.academic_year_id, true
      );
    end if;
  end if;
  return new;
end $$;

create trigger classes_zz_sync_homeroom_assignment
  after insert or update of homeroom_teacher_id, academic_year_id
  on public.classes
  for each row execute function public.classes_sync_homeroom_assignment();

-- A new school gets a calendar-year placeholder (label YYYY) as current. The first
-- class insert replaces that placeholder only; a real YYYY-YYYY current year is left alone.
create function public.classes_claim_current_year() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_current uuid;
  v_label text;
begin
  if new.academic_year_id is null then
    return new;
  end if;
  if exists (
    select 1 from public.academic_years y
     where y.id = new.academic_year_id and y.is_current
  ) then
    return new;
  end if;

  v_current := public.current_academic_year(new.school_id);
  select y.label into v_label from public.academic_years y where y.id = v_current;
  if v_label is null or v_label !~ '^\d{4}$' then
    return new;
  end if;
  -- Claim only when the inserted class belongs to the placeholder year, or to the
  -- school-year label that starts in that placeholder year (2026 -> 2026-2027).
  if pg_catalog.btrim(coalesce(new.academic_year, '')) is distinct from v_label
     and pg_catalog.btrim(coalesce(new.academic_year, '')) not like v_label || '-%' then
    return new;
  end if;

  update public.academic_years
     set is_current = false
   where school_id = new.school_id and is_current;
  update public.academic_years
     set is_current = true
   where id = new.academic_year_id;
  return new;
end $$;

create trigger classes_zz_claim_current_year
  after insert
  on public.classes
  for each row execute function public.classes_claim_current_year();

create function public.class_teachers_sync_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_class record;
begin
  if tg_op = 'DELETE' then
    delete from public.teaching_assignments
     where class_id = old.class_id
       and teacher_id = old.teacher_id
       and subject_id is null
       and is_homeroom = false;
    return old;
  end if;

  select c.school_id, c.academic_year_id, c.homeroom_teacher_id
    into v_class
    from public.classes c where c.id = new.class_id;
  if v_class.academic_year_id is null then
    return new;
  end if;
  if not exists (
    select 1 from public.profiles p
     where p.id = new.teacher_id
       and p.school_id = v_class.school_id
       and p.role in ('teacher', 'admin')
  ) then
    return new;
  end if;

  insert into public.teaching_assignments (
    school_id, teacher_id, class_id, subject_id, academic_year_id, is_homeroom
  ) values (
    v_class.school_id, new.teacher_id, new.class_id, null, v_class.academic_year_id,
    v_class.homeroom_teacher_id is not distinct from new.teacher_id
  )
  on conflict do nothing;
  return new;
end $$;

create trigger class_teachers_zz_sync_assignment
  after insert or delete on public.class_teachers
  for each row execute function public.class_teachers_sync_assignment();

create function public.students_sync_enrolment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old_year uuid;
  v_new_year uuid;
  v_new_label text;
  v_old_label text;
begin
  if tg_op = 'UPDATE' and new.status = 'withdrawn' and old.status is distinct from 'withdrawn' then
    update public.student_enrolments
       set status = 'withdrawn', ended_on = current_date
     where student_id = new.id and status = 'enrolled';
    return new;
  end if;

  if tg_op = 'UPDATE' and new.class_id is not distinct from old.class_id
     and new.status is not distinct from old.status then
    return new;
  end if;

  if new.class_id is null or new.status is distinct from 'active' then
    if tg_op = 'UPDATE' and old.class_id is not null then
      update public.student_enrolments
         set status = case when new.status = 'withdrawn' then 'withdrawn'::public.enrolment_status
                           else 'transferred'::public.enrolment_status end,
             ended_on = current_date
       where student_id = new.id and status = 'enrolled';
    end if;
    return new;
  end if;

  select c.academic_year_id, y.label into v_new_year, v_new_label
    from public.classes c
    left join public.academic_years y on y.id = c.academic_year_id
   where c.id = new.class_id;

  if v_new_year is null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.class_id is not null and old.class_id is distinct from new.class_id then
    select c.academic_year_id, y.label into v_old_year, v_old_label
      from public.classes c
      left join public.academic_years y on y.id = c.academic_year_id
     where c.id = old.class_id;

    update public.student_enrolments
       set status = case
             when v_old_year is not distinct from v_new_year then 'transferred'::public.enrolment_status
             when v_old_label is not null and v_new_label is not null and v_new_label > v_old_label
               then 'promoted'::public.enrolment_status
             else 'transferred'::public.enrolment_status
           end,
           ended_on = current_date
     where student_id = new.id and status = 'enrolled' and academic_year_id = v_old_year;
  end if;

  -- A year may already have an open row (re-activation or same-year move).
  update public.student_enrolments
     set status = 'transferred', ended_on = current_date
   where student_id = new.id
     and academic_year_id = v_new_year
     and status = 'enrolled'
     and class_id is distinct from new.class_id;

  if not exists (
    select 1 from public.student_enrolments e
     where e.student_id = new.id and e.academic_year_id = v_new_year and e.status = 'enrolled'
  ) then
    insert into public.student_enrolments (
      school_id, student_id, class_id, academic_year_id, status, started_on
    ) values (
      new.school_id, new.id, new.class_id, v_new_year, 'enrolled', current_date
    );
  end if;

  return new;
end $$;

create trigger students_zz_sync_enrolment
  after insert or update of class_id, status on public.students
  for each row execute function public.students_sync_enrolment();

create function public.grade_heads_sync_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_grade uuid;
  v_year uuid;
begin
  if tg_op = 'DELETE' then
    v_year := public.current_academic_year(old.school_id);
    delete from public.grade_head_assignments a
     using public.grades g
     where a.profile_id = old.profile_id
       and a.grade_id = g.id
       and g.school_id = old.school_id
       and g.ordinal = old.grade
       and (v_year is null or a.academic_year_id = v_year);
    return old;
  end if;

  select g.id into v_grade from public.grades g
   where g.school_id = new.school_id and g.ordinal = new.grade;
  v_year := public.current_academic_year(new.school_id);
  if v_year is null then
    v_year := public.ensure_academic_year(new.school_id, pg_catalog.to_char(pg_catalog.now(), 'YYYY'));
  end if;
  if v_grade is not null and v_year is not null then
    insert into public.grade_head_assignments (school_id, profile_id, grade_id, academic_year_id)
    values (new.school_id, new.profile_id, v_grade, v_year)
    on conflict do nothing;
  end if;
  return new;
end $$;

create trigger grade_heads_zz_sync_assignment
  after insert or delete on public.grade_heads
  for each row execute function public.grade_heads_sync_assignment();

create function public.school_phases_sync_grades() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  v_school := coalesce(new.school_id, old.school_id);
  update public.grades g
     set school_phase_id = (
       select sp.id from public.school_phases sp
        where sp.school_id = v_school
          and g.ordinal between sp.min_grade and sp.max_grade
        order by sp.min_grade
        limit 1
     )
   where g.school_id = v_school;
  return null;
end $$;

create trigger school_phases_zz_sync_grades
  after insert or update or delete on public.school_phases
  for each row execute function public.school_phases_sync_grades();

-- Existing schools already went through backfill; new schools use the trigger.
select public.seed_school_grade_foundation(s.id) from public.schools s;

revoke execute on function
  public.seed_school_grade_subjects(uuid),
  public.seed_school_grade_foundation(uuid),
  public.classes_sync_grade_model(),
  public.classes_sync_homeroom_assignment(),
  public.class_teachers_sync_assignment(),
  public.students_sync_enrolment(),
  public.grade_heads_sync_assignment(),
  public.school_phases_sync_grades(),
  public.classes_claim_current_year()
  from public, anon, authenticated, service_role;
