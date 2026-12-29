-- Each school's fee structure: what a year costs, and when it must be paid.
--   fee_structures       one per school and year, with the due date of each payment.
--   fee_structure_items  an amount for the year, for one grade or the whole school (grade null). Paid in equal
--                        parts over the due dates, or once by the first. With one due date both are once.
-- charge_fee_structure() charges every active learner who has not been charged yet, for the grade they are in now,
-- so it can be used again when learners join. Payments whose due date has passed are left out for them. What it
-- charges are ordinary batches: removing one lets its fee be charged, or changed, again.

create table public.fee_structures (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  year smallint not null,
  due_dates date[] not null, -- earliest first
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (school_id, year),
  unique (id, school_id),
  constraint fee_structures_year check (year between 2020 and 2100),
  constraint fee_structures_due_dates check (
    pg_catalog.cardinality(due_dates) between 1 and 12
    and pg_catalog.array_position(due_dates, null) is null
    and pg_catalog.make_date(year, 1, 1) <= all (due_dates)
    and pg_catalog.make_date(year, 12, 31) >= all (due_dates)
  )
);
create index fee_structures_created_by_idx on public.fee_structures (created_by);

create table public.fee_structure_items (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  structure_id uuid not null,
  description text not null,
  grade smallint,
  amount_cents integer not null,
  in_parts boolean not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (structure_id, school_id) references public.fee_structures (id, school_id) on delete cascade,
  constraint fee_structure_items_description check (pg_catalog.char_length(pg_catalog.btrim(description)) between 1 and 100),
  constraint fee_structure_items_grade check (grade between 0 and 12),
  constraint fee_structure_items_amount check (amount_cents between 100 and 100000000)
);
create index fee_structure_items_structure_idx on public.fee_structure_items (structure_id, school_id);
create index fee_structure_items_school_idx on public.fee_structure_items (school_id);
create index fee_structure_items_created_by_idx on public.fee_structure_items (created_by);

alter table public.fee_batches
  add column item_id uuid references public.fee_structure_items (id) on delete set null,
  add column run_id uuid; -- the charge that made it, so parents get one email for all of it
create index fee_batches_item_idx on public.fee_batches (item_id);
create index fee_batches_run_idx on public.fee_batches (run_id);

alter table public.fee_structures enable row level security;
alter table public.fee_structure_items enable row level security;
revoke all on public.fee_structures, public.fee_structure_items from anon, authenticated;
grant select, insert, update (due_dates) on public.fee_structures to authenticated;
grant select, insert, delete on public.fee_structure_items to authenticated;

create policy fee_structures_admin_select on public.fee_structures
  for select to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());
create policy fee_structures_admin_insert on public.fee_structures
  for insert to authenticated
  with check (public.auth_role() = 'admin' and school_id = public.auth_school() and created_by = auth.uid());
create policy fee_structures_admin_update on public.fee_structures
  for update to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());
create policy fee_structure_items_admin_select on public.fee_structure_items
  for select to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());
create policy fee_structure_items_admin_insert on public.fee_structure_items
  for insert to authenticated
  with check (public.auth_role() = 'admin' and school_id = public.auth_school() and created_by = auth.uid());
create policy fee_structure_items_admin_delete on public.fee_structure_items
  for delete to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- A year's dates, and each of its fees, stay as they are once charged: the change is skipped. A trigger and not a
-- policy, because it runs after waiting for a charge in progress (which locks these rows) and so sees what it charged.
create function public.fee_structure_charged() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.fee_batches b join public.fee_structure_items i on i.id = b.item_id
    where old.id in (i.id, i.structure_id)
  ) then
    return null;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end $$;
revoke execute on function public.fee_structure_charged() from public, anon, authenticated, service_role;
create trigger fee_structures_charged before update on public.fee_structures
  for each row execute function public.fee_structure_charged();
create trigger fee_structure_items_charged before delete on public.fee_structure_items
  for each row execute function public.fee_structure_charged();

create trigger fee_structures_audit after insert or delete on public.fee_structures
  for each row execute function public.fees_audit('fee_structure');
create trigger fee_structure_items_audit after insert or delete on public.fee_structure_items
  for each row execute function public.fees_audit('fee_structure_item');

-- Who each fee would be charged to now, and by which payments. Only for the two functions below.
-- fee_batches.student_ids keeps everyone who was charged, so a line the office removed is not charged again.
-- A learner charged another grade's fee this year is left out: the office settles a change of grade by hand.
create function public.fee_structure_due(p_structure uuid)
returns table (item_id uuid, student_ids uuid[], due_dates date[], parts integer[], amounts integer[])
language sql stable security definer set search_path = '' as $$
  select i.id, l.ids, d.due_dates, d.parts, d.amounts
  from public.fee_structure_items i
  join public.fee_structures f on f.id = i.structure_id
  cross join lateral (
    select coalesce(pg_catalog.array_agg(s.id), '{}') as ids
    from public.students s
    left join public.classes c on c.id = s.class_id
    where s.school_id = f.school_id and s.status = 'active' and (i.grade is null or c.grade = i.grade)
      and not exists (
        select 1 from public.fee_batches b join public.fee_structure_items o on o.id = b.item_id
        where o.structure_id = f.id and s.id = any (b.student_ids) and (o.id = i.id or o.grade <> i.grade)
      )
  ) l
  cross join lateral (
    -- Any cents left over by the split go on the first payment.
    select pg_catalog.array_agg(p.due order by p.due) as due_dates,
      pg_catalog.array_agg(p.part order by p.due) as parts,
      pg_catalog.array_agg(p.cents order by p.due) as amounts
    from (
      select u.due, u.part::integer as part,
        i.amount_cents / pg_catalog.cardinality(f.due_dates)
          + case when u.part = 1 then i.amount_cents % pg_catalog.cardinality(f.due_dates) else 0 end as cents
      from pg_catalog.unnest(f.due_dates) with ordinality u(due, part)
      where i.in_parts and pg_catalog.cardinality(f.due_dates) > 1 and u.due >= (now() at time zone 'Africa/Johannesburg')::date
      union all
      select greatest(f.due_dates[1], (now() at time zone 'Africa/Johannesburg')::date), 1, i.amount_cents
      where not i.in_parts or pg_catalog.cardinality(f.due_dates) = 1
    ) p
  ) d
  where f.id = p_structure
$$;

-- For the office, before it charges: how many learners each fee still goes to, how much each, and how many have it.
create function public.fee_structure_summary(p_structure uuid)
returns table (item_id uuid, to_charge integer, each_cents bigint, charged integer)
language sql stable security definer set search_path = '' as $$
  select d.item_id,
    case when d.due_dates is null then 0 else pg_catalog.cardinality(d.student_ids) end,
    (select coalesce(sum(a), 0) from pg_catalog.unnest(d.amounts) a),
    (select coalesce(sum(b.learners), 0)::integer from public.fee_batches b where b.item_id = d.item_id)
  from public.fee_structure_due(p_structure) d
  where public.auth_role() = 'admin'
    and exists (select 1 from public.fee_structures f where f.id = p_structure and f.school_id = public.auth_school())
$$;

-- Charges what fee_structure_summary() shows, only if it still comes to the total the office confirmed. Returns how
-- many learners. `p_run` is what the app emails parents about.
create function public.charge_fee_structure(p_structure uuid, p_run uuid, p_total bigint) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid := public.auth_school();
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v_dates integer;
  v_students uuid[] := '{}';
  v_total bigint := 0;
  v_batch uuid;
  d record;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  -- Held until this commits, so two people can't both charge the same learners, or change the fees meanwhile.
  select pg_catalog.cardinality(f.due_dates) into v_dates from public.fee_structures f
  where f.id = p_structure and f.school_id = v_school for update;
  if not found then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  perform 1 from public.fee_structure_items i where i.structure_id = p_structure order by i.id for key share;

  for d in
    select x.*, i.description, i.grade, i.in_parts
    from public.fee_structure_due(p_structure) x join public.fee_structure_items i on i.id = x.item_id
    where pg_catalog.cardinality(x.student_ids) > 0 and x.due_dates is not null
  loop
    insert into public.fee_batches (school_id, description, charged_to, amount_cents, entry_date, due_date, learners, student_ids, created_by, item_id, run_id)
    values (v_school, pg_catalog.btrim(d.description),
      case when d.grade is null then 'Whole school' when d.grade = 0 then 'Grade R' else 'Grade ' || d.grade end,
      (select sum(a) from pg_catalog.unnest(d.amounts) a), v_today,
      case when pg_catalog.cardinality(d.due_dates) = 1 then d.due_dates[1] end,
      pg_catalog.cardinality(d.student_ids), d.student_ids, auth.uid(), d.item_id, p_run)
    returning id into v_batch;
    insert into public.fee_entries (school_id, student_id, batch_id, amount_cents, description, entry_date, due_date, created_by)
    select v_school, s, v_batch, p.cents,
      pg_catalog.btrim(d.description) || case when d.in_parts and v_dates > 1 then ' (' || p.part || ' of ' || v_dates || ')' else '' end,
      v_today, p.due, auth.uid()
    from pg_catalog.unnest(d.student_ids) s
    cross join rows from (pg_catalog.unnest(d.due_dates), pg_catalog.unnest(d.parts), pg_catalog.unnest(d.amounts)) p(due, part, cents);
    v_students := v_students || d.student_ids;
    v_total := v_total + pg_catalog.cardinality(d.student_ids) * (select sum(a) from pg_catalog.unnest(d.amounts) a);
  end loop;
  if v_students = '{}' then
    raise exception 'There is nobody left to charge.';
  end if;
  if v_total is distinct from p_total then
    raise exception 'The total has changed. Check the new one, then charge again.'; -- and nothing above is kept
  end if;
  return (select pg_catalog.count(distinct s) from pg_catalog.unnest(v_students) s);
end $$;

-- As before, and also for every batch of one charge_fee_structure(): one email covers them all.
create or replace function public.fee_alert_recipients(p_charge uuid)
returns table (email text, school_name text, first_names text[], student_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select p.email, sc.name, pg_catalog.array_agg(s.first_name order by s.first_name, s.id), pg_catalog.array_agg(s.id order by s.first_name, s.id)
  from public.fee_entries e
  join public.students s on s.id = e.student_id and s.status = 'active'
  join public.schools sc on sc.id = e.school_id and sc.parent_email_alerts
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent' and p.status = 'active' and p.email_alerts
  join auth.users u on u.id = p.id and u.email_confirmed_at is not null
  where (e.id = p_charge or e.batch_id = p_charge or e.batch_id in (select b.id from public.fee_batches b where b.run_id = p_charge))
    and e.amount_cents > 0
    and not exists (
      select 1 from public.fee_entries o
      where o.student_id = e.student_id and o.amount_cents > 0
        and o.created_at >= e.created_at - interval '1 hour' and (o.created_at, o.id) < (e.created_at, e.id)
    )
  group by p.id, sc.id
  order by p.id
$$;

revoke execute on function
  public.fee_structure_due(uuid), public.fee_structure_summary(uuid), public.charge_fee_structure(uuid, uuid, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.fee_structure_summary(uuid), public.charge_fee_structure(uuid, uuid, bigint) to authenticated;
