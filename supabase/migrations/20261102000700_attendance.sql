-- Attendance (school gaps spec §7).
--   attendance                one row per learner per day: present / absent / late / excused
--   save_register()           the only way to write: a whole class register in one transaction
--   audit_attendance_export() records each CSV export (audit_log has no API insert policy)
--   absence_alert_candidates() service role only: who may get the "marked absent" email
--   schools.parent_absence_alerts  school switch for those emails (default off)
-- Access:
--   admins of the school read every row; class teachers read their classes' rows; grade heads
--   read rows of classes in their grade; linked parents read their own (active) child's rows.
--   Nobody writes directly. Teachers may save today's register (South African date) for a class
--   they teach; admins may save any past or present date. Archived classes take no registers.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create type public.attendance_status as enum ('present', 'absent', 'late', 'excused');

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  class_id uuid not null references public.classes (id),
  student_id uuid not null references public.students (id) on delete cascade,
  date date not null,
  status public.attendance_status not null,
  note text,
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_at timestamptz not null default now(),
  constraint attendance_student_date_key unique (student_id, date),
  constraint attendance_note_length check (note is null or pg_catalog.char_length(note) <= 200)
);
create index attendance_class_date_idx on public.attendance (class_id, date);
create index attendance_student_date_idx on public.attendance (student_id, date);
create index attendance_school_date_idx on public.attendance (school_id, date);
create index attendance_recorded_by_idx on public.attendance (recorded_by);

-- ---------------------------------------------------------------------------
-- Integrity (all sessions): the class belongs to the school and is not archived; the learner
-- belongs to the school and (on insert, or when the class changes) to the class.
-- SECURITY DEFINER so the lookups work whatever the caller's RLS.
-- ---------------------------------------------------------------------------
create function public.attendance_consistency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_class record;
  v_student record;
begin
  if tg_op = 'UPDATE' and new.school_id is distinct from old.school_id then
    raise exception 'attendance.school_id is immutable';
  end if;
  if tg_op = 'UPDATE' and new.student_id is distinct from old.student_id then
    raise exception 'attendance.student_id is immutable';
  end if;

  select c.school_id, c.archived_at into v_class from public.classes c where c.id = new.class_id;
  if not found then
    raise exception 'class not found';
  end if;
  if v_class.school_id is distinct from new.school_id then
    raise exception 'the class must belong to the same school';
  end if;
  if v_class.archived_at is not null then
    raise exception 'This class is archived. Its registers can''t be changed.';
  end if;

  select s.school_id, s.class_id into v_student from public.students s where s.id = new.student_id;
  if not found then
    raise exception 'learner not found';
  end if;
  if v_student.school_id is distinct from new.school_id then
    raise exception 'the learner must belong to the same school';
  end if;
  if (tg_op = 'INSERT' or new.class_id is distinct from old.class_id)
     and v_student.class_id is distinct from new.class_id then
    raise exception 'the learner is not in this class';
  end if;
  return new;
end $$;

create trigger attendance_consistency
  before insert or update on public.attendance
  for each row execute function public.attendance_consistency();

revoke execute on function public.attendance_consistency() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS helper: caller is an active teacher heading the grade of this class (own school).
-- ---------------------------------------------------------------------------
create function public.heads_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class
      and c.school_id = public.auth_school()
      and public.heads_grade(c.grade)
  )
$$;

revoke execute on function public.heads_class(uuid) from public, anon;
grant execute on function public.heads_class(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: read only for API roles; all writes go through save_register().
-- ---------------------------------------------------------------------------
alter table public.attendance enable row level security;

revoke all on public.attendance from anon, authenticated;
grant select on public.attendance to authenticated;

create policy attendance_admin_select on public.attendance
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy attendance_teacher_select on public.attendance
  for select to authenticated
  using (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and (public.teaches_class(class_id) or public.heads_class(class_id))
  );

create policy attendance_parent_select on public.attendance
  for select to authenticated
  using (school_id = public.auth_school() and public.guards_active_student(student_id));

-- ---------------------------------------------------------------------------
-- save_register(p_class, p_date, p_rows)
--   p_rows: [{ "student_id": "<uuid>", "status": "present|absent|late|excused", "note": "..." }]
--   - caller is an active admin of the class's school, or an active teacher of the class
--   - the class is not archived
--   - the date is not in the future (South African date); teachers may only save today
--   - every row is an active learner of the class, listed once; notes up to 200 characters
--   All rows are written in one statement (all or nothing). One audit_log row
--   'attendance.register_saved' records the counts (never the notes).
--   Returns the learners newly marked absent (absent now, not absent before) for parent emails.
-- ---------------------------------------------------------------------------
create function public.save_register(p_class uuid, p_date date, p_rows jsonb)
returns uuid[]
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role public.user_role;
  v_school uuid;
  v_class record;
  v_today date;
  v_total int;
  v_newly_absent uuid[];
  v_counts jsonb;
  r record;
begin
  v_role := public.auth_role();
  v_school := public.auth_school();
  if v_role is null or v_role not in ('admin', 'teacher') or v_school is null then
    raise exception 'not authorized to save this register' using errcode = '42501';
  end if;

  select c.id, c.school_id, c.archived_at into v_class
  from public.classes c
  where c.id = p_class and c.school_id = v_school;
  if not found then
    raise exception 'not authorized to save this register' using errcode = '42501';
  end if;
  if v_role = 'teacher' and not public.teaches_class(p_class) then
    raise exception 'not authorized to save this register' using errcode = '42501';
  end if;
  if v_class.archived_at is not null then
    raise exception 'This class is archived. Its registers can''t be changed.';
  end if;

  v_today := (pg_catalog.now() at time zone 'Africa/Johannesburg')::date;
  if p_date is null or p_date > v_today then
    raise exception 'A register can''t be taken for a future date.';
  end if;
  if p_date < date '2000-01-01' then
    raise exception 'That date is too far in the past.' using errcode = '22023';
  end if;
  if v_role = 'teacher' and p_date <> v_today then
    raise exception 'Teachers can only change today''s register. Ask the school office to correct an earlier day.';
  end if;

  if p_rows is null or pg_catalog.jsonb_typeof(p_rows) <> 'array' then
    raise exception 'rows must be a JSON array' using errcode = '22023';
  end if;
  v_total := pg_catalog.jsonb_array_length(p_rows);
  if v_total = 0 then
    raise exception 'The register has no learners.' using errcode = '22023';
  end if;
  if v_total > 2000 then
    raise exception 'too many rows (maximum 2000)' using errcode = '22023';
  end if;

  for r in
    select e.n, e.elem
    from pg_catalog.jsonb_array_elements(p_rows) with ordinality as e(elem, n)
  loop
    if pg_catalog.jsonb_typeof(r.elem) <> 'object' then
      raise exception 'row %: not an object', r.n using errcode = '22023';
    end if;
    if coalesce(r.elem->>'student_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'row %: student_id is missing or not valid', r.n using errcode = '22023';
    end if;
    if coalesce(r.elem->>'status', '') not in ('present', 'absent', 'late', 'excused') then
      raise exception 'row %: status must be present, absent, late or excused', r.n using errcode = '22023';
    end if;
    if r.elem ? 'note' and pg_catalog.jsonb_typeof(r.elem->'note') not in ('string', 'null') then
      raise exception 'row %: note must be text', r.n using errcode = '22023';
    end if;
    if pg_catalog.char_length(coalesce(r.elem->>'note', '')) > 200 then
      raise exception 'Notes can be up to 200 characters.' using errcode = '22023';
    end if;
  end loop;

  if (select pg_catalog.count(distinct (e->>'student_id')::uuid) from pg_catalog.jsonb_array_elements(p_rows) e) <> v_total then
    raise exception 'A learner is listed more than once.' using errcode = '22023';
  end if;

  if exists (
    select 1 from pg_catalog.jsonb_array_elements(p_rows) e
    where not exists (
      select 1 from public.students s
      where s.id = (e->>'student_id')::uuid
        and s.class_id = p_class
        and s.school_id = v_school
        and s.status = 'active'
    )
  ) then
    raise exception 'The class list has changed. Reload the register and try again.' using errcode = '22023';
  end if;

  -- Newly absent: absent in this save, and no earlier row for that day said absent.
  select coalesce(pg_catalog.array_agg((e->>'student_id')::uuid order by (e->>'student_id')), '{}')
  into v_newly_absent
  from pg_catalog.jsonb_array_elements(p_rows) e
  where e->>'status' = 'absent'
    and not exists (
      select 1 from public.attendance a
      where a.student_id = (e->>'student_id')::uuid and a.date = p_date and a.status = 'absent'
    );

  insert into public.attendance (school_id, class_id, student_id, date, status, note, recorded_by, recorded_at)
  select v_school, p_class, (e->>'student_id')::uuid, p_date, (e->>'status')::public.attendance_status,
         nullif(pg_catalog.btrim(coalesce(e->>'note', '')), ''), auth.uid(), pg_catalog.now()
  from pg_catalog.jsonb_array_elements(p_rows) e
  on conflict (student_id, date) do update
    set class_id = excluded.class_id,
        status = excluded.status,
        note = excluded.note,
        recorded_by = excluded.recorded_by,
        recorded_at = excluded.recorded_at;

  select pg_catalog.jsonb_build_object(
    'date', p_date,
    'rows', v_total,
    'present', pg_catalog.count(*) filter (where e->>'status' = 'present'),
    'absent', pg_catalog.count(*) filter (where e->>'status' = 'absent'),
    'late', pg_catalog.count(*) filter (where e->>'status' = 'late'),
    'excused', pg_catalog.count(*) filter (where e->>'status' = 'excused'))
  into v_counts
  from pg_catalog.jsonb_array_elements(p_rows) e;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'attendance.register_saved', 'class', p_class, v_counts);

  return v_newly_absent;
end $$;

revoke execute on function public.save_register(uuid, date, jsonb) from public, anon, service_role;
grant execute on function public.save_register(uuid, date, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- audit_attendance_export(filters, rows): admins only, own school, as the caller.
-- ---------------------------------------------------------------------------
create function public.audit_attendance_export(filters jsonb, rows int)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  v_school := public.auth_school();
  if public.auth_role() is distinct from 'admin' or v_school is null then
    raise exception 'not authorized to export attendance' using errcode = '42501';
  end if;

  if audit_attendance_export.filters is null
     or pg_catalog.jsonb_typeof(audit_attendance_export.filters) <> 'object' then
    raise exception 'filters must be a JSON object' using errcode = '22023';
  end if;
  if pg_catalog.length(audit_attendance_export.filters::text) > 2000 then
    raise exception 'filters are too long' using errcode = '22023';
  end if;
  if audit_attendance_export.rows is null
     or audit_attendance_export.rows < 0
     or audit_attendance_export.rows > 20000 then
    raise exception 'rows must be between 0 and 20000' using errcode = '22023';
  end if;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (
    v_school, auth.uid(), 'attendance.exported', 'attendance', null,
    pg_catalog.jsonb_build_object('filters', audit_attendance_export.filters, 'rows', audit_attendance_export.rows));
end $$;

revoke execute on function public.audit_attendance_export(jsonb, int) from public, anon, service_role;
grant execute on function public.audit_attendance_export(jsonb, int) to authenticated;

-- ---------------------------------------------------------------------------
-- School switch: email parents when their child is marked absent (default off).
-- Admins change it through schools_admin_update; schools_guard already allows settings columns.
-- ---------------------------------------------------------------------------
alter table public.schools add column parent_absence_alerts boolean not null default false;

create function public.schools_absence_alerts_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (new.id, auth.uid(), 'school.parent_absence_alerts_changed', 'school', new.id,
          pg_catalog.jsonb_build_object('from', old.parent_absence_alerts, 'to', new.parent_absence_alerts));
  return null;
end $$;

create trigger schools_absence_alerts_audit
  after update on public.schools
  for each row when (old.parent_absence_alerts is distinct from new.parent_absence_alerts)
  execute function public.schools_absence_alerts_audit();

revoke execute on function public.schools_absence_alerts_audit() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- absence_alert_candidates: service role only. Every guardian of the given learners who are
-- marked absent in this class on this date, with the facts needed to decide who is emailed
-- (decided in src/features/attendance/recipients.ts). Reads auth.users for email confirmation.
-- ---------------------------------------------------------------------------
create function public.absence_alert_candidates(p_class uuid, p_date date, p_students uuid[])
returns table (
  guardian_id uuid,
  email text,
  email_alerts boolean,
  profile_status public.profile_status,
  email_confirmed boolean,
  student_id uuid,
  student_first_name text,
  school_name text,
  school_alerts boolean,
  attendance_status public.attendance_status
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, p.email_alerts, p.status,
         u.email_confirmed_at is not null,
         s.id, s.first_name, sc.name, sc.parent_absence_alerts, a.status
  from public.attendance a
  join public.students s on s.id = a.student_id and s.status = 'active'
  join public.schools sc on sc.id = a.school_id
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent' and p.school_id = a.school_id
  left join auth.users u on u.id = p.id
  where a.class_id = p_class
    and a.date = p_date
    and a.student_id = any (p_students)
  order by s.id, p.id
$$;

revoke execute on function public.absence_alert_candidates(uuid, date, uuid[]) from public, anon, authenticated;
grant execute on function public.absence_alert_candidates(uuid, date, uuid[]) to service_role;
