-- Parents tell the school a child will be away, before the register is taken.
-- The learner's parents, class teachers, grade head and school admins read a report. It only
-- suggests a status on the register: the teacher still decides what is recorded.

create table public.absence_reports (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id) on delete cascade,
  from_date date not null,
  to_date date not null,
  reason text not null default '',
  reported_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint absence_reports_dates check (to_date between from_date and from_date + 30),
  constraint absence_reports_reason_length check (pg_catalog.char_length(reason) <= 200),
  constraint absence_reports_once unique (student_id, from_date)
);
create index absence_reports_school_idx on public.absence_reports (school_id, to_date);
create index absence_reports_reported_by_idx on public.absence_reports (reported_by);

alter table public.absence_reports enable row level security;
revoke all on public.absence_reports from anon, authenticated;
grant select, insert, delete on public.absence_reports to authenticated;

create policy absence_reports_parent_select on public.absence_reports
  for select to authenticated
  using (public.guards_active_student(student_id));

create policy absence_reports_teacher_select on public.absence_reports
  for select to authenticated
  using (public.auth_role() = 'teacher' and (public.teaches_student(student_id) or public.heads_student(student_id)));

create policy absence_reports_admin_select on public.absence_reports
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- From today (South African time) up to 90 days ahead; past days are the register's business.
create policy absence_reports_parent_insert on public.absence_reports
  for insert to authenticated
  with check (
    public.guards_active_student(student_id)
    and school_id = public.auth_school()
    and reported_by = auth.uid()
    and from_date between (now() at time zone 'Africa/Johannesburg')::date and (now() at time zone 'Africa/Johannesburg')::date + 90
  );

-- A parent can take back their own report until it is over.
create policy absence_reports_parent_delete on public.absence_reports
  for delete to authenticated
  using (
    public.guards_active_student(student_id)
    and reported_by = auth.uid()
    and to_date >= (now() at time zone 'Africa/Johannesburg')::date
  );
