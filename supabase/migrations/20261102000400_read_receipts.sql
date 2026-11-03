-- Read receipts (school gaps spec §4).
--
-- incident_reads: a parent has seen an approved update about their child (recorded when the
-- child's updates page renders with that update on it).
-- announcement_reads: a teacher or parent has seen an announcement (recorded when it is shown on
-- the announcements page or the dashboard list).
--
-- Rows are insert-only and the first read wins (on conflict do nothing). Readers may only insert
-- their own row, only for something they can read, and only the key columns (read_at is always
-- the server's now()). Readers see their own rows; admins see the rows for their school's
-- incidents and announcements. Pages record reads through mark_incidents_read /
-- mark_announcements_read (one call, permitted ids only); admins read summaries through
-- incident_read_summary / announcement_seen_counts.

create table public.incident_reads (
  incident_id uuid not null references public.incidents (id) on delete cascade,
  parent_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (incident_id, parent_id)
);
create index incident_reads_parent_id_idx on public.incident_reads (parent_id);

create table public.announcement_reads (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, profile_id)
);
create index announcement_reads_profile_id_idx on public.announcement_reads (profile_id);

-- ---------------------------------------------------------------------------
-- Read helpers (security definer: they read incidents/students/guardianships/announcements
-- without RLS, which also avoids policy recursion).
-- ---------------------------------------------------------------------------

-- Caller is a parent of the learner and the incident is approved: exactly the rows the
-- parent_incidents view shows them, i.e. the update is on their child's updates page. (That view
-- does not filter on learner status, so neither does this: a parent who can still open a withdrawn
-- child's page and read an update must be able to record it, or it would stay "New" forever.)
create function public.parent_reads_incident(p_incident uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'parent' and exists (
    select 1
    from public.incidents i
    where i.id = p_incident
      and i.status = 'approved'
      and public.guards_student(i.student_id)
  )
$$;

-- Caller is a teacher or parent the announcement is meant for.
create function public.reads_announcement(p_announcement uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.announcements a
    where a.id = p_announcement
      and (public.parent_reads_announcement(a.school_id, a.audience, a.grade, a.class_id)
           or public.teacher_reads_announcement(a.school_id, a.audience, a.grade, a.class_id))
  )
$$;

-- Caller is an admin of the school the incident / announcement belongs to.
create function public.admin_of_incident(p_incident uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'admin' and exists (
    select 1 from public.incidents i
    where i.id = p_incident and i.school_id = public.auth_school()
  )
$$;

create function public.admin_of_announcement(p_announcement uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'admin' and exists (
    select 1 from public.announcements a
    where a.id = p_announcement and a.school_id = public.auth_school()
  )
$$;

revoke execute on function
  public.parent_reads_incident(uuid), public.reads_announcement(uuid),
  public.admin_of_incident(uuid), public.admin_of_announcement(uuid)
  from public, anon;
grant execute on function
  public.parent_reads_incident(uuid), public.reads_announcement(uuid),
  public.admin_of_incident(uuid), public.admin_of_announcement(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- RLS and grants: select + insert of the key columns only; no update/delete for clients.
-- ---------------------------------------------------------------------------
alter table public.incident_reads enable row level security;
alter table public.announcement_reads enable row level security;

revoke all on public.incident_reads, public.announcement_reads from anon, authenticated;
grant select on public.incident_reads, public.announcement_reads to authenticated;
grant insert (incident_id, parent_id) on public.incident_reads to authenticated;
grant insert (announcement_id, profile_id) on public.announcement_reads to authenticated;

create policy incident_reads_self_select on public.incident_reads
  for select to authenticated
  using (parent_id = auth.uid());

create policy incident_reads_admin_select on public.incident_reads
  for select to authenticated
  using (public.admin_of_incident(incident_id));

create policy incident_reads_super_admin_select on public.incident_reads
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy incident_reads_parent_insert on public.incident_reads
  for insert to authenticated
  with check (parent_id = auth.uid() and public.parent_reads_incident(incident_id));

create policy announcement_reads_self_select on public.announcement_reads
  for select to authenticated
  using (profile_id = auth.uid());

create policy announcement_reads_admin_select on public.announcement_reads
  for select to authenticated
  using (public.admin_of_announcement(announcement_id));

create policy announcement_reads_super_admin_select on public.announcement_reads
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy announcement_reads_reader_insert on public.announcement_reads
  for insert to authenticated
  with check (profile_id = auth.uid() and public.reads_announcement(announcement_id));

-- ---------------------------------------------------------------------------
-- mark_incidents_read / mark_announcements_read: record the caller's reads for the given ids,
-- silently skipping any the caller may not read. First read wins. Returns rows inserted.
-- ---------------------------------------------------------------------------
create function public.mark_incidents_read(p_incidents uuid[]) returns integer
language sql volatile security definer set search_path = '' as $$
  with inserted as (
    insert into public.incident_reads (incident_id, parent_id)
    select i.id, auth.uid()
    from public.incidents i
    where i.id = any (p_incidents)
      and public.parent_reads_incident(i.id)
    on conflict (incident_id, parent_id) do nothing
    returning 1
  )
  select count(*)::integer from inserted
$$;

create function public.mark_announcements_read(p_announcements uuid[]) returns integer
language sql volatile security definer set search_path = '' as $$
  with inserted as (
    insert into public.announcement_reads (announcement_id, profile_id)
    select a.id, auth.uid()
    from public.announcements a
    where a.id = any (p_announcements)
      and (public.parent_reads_announcement(a.school_id, a.audience, a.grade, a.class_id)
           or public.teacher_reads_announcement(a.school_id, a.audience, a.grade, a.class_id))
    on conflict (announcement_id, profile_id) do nothing
    returning 1
  )
  select count(*)::integer from inserted
$$;

-- ---------------------------------------------------------------------------
-- incident_read_summary: admins of the incident's school only (anyone else gets no rows).
-- One row per linked parent: active parents, plus any other parent who has read it.
-- read_at is null when not read yet. Read first (oldest first), then unread by name.
-- ---------------------------------------------------------------------------
create function public.incident_read_summary(p_incident uuid)
returns table (parent_id uuid, full_name text, read_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, r.read_at
  from public.incidents i
  join public.guardianships g on g.student_id = i.student_id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent'
  left join public.incident_reads r on r.incident_id = i.id and r.parent_id = p.id
  where i.id = p_incident
    and public.admin_of_incident(i.id)
    and (p.status = 'active' or r.read_at is not null)
  order by r.read_at asc nulls last, p.full_name
$$;

-- ---------------------------------------------------------------------------
-- announcement_seen_counts: for each given announcement of the caller's school (admins only),
-- how many parents have seen it. Announcements nobody has seen are returned with 0.
-- ---------------------------------------------------------------------------
create function public.announcement_seen_counts(p_announcements uuid[])
returns table (announcement_id uuid, parents integer)
language sql stable security definer set search_path = '' as $$
  select a.id,
         (select count(*)::integer
          from public.announcement_reads r
          join public.profiles p on p.id = r.profile_id and p.role = 'parent'
          where r.announcement_id = a.id)
  from public.announcements a
  where a.id = any (p_announcements)
    and public.auth_role() = 'admin'
    and a.school_id = public.auth_school()
$$;

revoke execute on function
  public.mark_incidents_read(uuid[]), public.mark_announcements_read(uuid[]),
  public.incident_read_summary(uuid), public.announcement_seen_counts(uuid[])
  from public, anon, service_role;
grant execute on function
  public.mark_incidents_read(uuid[]), public.mark_announcements_read(uuid[]),
  public.incident_read_summary(uuid), public.announcement_seen_counts(uuid[])
  to authenticated;
