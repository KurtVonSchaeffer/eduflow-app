-- Permission slips: the school asks, a parent answers yes or no for each child, staff see who has not.
--   permission_slips  asked by an admin (school, grade or class) or by a teacher for a class they teach.
--                     No editing, so nobody can change what a parent agreed to: remove it and ask again.
--   slip_answers      one per learner; the last answer counts, and the audit log keeps every one.
-- Any linked parent may answer or change the answer until the end of the answer_by day.

create table public.permission_slips (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  title text not null,
  details text not null,
  on_date date not null,
  answer_by date not null,
  audience public.announcement_audience not null,
  grade smallint,
  class_id uuid references public.classes (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  reminded_at timestamptz,
  constraint permission_slips_title_length check (pg_catalog.char_length(pg_catalog.btrim(title)) between 1 and 120),
  constraint permission_slips_details_length check (pg_catalog.char_length(pg_catalog.btrim(details)) between 1 and 2000),
  constraint permission_slips_dates check (answer_by <= on_date),
  constraint permission_slips_grade_range check (grade between 0 and 12),
  constraint permission_slips_audience_target check (
    (audience = 'school' and grade is null and class_id is null)
    or (audience = 'grade' and grade is not null and class_id is null)
    or (audience = 'class' and class_id is not null and grade is null)
  )
);
create index permission_slips_school_idx on public.permission_slips (school_id, on_date);
create index permission_slips_class_idx on public.permission_slips (class_id);
create index permission_slips_created_by_idx on public.permission_slips (created_by);

create table public.slip_answers (
  id uuid primary key default gen_random_uuid(),
  slip_id uuid not null references public.permission_slips (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  allowed boolean not null,
  answered_by uuid references public.profiles (id) on delete set null,
  parent_name text not null, -- as it was when they answered
  answered_at timestamptz not null default now(),
  constraint slip_answers_once unique (slip_id, student_id)
);
create index slip_answers_student_idx on public.slip_answers (student_id);
create index slip_answers_answered_by_idx on public.slip_answers (answered_by);

alter table public.permission_slips enable row level security;
alter table public.slip_answers enable row level security;
revoke all on public.permission_slips, public.slip_answers from anon, authenticated;
grant select, insert, delete on public.permission_slips to authenticated;
-- Not who answered: that can be the child's other parent.
grant select (id, slip_id, student_id, allowed, answered_at) on public.slip_answers to authenticated;

create policy permission_slips_admin_select on public.permission_slips
  for select to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());
create policy permission_slips_teacher_select on public.permission_slips
  for select to authenticated using (public.teacher_reads_announcement(school_id, audience, grade, class_id));
-- Slips already answered, for a parent's own copy. parent_slips() lists the ones to answer.
create policy permission_slips_parent_select on public.permission_slips
  for select to authenticated
  using (school_id = public.auth_school() and exists (select 1 from public.slip_answers a where a.slip_id = permission_slips.id));
create policy permission_slips_staff_insert on public.permission_slips
  for insert to authenticated
  with check (
    school_id = public.auth_school()
    and created_by = auth.uid()
    and answer_by >= (now() at time zone 'Africa/Johannesburg')::date
    and (
      (public.auth_role() = 'admin' and (class_id is null or public.works_with_marks(class_id)))
      or (public.auth_role() = 'teacher' and audience = 'class' and public.works_with_marks(class_id))
    )
  );
create policy permission_slips_admin_delete on public.permission_slips
  for delete to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());
create policy permission_slips_teacher_delete on public.permission_slips
  for delete to authenticated
  using (public.auth_role() = 'teacher' and audience = 'class' and public.works_with_marks(class_id));

-- Staff read answers through slip_roster() only.
create policy slip_answers_parent_select on public.slip_answers
  for select to authenticated using (public.auth_role() = 'parent' and public.guards_student(student_id));

create trigger permission_slips_audit
  after insert or delete on public.permission_slips
  for each row execute function public.fees_audit('permission_slip');

-- Which active learners each slip is for. Only for the functions below: nobody can read it directly.
create view public.slip_learners with (security_invoker = true) as
  select p.id as slip_id, s.id as student_id
  from public.permission_slips p
  join public.students s on s.school_id = p.school_id and s.status = 'active'
  left join public.classes c on c.id = s.class_id
  where case p.audience
    when 'school' then true
    when 'grade' then c.grade = p.grade
    when 'class' then s.class_id = p.class_id
  end;
revoke all on public.slip_learners from anon, authenticated, service_role;

-- The signed-in parent's slips that are not over, one row per child.
create function public.parent_slips()
returns table (slip_id uuid, title text, details text, on_date date, answer_by date, student_id uuid, first_name text, allowed boolean, answered_by_you boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.title, p.details, p.on_date, p.answer_by, s.id, s.first_name, a.allowed, coalesce(a.answered_by = auth.uid(), false)
  from public.guardianships g
  join public.students s on s.id = g.student_id
  join public.slip_learners l on l.student_id = s.id
  join public.permission_slips p on p.id = l.slip_id
  left join public.slip_answers a on a.slip_id = p.id and a.student_id = s.id
  where g.parent_id = auth.uid() and public.guards_active_student(s.id)
    and p.on_date >= (now() at time zone 'Africa/Johannesburg')::date
  order by p.answer_by, p.id, s.first_name, s.id
$$;

create function public.answer_slip(p_slip uuid, p_student uuid, p_allowed boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_answer_by date;
begin
  select p.answer_by into v_answer_by
  from public.slip_learners l join public.permission_slips p on p.id = l.slip_id
  where l.slip_id = p_slip and l.student_id = p_student and public.guards_active_student(p_student);
  if not found then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if v_answer_by < (now() at time zone 'Africa/Johannesburg')::date then
    raise exception 'The time to answer has passed. Please contact the school.';
  end if;

  insert into public.slip_answers as a (slip_id, student_id, allowed, answered_by, parent_name)
  select p_slip, p_student, p_allowed, p.id, p.full_name from public.profiles p where p.id = auth.uid()
  on conflict (slip_id, student_id) do update
    set allowed = excluded.allowed, answered_by = excluded.answered_by, parent_name = excluded.parent_name, answered_at = now()
    where (a.allowed, a.answered_by) is distinct from (excluded.allowed, excluded.answered_by);
  if found then
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (public.auth_school(), auth.uid(), 'permission_slip.answered', 'permission_slip', p_slip,
            pg_catalog.jsonb_build_object('student_id', p_student, 'allowed', p_allowed));
  end if;
end $$;

-- Every learner a slip is for, with the answer: one class for its teachers, any or all (null) for admins.
-- An answer stays when the learner changes class or leaves; who did not answer shows only until the day itself.
create function public.slip_roster(p_slip uuid, p_class uuid default null)
returns table (student_id uuid, first_name text, last_name text, class_name text, allowed boolean, parent_name text, answered_at timestamptz, has_parent boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.first_name, s.last_name, c.name, a.allowed, a.parent_name, a.answered_at,
    exists (
      select 1 from public.guardianships g join public.profiles pr on pr.id = g.parent_id and pr.status = 'active'
      where g.student_id = s.id
    )
  from public.permission_slips p
  join public.students s on s.school_id = p.school_id
  left join public.classes c on c.id = s.class_id
  left join public.slip_answers a on a.slip_id = p.id and a.student_id = s.id
  where p.id = p_slip and p.school_id = public.auth_school()
    and case when p_class is null then public.auth_role() = 'admin' else s.class_id = p_class and public.works_with_marks(p_class) end
    and (a.id is not null or (
      p.on_date >= (now() at time zone 'Africa/Johannesburg')::date
      and exists (select 1 from public.slip_learners l where l.slip_id = p.id and l.student_id = s.id)
    ))
  order by s.last_name, s.first_name, s.id
$$;

-- How many still have to answer, for slips that are not over. Same reach as slip_roster().
create function public.slip_waiting(p_class uuid default null)
returns table (slip_id uuid, waiting integer)
language sql stable security definer set search_path = '' as $$
  select p.id, (pg_catalog.count(*) filter (where r.allowed is null))::integer
  from public.permission_slips p
  cross join lateral public.slip_roster(p.id, p_class) r
  where p.school_id = public.auth_school() and p.on_date >= (now() at time zone 'Africa/Johannesburg')::date
  group by p.id
$$;

-- Who is emailed about a slip or reminded of it: parents of learners without an answer, by the same rules as
-- the other parent alerts. Never skipped as too soon after another one, because each slip needs its own answer.
create function public.slip_alert_recipients(p_slip uuid)
returns table (email text, school_name text, first_names text[], student_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select p.email, sc.name, pg_catalog.array_agg(s.first_name order by s.first_name, s.id), pg_catalog.array_agg(s.id order by s.first_name, s.id)
  from public.slip_learners l
  join public.students s on s.id = l.student_id
  join public.schools sc on sc.id = s.school_id and sc.parent_email_alerts
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent' and p.status = 'active' and p.email_alerts
  join auth.users u on u.id = p.id and u.email_confirmed_at is not null
  where l.slip_id = p_slip
    and not exists (select 1 from public.slip_answers a where a.slip_id = p_slip and a.student_id = s.id)
  group by p.id, sc.id
  order by p.id
$$;

-- Records a reminder, at most one a day and not on the day the slip was sent, and returns how many parents it
-- goes to. Whoever may remove a slip may remind: admins any, teachers one for a class they teach.
create function public.remind_slip(p_slip uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v public.permission_slips;
  v_parents integer;
begin
  -- Locked, so two people can't both send today's reminder.
  select * into v from public.permission_slips p
  where p.id = p_slip and p.school_id = public.auth_school()
    and (public.auth_role() = 'admin' or (public.auth_role() = 'teacher' and p.audience = 'class' and public.works_with_marks(p.class_id)))
  for update;
  if not found then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if v.answer_by < v_today then
    raise exception 'The time to answer has passed.';
  end if;
  if (coalesce(v.reminded_at, v.created_at) at time zone 'Africa/Johannesburg')::date >= v_today then
    raise exception 'Parents were already emailed today. You can send a reminder tomorrow.';
  end if;
  select pg_catalog.count(*) into v_parents from public.slip_alert_recipients(p_slip);
  if v_parents = 0 then
    raise exception 'There is nobody to email: parent emails are off, or no parent has an account.';
  end if;
  update public.permission_slips set reminded_at = now() where id = p_slip;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v.school_id, auth.uid(), 'permission_slip.reminded', 'permission_slip', p_slip, pg_catalog.jsonb_build_object('parents', v_parents));
  return v_parents;
end $$;

revoke execute on function
  public.remind_slip(uuid), public.parent_slips(), public.answer_slip(uuid, uuid, boolean), public.slip_roster(uuid, uuid), public.slip_waiting(uuid), public.slip_alert_recipients(uuid)
  from public, anon, authenticated;
grant execute on function
  public.remind_slip(uuid), public.parent_slips(), public.answer_slip(uuid, uuid, boolean), public.slip_roster(uuid, uuid), public.slip_waiting(uuid)
  to authenticated;
grant execute on function public.slip_alert_recipients(uuid) to service_role;
