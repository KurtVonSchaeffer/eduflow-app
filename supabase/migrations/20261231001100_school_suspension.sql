-- Suspending a school: from schools.read_only_from on, its people can still sign in, read and export, but
-- not add or change anything. A date still to come is a warning; null is an active school. Super-admins only.
alter table public.schools add column read_only_from date;

-- As before, plus: a school's own admins can't lift its suspension.
create or replace function public.schools_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_privileged_session() or public.auth_role() = 'super_admin' then
    return new;
  end if;
  if (new.id, new.name, new.slug, new.link_code_prefix, new.created_at, new.read_only_from)
     is distinct from (old.id, old.name, old.slug, old.link_code_prefix, old.created_at, old.read_only_from) then
    raise exception 'only school settings can be changed by a school admin';
  end if;
  return new;
end $$;

create function public.schools_suspension_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (new.id, auth.uid(), 'school.read_only_from_changed', 'school', new.id,
          pg_catalog.jsonb_build_object('from', old.read_only_from, 'to', new.read_only_from));
  return null;
end $$;

create trigger schools_suspension_audit
  after update on public.schools
  for each row when (old.read_only_from is distinct from new.read_only_from)
  execute function public.schools_suspension_audit();

-- Refuses the statement when the signed-in person's school is view-only. A trigger rather than policies,
-- because many saves run in security definer functions, which skip policies. The service role and
-- super-admins belong to no school and pass: server actions using the service key check for themselves.
create function public.school_writable() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Set only while approve_learner_deletion runs: a family's right to deletion outlasts a suspension.
  if pg_catalog.current_setting('application_name') = 'learner_deletion' then
    return null;
  end if;
  -- An upload that never became an attachment may still be cleaned up.
  if tg_table_schema = 'storage' and tg_op = 'DELETE' then
    if not exists (select 1 from public.attachments a where a.path = old.name) then
      return null;
    end if;
  end if;
  if exists (
    select 1 from public.profiles p join public.schools s on s.id = p.school_id
    where p.id = auth.uid() and s.read_only_from <= (pg_catalog.now() at time zone 'Africa/Johannesburg')::date
  ) then
    raise exception 'Your school is view-only at the moment, so nothing can be added or changed.';
  end if;
  return null;
end $$;

-- A built-in setting, because only a superuser may attach a custom one to a function.
alter function public.approve_learner_deletion(uuid) set application_name = 'learner_deletion';

revoke execute on function public.schools_suspension_audit(), public.school_writable()
  from public, anon, authenticated, service_role;

-- Every table except the ones that must keep working. A new table needs this trigger too (tested).
do $$
declare
  v_table text;
begin
  for v_table in
    select t.tablename from pg_catalog.pg_tables t
    where t.schemaname = 'public' and t.tablename not in (
      'profiles', 'guardianships',                 -- closing an account (below: not reopening one), removing a guardian, accepting the privacy policy
      'student_contacts', 'student_medical',       -- parents keep emergency details up to date
      'deletion_requests',                         -- asking for and deciding a learner's deletion
      'incident_reads', 'announcement_reads',      -- written by reading
      'messages', 'student_link_codes',            -- below: reading messages and revoking codes still work
      'audit_log', 'auth_attempts', 'link_code_attempts', 'demo_requests', 'push_subscriptions',
      'announcement_emails', 'incident_notifications', 'staff_notifications'
    )
  loop
    execute pg_catalog.format(
      'create trigger school_writable before insert or update or delete on public.%I for each statement execute function public.school_writable()', v_table);
  end loop;
end $$;
create trigger school_writable before insert on public.messages
  for each statement execute function public.school_writable();
create trigger school_writable before insert on public.student_link_codes
  for each statement execute function public.school_writable();
create trigger school_writable after update on public.profiles
  for each row when (old.status is distinct from new.status and new.status = 'active') execute function public.school_writable();
create trigger school_writable before insert or update on storage.objects
  for each statement execute function public.school_writable();
-- After, because a row trigger that returns null beforehand would skip the delete without an error.
create trigger school_writable_delete after delete on storage.objects
  for each row execute function public.school_writable();
