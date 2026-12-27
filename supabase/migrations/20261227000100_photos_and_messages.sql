-- Direct contact between class teachers and parents: photos of a learner, and messages.
--   schools.direct_parent_contact  school switch (default off). While it is off nothing new can be
--                                  sent; what was already sent stays readable.
--   attachments.student_id         a photo sent straight to one learner's parents, without review:
--                                  {school_id}/learner/{student id}/{uuid}-{safe name}
--   public.messages                one conversation per learner and parent, so parents of the same
--                                  learner never see each other's messages
-- Access:
--   photos    send: the learner's class teachers; see: those teachers, the grade head, admins and
--             the learner's parents; remove: admins, or the teacher who sent it
--   messages  send: the parent or the learner's class teachers; see: the same people and admins;
--             nobody can edit or delete one

-- ---------------------------------------------------------------------------
-- School switch (schools_admin_update / schools_guard already let admins change settings columns)
-- ---------------------------------------------------------------------------
alter table public.schools add column direct_parent_contact boolean not null default false;

create function public.schools_direct_contact_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (new.id, auth.uid(), 'school.direct_parent_contact_changed', 'school', new.id,
          pg_catalog.jsonb_build_object('from', old.direct_parent_contact, 'to', new.direct_parent_contact));
  return null;
end $$;

create trigger schools_direct_contact_audit
  after update on public.schools
  for each row when (old.direct_parent_contact is distinct from new.direct_parent_contact)
  execute function public.schools_direct_contact_audit();

revoke execute on function public.schools_direct_contact_audit() from public, anon, authenticated, service_role;

create function public.direct_contact_on() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.direct_parent_contact from public.schools s where s.id = public.auth_school()), false)
$$;

revoke execute on function public.direct_contact_on() from public, anon;
grant execute on function public.direct_contact_on() to authenticated;

-- ---------------------------------------------------------------------------
-- Learner photos: a third kind of attachment
-- ---------------------------------------------------------------------------
alter table public.attachments
  add column student_id uuid references public.students (id) on delete cascade,
  drop constraint attachments_one_item,
  add constraint attachments_one_item check (pg_catalog.num_nonnulls(incident_id, announcement_id, student_id) = 1),
  add constraint attachments_learner_photo_only check (student_id is null or mime_type <> 'application/pdf');
create index attachments_student_idx on public.attachments (student_id, created_at);

-- Replaces 20261102000600's guard, adding learner photos (which have no limit of 5).
create or replace function public.attachments_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_kind text;
  v_item uuid;
begin
  if tg_op = 'UPDATE' then
    if (new.id, new.school_id, new.incident_id, new.announcement_id, new.student_id, new.path, new.file_name,
        new.size_bytes, new.mime_type, new.uploaded_by, new.created_at)
       is distinct from
       (old.id, old.school_id, old.incident_id, old.announcement_id, old.student_id, old.path, old.file_name,
        old.size_bytes, old.mime_type, old.uploaded_by, old.created_at) then
      raise exception 'Only the "Share with parents" setting of a file can change.';
    end if;
    return new;
  end if;

  -- Lock the incident or announcement so concurrent uploads cannot pass the limit together.
  if new.incident_id is not null then
    v_kind := 'incident';
    v_item := new.incident_id;
    select i.school_id into v_school from public.incidents i where i.id = new.incident_id for no key update;
  elsif new.announcement_id is not null then
    v_kind := 'announcement';
    v_item := new.announcement_id;
    select a.school_id into v_school from public.announcements a where a.id = new.announcement_id for no key update;
  else
    v_kind := 'learner';
    v_item := new.student_id;
    select s.school_id into v_school from public.students s where s.id = new.student_id;
  end if;
  if not found then
    raise exception 'attachment item not found';
  end if;
  if new.school_id is distinct from v_school then
    raise exception 'attachment school_id must match its item''s school';
  end if;
  if new.path !~ ('^' || v_school::text || '/' || v_kind || '/' || v_item::text
                  || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,100}$') then
    raise exception 'attachment path must be {school}/{kind}/{item}/{uuid}-{name}';
  end if;
  if v_kind <> 'learner' and (
    select pg_catalog.count(*) from public.attachments a
    where a.incident_id is not distinct from new.incident_id
      and a.announcement_id is not distinct from new.announcement_id
      and a.student_id is null
  ) >= 5 then
    raise exception 'You can add up to 5 files.';
  end if;
  return new;
end $$;

create or replace function public.attachments_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.attachments%rowtype;
  v_action text;
begin
  if tg_op = 'DELETE' then v_row := old; else v_row := new; end if;
  v_action := case tg_op
    when 'INSERT' then 'attachment.uploaded'
    when 'DELETE' then 'attachment.deleted'
    else case when new.shared_with_parents then 'attachment.shared' else 'attachment.unshared' end
  end;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_row.school_id, auth.uid(), v_action, 'attachment', v_row.id,
          pg_catalog.jsonb_build_object('incident_id', v_row.incident_id,
                                        'announcement_id', v_row.announcement_id,
                                        'student_id', v_row.student_id,
                                        'file_name', v_row.file_name,
                                        'mime_type', v_row.mime_type,
                                        'size_bytes', v_row.size_bytes));
  return null;
end $$;

-- Caller may send photos of this learner: a teacher of their class, at a school with the switch on.
create function public.sends_photos_of(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.auth_role() = 'teacher', false) and public.direct_contact_on() and public.teaches_student(p_student)
$$;

-- Caller may remove this learner photo: admins of the school, or the teacher who sent it while
-- they still teach the learner.
create function public.removes_photo(p_school uuid, p_student uuid, p_uploaded_by uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    p_student is not null
    and p_school = public.auth_school()
    and (public.auth_role() = 'admin'
         or (public.auth_role() = 'teacher' and p_uploaded_by = auth.uid() and public.teaches_student(p_student))),
    false)
$$;

revoke execute on function public.sends_photos_of(uuid), public.removes_photo(uuid, uuid, uuid) from public, anon;
grant execute on function public.sends_photos_of(uuid), public.removes_photo(uuid, uuid, uuid) to authenticated;

-- The storage.objects policies call these two, so learner photos need no new storage policy.
create or replace function public.attachment_upload_allowed(p_path text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_parts text[] := pg_catalog.string_to_array(p_path, '/');
  v_item uuid;
begin
  if pg_catalog.array_length(v_parts, 1) is distinct from 4
     or v_parts[1] is distinct from public.auth_school()::text
     or v_parts[2] not in ('incident', 'announcement', 'learner')
     or v_parts[3] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or v_parts[4] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,100}$' then
    return false;
  end if;
  v_item := v_parts[3]::uuid;
  if v_parts[2] = 'learner' then
    return public.sends_photos_of(v_item);
  end if;
  if v_parts[2] = 'incident' then
    return public.manages_attachments_of(v_item, null)
      and (select pg_catalog.count(*) from public.attachments a where a.incident_id = v_item) < 5;
  end if;
  return public.manages_attachments_of(null, v_item)
    and (select pg_catalog.count(*) from public.attachments a where a.announcement_id = v_item) < 5;
end $$;

create or replace function public.attachment_path_deletable(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.attachments a
    where a.path = p_path
      and (
        public.removes_photo(a.school_id, a.student_id, a.uploaded_by)
        or (public.manages_attachments_of(a.incident_id, a.announcement_id)
            and (public.auth_role() = 'admin' or a.uploaded_by = auth.uid()))
      )
  )
$$;

create policy attachments_learner_staff_select on public.attachments
  for select to authenticated
  using (
    student_id is not null
    and school_id = public.auth_school()
    and (
      public.auth_role() = 'admin'
      or (public.auth_role() = 'teacher' and (public.teaches_student(student_id) or public.heads_student(student_id)))
    )
  );

create policy attachments_learner_parent_select on public.attachments
  for select to authenticated
  using (student_id is not null and public.guards_active_student(student_id));

create policy attachments_learner_insert on public.attachments
  for insert to authenticated
  with check (
    student_id is not null
    and school_id = public.auth_school()
    and uploaded_by = auth.uid()
    and public.sends_photos_of(student_id)
  );

create policy attachments_learner_delete on public.attachments
  for delete to authenticated
  using (public.removes_photo(school_id, student_id, uploaded_by));

-- ---------------------------------------------------------------------------
-- Messages. Written only by send_message / mark_messages_read.
-- ---------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id) on delete cascade,
  parent_id uuid not null references public.profiles (id) on delete cascade,
  sender_id uuid references public.profiles (id) on delete set null,
  sender_name text not null,
  from_parent boolean not null,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint messages_body_length check (pg_catalog.char_length(pg_catalog.btrim(body)) between 1 and 2000)
);
create index messages_thread_idx on public.messages (student_id, parent_id, created_at);
create index messages_parent_idx on public.messages (parent_id);
create index messages_sender_idx on public.messages (sender_id, created_at);
create index messages_school_idx on public.messages (school_id);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;

create policy messages_admin_select on public.messages
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy messages_teacher_select on public.messages
  for select to authenticated
  using (public.auth_role() = 'teacher' and school_id = public.auth_school() and public.teaches_student(student_id));

create policy messages_parent_select on public.messages
  for select to authenticated
  using (parent_id = auth.uid() and public.guards_active_student(student_id));

-- Every conversation the caller can see, including ones nobody has written in yet.
create function public.message_threads(p_student uuid default null)
returns table (student_id uuid, student_name text, parent_id uuid, parent_name text,
               last_body text, last_at timestamptz, unread integer)
language sql stable security definer set search_path = '' as $$
  select s.id, s.first_name || ' ' || s.last_name, p.id, p.full_name, m.body, m.created_at,
         (select count(*)::integer from public.messages u
          where u.student_id = s.id and u.parent_id = p.id and u.read_at is null
            and u.from_parent = (public.auth_role() = 'teacher')
            and public.auth_role() in ('teacher', 'parent'))
  from public.students s
  join lateral (
    select l.parent_id from public.guardianships l where l.student_id = s.id
    union
    -- Admins also keep the conversations of parents who have since been unlinked.
    select l.parent_id from public.messages l where l.student_id = s.id and public.auth_role() = 'admin'
  ) g on true
  join public.profiles p on p.id = g.parent_id and p.role = 'parent'
  left join lateral (
    select l.body, l.created_at from public.messages l
    where l.student_id = s.id and l.parent_id = p.id
    order by l.created_at desc, l.id desc limit 1
  ) m on true
  where s.school_id = public.auth_school()
    -- Admins keep the record after a learner is withdrawn or a parent is deactivated.
    and (public.auth_role() = 'admin' or (s.status = 'active' and p.status = 'active'))
    and (p_student is null or s.id = p_student)
    and case public.auth_role()
          when 'admin' then true
          when 'teacher' then public.teaches_student(s.id)
          when 'parent' then p.id = auth.uid()
          else false
        end
  order by m.created_at desc nulls last, s.first_name, s.last_name, p.full_name
$$;

create function public.send_message(p_student uuid, p_parent uuid, p_body text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role public.user_role := public.auth_role();
  v_id uuid;
begin
  if v_role is null or v_role not in ('teacher', 'parent')
     or not public.direct_contact_on()
     or not exists (select 1 from public.message_threads(p_student) t where t.parent_id = p_parent) then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if v_role = 'parent' and not exists (
    select 1 from public.students s
    join public.classes c on c.id = s.class_id
    where s.id = p_student
      and (c.homeroom_teacher_id is not null or exists (select 1 from public.class_teachers ct where ct.class_id = c.id))
  ) then
    raise exception 'Your child does not have a class teacher in EduFlow yet. Please contact the school office.';
  end if;

  -- One send at a time per sender, so simultaneous requests cannot pass the limit together.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('message:' || auth.uid()::text, 0));
  if (select count(*) from public.messages m
      where m.sender_id = auth.uid() and m.created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'You have sent a lot of messages. Please wait a few minutes.';
  end if;

  insert into public.messages (school_id, student_id, parent_id, sender_id, sender_name, from_parent, body)
  select public.auth_school(), p_student, p_parent, p.id, p.full_name, v_role = 'parent', pg_catalog.btrim(p_body)
  from public.profiles p where p.id = auth.uid()
  returning id into v_id;
  return v_id;
end $$;

-- Marks what the other side wrote as read, up to the last message the reader was shown. Any class teacher reading counts for all of them;
-- an admin looking at a conversation changes nothing.
create function public.mark_messages_read(p_student uuid, p_parent uuid, p_until uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update public.messages m set read_at = now()
  where m.student_id = p_student and m.parent_id = p_parent and m.read_at is null
    and (m.created_at, m.id) <= (
      select l.created_at, l.id from public.messages l
      where l.id = p_until and l.student_id = p_student and l.parent_id = p_parent
    )
    and (
      (m.from_parent and public.auth_role() = 'teacher' and public.teaches_student(m.student_id))
      or (not m.from_parent and m.parent_id = auth.uid() and public.guards_active_student(m.student_id))
    )
$$;

revoke execute on function
  public.message_threads(uuid), public.send_message(uuid, uuid, text), public.mark_messages_read(uuid, uuid, uuid)
  from public, anon, service_role;
grant execute on function
  public.message_threads(uuid), public.send_message(uuid, uuid, text), public.mark_messages_read(uuid, uuid, uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Emails about new messages and photos: service role only (they read auth.users). One email starts
-- a run: nothing more is sent about a conversation until it is read, or about a learner's photos
-- for an hour. Only active accounts with a confirmed email and email alerts on; parents only while
-- the school's parent emails are on.
-- ---------------------------------------------------------------------------
create function public.message_alert_recipients(p_message uuid)
returns table (email text, school_name text, first_name text, student_id uuid, parent_id uuid, from_parent boolean)
language sql stable security definer set search_path = '' as $$
  select p.email, sc.name, s.first_name, m.student_id, m.parent_id, m.from_parent
  from public.messages m
  join public.students s on s.id = m.student_id and s.status = 'active'
  join public.schools sc on sc.id = m.school_id
  join public.profiles p on p.school_id = m.school_id and p.status = 'active' and p.email_alerts
    and case when m.from_parent
          then p.role = 'teacher' and exists (
            select 1 from public.classes c
            where c.id = s.class_id
              and (c.homeroom_teacher_id = p.id
                   or exists (select 1 from public.class_teachers ct where ct.class_id = c.id and ct.teacher_id = p.id))
          )
          else p.id = m.parent_id and sc.parent_email_alerts and exists (
            select 1 from public.guardianships g where g.parent_id = p.id and g.student_id = s.id
          )
        end
  join auth.users u on u.id = p.id and u.email_confirmed_at is not null
  where m.id = p_message
    and not exists (
      select 1 from public.messages o
      where o.student_id = m.student_id and o.parent_id = m.parent_id
        and o.from_parent = m.from_parent and o.read_at is null and (o.created_at, o.id) < (m.created_at, m.id)
    )
$$;

create function public.photo_alert_recipients(p_photo uuid)
returns table (email text, school_name text, first_name text, student_id uuid)
language sql stable security definer set search_path = '' as $$
  select p.email, sc.name, s.first_name, a.student_id
  from public.attachments a
  join public.students s on s.id = a.student_id and s.status = 'active'
  join public.schools sc on sc.id = a.school_id and sc.parent_email_alerts
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent' and p.status = 'active' and p.email_alerts
  join auth.users u on u.id = p.id and u.email_confirmed_at is not null
  where a.id = p_photo
    and not exists (
      select 1 from public.attachments o
      where o.student_id = a.student_id
        and o.created_at >= a.created_at - interval '1 hour' and (o.created_at, o.id) < (a.created_at, a.id)
    )
$$;

revoke execute on function public.message_alert_recipients(uuid), public.photo_alert_recipients(uuid)
  from public, anon, authenticated;
grant execute on function public.message_alert_recipients(uuid), public.photo_alert_recipients(uuid) to service_role;
