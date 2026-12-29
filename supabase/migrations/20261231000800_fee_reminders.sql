-- Fee due dates and reminders.
--   fee_entries.due_date / fee_batches.due_date  when a charge must be paid. Charges from before this have none
--                      and are never overdue.
--   fee_arrangements   a learner whose family agreed something with the school: no reminder, no notice.
--   fee_reminders      each time the office reminded parents.
--   fee_reminder_emails  when each parent was last emailed one, at most once in 7 days. The app records it before
--                      sending and undoes that if the email fails, so that parent can be reminded again.
-- Payments and discounts cover the charges with a due date first, earliest first. An account is overdue by what
-- they leave open of charges due before today. Teachers still see nothing about fees.

alter table public.fee_batches add column due_date date;
alter table public.fee_entries
  add column due_date date,
  add constraint fee_entries_due_date check (due_date is null or (amount_cents > 0 and due_date >= entry_date));

create table public.fee_arrangements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null unique references public.students (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index fee_arrangements_school_idx on public.fee_arrangements (school_id);
create index fee_arrangements_created_by_idx on public.fee_arrangements (created_by);

create table public.fee_reminders (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  parents integer not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index fee_reminders_school_idx on public.fee_reminders (school_id, created_at);
create index fee_reminders_created_by_idx on public.fee_reminders (created_by);

create table public.fee_reminder_emails (
  school_id uuid not null references public.schools (id),
  parent_id uuid not null references public.profiles (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (parent_id, school_id)
);
create index fee_reminder_emails_school_idx on public.fee_reminder_emails (school_id, sent_at);

alter table public.fee_arrangements enable row level security;
alter table public.fee_reminder_emails enable row level security; -- no policies: only the app's own sender uses it
alter table public.fee_reminders enable row level security;
revoke all on public.fee_arrangements, public.fee_reminders, public.fee_reminder_emails from anon, authenticated;
grant select, insert, update, delete on public.fee_reminder_emails to service_role;
grant select, insert, delete on public.fee_arrangements to authenticated;
grant select on public.fee_reminders to authenticated;

create policy fee_arrangements_admin_select on public.fee_arrangements
  for select to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());
create policy fee_arrangements_admin_insert on public.fee_arrangements
  for insert to authenticated
  with check (school_id = public.auth_school() and created_by = auth.uid() and public.admin_of_student(student_id));
create policy fee_arrangements_admin_delete on public.fee_arrangements
  for delete to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());
create policy fee_reminders_admin_select on public.fee_reminders
  for select to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());

create trigger fee_arrangements_audit after insert or delete on public.fee_arrangements
  for each row execute function public.fees_audit('fee_arrangement');
create trigger fee_reminders_audit after insert on public.fee_reminders
  for each row execute function public.fees_audit('fee_reminder');

-- What each learner's account is overdue by. Only for the functions below: nobody can read it directly.
create view public.overdue_fees with (security_invoker = true) as
  select e.student_id, sum(e.amount_cents) as overdue_cents
  from public.fee_entries e
  where e.amount_cents < 0 or e.due_date < (now() at time zone 'Africa/Johannesburg')::date
  group by e.student_id
  having sum(e.amount_cents) > 0;
revoke all on public.overdue_fees from anon, authenticated, service_role;

-- charge_fees() as before, with a due date. The default keeps the version of the app already live working.
drop function public.charge_fees(public.announcement_audience, smallint, uuid, text, integer, date, uuid);
create function public.charge_fees(
  p_audience public.announcement_audience, p_grade smallint, p_class uuid,
  p_description text, p_amount_cents integer, p_date date,
  p_batch uuid default pg_catalog.gen_random_uuid(), p_due date default null
) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid := public.auth_school();
  v_students uuid[];
  v_to text;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Enter an amount above zero.';
  end if;

  select pg_catalog.array_agg(s.id) into v_students
  from public.students s
  left join public.classes c on c.id = s.class_id
  where s.school_id = v_school
    and s.status = 'active'
    and case p_audience
          when 'school' then true
          when 'grade' then c.grade = p_grade
          when 'class' then s.class_id = p_class
          else false
        end;
  if v_students is null then
    raise exception 'There are no active learners to charge.';
  end if;

  v_to := case p_audience
    when 'school' then 'Whole school'
    when 'grade' then case when p_grade = 0 then 'Grade R' else 'Grade ' || p_grade end
    else (select c.name from public.classes c where c.id = p_class)
  end;
  insert into public.fee_batches (id, school_id, description, charged_to, amount_cents, entry_date, due_date, learners, student_ids, created_by)
  values (p_batch, v_school, pg_catalog.btrim(p_description), v_to, p_amount_cents, p_date, p_due, pg_catalog.cardinality(v_students), v_students, auth.uid());
  insert into public.fee_entries (school_id, student_id, batch_id, amount_cents, description, entry_date, due_date, created_by)
  select v_school, s, p_batch, p_amount_cents, pg_catalog.btrim(p_description), p_date, p_due, auth.uid()
  from pg_catalog.unnest(v_students) s;
  return pg_catalog.cardinality(v_students);
end $$;

-- fee_balances() as before, with what is overdue and who has an arrangement.
drop function public.fee_balances();
create function public.fee_balances()
returns table (student_id uuid, student_name text, admission_number text, class_name text, withdrawn boolean, balance_cents bigint, overdue_cents bigint, arrangement boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.first_name || ' ' || s.last_name, s.admission_number, c.name, s.status <> 'active', sum(e.amount_cents),
    coalesce((select o.overdue_cents from public.overdue_fees o where o.student_id = s.id), 0),
    exists (select 1 from public.fee_arrangements a where a.student_id = s.id)
  from public.fee_entries e
  join public.students s on s.id = e.student_id
  left join public.classes c on c.id = s.class_id
  where public.auth_role() = 'admin' and e.school_id = public.auth_school()
  group by s.id, c.name
  having sum(e.amount_cents) <> 0
  order by sum(e.amount_cents) desc, s.last_name, s.first_name, s.id
$$;

-- For the signed-in parent: each child with something overdue, or due within 14 days (the first of those).
create function public.parent_fees_due()
returns table (student_id uuid, first_name text, overdue_cents bigint, next_due date, next_cents bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, s.first_name, coalesce(o.overdue_cents, 0), n.due_date, n.cents
  from public.guardianships g
  join public.students s on s.id = g.student_id
  left join public.overdue_fees o on o.student_id = s.id
  left join lateral (
    -- What is open once everything due up to that day is counted, less what is already overdue.
    select d.due_date, d.due_so_far + d.paid - coalesce(o.overdue_cents, 0) as cents
    from (
      select e.due_date, sum(sum(e.amount_cents)) over (order by e.due_date) as due_so_far,
        (select coalesce(sum(p.amount_cents), 0) from public.fee_entries p where p.student_id = s.id and p.amount_cents < 0) as paid
      from public.fee_entries e
      where e.student_id = s.id and e.due_date is not null
      group by e.due_date
    ) d
    where d.due_date between (now() at time zone 'Africa/Johannesburg')::date and (now() at time zone 'Africa/Johannesburg')::date + 14
      and d.due_so_far + d.paid - coalesce(o.overdue_cents, 0) > 0
    order by d.due_date limit 1
  ) n on true
  where g.parent_id = auth.uid() and public.guards_active_student(s.id)
    and not exists (select 1 from public.fee_arrangements a where a.student_id = s.id)
    and (o.overdue_cents is not null or n.due_date is not null)
  order by s.first_name, s.id
$$;

-- Parents of active learners with something overdue and no arrangement, by the same rules as the other alerts,
-- unless they were emailed a reminder in the last 7 days.
create function public.fee_reminder_recipients(p_school uuid)
returns table (parent_id uuid, email text, school_name text, first_names text[], student_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select p.id, p.email, sc.name, pg_catalog.array_agg(s.first_name order by s.first_name, s.id), pg_catalog.array_agg(s.id order by s.first_name, s.id)
  from public.overdue_fees o
  join public.students s on s.id = o.student_id and s.status = 'active'
  join public.schools sc on sc.id = s.school_id and sc.parent_email_alerts
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent' and p.status = 'active' and p.email_alerts
  join auth.users u on u.id = p.id and u.email_confirmed_at is not null
  where s.school_id = p_school
    and not exists (select 1 from public.fee_arrangements a where a.student_id = s.id)
    and not exists (
      select 1 from public.fee_reminder_emails m
      where m.parent_id = p.id and m.school_id = p_school and m.sent_at > now() - interval '7 days'
    )
  group by p.id, sc.id
  order by p.id
$$;

-- Records a reminder and returns how many parents it goes to. The app has stopped sending one well within 10 minutes
-- (SEND_BUDGET_MS); until then nobody can start another, so no parent is emailed twice.
create function public.remind_fees() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid := public.auth_school();
  v_parents integer;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  -- Held until this commits, so two people can't both send one.
  perform 1 from public.schools s where s.id = v_school for no key update;
  if exists (select 1 from public.fee_reminders r where r.school_id = v_school and r.created_at > now() - interval '10 minutes') then
    raise exception 'A reminder is already going out. Try again in 10 minutes.';
  end if;
  select pg_catalog.count(*) into v_parents from public.fee_reminder_recipients(v_school);
  if v_parents = 0 then
    if exists (select 1 from public.fee_reminder_emails m where m.school_id = v_school and m.sent_at > now() - interval '7 days') then
      raise exception 'Parents were already reminded in the last 7 days.';
    end if;
    raise exception 'There is nobody to email: parent emails are off, or no parent with overdue fees has an account.';
  end if;
  insert into public.fee_reminders (school_id, parents, created_by) values (v_school, v_parents, auth.uid());
  return v_parents;
end $$;

revoke execute on function
  public.charge_fees(public.announcement_audience, smallint, uuid, text, integer, date, uuid, date),
  public.fee_balances(), public.parent_fees_due(), public.remind_fees(), public.fee_reminder_recipients(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.charge_fees(public.announcement_audience, smallint, uuid, text, integer, date, uuid, date),
  public.fee_balances(), public.parent_fees_due(), public.remind_fees()
  to authenticated;
grant execute on function public.fee_reminder_recipients(uuid) to service_role;
