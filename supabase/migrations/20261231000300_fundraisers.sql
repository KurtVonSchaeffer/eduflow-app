-- Fundraisers: what a school collects for, and what each learner brought.
--   fundraisers         added by an admin for the whole school. No editing: remove it and add it again.
--   fundraiser_amounts  what a learner brought to one class, in cents; no row means nothing. An amount stays
--                       with the class that recorded it when the learner moves class or leaves.
-- Parents read the fundraiser and the school total, never an amount or a class total.
-- Donations are not school fees: nothing here touches a learner's fee account, and no money moves through EduFlow.

create table public.fundraisers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  name text not null,
  goal_cents integer not null,
  last_day date not null,
  how_to_pay text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint fundraisers_name_length check (pg_catalog.char_length(pg_catalog.btrim(name)) between 1 and 120),
  constraint fundraisers_goal check (goal_cents between 1 and 100000000),
  constraint fundraisers_how_to_pay_length check (pg_catalog.char_length(pg_catalog.btrim(how_to_pay)) between 1 and 500)
);
create index fundraisers_school_idx on public.fundraisers (school_id, last_day);
create index fundraisers_created_by_idx on public.fundraisers (created_by);

create table public.fundraiser_amounts (
  -- Its own id, for the same reason as report_comments.
  id uuid primary key default gen_random_uuid(),
  fundraiser_id uuid not null references public.fundraisers (id) on delete cascade,
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  amount_cents integer not null,
  constraint fundraiser_amounts_once unique (fundraiser_id, class_id, student_id),
  constraint fundraiser_amounts_amount check (amount_cents between 1 and 100000000)
);
create index fundraiser_amounts_class_idx on public.fundraiser_amounts (class_id);
create index fundraiser_amounts_student_idx on public.fundraiser_amounts (student_id);

alter table public.fundraisers enable row level security;
alter table public.fundraiser_amounts enable row level security;
revoke all on public.fundraisers, public.fundraiser_amounts from anon, authenticated;
grant select, insert, delete on public.fundraisers to authenticated;
grant select on public.fundraiser_amounts to authenticated;

create policy fundraisers_admin_select on public.fundraisers
  for select to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());
create policy fundraisers_teacher_select on public.fundraisers
  for select to authenticated using (public.teacher_reads_announcement(school_id, 'school', null, null));
create policy fundraisers_parent_select on public.fundraisers
  for select to authenticated using (public.parent_reads_announcement(school_id, 'school', null, null));
create policy fundraisers_admin_insert on public.fundraisers
  for insert to authenticated
  with check (public.auth_role() = 'admin' and school_id = public.auth_school() and created_by = auth.uid());
create policy fundraisers_admin_delete on public.fundraisers
  for delete to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- The class's teachers and the school's admins. Parents have no policy, so they read none.
create policy fundraiser_amounts_staff_select on public.fundraiser_amounts
  for select to authenticated using (public.works_with_marks(class_id));

create trigger fundraisers_audit
  after insert or delete on public.fundraisers
  for each row execute function public.fees_audit('fundraiser');

-- Saves what the class's current learners brought: p_rows is [{student_id, amount_cents}], with null for nothing.
-- Learners left out keep their amount. The audit log says who saved which class, not what each learner brought:
-- more people can read it than the amounts.
create function public.save_fundraiser_amounts(p_fundraiser uuid, p_class uuid, p_rows jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  -- works_with_marks: the caller teaches this class, which is in their own school.
  if public.auth_role() is distinct from 'teacher' or not public.works_with_marks(p_class)
    or not exists (select 1 from public.fundraisers f where f.id = p_fundraiser and f.school_id = public.auth_school()) then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  -- Held until this save commits, so a year rollover can't archive the class halfway through it.
  perform 1 from public.classes c where c.id = p_class for no key update;
  if exists (select 1 from public.classes c where c.id = p_class and c.archived_at is not null) then
    raise exception 'This class is archived. Its amounts can''t be changed.';
  end if;
  if exists (
    select 1 from pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid)
    where not exists (select 1 from public.students s where s.id = r.student_id and s.class_id = p_class and s.status = 'active')
  ) then
    raise exception 'The class list has changed. Reload the page and try again.';
  end if;

  delete from public.fundraiser_amounts a
  using pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid, amount_cents integer)
  where a.fundraiser_id = p_fundraiser and a.class_id = p_class and a.student_id = r.student_id and r.amount_cents is null;
  insert into public.fundraiser_amounts (fundraiser_id, class_id, student_id, amount_cents)
  select p_fundraiser, p_class, r.student_id, r.amount_cents
  from pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid, amount_cents integer)
  where r.amount_cents is not null
  on conflict (fundraiser_id, class_id, student_id) do update set amount_cents = excluded.amount_cents;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (public.auth_school(), auth.uid(), 'fundraiser_amounts.saved', 'fundraiser', p_fundraiser,
          pg_catalog.jsonb_build_object('class_id', p_class));
end $$;

-- The school total of every fundraiser the caller can see: all that parents get to know about the money.
create function public.fundraiser_totals()
returns table (fundraiser_id uuid, total_cents bigint)
language sql stable security definer set search_path = '' as $$
  select f.id, coalesce((select sum(a.amount_cents) from public.fundraiser_amounts a where a.fundraiser_id = f.id), 0)::bigint
  from public.fundraisers f
  where (public.auth_role() = 'admin' and f.school_id = public.auth_school())
    or public.teacher_reads_announcement(f.school_id, 'school', null, null)
    or public.parent_reads_announcement(f.school_id, 'school', null, null)
$$;

-- Totals per class: every class for admins, their own for teachers. An archived class shows only if it brought something.
create function public.fundraiser_class_totals(p_fundraiser uuid)
returns table (class_id uuid, class_name text, total_cents bigint)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, coalesce(sum(a.amount_cents), 0)::bigint
  from public.fundraisers f
  join public.classes c on c.school_id = f.school_id
  left join public.fundraiser_amounts a on a.fundraiser_id = f.id and a.class_id = c.id
  where f.id = p_fundraiser and public.works_with_marks(c.id)
  group by c.id
  having c.archived_at is null or count(a.id) > 0
  order by c.name, c.id
$$;

revoke execute on function
  public.save_fundraiser_amounts(uuid, uuid, jsonb), public.fundraiser_totals(), public.fundraiser_class_totals(uuid)
  from public, anon;
grant execute on function
  public.save_fundraiser_amounts(uuid, uuid, jsonb), public.fundraiser_totals(), public.fundraiser_class_totals(uuid)
  to authenticated;
