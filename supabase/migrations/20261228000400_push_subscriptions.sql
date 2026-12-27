-- Phones and browsers where someone turned notifications on. Written and read only by the server
-- (service role), after it has checked who is signed in: no API role can see these addresses.
-- The endpoint must belong to a known push service, because the server sends requests to it.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  constraint push_subscriptions_endpoint check (
    pg_catalog.char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'
  ),
  constraint push_subscriptions_keys check (pg_catalog.char_length(p256dh) <= 200 and pg_catalog.char_length(auth) <= 100)
);
create index push_subscriptions_profile_idx on public.push_subscriptions (profile_id, created_at desc);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
