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

-- Checks every bucket and records the attempt in one step, so simultaneous requests cannot all pass
-- the check before any of them is counted. Returns the new row ids, or null when a bucket is full.
create function public.claim_attempt(p_buckets text[], p_max integer[], p_window_seconds integer) returns bigint[]
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ids bigint[];
begin
  -- Same lock order for every caller, so two claims cannot deadlock.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(o.bucket, 0))
  from (select b as bucket from pg_catalog.unnest(p_buckets) as b order by b) o;

  if exists (
    select 1 from unnest(p_buckets, p_max) as l(bucket, max_attempts)
    where (
      select count(*) from public.auth_attempts a
      where a.bucket = l.bucket
        and a.attempted_at > now() - pg_catalog.make_interval(secs => p_window_seconds)
    ) >= l.max_attempts
  ) then
    return null;
  end if;

  with claimed as (
    insert into public.auth_attempts (bucket) select b from pg_catalog.unnest(p_buckets) as b returning id
  )
  select pg_catalog.array_agg(id) into v_ids from claimed;
  return v_ids;
end $$;

-- Gives a claim back when the attempt should not count, e.g. a successful sign-in.
create function public.release_attempt(p_ids bigint[]) returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.auth_attempts where id = any (p_ids)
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

revoke execute on function public.claim_attempt(text[], integer[], integer), public.release_attempt(bigint[])
  from public, anon, authenticated;
grant execute on function public.claim_attempt(text[], integer[], integer), public.release_attempt(bigint[])
  to service_role;
revoke execute on function public.purge_auth_attempts() from public, anon, authenticated, service_role;

select cron.schedule('purge-auth-attempts', '15 2 * * *', 'select public.purge_auth_attempts()');
