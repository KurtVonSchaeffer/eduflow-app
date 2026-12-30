-- Review fixes for the POPIA safety gate.
-- Grace: each school has consent_grace_ends_on. Until that date, learners without
-- consent are not blocked. After it, non-essential processing requires consent.
-- Attendance is essential and is never consent-gated.

alter table public.schools
  add column consent_grace_ends_on date;

comment on column public.schools.consent_grace_ends_on is
  'Last calendar day (inclusive) on which learners without parental consent are not blocked. Default grace is 30 days.';

-- Existing schools: start a 30-day grace and audit it. No fabricated consent rows.
update public.schools
   set consent_grace_ends_on = (current_date + 30)
 where consent_grace_ends_on is null;

insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
select s.id, null, 'consent.grace_started', 'school', s.id,
       jsonb_build_object('consent_grace_ends_on', s.consent_grace_ends_on, 'grace_days', 30)
from public.schools s;

create function public.schools_start_consent_grace() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.consent_grace_ends_on is null then
    new.consent_grace_ends_on := (current_date + 30);
  end if;
  return new;
end $$;

create trigger schools_start_consent_grace
  before insert on public.schools
  for each row execute function public.schools_start_consent_grace();

create function public.schools_consent_grace_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (new.id, auth.uid(), 'consent.grace_started', 'school', new.id,
            pg_catalog.jsonb_build_object('consent_grace_ends_on', new.consent_grace_ends_on, 'grace_days', 30));
    return null;
  end if;
  if new.consent_grace_ends_on is distinct from old.consent_grace_ends_on then
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (new.id, auth.uid(), 'consent.grace_changed', 'school', new.id,
            pg_catalog.jsonb_build_object('from', old.consent_grace_ends_on, 'to', new.consent_grace_ends_on));
  end if;
  return null;
end $$;

create trigger schools_consent_grace_audit
  after insert or update of consent_grace_ends_on on public.schools
  for each row execute function public.schools_consent_grace_audit();

revoke execute on function public.schools_start_consent_grace(), public.schools_consent_grace_audit()
  from public, anon, authenticated, service_role;

-- Consent helpers ----------------------------------------------------------------
create or replace function public.learner_has_consent(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.learner_consents c
    join public.students s on s.id = c.student_id
    where c.student_id = p_student
      and c.withdrawn_at is null
      and (
        public.auth_role() is null
        or public.auth_role() = 'super_admin'
        or s.school_id = public.auth_school()
      )
  )
$$;

create function public.learner_processing_allowed(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.learner_has_consent(p_student)
      or exists (
        select 1
        from public.students s
        join public.schools sc on sc.id = s.school_id
        where s.id = p_student
          and sc.consent_grace_ends_on is not null
          and current_date <= sc.consent_grace_ends_on
          and (
            public.auth_role() is null
            or public.auth_role() = 'super_admin'
            or s.school_id = public.auth_school()
          )
      )
$$;

revoke execute on function public.learner_processing_allowed(uuid) from public, anon;
grant execute on function public.learner_processing_allowed(uuid) to authenticated;

create or replace function public.assert_learner_consent(p_student uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.learner_processing_allowed(p_student) then
    raise exception 'Parental consent is required before this learner information can be processed.'
      using errcode = '42501';
  end if;
end $$;

-- Drop unused helper from the first POPIA migration.
drop function if exists public.consent_required();

-- Writes: use processing-allowed (consent or grace). Attendance is essential.
create or replace function public.students_consent_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_privileged_session() then
    return new;
  end if;
  if new.date_of_birth is null then
    return new;
  end if;
  if tg_op = 'INSERT' or new.date_of_birth is distinct from old.date_of_birth then
    if tg_op = 'INSERT' or not public.learner_processing_allowed(new.id) then
      raise exception 'Parental consent is required before a date of birth can be stored.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists attendance_consent_guard on public.attendance;

drop policy if exists student_contacts_consent_read on public.student_contacts;
drop policy if exists student_medical_consent_read on public.student_medical;
drop policy if exists incidents_consent_read on public.incidents;
drop policy if exists attendance_consent_read on public.attendance;

create policy student_contacts_consent_read on public.student_contacts
  as restrictive for select to authenticated
  using (public.auth_role() = 'admin' or public.learner_processing_allowed(student_id));
create policy student_medical_consent_read on public.student_medical
  as restrictive for select to authenticated
  using (public.auth_role() = 'admin' or public.learner_processing_allowed(student_id));
create policy incidents_consent_read on public.incidents
  as restrictive for select to authenticated
  using (public.auth_role() in ('admin', 'super_admin') or public.learner_processing_allowed(student_id));

-- DOB column: authenticated cannot read the raw column. The helper returns it only
-- when the caller may see it (school admin, or processing allowed for staff/parent).
revoke select on public.students from authenticated, anon;
grant select (id, school_id, first_name, last_name, admission_number, class_id, status, created_at, search_text)
  on public.students to authenticated;

create function public.student_date_of_birth(p_student uuid) returns date
language sql stable security definer set search_path = '' as $$
  select case
    when public.auth_role() = 'admin' and s.school_id = public.auth_school() then s.date_of_birth
    when public.auth_role() in ('teacher', 'parent')
         and s.school_id = public.auth_school()
         and public.learner_processing_allowed(s.id)
         and (
           (public.auth_role() = 'teacher' and (public.teaches_student(s.id) or public.heads_student(s.id)))
           or (public.auth_role() = 'parent' and public.guards_student(s.id))
         )
      then s.date_of_birth
    else null
  end
  from public.students s
  where s.id = p_student
$$;

revoke execute on function public.student_date_of_birth(uuid) from public, anon;
grant execute on function public.student_date_of_birth(uuid) to authenticated;

-- Parent incident/attachment reads require processing to be allowed.
create or replace function public.parent_reads_incident(p_incident uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'parent' and exists (
    select 1
    from public.incidents i
    where i.id = p_incident
      and i.status = 'approved'
      and public.guards_student(i.student_id)
      and public.learner_processing_allowed(i.student_id)
  )
$$;

create or replace view public.parent_incidents
with (security_barrier = true, security_invoker = false) as
  select i.id, i.student_id, i.type, i.occurred_at, i.title, i.parent_summary, i.reviewed_at
  from public.incidents i
  where i.status = 'approved'
    and public.auth_role() = 'parent'
    and public.guards_student(i.student_id)
    and public.learner_processing_allowed(i.student_id);

-- One pending deletion request per learner.
create unique index data_subject_requests_one_pending_deletion
  on public.data_subject_requests (student_id)
  where kind = 'deletion' and status = 'pending';

-- Signup records consent through the same rules, with an audit row. Service role only:
-- the new parent has no session until they confirm their email.
create function public.record_learner_consent_for_parent(p_student uuid, p_parent uuid, p_notice_version text)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_id uuid;
begin
  select s.school_id into v_school from public.students s where s.id = p_student;
  if v_school is null then
    raise exception 'learner not found' using errcode = '42501';
  end if;
  if p_notice_version is distinct from public.current_privacy_notice_version() then
    raise exception 'Please read and accept the current privacy notice.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_parent and p.role = 'parent' and p.status = 'active' and p.school_id = v_school
  ) or not exists (
    select 1 from public.guardianships g where g.parent_id = p_parent and g.student_id = p_student
  ) then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if public.learner_has_consent(p_student) then
    select c.id into v_id from public.learner_consents c
    where c.student_id = p_student and c.withdrawn_at is null;
    return v_id;
  end if;
  insert into public.learner_consents (school_id, student_id, guardian_id, recorded_by, notice_version)
  values (v_school, p_student, p_parent, p_parent, p_notice_version)
  returning id into v_id;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, p_parent, 'consent.recorded', 'student', p_student,
          pg_catalog.jsonb_build_object('notice_version', p_notice_version, 'consent_id', v_id));
  return v_id;
end $$;

revoke execute on function public.record_learner_consent_for_parent(uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.record_learner_consent_for_parent(uuid, uuid, text) to service_role;

-- Parent export: only data that parent can already see.
create or replace function public.export_learner_data(p_student uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_role public.user_role;
  v_payload jsonb;
  v_req uuid;
  v_dob date;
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

  v_dob := public.student_date_of_birth(p_student);

  if v_role = 'parent' then
    select pg_catalog.jsonb_build_object(
      'exported_at', pg_catalog.now(),
      'notice_version', public.current_privacy_notice_version(),
      'learner', (
        select pg_catalog.jsonb_build_object(
          'id', s.id, 'first_name', s.first_name, 'last_name', s.last_name,
          'admission_number', s.admission_number, 'class_id', s.class_id,
          'status', s.status, 'date_of_birth', v_dob)
        from public.students s where s.id = p_student),
      'guardianship', (
        select pg_catalog.jsonb_build_object('relationship', g.relationship)
        from public.guardianships g
        where g.student_id = p_student and g.parent_id = auth.uid()),
      'consent', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'notice_version', c.notice_version, 'consented_at', c.consented_at, 'withdrawn_at', c.withdrawn_at)
          order by c.consented_at)
        from public.learner_consents c
        where c.student_id = p_student and c.guardian_id = auth.uid()), '[]'::jsonb),
      'contacts', case when public.learner_processing_allowed(p_student) then coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'name', c.name, 'relationship', c.relationship, 'phone', c.phone, 'alt_phone', c.alt_phone,
          'email', c.email, 'is_emergency', c.is_emergency, 'priority', c.priority, 'notes', c.notes))
        from public.student_contacts c where c.student_id = p_student), '[]'::jsonb) else '[]'::jsonb end,
      'medical', case when public.learner_processing_allowed(p_student) then (
        select pg_catalog.jsonb_build_object(
          'allergies', m.allergies, 'conditions', m.conditions, 'medication', m.medication,
          'doctor_name', m.doctor_name, 'doctor_phone', m.doctor_phone, 'notes', m.notes)
        from public.student_medical m where m.student_id = p_student) else null end,
      'updates', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'id', i.id, 'type', i.type, 'occurred_at', i.occurred_at, 'title', i.title,
          'parent_summary', i.parent_summary, 'reviewed_at', i.reviewed_at)
          order by i.occurred_at)
        from public.incidents i
        where i.student_id = p_student and i.status = 'approved'
          and public.learner_processing_allowed(p_student)), '[]'::jsonb),
      'attendance', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'date', a.date, 'status', a.status, 'note', a.note) order by a.date)
        from public.attendance a where a.student_id = p_student), '[]'::jsonb),
      'attachments', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'file_name', t.file_name, 'mime_type', t.mime_type, 'created_at', t.created_at))
        from public.attachments t
        join public.incidents i on i.id = t.incident_id
        where i.student_id = p_student and t.shared_with_parents and i.status = 'approved'
          and public.learner_processing_allowed(p_student)), '[]'::jsonb)
    ) into v_payload;
  else
    select pg_catalog.jsonb_build_object(
      'exported_at', pg_catalog.now(),
      'notice_version', public.current_privacy_notice_version(),
      'learner', (
        select pg_catalog.jsonb_build_object(
          'id', s.id, 'first_name', s.first_name, 'last_name', s.last_name,
          'admission_number', s.admission_number, 'class_id', s.class_id,
          'status', s.status, 'date_of_birth', s.date_of_birth)
        from public.students s where s.id = p_student),
      'guardians', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'relationship', g.relationship, 'full_name', p.full_name))
        from public.guardianships g join public.profiles p on p.id = g.parent_id
        where g.student_id = p_student), '[]'::jsonb),
      'consent', coalesce((
        select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'notice_version', c.notice_version, 'consented_at', c.consented_at, 'withdrawn_at', c.withdrawn_at)
          order by c.consented_at)
        from public.learner_consents c where c.student_id = p_student), '[]'::jsonb)
    ) into v_payload;
  end if;

  insert into public.data_subject_requests (school_id, student_id, requested_by, kind, status, completed_at, completed_by)
  values (v_school, p_student, auth.uid(), 'export', 'completed', now(), auth.uid())
  returning id into v_req;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'dsr.exported', 'student', p_student,
          pg_catalog.jsonb_build_object('request_id', v_req));
  return v_payload;
end $$;

-- File deletion queue: paths stay tracked until storage removal succeeds.
create table public.attachment_deletion_queue (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null,
  path text not null,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  last_error text
);
create index attachment_deletion_queue_pending_idx
  on public.attachment_deletion_queue (school_id) where removed_at is null;

alter table public.attachment_deletion_queue enable row level security;
revoke all on public.attachment_deletion_queue from anon, authenticated;
grant select on public.attachment_deletion_queue to authenticated;
create policy attachment_deletion_queue_admin_select on public.attachment_deletion_queue
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- Uploaders may read an unregistered object only while it is not queued for deletion.
drop policy if exists attachments_objects_select on storage.objects;
create policy attachments_objects_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = public.auth_school()::text
    and (
      exists (select 1 from public.attachments a where a.path = objects.name)
      or (
        owner_id = auth.uid()::text
        and not public.attachment_path_registered(name)
        and not exists (
          select 1 from public.attachment_deletion_queue q
          where q.path = objects.name and q.removed_at is null
        )
      )
    )
  );

create or replace function public.action_learner_deletion(p_request uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_req public.data_subject_requests%rowtype;
  v_token text;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  select * into v_req from public.data_subject_requests where id = p_request;
  if not found or v_req.school_id is distinct from public.auth_school() then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if v_req.kind is distinct from 'deletion' or v_req.status is distinct from 'pending' then
    raise exception 'That request cannot be actioned.' using errcode = '22023';
  end if;

  v_token := 'DEL-' || substr(replace(v_req.student_id::text, '-', ''), 1, 12);

  insert into public.attachment_deletion_queue (school_id, student_id, path)
  select v_req.school_id, v_req.student_id, t.path
  from public.attachments t
  join public.incidents i on i.id = t.incident_id
  where i.student_id = v_req.student_id;

  delete from public.student_contacts where student_id = v_req.student_id;
  delete from public.student_medical where student_id = v_req.student_id;
  delete from public.attachments t
    using public.incidents i
    where t.incident_id = i.id and i.student_id = v_req.student_id;

  update public.incidents set
    title = 'Deleted learner',
    description = 'Deleted learner',
    parent_summary = case when parent_summary is null then null else 'Deleted learner' end,
    review_note = case when review_note is null then null else 'Deleted learner' end
  where student_id = v_req.student_id;

  update public.attendance set note = null where student_id = v_req.student_id;

  update public.student_link_codes set revoked_at = coalesce(revoked_at, now())
  where student_id = v_req.student_id;

  delete from public.guardianships where student_id = v_req.student_id;

  update public.learner_consents
     set withdrawn_at = coalesce(withdrawn_at, now()), withdrawn_by = coalesce(withdrawn_by, auth.uid())
   where student_id = v_req.student_id and withdrawn_at is null;

  update public.students set
    first_name = 'Deleted',
    last_name = 'Learner',
    date_of_birth = null,
    admission_number = v_token,
    status = 'withdrawn'
  where id = v_req.student_id;

  update public.data_subject_requests
     set status = 'completed', completed_at = now(), completed_by = auth.uid()
   where id = p_request;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_req.school_id, auth.uid(), 'dsr.deletion_actioned', 'student', v_req.student_id,
          pg_catalog.jsonb_build_object('request_id', p_request, 'admission_token', v_token));
end $$;

create function public.mark_attachment_deletions_removed(p_paths text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  update public.attachment_deletion_queue
     set removed_at = now(), last_error = null
   where school_id = public.auth_school()
     and path = any (p_paths)
     and removed_at is null;
end $$;

create function public.mark_attachment_deletion_failed(p_path text, p_error text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  update public.attachment_deletion_queue
     set last_error = left(coalesce(p_error, 'storage delete failed'), 300)
   where school_id = public.auth_school()
     and path = p_path
     and removed_at is null;
end $$;

revoke execute on function public.mark_attachment_deletions_removed(text[]), public.mark_attachment_deletion_failed(text, text)
  from public, anon, service_role;
grant execute on function public.mark_attachment_deletions_removed(text[]), public.mark_attachment_deletion_failed(text, text)
  to authenticated;

-- Attendance stays available without consent. Restore save_register without the consent reject.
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

-- Import may store DOB during grace or after consent.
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
        select 1 from public.schools sc
        where sc.id = v_school
          and sc.consent_grace_ends_on is not null
          and current_date <= sc.consent_grace_ends_on
      ) and not exists (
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
