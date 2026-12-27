-- Homework for a class, and each learner's school fees account.
--   homework     set by a teacher of the class; read by the class's teachers and parents
--                of its active learners. No editing: remove it and set it again.
--   fee_entries  one line of a learner's account in cents: above zero is owed, below zero is paid.
--                Admins write; the learner's parents read. Teachers see nothing.
--   fee_batches  one fee charged to the school, a grade or a class; removing it removes its lines.
-- No money moves through EduFlow: admins record payments made to the school.

-- ---------------------------------------------------------------------------
-- Homework
-- ---------------------------------------------------------------------------
create table public.homework (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  class_id uuid not null references public.classes (id) on delete cascade,
  title text not null,
  details text not null default '',
  due_date date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint homework_title_length check (pg_catalog.char_length(pg_catalog.btrim(title)) between 1 and 120),
  constraint homework_details_length check (pg_catalog.char_length(details) <= 2000)
);
create index homework_class_idx on public.homework (class_id, due_date);
create index homework_school_idx on public.homework (school_id);
create index homework_created_by_idx on public.homework (created_by);

-- Caller is a parent of an active learner in this class.
create function public.parent_of_class(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.auth_role() = 'parent', false) and exists (
    select 1 from public.guardianships g
    join public.students s on s.id = g.student_id
    where g.parent_id = auth.uid() and s.class_id = p_class
      and s.status = 'active' and s.school_id = public.auth_school()
  )
$$;
revoke execute on function public.parent_of_class(uuid) from public, anon;
grant execute on function public.parent_of_class(uuid) to authenticated;

alter table public.homework enable row level security;
revoke all on public.homework from anon, authenticated;
grant select, insert, delete on public.homework to authenticated;

create policy homework_teacher_select on public.homework
  for select to authenticated
  using (public.auth_role() = 'teacher' and public.teaches_class(class_id));

create policy homework_parent_select on public.homework
  for select to authenticated
  using (public.parent_of_class(class_id));

create policy homework_teacher_insert on public.homework
  for insert to authenticated
  with check (
    public.auth_role() = 'teacher'
    and school_id = public.auth_school()
    and created_by = auth.uid()
    and public.teaches_class(class_id)
  );

create policy homework_teacher_delete on public.homework
  for delete to authenticated
  using (public.auth_role() = 'teacher' and public.teaches_class(class_id));

-- ---------------------------------------------------------------------------
-- Fees
-- ---------------------------------------------------------------------------
alter table public.schools
  add column fee_payment_details text,
  add constraint schools_fee_payment_details_length check (pg_catalog.char_length(fee_payment_details) <= 500);

create table public.fee_batches (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  description text not null,
  charged_to text not null,
  amount_cents integer not null,
  entry_date date not null,
  learners integer not null,
  student_ids uuid[] not null, -- who was charged; the audit log keeps this after a removal
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index fee_batches_school_idx on public.fee_batches (school_id, created_at);
create index fee_batches_created_by_idx on public.fee_batches (created_by);

create table public.fee_entries (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id) on delete cascade,
  batch_id uuid references public.fee_batches (id) on delete cascade,
  amount_cents integer not null,
  description text not null,
  entry_date date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint fee_entries_amount check (amount_cents <> 0 and amount_cents between -100000000 and 100000000),
  constraint fee_entries_description_length check (pg_catalog.char_length(pg_catalog.btrim(description)) between 1 and 120)
);
create index fee_entries_student_idx on public.fee_entries (student_id, entry_date);
create index fee_entries_batch_idx on public.fee_entries (batch_id);
create index fee_entries_school_idx on public.fee_entries (school_id);
create index fee_entries_created_by_idx on public.fee_entries (created_by);

-- Caller is an admin of this learner's school.
create function public.admin_of_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.auth_role() = 'admin', false) and exists (
    select 1 from public.students s where s.id = p_student and s.school_id = public.auth_school()
  )
$$;
revoke execute on function public.admin_of_student(uuid) from public, anon;
grant execute on function public.admin_of_student(uuid) to authenticated;

alter table public.fee_batches enable row level security;
alter table public.fee_entries enable row level security;
revoke all on public.fee_batches, public.fee_entries from anon, authenticated;
grant select, delete on public.fee_batches to authenticated;
grant select, insert, delete on public.fee_entries to authenticated;

create policy fee_batches_admin_select on public.fee_batches
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy fee_batches_admin_delete on public.fee_batches
  for delete to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy fee_entries_admin_select on public.fee_entries
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy fee_entries_parent_select on public.fee_entries
  for select to authenticated
  using (public.guards_active_student(student_id));

-- One learner at a time; charge_fees() below is the only way to add lines to a batch.
create policy fee_entries_admin_insert on public.fee_entries
  for insert to authenticated
  with check (
    school_id = public.auth_school()
    and created_by = auth.uid()
    and batch_id is null
    and public.admin_of_student(student_id)
  );

create policy fee_entries_admin_delete on public.fee_entries
  for delete to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- Charges every active learner in the school, a grade or a class. Returns how many.
create function public.charge_fees(
  p_audience public.announcement_audience, p_grade smallint, p_class uuid,
  p_description text, p_amount_cents integer, p_date date
) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid := public.auth_school();
  v_students uuid[];
  v_batch uuid;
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
  insert into public.fee_batches (school_id, description, charged_to, amount_cents, entry_date, learners, student_ids, created_by)
  values (v_school, pg_catalog.btrim(p_description), v_to, p_amount_cents, p_date, pg_catalog.cardinality(v_students), v_students, auth.uid())
  returning id into v_batch;
  insert into public.fee_entries (school_id, student_id, batch_id, amount_cents, description, entry_date, created_by)
  select v_school, s, v_batch, p_amount_cents, pg_catalog.btrim(p_description), p_date, auth.uid()
  from pg_catalog.unnest(v_students) s;
  return pg_catalog.cardinality(v_students);
end $$;

-- Every learner of the admin's school whose account is not settled, most owed first.
create function public.fee_balances()
returns table (student_id uuid, student_name text, admission_number text, class_name text, withdrawn boolean, balance_cents bigint)
language sql stable security definer set search_path = '' as $$
  select s.id, s.first_name || ' ' || s.last_name, s.admission_number, c.name, s.status <> 'active', sum(e.amount_cents)
  from public.fee_entries e
  join public.students s on s.id = e.student_id
  left join public.classes c on c.id = s.class_id
  where public.auth_role() = 'admin' and e.school_id = public.auth_school()
  group by s.id, c.name
  having sum(e.amount_cents) <> 0
  order by sum(e.amount_cents) desc, s.last_name, s.first_name, s.id
$$;

revoke execute on function
  public.charge_fees(public.announcement_audience, smallint, uuid, text, integer, date), public.fee_balances()
  from public, anon, service_role;
grant execute on function
  public.charge_fees(public.announcement_audience, smallint, uuid, text, integer, date), public.fee_balances()
  to authenticated;

-- Audit: every batch, every single line, every removal, and any change to where parents pay.
create function public.fees_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'schools' then
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (new.id, auth.uid(), 'school.fee_payment_details_changed', 'school', new.id,
            pg_catalog.jsonb_build_object('from', old.fee_payment_details, 'to', new.fee_payment_details));
  elsif tg_op = 'INSERT' then
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (new.school_id, auth.uid(), tg_argv[0] || '.added', tg_argv[0], new.id, pg_catalog.to_jsonb(new));
  else
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (old.school_id, auth.uid(), tg_argv[0] || '.removed', tg_argv[0], old.id, pg_catalog.to_jsonb(old));
  end if;
  return null;
end $$;

create trigger fee_batches_audit
  after insert or delete on public.fee_batches
  for each row execute function public.fees_audit('fee_batch');

create trigger fee_entries_audit_insert
  after insert on public.fee_entries
  for each row when (new.batch_id is null)
  execute function public.fees_audit('fee_entry');

-- Not the lines a batch removal takes with it: the batch's own row covers those.
create trigger fee_entries_audit_delete
  after delete on public.fee_entries
  for each row when (pg_catalog.pg_trigger_depth() = 0)
  execute function public.fees_audit('fee_entry');

create trigger schools_fee_payment_details_audit
  after update on public.schools
  for each row when (old.fee_payment_details is distinct from new.fee_payment_details)
  execute function public.fees_audit();

revoke execute on function public.fees_audit() from public, anon, authenticated, service_role;
