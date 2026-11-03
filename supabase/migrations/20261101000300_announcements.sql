-- School announcements (features spec §3).
-- Administrators create announcements for the whole school, one grade (classes.grade,
-- 0 = Grade R) or one class. Teachers and parents read the ones meant for them:
--   teachers: school-wide + grades of the classes they teach + the classes they teach
--   parents:  school-wide + grades/classes of their linked (active) children
-- Admins may optionally email parents (title and a sign-in link only); recipients come
-- from announcement_email_candidates() and are filtered in
-- src/features/announcements/recipients.ts (both opt-outs, active + confirmed accounts).

create type public.announcement_audience as enum ('school', 'grade', 'class');

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  title text not null,
  body text not null,
  audience public.announcement_audience not null default 'school',
  grade smallint,
  class_id uuid references public.classes (id) on delete cascade,
  pinned boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint announcements_title_length check (char_length(btrim(title)) between 1 and 120),
  constraint announcements_body_length check (char_length(btrim(body)) between 1 and 2000),
  constraint announcements_grade_range check (grade between 0 and 12),
  constraint announcements_audience_target check (
    (audience = 'school' and grade is null and class_id is null)
    or (audience = 'grade' and grade is not null and class_id is null)
    or (audience = 'class' and class_id is not null and grade is null)
  )
);
create index announcements_school_created_idx on public.announcements (school_id, pinned desc, created_at desc);
create index announcements_class_id_idx on public.announcements (class_id);
create index announcements_created_by_idx on public.announcements (created_by);

create trigger announcements_set_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Integrity: the class belongs to the announcement's school; school_id never moves;
-- API callers cannot choose created_by (it is always the inserting user).
-- SECURITY INVOKER so is_privileged_session() sees the caller's role; the class lookup
-- needs no definer rights because only admins of the class's school can write here.
-- ---------------------------------------------------------------------------
create function public.announcements_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.school_id is distinct from old.school_id then
      raise exception 'announcements.school_id is immutable';
    end if;
    if new.created_by is distinct from old.created_by and not public.is_privileged_session() then
      raise exception 'announcements.created_by is immutable';
    end if;
  elsif not public.is_privileged_session() then
    new.created_by := auth.uid();
  end if;
  if new.class_id is not null and not exists (
    select 1 from public.classes c where c.id = new.class_id and c.school_id = new.school_id
  ) then
    raise exception 'announcement class must belong to the announcement''s school';
  end if;
  return new;
end $$;

create trigger announcements_guard
  before insert or update on public.announcements
  for each row execute function public.announcements_guard();

-- ---------------------------------------------------------------------------
-- Audit: announcement.created / .updated / .deleted
-- ---------------------------------------------------------------------------
create function public.announcements_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.announcements%rowtype;
begin
  if tg_op = 'DELETE' then v_row := old; else v_row := new; end if;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_row.school_id, auth.uid(),
          case tg_op when 'INSERT' then 'announcement.created'
                     when 'UPDATE' then 'announcement.updated'
                     else 'announcement.deleted' end,
          'announcement', v_row.id,
          pg_catalog.jsonb_build_object('title', v_row.title, 'audience', v_row.audience,
                                        'grade', v_row.grade, 'class_id', v_row.class_id,
                                        'pinned', v_row.pinned));
  return null;
end $$;

create trigger announcements_audit
  after insert or update or delete on public.announcements
  for each row execute function public.announcements_audit();

revoke execute on function public.announcements_guard(), public.announcements_audit()
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Read helpers (security definer: they read classes/class_teachers/guardianships/
-- students without RLS, which also avoids policy recursion).
-- ---------------------------------------------------------------------------

-- Caller is a teacher of the school who may read an announcement with this target.
create function public.teacher_reads_announcement(
  p_school uuid, p_audience public.announcement_audience, p_grade smallint, p_class uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'teacher'
    and p_school = public.auth_school()
    and case p_audience
      when 'school' then true
      when 'class' then public.teaches_class(p_class)
      when 'grade' then exists (
        select 1 from public.classes c
        where c.school_id = p_school and c.grade = p_grade and public.teaches_class(c.id)
      )
    end
$$;

-- Caller is a parent of an active learner in the school who matches this target.
create function public.parent_reads_announcement(
  p_school uuid, p_audience public.announcement_audience, p_grade smallint, p_class uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'parent' and exists (
    select 1
    from public.guardianships g
    join public.students s on s.id = g.student_id
    left join public.classes c on c.id = s.class_id
    where g.parent_id = auth.uid()
      and s.school_id = p_school
      and s.status = 'active'
      and case p_audience
        when 'school' then true
        when 'class' then s.class_id = p_class
        when 'grade' then c.grade = p_grade
      end
  )
$$;

revoke execute on function
  public.teacher_reads_announcement(uuid, public.announcement_audience, smallint, uuid),
  public.parent_reads_announcement(uuid, public.announcement_audience, smallint, uuid)
  from public, anon;
grant execute on function
  public.teacher_reads_announcement(uuid, public.announcement_audience, smallint, uuid),
  public.parent_reads_announcement(uuid, public.announcement_audience, smallint, uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.announcements enable row level security;

revoke truncate, references, trigger on public.announcements from anon, authenticated;
revoke all on public.announcements from anon;

create policy announcements_super_admin_select on public.announcements
  for select to authenticated
  using (public.auth_role() = 'super_admin');

create policy announcements_admin_all on public.announcements
  for all to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy announcements_teacher_select on public.announcements
  for select to authenticated
  using (public.teacher_reads_announcement(school_id, audience, grade, class_id));

create policy announcements_parent_select on public.announcements
  for select to authenticated
  using (public.parent_reads_announcement(school_id, audience, grade, class_id));

-- ---------------------------------------------------------------------------
-- announcement_email_candidates: service role only. Every guardian of an active learner
-- the announcement is meant for (one row per guardian), with the facts needed to decide
-- who is emailed. Reads auth.users for email confirmation.
-- ---------------------------------------------------------------------------
create function public.announcement_email_candidates(p_announcement uuid)
returns table (
  guardian_id uuid,
  email text,
  email_alerts boolean,
  profile_status public.profile_status,
  email_confirmed boolean,
  school_name text,
  school_alerts boolean,
  title text
)
language sql stable security definer set search_path = '' as $$
  select distinct on (p.id)
         p.id, p.email, p.email_alerts, p.status,
         u.email_confirmed_at is not null,
         sc.name, sc.parent_email_alerts, a.title
  from public.announcements a
  join public.schools sc on sc.id = a.school_id
  join public.students s on s.school_id = a.school_id and s.status = 'active'
  left join public.classes c on c.id = s.class_id
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent'
  left join auth.users u on u.id = p.id
  where a.id = p_announcement
    and case a.audience
      when 'school' then true
      when 'class' then s.class_id = a.class_id
      when 'grade' then c.grade = a.grade
    end
  order by p.id
$$;

revoke execute on function public.announcement_email_candidates(uuid) from public, anon, authenticated;
grant execute on function public.announcement_email_candidates(uuid) to service_role;
