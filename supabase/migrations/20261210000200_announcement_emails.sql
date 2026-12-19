-- Announcement emails: one row per parent, so a send can be paced, resumed and reported
-- without emailing anyone twice. Written only by the service role.
--   pending, claimed_at null      waiting
--   pending, claimed_at not null  being sent (or interrupted while being sent)
--   sent / failed                 outcome
create table public.announcement_emails (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  status public.notification_status not null default 'pending',
  error text,
  queued_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  primary key (announcement_id, guardian_id)
);
create index announcement_emails_guardian_id_idx on public.announcement_emails (guardian_id);

alter table public.announcement_emails enable row level security;
revoke all on public.announcement_emails from anon, authenticated, service_role;
grant select, update on public.announcement_emails to service_role;

-- Parents to email: school and own alerts on, active account, confirmed email.
create function public.announcement_email_eligible(p_announcement uuid)
returns table (guardian_id uuid, email text)
language sql stable security definer set search_path = '' as $$
  select c.guardian_id, pg_catalog.btrim(c.email)
  from public.announcement_email_candidates(p_announcement) c
  where c.school_alerts and c.email_alerts and c.profile_status = 'active'
    and c.email_confirmed and pg_catalog.btrim(c.email) <> ''
$$;

create function public.queue_announcement_emails(p_announcement uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.announcement_emails (announcement_id, guardian_id)
  select p_announcement, e.guardian_id from public.announcement_email_eligible(p_announcement) e
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Takes up to p_limit waiting parents. Eligibility is checked again, so a parent who has since
-- opted out or been unlinked is dropped instead of emailed.
create function public.claim_announcement_emails(p_announcement uuid, p_limit integer)
returns table (guardian_id uuid, email text)
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.announcement_emails q
  where q.announcement_id = p_announcement and q.status = 'pending' and q.claimed_at is null
    and not exists (
      select 1 from public.announcement_email_eligible(p_announcement) e where e.guardian_id = q.guardian_id
    );

  return query
  with picked as (
    select q.guardian_id as id from public.announcement_emails q
    where q.announcement_id = p_announcement and q.status = 'pending' and q.claimed_at is null
    order by q.guardian_id
    limit p_limit
    for update skip locked
  ), claimed as (
    update public.announcement_emails q set claimed_at = now()
    from picked
    where q.announcement_id = p_announcement and q.guardian_id = picked.id
    returning q.guardian_id as id
  )
  select e.guardian_id, e.email
  from claimed
  join public.announcement_email_eligible(p_announcement) e on e.guardian_id = claimed.id;
end $$;

-- A send runs for at most 5 minutes (maxDuration on the announcements page), so anything still
-- pending 6 minutes after it was queued was interrupted.
create function public.announcement_emails_sending(p_announcement uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.announcement_emails q
    where q.announcement_id = p_announcement and q.status = 'pending'
      and q.queued_at > now() - interval '6 minutes'
  )
$$;

-- Puts every unsent email back in the queue, unless a send may still be running.
create function public.retry_announcement_emails(p_announcement uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count integer;
begin
  perform 1 from public.announcements a where a.id = p_announcement for update; -- one retry at a time
  if public.announcement_emails_sending(p_announcement) then
    return 0;
  end if;
  update public.announcement_emails
  set status = 'pending', error = null, claimed_at = null, queued_at = now()
  where announcement_id = p_announcement and status <> 'sent';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Progress for the caller's own school's announcements (admins only). No row when none were emailed.
create function public.announcement_email_summary(p_announcements uuid[])
returns table (announcement_id uuid, total integer, sent integer, sending boolean)
language sql stable security definer set search_path = '' as $$
  select a.id, count(*)::integer, (count(*) filter (where q.status = 'sent'))::integer,
         public.announcement_emails_sending(a.id)
  from public.announcements a
  join public.announcement_emails q on q.announcement_id = a.id
  where a.id = any (p_announcements)
    and public.auth_role() = 'admin'
    and a.school_id = public.auth_school()
  group by a.id
$$;

revoke execute on function
  public.announcement_email_eligible(uuid), public.announcement_emails_sending(uuid),
  public.queue_announcement_emails(uuid), public.claim_announcement_emails(uuid, integer),
  public.retry_announcement_emails(uuid), public.announcement_email_summary(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function
  public.queue_announcement_emails(uuid), public.claim_announcement_emails(uuid, integer),
  public.retry_announcement_emails(uuid)
  to service_role;
grant execute on function public.announcement_email_summary(uuid[]) to authenticated;
