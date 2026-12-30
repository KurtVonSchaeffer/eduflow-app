-- Re-review: atomic parent signup (redeem + consent), school-calendar grace dates.

-- School dates follow Africa/Johannesburg, matching attendance and the admin UI.
create or replace function public.schools_start_consent_grace() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.consent_grace_ends_on is null then
    new.consent_grace_ends_on := ((pg_catalog.now() at time zone 'Africa/Johannesburg')::date + 30);
  end if;
  return new;
end $$;

create or replace function public.learner_processing_allowed(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.learner_has_consent(p_student)
      or exists (
        select 1
        from public.students s
        join public.schools sc on sc.id = s.school_id
        where s.id = p_student
          and sc.consent_grace_ends_on is not null
          and (pg_catalog.now() at time zone 'Africa/Johannesburg')::date <= sc.consent_grace_ends_on
          and (
            public.auth_role() is null
            or public.auth_role() = 'super_admin'
            or s.school_id = public.auth_school()
          )
      )
$$;

-- Queue rows are admin-only, so the storage policy must not read that table as the caller.
create function public.attachment_path_queued(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.attachment_deletion_queue q
    where q.path = p_path and q.removed_at is null
  )
$$;

revoke execute on function public.attachment_path_queued(text) from public, anon;
grant execute on function public.attachment_path_queued(text) to authenticated;

drop policy if exists attachments_objects_select on storage.objects;
create policy attachments_objects_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'attachments'
    and (storage.foldername(name))[1] = public.auth_school()::text
    and (
      exists (select 1 from public.attachments a where a.path = objects.name)
      or (
        owner_id = auth.uid()::text
        and not public.attachment_path_registered(name)
        and not public.attachment_path_queued(name)
      )
    )
  );

-- Redeem and consent in one transaction. A consent failure rolls the guardianship back,
-- so the new auth user can be deleted and the same link code still works.
create function public.complete_parent_signup(
  p_code text,
  p_parent uuid,
  p_ip_hash text,
  p_notice_version text
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_student uuid;
begin
  v_student := public.redeem_link_code(p_code, p_parent, p_ip_hash);
  if v_student is null then
    return null;
  end if;
  perform public.record_learner_consent_for_parent(v_student, p_parent, p_notice_version);
  return v_student;
end $$;

revoke execute on function public.complete_parent_signup(text, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.complete_parent_signup(text, uuid, text, text) to service_role;

-- Queued paths must disappear with the learner, and a suspended school must not write these tables.
alter table public.attachment_deletion_queue
  add constraint attachment_deletion_queue_student_id_fkey
  foreign key (student_id) references public.students (id) on delete cascade;

create trigger school_writable before insert or update or delete on public.learner_consents
  for each statement execute function public.school_writable();
create trigger school_writable before insert or update or delete on public.data_subject_requests
  for each statement execute function public.school_writable();
create trigger school_writable before insert or update or delete on public.attachment_deletion_queue
  for each statement execute function public.school_writable();
create trigger school_writable before insert or update or delete on public.privacy_notices
  for each statement execute function public.school_writable();
