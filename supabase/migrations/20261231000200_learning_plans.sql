-- Learning plans: files teachers keep for themselves or share with the school's other teachers.
--   storage bucket `learning-plans` (private): {school_id}/{owner id}/{uuid}-{safe name}
--   public.learning_plans                      one row per stored file
-- Access:
--   private plan  its owner only
--   shared plan   every teacher and admin of the school; never parents
--   remove        the owner, or an admin when it is shared
-- As for attachments, the server checks a file's bytes before it adds the row, and an uploader can
-- read and remove their own object until then.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('learning-plans', 'learning-plans', false, 5242880,
        array['application/pdf',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create table public.learning_plans (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  owner_id uuid references public.profiles (id) on delete set null,
  title text not null,
  subject text not null,
  grade smallint not null,
  year smallint not null,
  term smallint,
  shared boolean not null default false,
  path text not null,
  file_name text not null,
  size_bytes integer not null,
  mime_type text not null,
  created_at timestamptz not null default now(),
  search_text text generated always as (lower(title || ' ' || subject || ' ' || file_name)) stored,
  constraint learning_plans_path_key unique (path),
  constraint learning_plans_title_length check (pg_catalog.char_length(pg_catalog.btrim(title)) between 1 and 120),
  constraint learning_plans_subject_length check (pg_catalog.char_length(pg_catalog.btrim(subject)) between 1 and 60),
  constraint learning_plans_grade check (grade between 0 and 12),
  constraint learning_plans_year check (year between 2000 and 2100),
  constraint learning_plans_term check (term between 1 and 4),
  constraint learning_plans_file_name_length check (pg_catalog.char_length(pg_catalog.btrim(file_name)) between 1 and 120),
  constraint learning_plans_size check (size_bytes between 1 and 5242880),
  constraint learning_plans_mime_type check (mime_type in (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))
);
create index learning_plans_school_idx on public.learning_plans (school_id, created_at desc);
create index learning_plans_owner_idx on public.learning_plans (owner_id);

-- The caller's own folder: {their school}/{their id}/. Nobody else can put a file there.
create function public.in_own_plan_folder(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    public.auth_role() in ('teacher', 'admin')
    and p_path ~ ('^' || public.auth_school()::text || '/' || auth.uid()::text
                  || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,100}$'),
    false)
$$;

create function public.plan_path_registered(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.learning_plans p where p.path = p_path)
$$;

revoke execute on function public.in_own_plan_folder(text), public.plan_path_registered(text) from public, anon;
grant execute on function public.in_own_plan_folder(text), public.plan_path_registered(text) to authenticated;

alter table public.learning_plans enable row level security;
revoke all on public.learning_plans from anon, authenticated;
grant select, delete on public.learning_plans to authenticated;
grant insert (school_id, owner_id, title, subject, grade, year, term, shared, path, file_name, size_bytes, mime_type)
  on public.learning_plans to authenticated;
grant update (shared) on public.learning_plans to authenticated;

create policy learning_plans_select on public.learning_plans
  for select to authenticated
  using (
    public.auth_role() in ('teacher', 'admin') and school_id = public.auth_school()
    and (shared or owner_id = auth.uid())
  );

create policy learning_plans_insert on public.learning_plans
  for insert to authenticated
  with check (school_id = public.auth_school() and owner_id = auth.uid() and public.in_own_plan_folder(path));

create policy learning_plans_owner_update on public.learning_plans
  for update to authenticated
  using (public.auth_role() in ('teacher', 'admin') and school_id = public.auth_school() and owner_id = auth.uid())
  with check (school_id = public.auth_school() and owner_id = auth.uid());

create policy learning_plans_delete on public.learning_plans
  for delete to authenticated
  using (
    public.auth_role() in ('teacher', 'admin') and school_id = public.auth_school()
    and (owner_id = auth.uid() or (shared and public.auth_role() = 'admin'))
  );

-- storage.objects: the same rules, read from the row. No update policy: no overwrites or moves.
create policy learning_plans_objects_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'learning-plans'
    and (storage.foldername(name))[1] = public.auth_school()::text
    and (
      -- learning_plans RLS applies inside this subquery
      exists (select 1 from public.learning_plans p where p.path = objects.name)
      or (public.in_own_plan_folder(name) and not public.plan_path_registered(name))
    )
  );

create policy learning_plans_objects_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'learning-plans' and public.in_own_plan_folder(name));

create policy learning_plans_objects_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'learning-plans'
    and (
      public.in_own_plan_folder(name)
      or (
        public.auth_role() = 'admin'
        and exists (select 1 from public.learning_plans p where p.path = objects.name and p.shared)
      )
    )
  );
