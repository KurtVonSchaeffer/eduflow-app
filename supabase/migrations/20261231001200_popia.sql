-- POPIA: parental consent for learner processing, data-subject export/deletion,
-- and consent gates on non-essential learner data.
-- Essential enrolment data (name, admission number, class, status) may be stored
-- before consent so the school can issue a link code. Everything else waits.

-- ---------------------------------------------------------------------------
-- Privacy notice versions (the version a parent accepts is stored on the consent row)
-- ---------------------------------------------------------------------------
create table public.privacy_notices (
  version text primary key,
  published_at timestamptz not null default now(),
  summary text not null
);

insert into public.privacy_notices (version, summary) values
  ('2026-12-23',
   'EduFlow learner privacy notice: what schools collect, why, how long it is kept, and that data may be stored outside South Africa.');

alter table public.privacy_notices enable row level security;
revoke all on public.privacy_notices from anon, authenticated;
grant select on public.privacy_notices to authenticated;
create policy privacy_notices_select on public.privacy_notices
  for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Consent: one active row per learner. Who consented, when, which notice version.
-- ---------------------------------------------------------------------------
create table public.learner_consents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id) on delete cascade,
  guardian_id uuid references public.profiles (id) on delete set null,
  recorded_by uuid not null references public.profiles (id),
  notice_version text not null references public.privacy_notices (version),
  consented_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  withdrawn_by uuid references public.profiles (id) on delete set null
);
create unique index learner_consents_one_active
  on public.learner_consents (student_id) where withdrawn_at is null;
create index learner_consents_school_idx on public.learner_consents (school_id, student_id);
create index learner_consents_guardian_idx on public.learner_consents (guardian_id);

alter table public.learner_consents enable row level security;
revoke all on public.learner_consents from anon, authenticated;
grant select on public.learner_consents to authenticated;

create policy learner_consents_parent_select on public.learner_consents
  for select to authenticated
  using (public.auth_role() = 'parent' and public.guards_student(student_id));

create policy learner_consents_admin_select on public.learner_consents
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- ---------------------------------------------------------------------------
-- Data-subject requests (export is completed immediately; deletion waits for an admin)
-- ---------------------------------------------------------------------------
create type public.dsr_kind as enum ('export', 'deletion');
create type public.dsr_status as enum ('pending', 'completed', 'rejected');

create table public.data_subject_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id) on delete cascade,
  requested_by uuid not null references public.profiles (id),
  kind public.dsr_kind not null,
  status public.dsr_status not null default 'pending',
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  completed_by uuid references public.profiles (id) on delete set null,
  note text
);
create index data_subject_requests_school_idx on public.data_subject_requests (school_id, status, created_at);
create index data_subject_requests_student_idx on public.data_subject_requests (student_id);

alter table public.data_subject_requests enable row level security;
revoke all on public.data_subject_requests from anon, authenticated;
grant select on public.data_subject_requests to authenticated;

create policy dsr_parent_select on public.data_subject_requests
  for select to authenticated
  using (public.auth_role() = 'parent' and requested_by = auth.uid() and public.guards_student(student_id));

create policy dsr_admin_select on public.data_subject_requests
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function public.current_privacy_notice_version() returns text
language sql stable set search_path = '' as $$
  select version from public.privacy_notices order by published_at desc, version desc limit 1
$$;

create function public.learner_has_consent(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.learner_consents c
    where c.student_id = p_student and c.withdrawn_at is null
  )
$$;

revoke execute on function public.current_privacy_notice_version(), public.learner_has_consent(uuid)
  from public, anon;
grant execute on function public.current_privacy_notice_version(), public.learner_has_consent(uuid)
  to authenticated;

-- Seed, migrations and pgTAP fixtures run as postgres. App traffic is authenticated
-- (or a security-definer function acting for an authenticated caller).
create function public.consent_required() returns boolean
language sql stable set search_path = '' as $$
  select current_user in ('authenticated', 'anon')
$$;

create function public.assert_learner_consent(p_student uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.learner_has_consent(p_student) then
    raise exception 'Parental consent is required before this learner information can be processed.'
      using errcode = '42501';
  end if;
end $$;

revoke execute on function public.consent_required(), public.assert_learner_consent(uuid)
  from public, anon, service_role;
grant execute on function public.assert_learner_consent(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Consent gates (authenticated sessions). Privileged fixture/seed sessions skip.
-- ---------------------------------------------------------------------------
create function public.students_consent_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_privileged_session() then
    return new;
  end if;
  if new.date_of_birth is null then
    return new;
  end if;
  if tg_op = 'INSERT' or new.date_of_birth is distinct from old.date_of_birth then
    if tg_op = 'INSERT' or not public.learner_has_consent(new.id) then
      raise exception 'Parental consent is required before a date of birth can be stored.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger students_consent_guard
  before insert or update of date_of_birth on public.students
  for each row execute function public.students_consent_guard();

create function public.learner_row_consent_guard() returns trigger
language plpgsql set search_path = '' as $$
declare v_student uuid;
begin
  if public.is_privileged_session() then
    return coalesce(new, old);
  end if;
  v_student := coalesce(new.student_id, old.student_id);
  perform public.assert_learner_consent(v_student);
  return coalesce(new, old);
end $$;

create trigger student_contacts_consent_guard
  before insert or update or delete on public.student_contacts
  for each row execute function public.learner_row_consent_guard();
create trigger student_medical_consent_guard
  before insert or update or delete on public.student_medical
  for each row execute function public.learner_row_consent_guard();
create trigger incidents_consent_guard
  before insert or update on public.incidents
  for each row execute function public.learner_row_consent_guard();
create trigger attendance_consent_guard
  before insert or update on public.attendance
  for each row execute function public.learner_row_consent_guard();

create function public.attachments_consent_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_student uuid;
begin
  -- DEFINER so the incident lookup is not blocked by RLS; skip only when the
  -- session itself is privileged (auth.uid() is null for postgres fixtures).
  if auth.uid() is null then
    return new;
  end if;
  if new.incident_id is null then
    return new;
  end if;
  select i.student_id into v_student from public.incidents i where i.id = new.incident_id;
  perform public.assert_learner_consent(v_student);
  return new;
end $$;

create trigger attachments_consent_guard
  before insert on public.attachments
  for each row execute function public.attachments_consent_guard();

revoke execute on function
  public.students_consent_guard(), public.learner_row_consent_guard(), public.attachments_consent_guard()
  from public, anon, authenticated, service_role;

create or replace view public.parent_incidents
with (security_barrier = true, security_invoker = false) as
  select i.id, i.student_id, i.type, i.occurred_at, i.title, i.parent_summary, i.reviewed_at
  from public.incidents i
  where i.status = 'approved'
    and public.auth_role() = 'parent'
    and public.guards_student(i.student_id)
    and public.learner_has_consent(i.student_id);

-- Restrict reads of non-essential learner rows until consent exists.
-- Admins of the school still see the rows so they can chase consent.
create policy student_contacts_consent_read on public.student_contacts
  as restrictive for select to authenticated
  using (public.auth_role() = 'admin' or public.learner_has_consent(student_id));
create policy student_medical_consent_read on public.student_medical
  as restrictive for select to authenticated
  using (public.auth_role() = 'admin' or public.learner_has_consent(student_id));
create policy incidents_consent_read on public.incidents
  as restrictive for select to authenticated
  using (public.auth_role() in ('admin', 'super_admin') or public.learner_has_consent(student_id));
create policy attendance_consent_read on public.attendance
  as restrictive for select to authenticated
  using (public.auth_role() = 'admin' or public.learner_has_consent(student_id));

-- ---------------------------------------------------------------------------
-- Record / withdraw consent
-- ---------------------------------------------------------------------------
create function public.record_learner_consent(p_student uuid, p_notice_version text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_id uuid;
  v_role public.user_role;
begin
  v_role := public.auth_role();
  select s.school_id into v_school from public.students s where s.id = p_student;
  if v_school is null then
    raise exception 'learner not found' using errcode = '42501';
  end if;
  if p_notice_version is distinct from public.current_privacy_notice_version() then
    raise exception 'Please read and accept the current privacy notice.' using errcode = '22023';
  end if;
  if v_role = 'parent' then
    if not public.guards_student(p_student) or public.auth_school() is distinct from v_school then
      raise exception 'You do not have permission to do that.' using errcode = '42501';
    end if;
  elsif v_role = 'admin' then
    if public.auth_school() is distinct from v_school then
      raise exception 'You do not have permission to do that.' using errcode = '42501';
    end if;
  else
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;

  if public.learner_has_consent(p_student) then
    select c.id into v_id from public.learner_consents c
    where c.student_id = p_student and c.withdrawn_at is null;
    return v_id;
  end if;

  insert into public.learner_consents (school_id, student_id, guardian_id, recorded_by, notice_version)
  values (v_school, p_student, case when v_role = 'parent' then auth.uid() else null end, auth.uid(), p_notice_version)
  returning id into v_id;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'consent.recorded', 'student', p_student,
          pg_catalog.jsonb_build_object('notice_version', p_notice_version, 'consent_id', v_id));
  return v_id;
end $$;

create function public.withdraw_learner_consent(p_student uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_school uuid;
begin
  if public.auth_role() is distinct from 'parent' or not public.guards_student(p_student) then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  select school_id into v_school from public.students where id = p_student;
  update public.learner_consents
     set withdrawn_at = now(), withdrawn_by = auth.uid()
   where student_id = p_student and withdrawn_at is null;
  if not found then
    raise exception 'There is no active consent to withdraw.' using errcode = '22023';
  end if;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'consent.withdrawn', 'student', p_student, '{}'::jsonb);
end $$;

revoke execute on function public.record_learner_consent(uuid, text), public.withdraw_learner_consent(uuid)
  from public, anon, service_role;
grant execute on function public.record_learner_consent(uuid, text), public.withdraw_learner_consent(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Export and deletion
-- ---------------------------------------------------------------------------
create function public.export_learner_data(p_student uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_role public.user_role;
  v_payload jsonb;
  v_req uuid;
begin
  v_role := public.auth_role();
  select s.school_id into v_school from public.students s where s.id = p_student;
  if v_school is null then
    raise exception 'learner not found' using errcode = '42501';
  end if;
  if v_role = 'parent' then
    if not public.guards_student(p_student) then
      raise exception 'You do not have permission to do that.' using errcode = '42501';
    end if;
  elsif v_role = 'admin' then
    if public.auth_school() is distinct from v_school then
      raise exception 'You do not have permission to do that.' using errcode = '42501';
    end if;
  else
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;

  select pg_catalog.jsonb_build_object(
    'exported_at', pg_catalog.now(),
    'notice_version', public.current_privacy_notice_version(),
    'learner', (select pg_catalog.to_jsonb(s) - 'search_text' from public.students s where s.id = p_student),
    'guardians', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'parent_id', g.parent_id, 'relationship', g.relationship, 'full_name', p.full_name, 'email', p.email))
      from public.guardianships g join public.profiles p on p.id = g.parent_id
      where g.student_id = p_student), '[]'::jsonb),
    'consent', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c) order by c.consented_at)
      from public.learner_consents c where c.student_id = p_student), '[]'::jsonb),
    'contacts', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c) - 'updated_by')
      from public.student_contacts c where c.student_id = p_student), '[]'::jsonb),
    'medical', (select pg_catalog.to_jsonb(m) - 'updated_by' from public.student_medical m where m.student_id = p_student),
    'incidents', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(i) order by i.occurred_at)
      from public.incidents i where i.student_id = p_student), '[]'::jsonb),
    'attendance', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(a) order by a.date)
      from public.attendance a where a.student_id = p_student), '[]'::jsonb),
    'attachments', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', t.id, 'file_name', t.file_name, 'mime_type', t.mime_type, 'shared_with_parents', t.shared_with_parents,
        'created_at', t.created_at, 'incident_id', t.incident_id))
      from public.attachments t join public.incidents i on i.id = t.incident_id
      where i.student_id = p_student), '[]'::jsonb)
  ) into v_payload;

  insert into public.data_subject_requests (school_id, student_id, requested_by, kind, status, completed_at, completed_by)
  values (v_school, p_student, auth.uid(), 'export', 'completed', now(), auth.uid())
  returning id into v_req;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'dsr.exported', 'student', p_student,
          pg_catalog.jsonb_build_object('request_id', v_req));
  return v_payload;
end $$;

-- Deletion itself stays on deletion_requests (request_learner_deletion), which
-- already asks the school and removes the learner once the files are gone.

revoke execute on function public.export_learner_data(uuid)
  from public, anon, service_role;
grant execute on function public.export_learner_data(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- save_register / import_students: security definer, so add explicit consent checks.
-- Bodies otherwise match the current functions.
-- ---------------------------------------------------------------------------
create or replace function public.save_register(p_class uuid, p_date date, p_rows jsonb)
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

  if exists (
    select 1 from pg_catalog.jsonb_array_elements(p_rows) e
    where not public.learner_has_consent((e->>'student_id')::uuid)
  ) then
    raise exception 'Parental consent is required before attendance can be recorded.' using errcode = '42501';
  end if;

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

create or replace function public.import_students(payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_year text;
  v_total int;
  v_classes_created int := 0;
  v_created int := 0;
  v_changed int := 0;
  v_result jsonb;
  r record;
begin
  v_school := public.auth_school();
  if public.auth_role() is distinct from 'admin' or v_school is null then
    raise exception 'not authorized to import learners' using errcode = '42501';
  end if;

  if payload is null or pg_catalog.jsonb_typeof(payload) <> 'array' then
    raise exception 'payload must be a JSON array of rows' using errcode = '22023';
  end if;
  v_total := pg_catalog.jsonb_array_length(payload);
  if v_total = 0 then
    raise exception 'the file has no learners' using errcode = '22023';
  end if;
  if v_total > 2000 then
    raise exception 'too many rows (maximum 2000)' using errcode = '22023';
  end if;

  for r in
    select e.n,
           pg_catalog.jsonb_typeof(e.elem) as kind,
           pg_catalog.btrim(coalesce(e.elem->>'admission_number', '')) as adm,
           pg_catalog.btrim(coalesce(e.elem->>'first_name', '')) as fn,
           pg_catalog.btrim(coalesce(e.elem->>'last_name', '')) as ln,
           pg_catalog.btrim(coalesce(e.elem->>'date_of_birth', '')) as dob,
           pg_catalog.btrim(coalesce(e.elem->>'class_name', '')) as cname,
           pg_catalog.btrim(coalesce(e.elem->>'grade', '')) as grade
    from pg_catalog.jsonb_array_elements(payload) with ordinality as e(elem, n)
  loop
    if r.kind <> 'object' then
      raise exception 'row %: not an object', r.n using errcode = '22023';
    end if;
    if r.adm = '' or pg_catalog.length(r.adm) > 30 then
      raise exception 'row %: admission number is missing or too long', r.n using errcode = '22023';
    end if;
    if r.fn = '' or pg_catalog.length(r.fn) > 80 then
      raise exception 'row %: first name is missing or too long', r.n using errcode = '22023';
    end if;
    if r.ln = '' or pg_catalog.length(r.ln) > 80 then
      raise exception 'row %: last name is missing or too long', r.n using errcode = '22023';
    end if;
    if r.dob <> '' then
      if r.dob !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'row %: date of birth must be YYYY-MM-DD', r.n using errcode = '22023';
      end if;
      if r.dob::date > current_date then
        raise exception 'row %: date of birth is in the future', r.n using errcode = '22023';
      end if;
      if not exists (
        select 1 from public.students s
        where s.school_id = v_school
          and s.admission_number = pg_catalog.upper(r.adm)
          and public.learner_has_consent(s.id)
      ) then
        raise exception 'row %: parental consent is required before a date of birth can be stored', r.n
          using errcode = '42501';
      end if;
    end if;
    if pg_catalog.length(r.cname) > 60 then
      raise exception 'row %: class name is too long', r.n using errcode = '22023';
    end if;
    if r.grade <> '' then
      if r.grade !~ '^\d{1,2}$' then
        raise exception 'row %: grade must be 0 (Grade R) to 12', r.n using errcode = '22023';
      end if;
      if r.grade::int > 12 then
        raise exception 'row %: grade must be 0 (Grade R) to 12', r.n using errcode = '22023';
      end if;
    end if;
  end loop;

  select x.adm into r
  from (select pg_catalog.upper(pg_catalog.btrim(e.elem->>'admission_number')) as adm
        from pg_catalog.jsonb_array_elements(payload) as e(elem)) x
  group by x.adm having count(*) > 1
  limit 1;
  if found then
    raise exception 'admission number % appears more than once', r.adm using errcode = '22023';
  end if;

  select pg_catalog.lower(m.cname) as cname into r
  from (
    select pg_catalog.btrim(e.elem->>'class_name') as cname,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'grade', '')), '')::smallint as grade
    from pg_catalog.jsonb_array_elements(payload) as e(elem)
    where pg_catalog.btrim(coalesce(e.elem->>'class_name', '')) <> ''
  ) m
  where not exists (select 1 from public.classes c
                    where c.school_id = v_school and c.archived_at is null
                      and pg_catalog.lower(c.name) = pg_catalog.lower(m.cname))
  group by pg_catalog.lower(m.cname)
  having count(distinct m.grade) > 1
  limit 1;
  if found then
    raise exception 'new class % has more than one grade', r.cname using errcode = '22023';
  end if;

  select coalesce(
    (select max(c.academic_year) from public.classes c where c.school_id = v_school and c.archived_at is null),
    (select max(c.academic_year) from public.classes c where c.school_id = v_school))
  into v_year;

  insert into public.classes (school_id, name, academic_year, grade)
  select distinct on (pg_catalog.lower(m.cname)) v_school, m.cname, v_year,
         max(m.grade) over (partition by pg_catalog.lower(m.cname))
  from (
    select e.n,
           pg_catalog.btrim(e.elem->>'class_name') as cname,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'grade', '')), '')::smallint as grade
    from pg_catalog.jsonb_array_elements(payload) with ordinality as e(elem, n)
    where pg_catalog.btrim(coalesce(e.elem->>'class_name', '')) <> ''
  ) m
  where not exists (select 1 from public.classes c
                    where c.school_id = v_school and c.archived_at is null
                      and pg_catalog.lower(c.name) = pg_catalog.lower(m.cname))
  order by pg_catalog.lower(m.cname), m.n;
  get diagnostics v_classes_created = row_count;

  select count(*) into v_created
  from pg_catalog.jsonb_array_elements(payload) as e(elem)
  where not exists (
    select 1 from public.students s
    where s.school_id = v_school
      and s.admission_number = pg_catalog.upper(pg_catalog.btrim(e.elem->>'admission_number')));

  with src as (
    select e.n,
           pg_catalog.upper(pg_catalog.btrim(e.elem->>'admission_number')) as adm,
           pg_catalog.btrim(e.elem->>'first_name') as fn,
           pg_catalog.btrim(e.elem->>'last_name') as ln,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'date_of_birth', '')), '')::date as dob,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'class_name', '')), '') as cname
    from pg_catalog.jsonb_array_elements(payload) with ordinality as e(elem, n)
  ), up as (
    insert into public.students as st (school_id, first_name, last_name, date_of_birth, admission_number, class_id)
    select v_school, src.fn, src.ln, src.dob, src.adm,
           (select c.id from public.classes c
            where src.cname is not null and c.school_id = v_school and c.archived_at is null
              and pg_catalog.lower(c.name) = pg_catalog.lower(src.cname)
            order by c.academic_year desc nulls last, c.created_at desc
            limit 1)
    from src
    order by src.n
    on conflict (school_id, admission_number) do update
      set first_name = excluded.first_name,
          last_name = excluded.last_name,
          date_of_birth = coalesce(excluded.date_of_birth, st.date_of_birth),
          class_id = coalesce(excluded.class_id, st.class_id)
      where (st.first_name, st.last_name, st.date_of_birth, st.class_id)
            is distinct from
            (excluded.first_name, excluded.last_name,
             coalesce(excluded.date_of_birth, st.date_of_birth), coalesce(excluded.class_id, st.class_id))
    returning 1
  )
  select count(*) into v_changed from up;

  v_result := pg_catalog.jsonb_build_object(
    'created', v_created,
    'updated', v_changed - v_created,
    'unchanged', v_total - v_changed,
    'classes_created', v_classes_created);

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'students.imported', 'student', null, v_result || pg_catalog.jsonb_build_object('rows', v_total));

  return v_result;
end $$;
