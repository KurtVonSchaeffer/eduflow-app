-- Authorization (spec §3): helper functions, RLS enablement, grants and policies.
-- Default deny: every table has RLS enabled; access exists only where a policy grants it.
-- All policies target `authenticated`; `anon` gets nothing.

-- ---------------------------------------------------------------------------
-- Helper functions (security definer: they read profiles/class_teachers/guardianships
-- bypassing RLS, which also prevents policy recursion).
-- ---------------------------------------------------------------------------

-- Role of the caller; null unless the caller has an `active` profile.
create function public.auth_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and p.status = 'active'
$$;

-- School of the caller; null unless the caller has an `active` profile.
create function public.auth_school() returns uuid
language sql stable security definer set search_path = public as $$
  select p.school_id from public.profiles p
  where p.id = auth.uid() and p.status = 'active'
$$;

-- Caller is assigned to the class (class_teachers) or is its homeroom teacher.
-- Used by the classes policy so it does not reference class_teachers directly
-- (classes <-> class_teachers policies would otherwise recurse).
create function public.teaches_class(p_class uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class
      and (
        c.homeroom_teacher_id = auth.uid()
        or exists (
          select 1 from public.class_teachers ct
          where ct.class_id = c.id and ct.teacher_id = auth.uid()
        )
      )
  )
$$;

-- Student is active and in a class the caller teaches.
create function public.teaches_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.students s
    where s.id = p_student
      and s.status = 'active'
      and s.class_id is not null
      and public.teaches_class(s.class_id)
  )
$$;

-- Caller is a guardian of the student.
create function public.guards_student(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.guardianships g
    where g.parent_id = auth.uid() and g.student_id = p_student
  )
$$;

revoke execute on function
  public.auth_role(), public.auth_school(), public.teaches_class(uuid),
  public.teaches_student(uuid), public.guards_student(uuid)
  from public, anon;
grant execute on function
  public.auth_role(), public.auth_school(), public.teaches_class(uuid),
  public.teaches_student(uuid), public.guards_student(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_teachers enable row level security;
alter table public.students enable row level security;
alter table public.student_link_codes enable row level security;
alter table public.guardianships enable row level security;
alter table public.incidents enable row level security;
alter table public.link_code_attempts enable row level security;
alter table public.audit_log enable row level security;

-- ---------------------------------------------------------------------------
-- Table privileges
-- ---------------------------------------------------------------------------
-- TRUNCATE ignores RLS; REFERENCES/TRIGGER are never needed by API roles.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;

-- Link-code tables are reachable only through security-definer functions (Task 5).
revoke all on public.student_link_codes, public.link_code_attempts from anon, authenticated;
revoke all on sequence public.link_code_attempts_id_seq from anon, authenticated;

-- profiles: rows are created/deleted only by server code with the service role (spec §2).
-- API roles may only ever change full_name and status (role/school/email never).
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name, status) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- schools
-- ---------------------------------------------------------------------------
create policy schools_super_admin_all on public.schools
  for all to authenticated
  using (public.auth_role() = 'super_admin')
  with check (public.auth_role() = 'super_admin');

create policy schools_select_own on public.schools
  for select to authenticated
  using (public.auth_role() in ('admin', 'teacher', 'parent') and id = public.auth_school());

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
-- Own row is always readable, regardless of status, so sign-in can show
-- "account not active" via the user session. Nothing else is reachable while inactive.
create policy profiles_self_select on public.profiles
  for select to authenticated
  using (id = auth.uid());

-- No insert/delete policy for any authenticated role (service role only).
create policy profiles_super_admin_select on public.profiles
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy profiles_super_admin_update on public.profiles
  for update to authenticated
  using (public.auth_role() = 'super_admin')
  with check (public.auth_role() = 'super_admin');

create policy profiles_admin_select on public.profiles
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school() and role <> 'super_admin')
  with check (public.auth_role() = 'admin' and school_id = public.auth_school() and role <> 'super_admin');

create policy profiles_teacher_select on public.profiles
  for select to authenticated
  using (
    public.auth_role() = 'teacher'
    and (
      id = auth.uid()
      or (school_id = public.auth_school() and role in ('admin', 'teacher'))
    )
  );

-- parent: own row only, via profiles_self_select.

-- Teacher/parent: own row only. Column grant limits this to full_name/status;
-- status changes by non-admins are rejected by the Task 4 profiles_guard trigger.
create policy profiles_self_update on public.profiles
  for update to authenticated
  using (public.auth_role() in ('teacher', 'parent') and id = auth.uid())
  with check (public.auth_role() in ('teacher', 'parent') and id = auth.uid());

-- ---------------------------------------------------------------------------
-- students (no delete policy for anyone)
-- ---------------------------------------------------------------------------
create policy students_super_admin_select on public.students
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy students_admin_select on public.students
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy students_admin_insert on public.students
  for insert to authenticated
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy students_admin_update on public.students
  for update to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy students_teacher_select on public.students
  for select to authenticated
  using (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and public.teaches_student(id)
  );

create policy students_parent_select on public.students
  for select to authenticated
  using (public.auth_role() = 'parent' and public.guards_student(id));

-- ---------------------------------------------------------------------------
-- classes
-- ---------------------------------------------------------------------------
create policy classes_super_admin_select on public.classes
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy classes_admin_all on public.classes
  for all to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy classes_teacher_select on public.classes
  for select to authenticated
  using (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and public.teaches_class(id)
  );

create policy classes_parent_select on public.classes
  for select to authenticated
  using (
    public.auth_role() = 'parent'
    and exists (
      select 1 from public.students s
      where s.class_id = classes.id and public.guards_student(s.id)
    )
  );

-- ---------------------------------------------------------------------------
-- class_teachers
-- ---------------------------------------------------------------------------
create policy class_teachers_super_admin_select on public.class_teachers
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy class_teachers_admin_all on public.class_teachers
  for all to authenticated
  using (
    public.auth_role() = 'admin'
    and exists (
      select 1 from public.classes c
      where c.id = class_teachers.class_id and c.school_id = public.auth_school()
    )
  )
  with check (
    public.auth_role() = 'admin'
    and exists (
      select 1 from public.classes c
      where c.id = class_teachers.class_id and c.school_id = public.auth_school()
    )
  );

create policy class_teachers_teacher_select on public.class_teachers
  for select to authenticated
  using (public.auth_role() = 'teacher' and teacher_id = auth.uid());

-- ---------------------------------------------------------------------------
-- student_link_codes: RLS on, no policies, no privileges (functions only).
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- guardianships (rows created only by the service-role redeem function)
-- ---------------------------------------------------------------------------
create policy guardianships_super_admin_select on public.guardianships
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy guardianships_admin_select on public.guardianships
  for select to authenticated
  using (
    public.auth_role() = 'admin'
    and exists (
      select 1 from public.students s
      where s.id = guardianships.student_id and s.school_id = public.auth_school()
    )
  );

create policy guardianships_admin_delete on public.guardianships
  for delete to authenticated
  using (
    public.auth_role() = 'admin'
    and exists (
      select 1 from public.students s
      where s.id = guardianships.student_id and s.school_id = public.auth_school()
    )
  );

create policy guardianships_teacher_select on public.guardianships
  for select to authenticated
  using (public.auth_role() = 'teacher' and public.teaches_student(student_id));

create policy guardianships_parent_select on public.guardianships
  for select to authenticated
  using (public.auth_role() = 'parent' and parent_id = auth.uid());

-- ---------------------------------------------------------------------------
-- incidents (no parent policy: parents read the parent_incidents view, Task 5).
-- Transition/column rules are enforced by the Task 4 incidents_guard trigger.
-- ---------------------------------------------------------------------------
create policy incidents_super_admin_select on public.incidents
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy incidents_admin_select on public.incidents
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school() and status <> 'draft');

create policy incidents_admin_update on public.incidents
  for update to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school() and status <> 'draft')
  with check (public.auth_role() = 'admin' and school_id = public.auth_school() and status <> 'draft');

create policy incidents_teacher_select on public.incidents
  for select to authenticated
  using (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and (
      reported_by = auth.uid()
      or (public.teaches_student(student_id) and status <> 'draft')
    )
  );

create policy incidents_teacher_insert on public.incidents
  for insert to authenticated
  with check (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and public.teaches_student(student_id)
    and reported_by = auth.uid()
    and status = 'draft'
  );

create policy incidents_teacher_update on public.incidents
  for update to authenticated
  using (
    public.auth_role() = 'teacher'
    and reported_by = auth.uid()
    and status in ('draft', 'rejected')
  )
  with check (
    public.auth_role() = 'teacher'
    and reported_by = auth.uid()
    and school_id = public.auth_school()
    and status in ('draft', 'rejected', 'submitted')
  );

-- ---------------------------------------------------------------------------
-- link_code_attempts: RLS on, no policies, no privileges (functions only).
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- audit_log (append-only; written by definer triggers/functions in Task 4/5)
-- ---------------------------------------------------------------------------
create policy audit_log_super_admin_select on public.audit_log
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy audit_log_admin_select on public.audit_log
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());
