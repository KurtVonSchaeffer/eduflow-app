-- Staff notifications (school gaps spec §1).
-- Admins are emailed when a teacher submits an update for review; the reporting teacher is
-- emailed when an admin requests changes or approves it. Sent only to active accounts with a
-- confirmed email and profiles.email_alerts on (the same opt-out parents use).
-- staff_notifications logs every send. There is no unique constraint: each event notifies
-- once, and a resubmit is a new event.

create type public.staff_notification_kind as enum ('submitted', 'changes_requested', 'approved');

create table public.staff_notifications (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  incident_id uuid not null references public.incidents (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  kind public.staff_notification_kind not null,
  status public.notification_status not null default 'pending',
  error text,
  created_at timestamptz not null default now()
);
create index staff_notifications_school_id_idx on public.staff_notifications (school_id);
create index staff_notifications_incident_id_idx on public.staff_notifications (incident_id);
create index staff_notifications_recipient_id_idx on public.staff_notifications (recipient_id);

alter table public.staff_notifications enable row level security;

-- Admins read their own school's rows. Nobody else reads them.
create policy staff_notifications_admin_select on public.staff_notifications
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- API roles never write; the service role only records outcomes (status/error).
-- Rows are created only by record_staff_notifications().
revoke all on public.staff_notifications from anon, authenticated;
grant select on public.staff_notifications to authenticated;
revoke insert, delete, truncate, references, trigger on public.staff_notifications from service_role;
revoke update on public.staff_notifications from service_role;
grant update (status, error) on public.staff_notifications to service_role;

-- ---------------------------------------------------------------------------
-- staff_alert_candidates: service role only. The staff who may be emailed about an event:
--   'submitted'                    -> every admin of the incident's school
--   'changes_requested'/'approved' -> the teacher who reported it
-- with the facts needed to decide who is emailed (decided in
-- src/features/notifications/staff-recipients.ts). Reads auth.users for email confirmation.
-- ---------------------------------------------------------------------------
create function public.staff_alert_candidates(p_incident uuid, p_kind public.staff_notification_kind)
returns table (
  recipient_id uuid,
  email text,
  full_name text,
  email_alerts boolean,
  profile_status public.profile_status,
  email_confirmed boolean,
  incident_status public.incident_status,
  student_first_name text,
  teacher_name text,
  school_name text
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, p.full_name, p.email_alerts, p.status,
         u.email_confirmed_at is not null,
         i.status, s.first_name, r.full_name, sc.name
  from public.incidents i
  join public.students s on s.id = i.student_id
  join public.schools sc on sc.id = i.school_id
  join public.profiles r on r.id = i.reported_by
  join public.profiles p on p.school_id = i.school_id
   and ((p_kind = 'submitted' and p.role = 'admin')
     or (p_kind in ('changes_requested', 'approved') and p.id = i.reported_by and p.role = 'teacher'))
  left join auth.users u on u.id = p.id
  where i.id = p_incident
  order by p.id
$$;

-- ---------------------------------------------------------------------------
-- record_staff_notifications: service role only. Logs a pending row for each given
-- recipient who really is a candidate for this event, and returns the new rows' ids.
-- Nothing is recorded once the incident has moved on (e.g. approved before the
-- 'submitted' emails went out).
-- ---------------------------------------------------------------------------
create function public.record_staff_notifications(
  p_incident uuid,
  p_kind public.staff_notification_kind,
  p_recipients uuid[]
)
returns table (id uuid, recipient_id uuid)
language sql volatile security definer set search_path = '' as $$
  insert into public.staff_notifications (school_id, incident_id, recipient_id, kind)
  select i.school_id, i.id, c.recipient_id, p_kind
  from public.incidents i
  join public.staff_alert_candidates(p_incident, p_kind) c on true
  where i.id = p_incident
    and i.status = (case p_kind
                      when 'submitted' then 'submitted'
                      when 'changes_requested' then 'rejected'
                      else 'approved'
                    end)::public.incident_status
    and c.recipient_id = any (p_recipients)
  returning staff_notifications.id, staff_notifications.recipient_id
$$;

revoke execute on function
  public.staff_alert_candidates(uuid, public.staff_notification_kind),
  public.record_staff_notifications(uuid, public.staff_notification_kind, uuid[])
  from public, anon, authenticated;
grant execute on function
  public.staff_alert_candidates(uuid, public.staff_notification_kind),
  public.record_staff_notifications(uuid, public.staff_notification_kind, uuid[])
  to service_role;
