-- Parent email alerts (features spec §2).
-- When an admin approves an incident, each linked parent may get a "new update" email.
-- Sent only when the school has alerts on, the parent has alerts on, and the parent's
-- account is active with a confirmed email. incident_notifications records each send so
-- a parent is never emailed twice about the same incident.

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
alter table public.schools add column parent_email_alerts boolean not null default true;
alter table public.profiles add column email_alerts boolean not null default true;

-- profiles: API roles could change only full_name/status; account holders may now also
-- switch their own alerts (profiles_guard below stops anyone else changing them).
grant update (email_alerts) on public.profiles to authenticated;

-- Replaces 20261010000003's profiles_guard, adding the email_alerts rule.
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_privileged_session() then
    return new;
  end if;

  if (new.role, new.school_id, new.email) is distinct from (old.role, old.school_id, old.email) then
    raise exception 'profile role, school_id and email can only be changed by the service role';
  end if;
  if old.role = 'super_admin' and public.auth_role() = 'admin' then
    raise exception 'an admin cannot change a super_admin profile';
  end if;
  if new.status is distinct from old.status
     and not (public.auth_role() = 'admin' and public.auth_school() = old.school_id) then
    raise exception 'profile status can only be changed by an admin of the same school';
  end if;
  if new.email_alerts is distinct from old.email_alerts and old.id is distinct from auth.uid() then
    raise exception 'email alerts can only be changed by the account holder';
  end if;
  return new;
end $$;

-- schools: an admin may update their own school, but only its settings columns
-- (schools_guard). Super-admins keep full access via schools_super_admin_all.
create policy schools_admin_update on public.schools
  for update to authenticated
  using (public.auth_role() = 'admin' and id = public.auth_school())
  with check (public.auth_role() = 'admin' and id = public.auth_school());

-- SECURITY INVOKER so is_privileged_session() sees the caller's role.
create function public.schools_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_privileged_session() or public.auth_role() = 'super_admin' then
    return new;
  end if;
  if (new.id, new.name, new.slug, new.link_code_prefix, new.created_at)
     is distinct from (old.id, old.name, old.slug, old.link_code_prefix, old.created_at) then
    raise exception 'only school settings can be changed by a school admin';
  end if;
  return new;
end $$;

create trigger schools_guard
  before update on public.schools
  for each row execute function public.schools_guard();

create function public.schools_settings_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (new.id, auth.uid(), 'school.parent_email_alerts_changed', 'school', new.id,
          pg_catalog.jsonb_build_object('from', old.parent_email_alerts, 'to', new.parent_email_alerts));
  return null;
end $$;

create trigger schools_settings_audit
  after update on public.schools
  for each row when (old.parent_email_alerts is distinct from new.parent_email_alerts)
  execute function public.schools_settings_audit();

revoke execute on function public.schools_guard(), public.schools_settings_audit()
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- incident_notifications: one row per (incident, guardian) ever emailed.
-- ---------------------------------------------------------------------------
create type public.notification_status as enum ('pending', 'sent', 'failed');

create table public.incident_notifications (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  incident_id uuid not null references public.incidents (id) on delete cascade,
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  status public.notification_status not null default 'pending',
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  constraint incident_notifications_incident_guardian_key unique (incident_id, guardian_id)
);
create index incident_notifications_guardian_id_idx on public.incident_notifications (guardian_id);
create index incident_notifications_school_id_idx on public.incident_notifications (school_id);

alter table public.incident_notifications enable row level security;

-- Admins read their own school's rows ("Parents emailed: N"). Nobody else reads them.
create policy incident_notifications_admin_select on public.incident_notifications
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- API roles never write; the service role only records outcomes (status/error/sent_at).
-- Rows are created only by claim_incident_notifications().
revoke all on public.incident_notifications from anon, authenticated;
grant select on public.incident_notifications to authenticated;
revoke insert, delete, truncate, references, trigger on public.incident_notifications from service_role;
revoke update on public.incident_notifications from service_role;
grant update (status, error, sent_at) on public.incident_notifications to service_role;

-- ---------------------------------------------------------------------------
-- incident_alert_candidates: service role only. Every guardian of the incident's
-- learner, with the facts needed to decide who is emailed (decided in
-- src/features/notifications/recipients.ts). Reads auth.users for email confirmation.
-- ---------------------------------------------------------------------------
create function public.incident_alert_candidates(p_incident uuid)
returns table (
  guardian_id uuid,
  email text,
  email_alerts boolean,
  profile_status public.profile_status,
  email_confirmed boolean,
  already_notified boolean,
  student_id uuid,
  student_first_name text,
  school_name text,
  school_alerts boolean,
  incident_status public.incident_status
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, p.email_alerts, p.status,
         u.email_confirmed_at is not null,
         exists (select 1 from public.incident_notifications n
                 where n.incident_id = i.id and n.guardian_id = p.id),
         s.id, s.first_name, sc.name, sc.parent_email_alerts, i.status
  from public.incidents i
  join public.students s on s.id = i.student_id
  join public.schools sc on sc.id = i.school_id
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent'
  left join auth.users u on u.id = p.id
  where i.id = p_incident
  order by p.id
$$;

-- ---------------------------------------------------------------------------
-- claim_incident_notifications: service role only. Records a pending row for each
-- given guardian of an approved incident and returns the guardians actually claimed.
-- The unique (incident_id, guardian_id) makes a second claim (re-approval, double
-- submit, retry) return nothing, so nobody is emailed twice.
-- ---------------------------------------------------------------------------
create function public.claim_incident_notifications(p_incident uuid, p_guardians uuid[])
returns setof uuid
language sql volatile security definer set search_path = '' as $$
  insert into public.incident_notifications (school_id, incident_id, guardian_id)
  select i.school_id, i.id, g.parent_id
  from public.incidents i
  join public.guardianships g on g.student_id = i.student_id
  where i.id = p_incident
    and i.status = 'approved'
    and g.parent_id = any (p_guardians)
  on conflict (incident_id, guardian_id) do nothing
  returning guardian_id
$$;

revoke execute on function
  public.incident_alert_candidates(uuid), public.claim_incident_notifications(uuid, uuid[])
  from public, anon, authenticated;
grant execute on function
  public.incident_alert_candidates(uuid), public.claim_incident_notifications(uuid, uuid[])
  to service_role;
