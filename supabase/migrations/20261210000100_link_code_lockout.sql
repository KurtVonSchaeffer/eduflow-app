-- One client could lock every parent out of link codes: attempts already blocked by the rate
-- limit were still recorded as failures, so a single IP could trip the global breaker (200
-- failures/hour) and keep it tripped.
--   * Blocked attempts are no longer recorded.
--   * Past 200 failures/hour only clients with a failure in that hour are blocked, so a parent's
--     first try still works. Past 1000 everyone is blocked, which bounds brute force from many IPs.

drop function public.link_code_match(text, text);

create function public.link_code_match(
  p_code text, p_ip_hash text, out o_student uuid, out o_school uuid, out o_blocked boolean
)
language plpgsql volatile set search_path = '' as $$
declare
  v_hash text;
  v_failed_15 int;
  v_failed_60 int;
  v_failed_all int;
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

  select count(*) into v_failed_all
  from public.link_code_attempts a
  where not a.succeeded and a.attempted_at > now() - interval '60 minutes';

  o_blocked := v_failed_15 >= 5 or v_failed_60 >= 20
    or (v_failed_all >= 200 and v_failed_60 > 0)
    or v_failed_all >= 1000;
  if o_blocked then
    return;
  end if;

  select c.student_id, s.school_id into o_student, o_school
  from public.student_link_codes c
  join public.students s on s.id = c.student_id
  where c.code_hash = v_hash and c.revoked_at is null
  limit 1;
end $$;

revoke execute on function public.link_code_match(text, text) from public, anon, authenticated, service_role;

create or replace function public.verify_link_code(p_code text, p_ip_hash text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_student uuid;
  v_school uuid;
  v_blocked boolean;
begin
  select m.o_student, m.o_school, m.o_blocked into v_student, v_school, v_blocked
  from public.link_code_match(p_code, p_ip_hash) m;
  if v_blocked then
    return null;
  end if;

  insert into public.link_code_attempts (ip_hash, succeeded) values (p_ip_hash, v_student is not null);
  return case when v_student is null then null else v_school end;
end $$;

create or replace function public.redeem_link_code(p_code text, p_parent uuid, p_ip_hash text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_student uuid;
  v_school uuid;
  v_blocked boolean;
  v_ok boolean := false;
begin
  select m.o_student, m.o_school, m.o_blocked into v_student, v_school, v_blocked
  from public.link_code_match(p_code, p_ip_hash) m;
  if v_blocked then
    return null;
  end if;

  if v_student is not null then
    v_ok := exists (
      select 1 from public.profiles p
      where p.id = p_parent and p.role = 'parent' and p.status = 'active' and p.school_id = v_school
    );
  end if;

  insert into public.link_code_attempts (ip_hash, succeeded) values (p_ip_hash, v_ok);
  if not v_ok then
    return null;
  end if;

  insert into public.guardianships (parent_id, student_id)
  values (p_parent, v_student)
  on conflict do nothing;
  return v_student;
end $$;
