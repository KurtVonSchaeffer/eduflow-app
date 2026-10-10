-- Integrity triggers (spec §3): incident state machine, profile guard,
-- school consistency, audit log.

-- ---------------------------------------------------------------------------
-- Privileged session (ruling R2): service role, or any database role other than
-- the API roles (postgres/supabase_admin running migrations, seed, test fixtures).
-- Must be SECURITY INVOKER and called from SECURITY INVOKER triggers so that
-- current_user is the caller's role.
-- The service role is detected via current_user (PostgREST switches to the
-- `service_role` database role), not via the JWT claim GUC alone, because
-- request.jwt.claims can be set with set_config() by any SQL session.
-- ---------------------------------------------------------------------------
create function public.is_privileged_session() returns boolean
language sql stable set search_path = '' as $$
  select current_user not in ('authenticated', 'anon')
$$;

-- ---------------------------------------------------------------------------
-- Harden teaches_class(): a class of another school never counts, even if a
-- cross-school homeroom/class_teachers row exists (Task 3 review).
-- create or replace keeps owner, security definer and existing grants.
-- ---------------------------------------------------------------------------
create or replace function public.teaches_class(p_class uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class
      and c.school_id = public.auth_school()
      and (
        c.homeroom_teacher_id = auth.uid()
        or exists (
          select 1 from public.class_teachers ct
          where ct.class_id = c.id and ct.teacher_id = auth.uid()
        )
      )
  )
$$;

-- ---------------------------------------------------------------------------
-- incidents_guard: insert defaults + state machine
--
--   from → to             who               requires
--   draft → submitted     reporter          —
--   rejected → draft      reporter          — (review_note kept)
--   submitted → approved  admin of school   btrim(parent_summary) <> ''
--   submitted → rejected  admin of school   btrim(review_note) <> ''
--   approved → withdrawn  admin of school   —
--
-- Content (type, severity, title, description, occurred_at, parent_summary) may be
-- edited only by the reporter while draft/rejected; parent_summary may also be set
-- by the admin in the approving update. review_note changes only when rejecting.
-- reviewed_by/reviewed_at are server-controlled.
-- ---------------------------------------------------------------------------
create function public.incidents_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_student_school uuid;
  v_is_reporter boolean;
  v_is_admin boolean;
  v_core_changed boolean;
  v_summary_changed boolean;
  v_note_changed boolean;
begin
  if tg_op = 'INSERT' then
    if public.is_privileged_session() then
      -- keep supplied values (seed/fixtures), but stay school-consistent
      select s.school_id into v_student_school from public.students s where s.id = new.student_id;
      if v_student_school is distinct from new.school_id then
        raise exception 'incident school_id must match the student''s school';
      end if;
      return new;
    end if;

    -- Student lookup runs under the caller's RLS; if the student is not visible the
    -- supplied value is kept and the insert policy rejects the row.
    select s.school_id into v_student_school from public.students s where s.id = new.student_id;
    new.school_id := coalesce(v_student_school, new.school_id);
    new.status := 'draft';
    new.reported_by := v_uid;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.review_note := null;
    return new;
  end if;

  -- UPDATE
  if public.is_privileged_session() then
    if new.school_id is distinct from old.school_id or new.student_id is distinct from old.student_id then
      select s.school_id into v_student_school from public.students s where s.id = new.student_id;
      if v_student_school is distinct from new.school_id then
        raise exception 'incident school_id must match the student''s school';
      end if;
    end if;
    return new;
  end if;

  if new.school_id is distinct from old.school_id then
    raise exception 'incidents.school_id is immutable';
  end if;
  if new.student_id is distinct from old.student_id then
    raise exception 'incidents.student_id is immutable';
  end if;
  if new.reported_by is distinct from old.reported_by then
    raise exception 'incidents.reported_by is immutable';
  end if;

  -- server-controlled columns: client-supplied values are ignored
  new.created_at := old.created_at;
  new.reviewed_by := old.reviewed_by;
  new.reviewed_at := old.reviewed_at;

  v_is_reporter := v_uid is not null and v_uid = old.reported_by;
  v_is_admin := public.auth_role() = 'admin' and public.auth_school() = old.school_id;
  v_core_changed := (new.type, new.severity, new.title, new.description, new.occurred_at)
    is distinct from (old.type, old.severity, old.title, old.description, old.occurred_at);
  v_summary_changed := new.parent_summary is distinct from old.parent_summary;
  v_note_changed := new.review_note is distinct from old.review_note;

  if new.status = old.status then
    if v_note_changed then
      raise exception 'incidents.review_note can only be set when rejecting';
    end if;
    if (v_core_changed or v_summary_changed)
       and not (v_is_reporter and old.status in ('draft', 'rejected')) then
      raise exception 'incident content is frozen in status %', old.status;
    end if;
    return new;
  end if;

  if old.status = 'draft' and new.status = 'submitted' and v_is_reporter then
    if v_note_changed then
      raise exception 'incidents.review_note can only be set when rejecting';
    end if;
  elsif old.status = 'rejected' and new.status = 'draft' and v_is_reporter then
    if v_note_changed then
      raise exception 'incidents.review_note can only be set when rejecting';
    end if;
  elsif old.status = 'submitted' and new.status = 'approved' and v_is_admin then
    if v_core_changed or v_note_changed then
      raise exception 'incident content is frozen in status %', old.status;
    end if;
    if btrim(coalesce(new.parent_summary, '')) = '' then
      raise exception 'parent_summary is required to approve an incident';
    end if;
    new.reviewed_by := v_uid;
    new.reviewed_at := now();
  elsif old.status = 'submitted' and new.status = 'rejected' and v_is_admin then
    if v_core_changed or v_summary_changed then
      raise exception 'incident content is frozen in status %', old.status;
    end if;
    if btrim(coalesce(new.review_note, '')) = '' then
      raise exception 'review_note is required to reject an incident';
    end if;
    new.reviewed_by := v_uid;
    new.reviewed_at := now();
  elsif old.status = 'approved' and new.status = 'withdrawn' and v_is_admin then
    if v_core_changed or v_summary_changed or v_note_changed then
      raise exception 'incident content is frozen in status %', old.status;
    end if;
  else
    raise exception 'invalid incident transition: % -> %', old.status, new.status;
  end if;

  return new;
end $$;

create trigger incidents_guard
  before insert or update on public.incidents
  for each row execute function public.incidents_guard();

-- ---------------------------------------------------------------------------
-- profiles_guard
-- ---------------------------------------------------------------------------
create function public.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_privileged_session() then
    return new;
  end if;

  if (new.role, new.school_id, new.email) is distinct from (old.role, old.school_id, old.email) then
    raise exception 'profile role, school_id and email can only be changed by the service role';
  end if;
  if old.role = 'super_admin' and public.auth_role() = 'admin' then
    raise exception 'an admin cannot change a super_admin profile';
  end if;
  if new.status is distinct from old.status
     and not (public.auth_role() = 'admin' and public.auth_school() = old.school_id) then
    raise exception 'profile status can only be changed by an admin of the same school';
  end if;
  return new;
end $$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------------
-- School consistency (all sessions, privileged included).
-- SECURITY DEFINER so lookups see the referenced rows regardless of the caller's RLS.
-- ---------------------------------------------------------------------------
create function public.staff_of_school(p_profile uuid, p_school uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_profile and p.school_id = p_school and p.role in ('teacher', 'admin')
  )
$$;
revoke execute on function public.staff_of_school(uuid, uuid) from public, anon, authenticated;

create function public.students_school_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.school_id is distinct from old.school_id then
    raise exception 'students.school_id is immutable';
  end if;
  if new.class_id is not null and not exists (
    select 1 from public.classes c where c.id = new.class_id and c.school_id = new.school_id
  ) then
    raise exception 'student class must belong to the student''s school';
  end if;
  return new;
end $$;

create trigger students_school_consistency
  before insert or update of school_id, class_id on public.students
  for each row execute function public.students_school_consistency();

create function public.classes_school_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.school_id is distinct from old.school_id then
    raise exception 'classes.school_id is immutable';
  end if;
  if new.homeroom_teacher_id is not null
     and not public.staff_of_school(new.homeroom_teacher_id, new.school_id) then
    raise exception 'homeroom teacher must be a teacher or admin of the class''s school';
  end if;
  return new;
end $$;

create trigger classes_school_consistency
  before insert or update of school_id, homeroom_teacher_id on public.classes
  for each row execute function public.classes_school_consistency();

create function public.class_teachers_school_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_school uuid;
begin
  select c.school_id into v_school from public.classes c where c.id = new.class_id;
  if v_school is null or not public.staff_of_school(new.teacher_id, v_school) then
    raise exception 'class teacher must be a teacher or admin of the class''s school';
  end if;
  return new;
end $$;

create trigger class_teachers_school_consistency
  before insert or update on public.class_teachers
  for each row execute function public.class_teachers_school_consistency();

-- guardianships: no consistency check (rows created by the service-role redeem function).

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------
create function public.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_row record;
begin
  if tg_table_name = 'incidents' then
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (new.school_id, v_actor, 'incident.' || new.status::text, 'incident', new.id,
            jsonb_build_object('from', old.status, 'to', new.status));

  elsif tg_table_name = 'profiles' then
    if new.role is distinct from old.role then
      insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
      values (coalesce(new.school_id, old.school_id), v_actor, 'profile.role_changed', 'profile', new.id,
              jsonb_build_object('from', old.role, 'to', new.role));
    end if;
    if new.status is distinct from old.status then
      insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
      values (coalesce(new.school_id, old.school_id), v_actor, 'profile.status_changed', 'profile', new.id,
              jsonb_build_object('from', old.status, 'to', new.status));
    end if;

  elsif tg_table_name = 'students' then
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (new.school_id, v_actor,
            case new.status when 'withdrawn' then 'student.withdrawn' else 'student.reactivated' end,
            'student', new.id, jsonb_build_object('from', old.status, 'to', new.status));

  elsif tg_table_name = 'guardianships' then
    v_row := case when tg_op = 'DELETE' then old else new end;
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    select s.school_id, v_actor,
           case when tg_op = 'DELETE' then 'guardian.unlinked' else 'guardian.linked' end,
           'guardianship', v_row.student_id,
           jsonb_build_object('parent_id', v_row.parent_id, 'student_id', v_row.student_id,
                              'relationship', v_row.relationship)
    from public.students s where s.id = v_row.student_id;
  end if;

  return null;
end $$;

create trigger incidents_audit
  after update on public.incidents
  for each row when (old.status is distinct from new.status)
  execute function public.audit();

create trigger profiles_audit
  after update on public.profiles
  for each row when (old.role is distinct from new.role or old.status is distinct from new.status)
  execute function public.audit();

create trigger students_audit
  after update on public.students
  for each row when (old.status is distinct from new.status)
  execute function public.audit();

create trigger guardianships_audit
  after insert or delete on public.guardianships
  for each row execute function public.audit();

-- Trigger functions are never called directly.
revoke execute on function
  public.incidents_guard(), public.profiles_guard(), public.students_school_consistency(),
  public.classes_school_consistency(), public.class_teachers_school_consistency(), public.audit()
  from public, anon, authenticated;

-- audit_log is append-only and written only by definer triggers/functions.
-- No insert/update/delete policy exists; privileges are revoked as well.
revoke insert, update, delete on public.audit_log from anon, authenticated;
revoke update, delete on public.audit_log from service_role;
revoke all on sequence public.audit_log_id_seq from anon, authenticated;
