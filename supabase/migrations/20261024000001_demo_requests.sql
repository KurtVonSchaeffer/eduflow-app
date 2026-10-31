-- Demo requests from the public product site (spec §3.1).
-- Inserted only by server code (service role) after validation; only the platform
-- super-admin may read them or change their status/note.

create type public.learner_band as enum ('under_200', '200_500', '500_1000', 'over_1000');
create type public.demo_request_status as enum ('new', 'contacted', 'closed');

create table public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role text not null,
  school_name text not null,
  email text not null,
  phone text,
  learner_band public.learner_band not null,
  message text,
  consented_at timestamptz not null,
  status public.demo_request_status not null default 'new',
  internal_note text,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index demo_requests_created_at_idx on public.demo_requests (created_at);
create index demo_requests_ip_recent_idx on public.demo_requests (ip_hash, created_at);

create trigger demo_requests_set_updated_at
  before update on public.demo_requests
  for each row execute function public.set_updated_at();

alter table public.demo_requests enable row level security;

revoke all on public.demo_requests from anon, authenticated;
grant select on public.demo_requests to authenticated;
grant update (status, internal_note) on public.demo_requests to authenticated;

create policy demo_requests_super_admin_select on public.demo_requests
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy demo_requests_super_admin_update on public.demo_requests
  for update to authenticated
  using (public.auth_role() = 'super_admin')
  with check (public.auth_role() = 'super_admin');
