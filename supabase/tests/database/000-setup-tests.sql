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

-- Existing pgTAP fixtures insert learners without a consent row, then read incidents
-- and care data as teachers/parents. Auto-grant consent on fixture inserts so those
-- suites keep covering RLS. POPIA tests drop this trigger and assert the real gate.
create or replace function tests.autogrant_consent() returns trigger
language plpgsql as $$
declare v_actor uuid;
begin
  select p.id into v_actor from public.profiles p
  where p.school_id = new.school_id
  order by case p.role when 'admin' then 0 when 'teacher' then 1 else 2 end
  limit 1;
  if v_actor is null then
    return new;
  end if;
  insert into public.learner_consents (school_id, student_id, recorded_by, notice_version)
  select new.school_id, new.id, v_actor, public.current_privacy_notice_version()
  where not exists (
    select 1 from public.learner_consents c where c.student_id = new.id and c.withdrawn_at is null
  );
  return new;
end $$;

drop trigger if exists tests_autogrant_consent on public.students;
create trigger tests_autogrant_consent
  after insert on public.students
  for each row execute function tests.autogrant_consent();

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

grant usage on schema tests to public;
grant execute on all functions in schema tests to public;

select ok(true, 'test helpers installed');
select * from finish();
