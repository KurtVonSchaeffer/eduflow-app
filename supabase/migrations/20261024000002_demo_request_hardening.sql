-- Final-review hardening for demo requests.

-- I3: rate limit and insert in one locked step, so concurrent bursts cannot bypass the limits.
create function public.submit_demo_request(
  p_full_name text, p_role text, p_school_name text, p_email text, p_phone text,
  p_learner_band public.learner_band, p_message text, p_ip_hash text
) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  -- One global lock: demo requests are low volume, and serialising them makes the counts exact.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('demo_requests', 0));
  if (select count(*) from public.demo_requests d
      where d.ip_hash = p_ip_hash and d.created_at > now() - interval '60 minutes') >= 3
     or (select count(*) from public.demo_requests d where d.created_at > now() - interval '60 minutes') >= 50 then
    return 'rate_limited';
  end if;
  insert into public.demo_requests (full_name, role, school_name, email, phone, learner_band, message, consented_at, ip_hash)
  values (p_full_name, p_role, p_school_name, p_email, nullif(pg_catalog.btrim(p_phone), ''), p_learner_band,
          nullif(pg_catalog.btrim(p_message), ''), now(), p_ip_hash);
  return 'ok';
end $$;

revoke execute on function public.submit_demo_request(text, text, text, text, text, public.learner_band, text, text)
  from public, anon, authenticated;
grant execute on function public.submit_demo_request(text, text, text, text, text, public.learner_band, text, text)
  to service_role;

-- I4: retention. closed_at starts the 12-month clock; open requests expire after 24 months.
alter table public.demo_requests add column closed_at timestamptz;

create function public.demo_requests_track_closed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'closed' and old.status is distinct from 'closed' then
    new.closed_at := now();
  elsif new.status <> 'closed' then
    new.closed_at := null;
  end if;
  return new;
end $$;

create trigger demo_requests_track_closed
  before update of status on public.demo_requests
  for each row execute function public.demo_requests_track_closed();

create function public.purge_demo_requests() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from public.demo_requests
  where (status = 'closed' and closed_at < now() - interval '12 months')
     or (status <> 'closed' and created_at < now() - interval '24 months');
  get diagnostics v_deleted = row_count;
  return v_deleted;
end $$;

revoke execute on function public.purge_demo_requests() from public, anon, authenticated, service_role;

create extension if not exists pg_cron;
select cron.schedule('purge-demo-requests', '0 3 1 * *', 'select public.purge_demo_requests()');
