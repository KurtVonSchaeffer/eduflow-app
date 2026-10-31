-- Final-review hardening.

-- C1: one account per email address, regardless of case.
update public.profiles set email = lower(email) where email <> lower(email);
create unique index profiles_email_lower_key on public.profiles (lower(email));

-- I5: global failure circuit breaker for link codes (in addition to per-IP limits).
create or replace function public.link_code_match(p_code text, p_ip_hash text, out o_student uuid, out o_school uuid)
language plpgsql volatile set search_path = '' as $$
declare
  v_hash text;
  v_failed_15 int;
  v_failed_60 int;
begin
  if p_ip_hash is null or pg_catalog.btrim(p_ip_hash) = '' then
    raise exception 'ip_hash is required' using errcode = '22004';
  end if;
  -- fails loudly when the pepper is missing, even for a rate-limited client
  v_hash := public.link_code_hash(coalesce(public.normalize_link_code(p_code), ''));

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('link_code_attempts:' || p_ip_hash, 0));

  select count(*) filter (where a.attempted_at > now() - interval '15 minutes'),
         count(*)
    into v_failed_15, v_failed_60
  from public.link_code_attempts a
  where a.ip_hash = p_ip_hash
    and not a.succeeded
    and a.attempted_at > now() - interval '60 minutes';
  if v_failed_15 >= 5 or v_failed_60 >= 20 then
    return;
  end if;

  -- Global circuit breaker: rotating IPs (e.g. an IPv6 range) cannot brute-force codes.
  if (select count(*) from public.link_code_attempts a
      where not a.succeeded and a.attempted_at > now() - interval '60 minutes') >= 200 then
    return;
  end if;

  select c.student_id, s.school_id into o_student, o_school
  from public.student_link_codes c
  join public.students s on s.id = c.student_id
  where c.code_hash = v_hash and c.revoked_at is null
  limit 1;
end $$;
create index if not exists link_code_attempts_failed_recent_idx
  on public.link_code_attempts (attempted_at) where not succeeded;
