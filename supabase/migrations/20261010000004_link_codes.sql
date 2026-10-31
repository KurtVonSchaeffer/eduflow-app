-- Link codes, rate-limited redemption, parent incident view (spec §3).
--
-- Authorization (ruling R16): the SECURITY DEFINER functions below run as their owner,
-- which is_privileged_session() treats as privileged, so the Task 4 guard triggers do not
-- protect anything they do. Each function therefore authorizes its caller itself, and none
-- of them touches incidents or profiles.
--
-- Failure semantics: verify_link_code / redeem_link_code never raise on a bad, revoked or
-- rate-limited code. They record the failed attempt and return NULL; the Next.js caller
-- maps NULL to 'Invalid or expired link code.'. Raising would roll back the recorded
-- attempt together with the rest of the RPC transaction and the rate limit would never
-- accumulate. Only misconfiguration (missing pepper, missing ip_hash) raises.
--
-- Hashing: encode(extensions.digest(normalized_code || pepper, 'sha256'), 'hex'), with the
-- pepper read from the Vault secret `link_code_pepper`. This migration does not create the
-- secret (seed.sql does locally; the launch checklist does in prod).

-- ---------------------------------------------------------------------------
-- normalize_link_code: 'sja-7kq m2p' -> 'SJA7KQM2P'
-- ---------------------------------------------------------------------------
create function public.normalize_link_code(code text) returns text
language sql immutable strict parallel safe set search_path = '' as $$
  select pg_catalog.regexp_replace(pg_catalog.upper(code), '[^A-Z0-9]', '', 'g')
$$;

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable by any API role; used by the definer functions,
-- which run as the owner).
-- ---------------------------------------------------------------------------
create function public.link_code_hash(p_normalized text) returns text
language plpgsql stable set search_path = '' as $$
declare
  v_pepper text;
begin
  select ds.decrypted_secret into v_pepper
  from vault.decrypted_secrets ds
  where ds.name = 'link_code_pepper';
  if v_pepper is null or v_pepper = '' then
    raise exception 'link code pepper not configured';
  end if;
  return pg_catalog.encode(extensions.digest(p_normalized || v_pepper, 'sha256'), 'hex');
end $$;

-- Rate limit (spec §3): per ip_hash, at most 5 failed attempts in 15 minutes and at most
-- 20 in 60 minutes. Checked before any hash comparison; when exceeded, returns nulls
-- exactly like a miss. Attempts per ip_hash are serialized with an advisory lock so
-- concurrent requests cannot overshoot the limit.
create function public.link_code_match(p_code text, p_ip_hash text, out o_student uuid, out o_school uuid)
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

  select c.student_id, s.school_id into o_student, o_school
  from public.student_link_codes c
  join public.students s on s.id = c.student_id
  where c.code_hash = v_hash and c.revoked_at is null
  limit 1;
end $$;

-- Caller must be an active admin of the student's school (ruling R16).
create function public.assert_link_code_admin(p_student uuid) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  v_school uuid;
begin
  select s.school_id into v_school from public.students s where s.id = p_student;
  if v_school is null
     or public.auth_role() is distinct from 'admin'
     or public.auth_school() is distinct from v_school then
    raise exception 'not authorized to manage link codes for this student' using errcode = '42501';
  end if;
  return v_school;
end $$;

-- ---------------------------------------------------------------------------
-- generate_link_code: admin of the student's school only. Revokes the active code,
-- stores hash + last4, audits, returns the plaintext once as PREFIX-XXX-XXX.
-- ---------------------------------------------------------------------------
create function public.generate_link_code(p_student uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  c_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- 32 chars: byte % 32 is unbiased
  v_school uuid;
  v_prefix text;
  v_bytes bytea;
  v_body text;
  v_normalized text;
  v_hash text;
  v_tries int := 0;
begin
  v_school := public.assert_link_code_admin(p_student);

  -- serialize concurrent generation for the same student
  perform 1 from public.students s where s.id = p_student for update;
  select sc.link_code_prefix into v_prefix from public.schools sc where sc.id = v_school;

  loop
    v_bytes := extensions.gen_random_bytes(6);
    v_body := '';
    for i in 0..5 loop
      v_body := v_body || pg_catalog.substr(c_alphabet, (pg_catalog.get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    v_normalized := v_prefix || v_body;
    v_hash := public.link_code_hash(v_normalized);
    exit when not exists (
      select 1 from public.student_link_codes c where c.code_hash = v_hash and c.revoked_at is null
    );
    v_tries := v_tries + 1;
    if v_tries >= 10 then
      raise exception 'could not generate a unique link code';
    end if;
  end loop;

  update public.student_link_codes set revoked_at = now()
  where student_id = p_student and revoked_at is null;

  insert into public.student_link_codes (student_id, code_hash, code_last4, created_by)
  values (p_student, v_hash, pg_catalog.right(v_normalized, 4), auth.uid());

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'link_code.generated', 'student', p_student,
          pg_catalog.jsonb_build_object('code_last4', pg_catalog.right(v_normalized, 4)));

  return v_prefix || '-' || pg_catalog.substr(v_body, 1, 3) || '-' || pg_catalog.substr(v_body, 4, 3);
end $$;

-- ---------------------------------------------------------------------------
-- revoke_link_code: admin of the student's school only.
-- ---------------------------------------------------------------------------
create function public.revoke_link_code(p_student uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_count int;
begin
  v_school := public.assert_link_code_admin(p_student);

  update public.student_link_codes set revoked_at = now()
  where student_id = p_student and revoked_at is null;
  get diagnostics v_count = row_count;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'link_code.revoked', 'student', p_student,
          pg_catalog.jsonb_build_object('revoked_count', v_count));
end $$;

-- ---------------------------------------------------------------------------
-- verify_link_code: service role only. Returns the school of a valid active code,
-- else NULL. Every call is recorded in link_code_attempts.
-- ---------------------------------------------------------------------------
create function public.verify_link_code(p_code text, p_ip_hash text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_student uuid;
  v_school uuid;
begin
  select m.o_student, m.o_school into v_student, v_school
  from public.link_code_match(p_code, p_ip_hash) m;

  insert into public.link_code_attempts (ip_hash, succeeded) values (p_ip_hash, v_student is not null);
  return case when v_student is null then null else v_school end;
end $$;

-- ---------------------------------------------------------------------------
-- redeem_link_code: service role only. p_parent must be an active parent profile of
-- the student's school. Links the guardian idempotently and returns the student id,
-- else NULL. Every call is recorded in link_code_attempts.
-- ---------------------------------------------------------------------------
create function public.redeem_link_code(p_code text, p_parent uuid, p_ip_hash text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_student uuid;
  v_school uuid;
  v_ok boolean := false;
begin
  select m.o_student, m.o_school into v_student, v_school
  from public.link_code_match(p_code, p_ip_hash) m;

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

-- ---------------------------------------------------------------------------
-- Function privileges (Supabase default privileges grant execute to anon,
-- authenticated and service_role; revoke explicitly).
-- ---------------------------------------------------------------------------
revoke execute on function
  public.link_code_hash(text), public.link_code_match(text, text), public.assert_link_code_admin(uuid)
  from public, anon, authenticated, service_role;

revoke execute on function public.generate_link_code(uuid), public.revoke_link_code(uuid)
  from public, anon, service_role;
grant execute on function public.generate_link_code(uuid), public.revoke_link_code(uuid)
  to authenticated;

revoke execute on function public.verify_link_code(text, text), public.redeem_link_code(text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.verify_link_code(text, text), public.redeem_link_code(text, uuid, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- parent_incidents: owned by postgres (bypasses incidents RLS), security_barrier so the
-- caller's predicates cannot be pushed below the filter. Only approved incidents of
-- students the caller guards, and only while the caller is an active parent.
-- description and review_note are unreachable.
-- ---------------------------------------------------------------------------
create view public.parent_incidents
with (security_barrier = true, security_invoker = false) as
  select i.id, i.student_id, i.type, i.occurred_at, i.title, i.parent_summary, i.reviewed_at
  from public.incidents i
  where i.status = 'approved'
    and public.auth_role() = 'parent'
    and public.guards_student(i.student_id);

alter view public.parent_incidents owner to postgres;
revoke all on public.parent_incidents from public, anon, authenticated, service_role;
grant select on public.parent_incidents to authenticated;

-- ---------------------------------------------------------------------------
-- Carried from Task 4 review
-- ---------------------------------------------------------------------------
-- (1) audit_log is append-only for every API role, service role included.
revoke truncate on public.audit_log from service_role;

-- (2) incidents_guard: non-privileged INSERT also forces created_at := now().
--     Identical to 20261010000003 except for that one assignment.
create or replace function public.incidents_guard() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_student_school uuid;
  v_is_reporter boolean;
  v_is_admin boolean;
  v_core_changed boolean;
  v_summary_changed boolean;
  v_note_changed boolean;
begin
  if tg_op = 'INSERT' then
    if public.is_privileged_session() then
      -- keep supplied values (seed/fixtures), but stay school-consistent
      select s.school_id into v_student_school from public.students s where s.id = new.student_id;
      if v_student_school is distinct from new.school_id then
        raise exception 'incident school_id must match the student''s school';
      end if;
      return new;
    end if;

    -- Student lookup runs under the caller's RLS; if the student is not visible the
    -- supplied value is kept and the insert policy rejects the row.
    select s.school_id into v_student_school from public.students s where s.id = new.student_id;
    new.school_id := coalesce(v_student_school, new.school_id);
    new.status := 'draft';
    new.reported_by := v_uid;
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.review_note := null;
    new.created_at := now();
    return new;
  end if;

  -- UPDATE
  if public.is_privileged_session() then
    if new.school_id is distinct from old.school_id or new.student_id is distinct from old.student_id then
      select s.school_id into v_student_school from public.students s where s.id = new.student_id;
      if v_student_school is distinct from new.school_id then
        raise exception 'incident school_id must match the student''s school';
      end if;
    end if;
    return new;
  end if;

  if new.school_id is distinct from old.school_id then
    raise exception 'incidents.school_id is immutable';
  end if;
  if new.student_id is distinct from old.student_id then
    raise exception 'incidents.student_id is immutable';
  end if;
  if new.reported_by is distinct from old.reported_by then
    raise exception 'incidents.reported_by is immutable';
  end if;

  -- server-controlled columns: client-supplied values are ignored
  new.created_at := old.created_at;
  new.reviewed_by := old.reviewed_by;
  new.reviewed_at := old.reviewed_at;

  v_is_reporter := v_uid is not null and v_uid = old.reported_by;
  v_is_admin := public.auth_role() = 'admin' and public.auth_school() = old.school_id;
  v_core_changed := (new.type, new.severity, new.title, new.description, new.occurred_at)
    is distinct from (old.type, old.severity, old.title, old.description, old.occurred_at);
  v_summary_changed := new.parent_summary is distinct from old.parent_summary;
  v_note_changed := new.review_note is distinct from old.review_note;

  if new.status = old.status then
    if v_note_changed then
      raise exception 'incidents.review_note can only be set when rejecting';
    end if;
    if (v_core_changed or v_summary_changed)
       and not (v_is_reporter and old.status in ('draft', 'rejected')) then
      raise exception 'incident content is frozen in status %', old.status;
    end if;
    return new;
  end if;

  if old.status = 'draft' and new.status = 'submitted' and v_is_reporter then
    if v_note_changed then
      raise exception 'incidents.review_note can only be set when rejecting';
    end if;
  elsif old.status = 'rejected' and new.status = 'draft' and v_is_reporter then
    if v_note_changed then
      raise exception 'incidents.review_note can only be set when rejecting';
    end if;
  elsif old.status = 'submitted' and new.status = 'approved' and v_is_admin then
    if v_core_changed or v_note_changed then
      raise exception 'incident content is frozen in status %', old.status;
    end if;
    if btrim(coalesce(new.parent_summary, '')) = '' then
      raise exception 'parent_summary is required to approve an incident';
    end if;
    new.reviewed_by := v_uid;
    new.reviewed_at := now();
  elsif old.status = 'submitted' and new.status = 'rejected' and v_is_admin then
    if v_core_changed or v_summary_changed then
      raise exception 'incident content is frozen in status %', old.status;
    end if;
    if btrim(coalesce(new.review_note, '')) = '' then
      raise exception 'review_note is required to reject an incident';
    end if;
    new.reviewed_by := v_uid;
    new.reviewed_at := now();
  elsif old.status = 'approved' and new.status = 'withdrawn' and v_is_admin then
    if v_core_changed or v_summary_changed or v_note_changed then
      raise exception 'incident content is frozen in status %', old.status;
    end if;
  else
    raise exception 'invalid incident transition: % -> %', old.status, new.status;
  end if;

  return new;
end $$;

