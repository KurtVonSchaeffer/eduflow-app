-- Grade R–12 foundation, part 6: helpers for the follow-up RLS PR, plus deny-by-default RLS.
-- "Current" means the row belongs to the school's current academic year, or the school has
-- no current year (legacy safety). After rollover, last year's assignments stop granting access
-- once the current year is switched.

create function public.year_is_current(p_school uuid, p_year uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_year is not null and (
    public.current_academic_year(p_school) is null
    or public.current_academic_year(p_school) = p_year
  )
$$;

create function public.teacher_class_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select c.id
    from public.classes c
    join public.profiles p on p.id = auth.uid()
   where p.status = 'active'
     and p.role = 'teacher'
     and c.school_id = p.school_id
     and public.year_is_current(c.school_id, c.academic_year_id)
     and (
       c.homeroom_teacher_id = p.id
       or exists (
         select 1 from public.class_teachers ct
          where ct.class_id = c.id and ct.teacher_id = p.id
       )
       or exists (
         select 1 from public.teaching_assignments a
          where a.class_id = c.id and a.teacher_id = p.id
            and public.year_is_current(a.school_id, a.academic_year_id)
       )
     )
$$;

create function public.is_grade_head(p_grade_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.profiles p
      join public.grades g on g.id = p_grade_id and g.school_id = p.school_id
     where p.id = auth.uid()
       and p.status = 'active'
       and p.role = 'teacher'
       and exists (
         select 1 from public.grade_head_assignments a
          where a.profile_id = p.id
            and a.grade_id = g.id
            and public.year_is_current(a.school_id, a.academic_year_id)
       )
  )
$$;

create function public.is_hod_of_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.profiles p
      join public.classes c on c.id = p_class and c.school_id = p.school_id
      join public.grades g on g.id = c.grade_id
      join public.hod_assignments h on h.profile_id = p.id and h.school_id = p.school_id
     where p.id = auth.uid()
       and p.status = 'active'
       and p.role = 'teacher'
       and public.year_is_current(c.school_id, c.academic_year_id)
       and public.year_is_current(h.school_id, h.academic_year_id)
       and (
         (h.phase_id is not null and h.phase_id = g.phase_id)
         or (h.subject_id is not null and exists (
           select 1 from public.grade_subjects gs
            where gs.grade_id = g.id and gs.subject_id = h.subject_id
         ))
       )
  )
$$;

create function public.can_view_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.classes c
      join public.profiles p on p.id = auth.uid()
     where c.id = p_class
       and p.status = 'active'
       and (
         p.role = 'super_admin'
         or (
           c.school_id = p.school_id
           and (
             p.role = 'admin'
             or c.id in (select public.teacher_class_ids())
             or (
               c.grade_id is not null
               and public.is_grade_head(c.grade_id)
               and public.year_is_current(c.school_id, c.academic_year_id)
             )
             or public.is_hod_of_class(c.id)
             or (
               p.role = 'parent'
               and exists (
                 select 1 from public.students s
                  where s.class_id = c.id
                    and s.status = 'active'
                    and public.guards_student(s.id)
               )
             )
           )
         )
       )
  )
$$;

create function public.can_view_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.students s
      join public.profiles p on p.id = auth.uid()
     where s.id = p_student
       and p.status = 'active'
       and (
         p.role = 'super_admin'
         or (
           s.school_id = p.school_id
           and (
             p.role = 'admin'
             or (s.class_id is not null and public.can_view_class(s.class_id))
             or exists (
               select 1 from public.student_enrolments e
                where e.student_id = s.id
                  and e.status = 'enrolled'
                  and public.can_view_class(e.class_id)
             )
             or (p.role = 'parent' and public.guards_student(s.id))
           )
         )
       )
  )
$$;

-- Scope of the signed-in user for dashboards and the RLS PR.
create function public.user_scope() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_school uuid;
  v_year uuid;
  v_class_ids uuid[];
  v_grade_ids uuid[];
  v_grades smallint[];
  v_subject_ids uuid[];
begin
  if v_uid is null then
    return null;
  end if;
  select p.role, p.school_id into v_role, v_school
    from public.profiles p
   where p.id = v_uid and p.status = 'active';
  if v_role is null then
    return null;
  end if;
  v_year := case when v_school is null then null else public.current_academic_year(v_school) end;

  if v_role in ('admin', 'super_admin') then
    select coalesce(array_agg(c.id order by c.name), '{}') into v_class_ids
      from public.classes c
     where v_school is not null and c.school_id = v_school and c.archived_at is null
       and public.year_is_current(c.school_id, c.academic_year_id);
    select coalesce(array_agg(g.id order by g.ordinal), '{}'),
           coalesce(array_agg(g.ordinal order by g.ordinal), '{}')
      into v_grade_ids, v_grades
      from public.grades g
     where v_school is not null and g.school_id = v_school and g.is_active;
    select coalesce(array_agg(s.id order by s.name), '{}') into v_subject_ids
      from public.subjects s
     where s.school_id is null or s.school_id = v_school;
  elsif v_role = 'teacher' then
    select coalesce(array_agg(distinct cid), '{}') into v_class_ids
      from (
        select public.teacher_class_ids() as cid
        union
        select c.id from public.classes c
         where c.grade_id is not null and public.is_grade_head(c.grade_id)
           and public.year_is_current(c.school_id, c.academic_year_id)
        union
        select c.id from public.classes c
         where public.is_hod_of_class(c.id)
      ) q;
    select coalesce(array_agg(distinct g.id), '{}'),
           coalesce(array_agg(distinct g.ordinal), '{}')
      into v_grade_ids, v_grades
      from public.classes c
      join public.grades g on g.id = c.grade_id
     where c.id = any (v_class_ids);
    select coalesce(array_agg(distinct a.subject_id), '{}') into v_subject_ids
      from public.teaching_assignments a
     where a.teacher_id = v_uid
       and a.subject_id is not null
       and public.year_is_current(a.school_id, a.academic_year_id);
    v_subject_ids := (
      select coalesce(array_agg(distinct s), '{}')
        from (
          select unnest(v_subject_ids) as s
          union
          select h.subject_id from public.hod_assignments h
           where h.profile_id = v_uid and h.subject_id is not null
             and public.year_is_current(h.school_id, h.academic_year_id)
        ) q
       where s is not null
    );
  elsif v_role = 'parent' then
    select coalesce(array_agg(distinct s.class_id), '{}') into v_class_ids
      from public.guardianships g
      join public.students s on s.id = g.student_id
     where g.parent_id = v_uid and s.status = 'active' and s.class_id is not null;
    select coalesce(array_agg(distinct g.id), '{}'),
           coalesce(array_agg(distinct g.ordinal), '{}')
      into v_grade_ids, v_grades
      from public.classes c
      join public.grades g on g.id = c.grade_id
     where c.id = any (v_class_ids);
    v_subject_ids := '{}';
  else
    v_class_ids := '{}';
    v_grade_ids := '{}';
    v_grades := '{}';
    v_subject_ids := '{}';
  end if;

  return pg_catalog.jsonb_build_object(
    'role', v_role,
    'school_id', v_school,
    'academic_year_id', v_year,
    'school_wide', v_role in ('admin', 'super_admin'),
    'class_ids', pg_catalog.to_jsonb(coalesce(v_class_ids, '{}')),
    'grade_ids', pg_catalog.to_jsonb(coalesce(v_grade_ids, '{}')),
    'grades', pg_catalog.to_jsonb(coalesce(v_grades, '{}')),
    'subject_ids', pg_catalog.to_jsonb(coalesce(v_subject_ids, '{}'))
  );
end $$;

-- Grades visible to the caller. SECURITY DEFINER so the app can read them
-- while the new tables stay deny-by-default until the RLS PR adds policies.
-- school_id is included so a super_admin listing every school stays unambiguous.
create function public.list_school_grades(p_active_only boolean default true)
returns table (id uuid, school_id uuid, ordinal smallint, code text, label text, is_active boolean, phase_id uuid)
language sql stable security definer set search_path = '' as $$
  select g.id, g.school_id, g.ordinal, g.code, g.label, g.is_active, g.phase_id
    from public.grades g
    join public.profiles p on p.id = auth.uid()
   where p.status = 'active'
     and (
       p.role = 'super_admin'
       or g.school_id = p.school_id
     )
     and (not p_active_only or g.is_active)
   order by g.school_id, g.ordinal
$$;

revoke execute on function
  public.year_is_current(uuid, uuid),
  public.teacher_class_ids(),
  public.is_grade_head(uuid),
  public.is_hod_of_class(uuid),
  public.can_view_class(uuid),
  public.can_view_student(uuid),
  public.user_scope(),
  public.list_school_grades(boolean),
  public.current_academic_year(uuid)
  from public, anon;
grant execute on function
  public.year_is_current(uuid, uuid),
  public.teacher_class_ids(),
  public.is_grade_head(uuid),
  public.is_hod_of_class(uuid),
  public.can_view_class(uuid),
  public.can_view_student(uuid),
  public.user_scope(),
  public.list_school_grades(boolean),
  public.current_academic_year(uuid)
  to authenticated;

alter table public.phases                 enable row level security;
alter table public.grades                 enable row level security;
alter table public.academic_years         enable row level security;
alter table public.subjects               enable row level security;
alter table public.grade_subjects         enable row level security;
alter table public.student_enrolments     enable row level security;
alter table public.teaching_assignments   enable row level security;
alter table public.grade_head_assignments enable row level security;
alter table public.hod_assignments        enable row level security;

revoke truncate, references, trigger on
  public.phases, public.grades, public.academic_years, public.subjects, public.grade_subjects,
  public.student_enrolments, public.teaching_assignments, public.grade_head_assignments, public.hod_assignments
  from anon, authenticated;
revoke all on
  public.phases, public.grades, public.academic_years, public.subjects, public.grade_subjects,
  public.student_enrolments, public.teaching_assignments, public.grade_head_assignments, public.hod_assignments
  from anon;
revoke all on
  public.phases, public.grades, public.academic_years, public.subjects, public.grade_subjects,
  public.student_enrolments, public.teaching_assignments, public.grade_head_assignments, public.hod_assignments
  from authenticated;
