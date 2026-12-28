-- The discipline trail.
--   detentions         who has detention, when and why, and afterwards whether they came and who supervised.
--                      Never deleted: one that falls away is recorded as cancelled.
--   incident_versions  a copy of an incident report's wording each time it is sent back for changes, so
--                      rewriting the report never loses what it said before.
-- Staff only: parents see neither.

create table public.detentions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id),
  held_on date not null,
  reason text not null,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  outcome text,
  supervisor text not null default '',
  note text not null default '',
  recorded_by uuid references public.profiles (id),
  recorded_at timestamptz,
  constraint detentions_reason_length check (pg_catalog.char_length(pg_catalog.btrim(reason)) between 1 and 500),
  constraint detentions_outcome check (outcome in ('attended', 'missed', 'cancelled')),
  constraint detentions_supervisor_length check (pg_catalog.char_length(supervisor) <= 120),
  constraint detentions_note_length check (pg_catalog.char_length(note) <= 500)
);
create index detentions_student_idx on public.detentions (student_id, held_on);
create index detentions_school_idx on public.detentions (school_id);
create index detentions_created_by_idx on public.detentions (created_by);
create index detentions_recorded_by_idx on public.detentions (recorded_by);

alter table public.detentions enable row level security;
revoke all on public.detentions from anon, authenticated;
-- Only these columns: when it was written down and the outcome are never the caller's to choose.
grant select, insert (school_id, student_id, held_on, reason, created_by) on public.detentions to authenticated;

create policy detentions_staff_select on public.detentions
  for select to authenticated
  using (
    school_id = public.auth_school()
    and (
      public.auth_role() = 'admin'
      or (public.auth_role() = 'teacher' and (public.teaches_student(student_id) or public.heads_student(student_id)))
    )
  );

create policy detentions_staff_insert on public.detentions
  for insert to authenticated
  with check (
    school_id = public.auth_school()
    and created_by = auth.uid()
    and (
      public.auth_role() = 'admin'
      or (public.auth_role() = 'teacher' and (public.teaches_student(student_id) or public.heads_student(student_id)))
    )
    and exists (select 1 from public.students s where s.id = student_id and s.school_id = public.auth_school() and s.status = 'active')
    and held_on between (now() at time zone 'Africa/Johannesburg')::date - 366 and (now() at time zone 'Africa/Johannesburg')::date + 366
  );

-- What happened. Any of the learner's staff records it once; after that only an admin can correct it.
create function public.record_detention(p_id uuid, p_outcome text, p_supervisor text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.detentions;
begin
  select * into v from public.detentions d
  where d.id = p_id and d.school_id = public.auth_school()
    and (
      public.auth_role() = 'admin'
      or (public.auth_role() = 'teacher' and (public.teaches_student(d.student_id) or public.heads_student(d.student_id)))
    )
  for update;
  if not found then
    raise exception 'That detention could not be found.';
  end if;
  if v.outcome is not null and public.auth_role() <> 'admin' then
    raise exception 'This was already recorded. Ask an administrator to correct it.';
  end if;
  if p_outcome is null then
    raise exception 'Choose what happened.';
  end if;
  if p_outcome <> 'cancelled' and v.held_on > (now() at time zone 'Africa/Johannesburg')::date then
    raise exception 'This detention has not happened yet.';
  end if;
  if p_outcome <> 'cancelled' and pg_catalog.btrim(coalesce(p_supervisor, '')) = '' then
    raise exception 'Enter who supervised.';
  end if;
  update public.detentions set
    outcome = p_outcome,
    supervisor = case when p_outcome = 'cancelled' then '' else pg_catalog.btrim(p_supervisor) end,
    note = pg_catalog.btrim(coalesce(p_note, '')),
    recorded_by = auth.uid(),
    recorded_at = now()
  where id = p_id;
end $$;
revoke execute on function public.record_detention(uuid, text, text, text) from public, anon;
grant execute on function public.record_detention(uuid, text, text, text) to authenticated;

-- Every step goes in the audit log, a corrected outcome with what it said before.
create function public.detentions_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (
    new.school_id, auth.uid(),
    'detention.' || case when tg_op = 'INSERT' then 'given' else new.outcome end,
    'detention', new.id,
    case when tg_op = 'INSERT' then '{}'::jsonb else pg_catalog.jsonb_build_object(
      'from', old.outcome, 'to', new.outcome, 'from_supervisor', old.supervisor, 'from_note', old.note
    ) end
  );
  return null;
end $$;
revoke execute on function public.detentions_audit() from public, anon, authenticated;
create trigger detentions_audit after insert or update on public.detentions
  for each row execute function public.detentions_audit();

create table public.incident_versions (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id),
  type public.incident_type not null,
  severity public.incident_severity not null,
  title text not null,
  description text not null,
  occurred_at timestamptz not null,
  sent_back_by uuid references public.profiles (id),
  sent_back_at timestamptz not null default now(),
  sent_back_note text not null
);
create index incident_versions_incident_idx on public.incident_versions (incident_id);
create index incident_versions_student_idx on public.incident_versions (student_id, sent_back_at);
create index incident_versions_school_idx on public.incident_versions (school_id);
create index incident_versions_sent_back_by_idx on public.incident_versions (sent_back_by);

alter table public.incident_versions enable row level security;
revoke all on public.incident_versions from anon, authenticated;
grant select on public.incident_versions to authenticated;

create policy incident_versions_admin_select on public.incident_versions
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- A teacher sees the earlier wording of any report they can open.
create policy incident_versions_teacher_select on public.incident_versions
  for select to authenticated
  using (public.auth_role() = 'teacher' and exists (select 1 from public.incidents i where i.id = incident_id));

create function public.keep_incident_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.incident_versions
    (incident_id, school_id, student_id, type, severity, title, description, occurred_at, sent_back_by, sent_back_note)
  values
    (old.id, old.school_id, old.student_id, old.type, old.severity, old.title, old.description, old.occurred_at,
     new.reviewed_by, coalesce(new.review_note, ''));
  return null;
end $$;
revoke execute on function public.keep_incident_version() from public, anon, authenticated;
create trigger incidents_keep_version after update on public.incidents
  for each row when (old.status = 'submitted' and new.status = 'rejected')
  execute function public.keep_incident_version();
