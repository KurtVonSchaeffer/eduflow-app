-- Privacy (POPIA): parents accept the privacy policy, and can ask the school to delete a child's records.
--   guardianships.privacy_version / privacy_accepted_at   which policy this parent accepted, and when
--   deletion_requests                                     a parent asks; an admin approves or refuses with a reason
-- Nothing is hidden or blocked while a parent has not accepted: the school can see who, and follow up.
-- Approving deletes the learner and every row about them. The server removes the stored files first
-- (src/features/privacy/actions.ts), so a failure there leaves the request open to try again.

alter table public.guardianships
  add column privacy_version text check (privacy_version ~ '^\d{4}-\d{2}-\d{2}$'),
  add column privacy_accepted_at timestamptz,
  add constraint guardianships_privacy_both check ((privacy_version is null) = (privacy_accepted_at is null));

-- The link itself can be removed later, so the audit log keeps who accepted what.
create function public.privacy_accepted_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  select s.school_id, new.parent_id, 'privacy_policy.accepted', 'guardianship', new.student_id,
         pg_catalog.jsonb_build_object('parent_id', new.parent_id, 'version', new.privacy_version)
  from public.students s where s.id = new.student_id;
  return null;
end $$;
revoke execute on function public.privacy_accepted_audit() from public, anon, authenticated, service_role;
create trigger guardianships_privacy_audit after update on public.guardianships
  for each row when (new.privacy_version is not null and new.privacy_version is distinct from old.privacy_version)
  execute function public.privacy_accepted_audit();

-- The signed-in parent accepts this version for all their children.
create function public.accept_privacy_policy(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.auth_role() is distinct from 'parent' then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  update public.guardianships set privacy_version = p_version, privacy_accepted_at = now()
  where parent_id = auth.uid() and privacy_version is distinct from p_version;
end $$;
revoke execute on function public.accept_privacy_policy(text) from public, anon, service_role;
grant execute on function public.accept_privacy_policy(text) to authenticated;

create table public.deletion_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid references public.students (id) on delete set null, -- null once the learner is deleted
  requested_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'refused')),
  reason text not null default '' check (pg_catalog.char_length(reason) <= 500),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  deleting_at timestamptz -- files may already be gone: the request can only be finished
);
create unique index deletion_requests_one_pending on public.deletion_requests (student_id) where status = 'pending';
create index deletion_requests_student_idx on public.deletion_requests (student_id);
create index deletion_requests_school_idx on public.deletion_requests (school_id, status, created_at);
create index deletion_requests_requested_by_idx on public.deletion_requests (requested_by);
create index deletion_requests_decided_by_idx on public.deletion_requests (decided_by);

alter table public.deletion_requests enable row level security;
revoke all on public.deletion_requests from anon, authenticated;
grant select on public.deletion_requests to authenticated;

create policy deletion_requests_admin_select on public.deletion_requests
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- Every linked parent sees it, not only the one who asked.
create policy deletion_requests_parent_select on public.deletion_requests
  for select to authenticated
  using (public.auth_role() = 'parent' and school_id = public.auth_school() and public.guards_student(student_id));

create function public.request_learner_deletion(p_student uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  if public.auth_role() is distinct from 'parent' or not public.guards_student(p_student) then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  select s.school_id into v_school from public.students s where s.id = p_student;
  insert into public.deletion_requests (school_id, student_id, requested_by) values (v_school, p_student, auth.uid())
  on conflict do nothing;
  if not found then
    raise exception 'The school has already been asked and still has to decide.';
  end if;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id)
  values (v_school, auth.uid(), 'learner_deletion.requested', 'student', p_student);
end $$;

-- The open request, locked, when the caller is an admin of its school. Only for the functions below.
create function public.open_deletion_request(p_request uuid) returns public.deletion_requests
language plpgsql security definer set search_path = '' as $$
declare
  v public.deletion_requests;
begin
  select * into v from public.deletion_requests r
  where r.id = p_request and r.school_id = public.auth_school() and public.auth_role() = 'admin' and r.status = 'pending'
  for update;
  if not found then
    raise exception 'That request could not be found, or was already decided.';
  end if;
  return v;
end $$;

create function public.refuse_learner_deletion(p_request uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.deletion_requests := public.open_deletion_request(p_request);
begin
  if pg_catalog.btrim(coalesce(p_reason, '')) = '' then
    raise exception 'Give the parent a reason.';
  end if;
  if v.deleting_at is not null then
    raise exception 'Deleting has already started, so it can only be finished.';
  end if;
  update public.deletion_requests
  set status = 'refused', reason = pg_catalog.btrim(p_reason), decided_by = auth.uid(), decided_at = now()
  where id = v.id;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id)
  values (v.school_id, auth.uid(), 'learner_deletion.refused', 'student', v.student_id);
end $$;

-- Every stored file in the learner's folder and those of their reports: also on drafts, which admins
-- cannot open, and uploads that were never finished. Only for the functions below.
create function public.learner_files(p_school uuid, p_student uuid) returns text[]
language sql security definer set search_path = '' as $$
  select coalesce(pg_catalog.array_agg(o.name), '{}') from storage.objects o
  where o.bucket_id = 'attachments' and pg_catalog.split_part(o.name, '/', 1) = p_school::text
    and case pg_catalog.split_part(o.name, '/', 2)
      when 'learner' then pg_catalog.split_part(o.name, '/', 3) = p_student::text
      when 'incident' then pg_catalog.split_part(o.name, '/', 3) in (select i.id::text from public.incidents i where i.student_id = p_student)
      else false
    end
$$;

-- The school agreed: from here the request can only be finished, not refused, because files are about to go.
-- Returns the files to remove. Safe to call again after a failure.
create function public.start_learner_deletion(p_request uuid) returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  v public.deletion_requests := public.open_deletion_request(p_request);
begin
  update public.deletion_requests set deleting_at = now() where id = v.id and deleting_at is null;
  return public.learner_files(v.school_id, v.student_id);
end $$;

-- A file is only stored while its learner or report exists. The lock makes an upload and a deletion wait
-- for each other. A trigger, not the upload policy: storage checks the policy in a step it rolls back,
-- which would let go of the lock before the file is saved.
create function public.attachment_object_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_kind text := pg_catalog.split_part(new.name, '/', 2);
  v_id text := pg_catalog.split_part(new.name, '/', 3);
begin
  if v_kind not in ('learner', 'incident') then
    return new;
  end if;
  if v_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    if v_kind = 'learner' then
      perform 1 from public.students s where s.id = v_id::uuid for key share;
    else
      perform 1 from public.incidents i where i.id = v_id::uuid for key share;
    end if;
    if found then
      return new;
    end if;
  end if;
  raise exception 'That learner or report no longer exists.';
end $$;
revoke execute on function public.attachment_object_guard() from public, anon, authenticated, service_role;
create trigger attachment_object_guard before insert on storage.objects
  for each row when (new.bucket_id = 'attachments') execute function public.attachment_object_guard();

-- Deletes nothing while a file is still stored.
create function public.approve_learner_deletion(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.deletion_requests := public.open_deletion_request(p_request);
  v_items text[];
begin
  -- Locks the learner and their reports, so nothing can be added to them until this is done.
  perform 1 from public.students s where s.id = v.student_id for update;
  perform 1 from public.incidents i where i.student_id = v.student_id for update;
  if public.learner_files(v.school_id, v.student_id) <> '{}' then
    raise exception 'Not every file is removed yet. Please try again.';
  end if;

  select coalesce(pg_catalog.array_agg(x.id::text), '{}') into v_items from (
    select i.id from public.incidents i where i.student_id = v.student_id
    union all
    select d.id from public.detentions d where d.student_id = v.student_id
  ) x;

  update public.deletion_requests set status = 'approved', decided_by = auth.uid(), decided_at = now() where id = v.id;
  update public.deletion_requests set reason = '' where student_id = v.student_id; -- an earlier refusal may name the learner
  delete from public.incidents where student_id = v.student_id; -- with files, earlier wording, alerts and read marks
  delete from public.detentions where student_id = v.student_id;
  delete from public.student_link_codes where student_id = v.student_id;
  delete from public.guardianships where student_id = v.student_id;
  update public.fee_batches b set student_ids = pg_catalog.array_remove(b.student_ids, v.student_id)
  where b.school_id = v.school_id and v.student_id = any (b.student_ids);
  delete from public.students where id = v.student_id; -- everything else about the learner goes with it

  -- The audit log keeps who did what and when, but not the details: file names, fees, detention notes, parents.
  update public.audit_log a set details = null
  where a.school_id = v.school_id and a.details is not null
    and (a.entity_id = v.student_id or a.entity_id::text = any (v_items)
      or a.details ->> 'student_id' = v.student_id::text or a.details ->> 'incident_id' = any (v_items));
  -- A fee charged to a whole class keeps its details, without this learner.
  update public.audit_log a
  set details = pg_catalog.jsonb_set(a.details, '{student_ids}', (a.details -> 'student_ids') - v.student_id::text)
  where a.school_id = v.school_id and a.details -> 'student_ids' ? v.student_id::text;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id)
  values (v.school_id, auth.uid(), 'learner_deletion.approved', 'student', v.student_id);
end $$;

revoke execute on function
  public.request_learner_deletion(uuid), public.open_deletion_request(uuid), public.refuse_learner_deletion(uuid, text),
  public.learner_files(uuid, uuid), public.start_learner_deletion(uuid), public.approve_learner_deletion(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.request_learner_deletion(uuid), public.refuse_learner_deletion(uuid, text),
  public.start_learner_deletion(uuid), public.approve_learner_deletion(uuid)
  to authenticated;
