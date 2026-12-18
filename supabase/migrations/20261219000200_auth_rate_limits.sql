-- Throttle sign-in and password-reset requests per client and per account. Supabase Auth only
-- sees this app's server address, so its own per-IP limits cannot tell visitors apart.
-- Buckets hold peppered hashes ('sign_in:ip:<hash>'), never raw IPs or emails.
create table public.auth_attempts (
  id bigserial primary key,
  bucket text not null,
  attempted_at timestamptz not null default now()
);
create index auth_attempts_bucket_idx on public.auth_attempts (bucket, attempted_at);

alter table public.auth_attempts enable row level security;
revoke all on public.auth_attempts from anon, authenticated;
revoke all on sequence public.auth_attempts_id_seq from anon, authenticated;

create function public.attempts_exceeded(p_bucket text, p_max integer, p_window_seconds integer) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= p_max
  from public.auth_attempts a
  where a.bucket = p_bucket
    and a.attempted_at > now() - pg_catalog.make_interval(secs => p_window_seconds)
$$;

create function public.record_attempts(p_buckets text[]) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.auth_attempts (bucket) select b from pg_catalog.unnest(p_buckets) as b
$$;

-- Limits look back at most an hour; keep a day.
create function public.purge_auth_attempts() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from public.auth_attempts where attempted_at < now() - interval '1 day';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end $$;

revoke execute on function public.attempts_exceeded(text, integer, integer), public.record_attempts(text[])
  from public, anon, authenticated;
grant execute on function public.attempts_exceeded(text, integer, integer), public.record_attempts(text[])
  to service_role;
revoke execute on function public.purge_auth_attempts() from public, anon, authenticated, service_role;

select cron.schedule('purge-auth-attempts', '15 2 * * *', 'select public.purge_auth_attempts()');
