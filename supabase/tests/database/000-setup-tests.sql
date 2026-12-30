-- Test helpers. No begin/rollback: helpers persist in the local DB only.
create extension if not exists pgtap with schema extensions;
create schema if not exists tests;

select plan(1);

create or replace function tests.create_school(name text, prefix text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  insert into public.schools (name, slug, link_code_prefix)
  values (name, lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8), prefix)
  returning id into v_id;
  return v_id;
end $$;

create or replace function tests.create_user(
  p_role public.user_role,
  p_school uuid,
  p_status public.profile_status default 'active'
) returns uuid language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
  v_email text := p_role::text || '-' || substr(v_id::text, 1, 8) || '@test.local';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, created_at, updated_at,
    raw_app_meta_data, raw_user_meta_data
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt('password123', extensions.gen_salt('bf')),
    now(), now(), now(), '{}'::jsonb, '{}'::jsonb
  );
  insert into public.profiles (id, school_id, role, full_name, email, status)
  values (v_id, p_school, p_role, 'Test ' || p_role::text, v_email, p_status);
  return v_id;
end $$;

-- Signed in with a second factor (aal2) unless told otherwise; admins have no rights at aal1.
drop function if exists tests.authenticate_as(uuid);
create or replace function tests.authenticate_as(p_user_id uuid, p_aal text default 'aal2')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
  set local role authenticated;
end $$;

create or replace function tests.authenticate_as_service_role()
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  set local role service_role;
end $$;

create or replace function tests.clear_authentication()
returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Fixtures do not auto-grant consent. New schools start inside the 30-day grace, so
-- existing RLS suites still see learner rows. POPIA tests end the grace and cover
-- both consented and unconsented learners.
create or replace function tests.grant_consent(p_student uuid, p_actor uuid) returns void
language plpgsql as $$
begin
  insert into public.learner_consents (school_id, student_id, recorded_by, notice_version)
  select s.school_id, s.id, p_actor, public.current_privacy_notice_version()
  from public.students s where s.id = p_student
    and not exists (
      select 1 from public.learner_consents c where c.student_id = s.id and c.withdrawn_at is null
    );
end $$;

create or replace function tests.end_consent_grace(p_school uuid) returns void
language sql as $$
  update public.schools
     set consent_grace_ends_on = (now() at time zone 'Africa/Johannesburg')::date - 1
   where id = p_school;
$$;

grant usage on schema tests to public;
grant execute on all functions in schema tests to public;

select ok(true, 'test helpers installed');
select * from finish();
