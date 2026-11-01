-- Attachments (school gaps spec §6): photos and PDFs on incidents and announcements.
--   storage bucket `attachments` (private): {school_id}/{incident|announcement}/{item id}/{uuid}-{safe name}
--   public.attachments                    one row per stored file; exactly one of incident_id / announcement_id
-- Rules: JPEG, PNG, WebP or PDF; at most 5 MB each; at most 5 per item. The server checks the
-- file's magic bytes before it inserts the row (src/features/attachments); the bucket limits
-- size and declared type again.
-- Access:
--   incident files      staff who can read the incident (its RLS: reporter, the class's teachers,
--                       grade heads, admins); parents only when an admin ticked "Share with parents"
--                       on that file and the incident is approved and they guard the learner
--   announcement files  whoever can read the announcement (its RLS)
--   add / remove        admins of the school; the reporting teacher only while the incident is a
--                       draft or sent back, and only their own files
--   share with parents  admins only, incident files only
-- storage.objects policies for the bucket mirror the table: a file can be read only when its
-- attachments row can be read, and only from the reader's own school folder. An uploader may read
-- and remove their own object until it is registered (the server needs it to check the bytes).
-- Downloads go through a route handler that checks the row and then creates a 60-second signed URL.

-- ---------------------------------------------------------------------------
-- Bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  incident_id uuid references public.incidents (id) on delete cascade,
  announcement_id uuid references public.announcements (id) on delete cascade,
  path text not null,
  file_name text not null,
  size_bytes integer not null,
  mime_type text not null,
  shared_with_parents boolean not null default false,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint attachments_path_key unique (path),
  constraint attachments_one_item check (pg_catalog.num_nonnulls(incident_id, announcement_id) = 1),
  constraint attachments_file_name_length check (pg_catalog.char_length(pg_catalog.btrim(file_name)) between 1 and 120),
  constraint attachments_size_range check (size_bytes between 1 and 5242880),
  constraint attachments_mime_type check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  constraint attachments_share_incident_only check (not shared_with_parents or incident_id is not null)
);
create index attachments_incident_idx on public.attachments (incident_id, created_at);
create index attachments_announcement_idx on public.attachments (announcement_id, created_at);
create index attachments_school_idx on public.attachments (school_id);
create index attachments_uploaded_by_idx on public.attachments (uploaded_by);

-- ---------------------------------------------------------------------------
-- Integrity (all sessions): school_id matches the item's school; the path sits in the item's
-- folder; at most 5 files per item; only shared_with_parents may change.
-- SECURITY DEFINER so the item lookup, lock and count work whatever the caller's RLS.
-- ---------------------------------------------------------------------------
create function public.attachments_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_kind text;
  v_item uuid;
begin
  if tg_op = 'UPDATE' then
    if (new.id, new.school_id, new.incident_id, new.announcement_id, new.path, new.file_name,
        new.size_bytes, new.mime_type, new.uploaded_by, new.created_at)
       is distinct from
       (old.id, old.school_id, old.incident_id, old.announcement_id, old.path, old.file_name,
        old.size_bytes, old.mime_type, old.uploaded_by, old.created_at) then
      raise exception 'Only the "Share with parents" setting of a file can change.';
    end if;
    return new;
  end if;

  -- Lock the item so concurrent uploads cannot pass the limit together.
  if new.incident_id is not null then
    v_kind := 'incident';
    v_item := new.incident_id;
    select i.school_id into v_school from public.incidents i where i.id = new.incident_id for no key update;
  else
    v_kind := 'announcement';
    v_item := new.announcement_id;
    select a.school_id into v_school from public.announcements a where a.id = new.announcement_id for no key update;
  end if;
  if not found then
    raise exception 'attachment item not found';
  end if;
  if new.school_id is distinct from v_school then
    raise exception 'attachment school_id must match its item''s school';
  end if;
  if new.path !~ ('^' || v_school::text || '/' || v_kind || '/' || v_item::text
                  || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,100}$') then
    raise exception 'attachment path must be {school}/{kind}/{item}/{uuid}-{name}';
  end if;
  if (
    select pg_catalog.count(*) from public.attachments a
    where a.incident_id is not distinct from new.incident_id
      and a.announcement_id is not distinct from new.announcement_id
  ) >= 5 then
    raise exception 'You can add up to 5 files.';
  end if;
  return new;
end $$;

create trigger attachments_guard
  before insert or update on public.attachments
  for each row execute function public.attachments_guard();

-- ---------------------------------------------------------------------------
-- Audit: attachment.uploaded / .deleted / .shared / .unshared
-- ---------------------------------------------------------------------------
create function public.attachments_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.attachments%rowtype;
  v_action text;
begin
  if tg_op = 'DELETE' then v_row := old; else v_row := new; end if;
  v_action := case tg_op
    when 'INSERT' then 'attachment.uploaded'
    when 'DELETE' then 'attachment.deleted'
    else case when new.shared_with_parents then 'attachment.shared' else 'attachment.unshared' end
  end;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_row.school_id, auth.uid(), v_action, 'attachment', v_row.id,
          pg_catalog.jsonb_build_object('incident_id', v_row.incident_id,
                                        'announcement_id', v_row.announcement_id,
                                        'file_name', v_row.file_name,
                                        'mime_type', v_row.mime_type,
                                        'size_bytes', v_row.size_bytes));
  return null;
end $$;

create trigger attachments_audit_insert_delete
  after insert or delete on public.attachments
  for each row execute function public.attachments_audit();

create trigger attachments_audit_share
  after update on public.attachments
  for each row when (old.shared_with_parents is distinct from new.shared_with_parents)
  execute function public.attachments_audit();

revoke execute on function public.attachments_guard(), public.attachments_audit()
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Helpers (security definer: they read incidents/announcements/attachments without RLS,
-- which also avoids policy recursion).
-- ---------------------------------------------------------------------------

-- Caller may add files to (and remove files from) this item: admins of its school (incidents
-- past draft, which is what they can see; any announcement), or the reporting teacher while
-- the incident is a draft or sent back.
create function public.manages_attachments_of(p_incident uuid, p_announcement uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_incident is not null then exists (
      select 1 from public.incidents i
      where i.id = p_incident
        and i.school_id = public.auth_school()
        and (
          (public.auth_role() = 'admin' and i.status <> 'draft')
          or (public.auth_role() = 'teacher' and i.reported_by = auth.uid() and i.status in ('draft', 'rejected'))
        )
    )
    when p_announcement is not null then public.admin_of_announcement(p_announcement)
    else false
  end
$$;

-- A file is registered once its attachments row exists.
create function public.attachment_path_registered(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.attachments a where a.path = p_path)
$$;

-- Caller may upload an object at this path: well-formed, in their school's folder, for an item
-- they manage that still has room.
create function public.attachment_upload_allowed(p_path text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_parts text[] := pg_catalog.string_to_array(p_path, '/');
  v_item uuid;
begin
  if pg_catalog.array_length(v_parts, 1) is distinct from 4
     or v_parts[1] is distinct from public.auth_school()::text
     or v_parts[2] not in ('incident', 'announcement')
     or v_parts[3] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or v_parts[4] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,100}$' then
    return false;
  end if;
  v_item := v_parts[3]::uuid;
  if v_parts[2] = 'incident' then
    return public.manages_attachments_of(v_item, null)
      and (select pg_catalog.count(*) from public.attachments a where a.incident_id = v_item) < 5;
  end if;
  return public.manages_attachments_of(null, v_item)
    and (select pg_catalog.count(*) from public.attachments a where a.announcement_id = v_item) < 5;
end $$;

-- Caller may remove the registered file at this path (and its object): admins of the item's
-- school, or the uploading teacher while they may still change the incident.
create function public.attachment_path_deletable(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.attachments a
    where a.path = p_path
      and public.manages_attachments_of(a.incident_id, a.announcement_id)
      and (public.auth_role() = 'admin' or a.uploaded_by = auth.uid())
  )
$$;

revoke execute on function
  public.manages_attachments_of(uuid, uuid), public.attachment_path_registered(text),
  public.attachment_upload_allowed(text), public.attachment_path_deletable(text)
  from public, anon;
grant execute on function
  public.manages_attachments_of(uuid, uuid), public.attachment_path_registered(text),
  public.attachment_upload_allowed(text), public.attachment_path_deletable(text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- RLS on public.attachments
-- ---------------------------------------------------------------------------
alter table public.attachments enable row level security;

revoke all on public.attachments from anon, authenticated;
grant select, insert, delete on public.attachments to authenticated;
grant update (shared_with_parents) on public.attachments to authenticated;

-- Staff: the incident's own RLS decides (the subquery runs with the caller's rights).
create policy attachments_staff_incident_select on public.attachments
  for select to authenticated
  using (
    incident_id is not null
    and public.auth_role() in ('admin', 'teacher', 'super_admin')
    and exists (select 1 from public.incidents i where i.id = attachments.incident_id)
  );

-- Parents: shared files on their child's approved updates.
create policy attachments_parent_incident_select on public.attachments
  for select to authenticated
  using (incident_id is not null and shared_with_parents and public.parent_reads_incident(incident_id));

-- Announcement files: the announcement's own RLS decides.
create policy attachments_announcement_select on public.attachments
  for select to authenticated
  using (
    announcement_id is not null
    and exists (select 1 from public.announcements a where a.id = attachments.announcement_id)
  );

create policy attachments_insert on public.attachments
  for insert to authenticated
  with check (
    school_id = public.auth_school()
    and uploaded_by = auth.uid()
    and not shared_with_parents
    and public.manages_attachments_of(incident_id, announcement_id)
  );

create policy attachments_delete on public.attachments
  for delete to authenticated
  using (
    school_id = public.auth_school()
    and public.manages_attachments_of(incident_id, announcement_id)
    and (public.auth_role() = 'admin' or uploaded_by = auth.uid())
  );

-- Only admins share incident files with parents (only that column is granted for update).
create policy attachments_admin_share on public.attachments
  for update to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school() and incident_id is not null)
  with check (public.auth_role() = 'admin' and school_id = public.auth_school() and incident_id is not null);

-- ---------------------------------------------------------------------------
-- storage.objects policies for the attachments bucket (no update policy: no overwrites or moves).
-- ---------------------------------------------------------------------------
create policy attachments_objects_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = public.auth_school()::text
    and (
      -- attachments RLS applies inside this subquery
      exists (select 1 from public.attachments a where a.path = objects.name)
      or (owner_id = auth.uid()::text and not public.attachment_path_registered(name))
    )
  );

create policy attachments_objects_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'attachments' and public.attachment_upload_allowed(name));

create policy attachments_objects_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'attachments'
    and (
      public.attachment_path_deletable(name)
      or (owner_id = auth.uid()::text and not public.attachment_path_registered(name))
    )
  );
