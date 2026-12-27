-- The school calendar: term dates, sports days, parent evenings.
-- Admins add and remove events for the school, a grade or a class. Who reads them follows the
-- same rules as announcements (teacher_/parent_reads_announcement). No editing: remove and add again.

create table public.school_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  title text not null,
  details text not null default '',
  starts_on date not null,
  ends_on date not null,
  start_time time,
  audience public.announcement_audience not null default 'school',
  grade smallint,
  class_id uuid references public.classes (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint school_events_title_length check (pg_catalog.char_length(pg_catalog.btrim(title)) between 1 and 120),
  constraint school_events_details_length check (pg_catalog.char_length(details) <= 1000),
  constraint school_events_dates check (ends_on between starts_on and starts_on + 366),
  constraint school_events_grade_range check (grade between 0 and 12),
  constraint school_events_audience_target check (
    (audience = 'school' and grade is null and class_id is null)
    or (audience = 'grade' and grade is not null and class_id is null)
    or (audience = 'class' and class_id is not null and grade is null)
  )
);
create index school_events_school_idx on public.school_events (school_id, ends_on);
create index school_events_class_idx on public.school_events (class_id);
create index school_events_created_by_idx on public.school_events (created_by);

alter table public.school_events enable row level security;
revoke all on public.school_events from anon, authenticated;
grant select, insert, delete on public.school_events to authenticated;

create policy school_events_admin_select on public.school_events
  for select to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy school_events_teacher_select on public.school_events
  for select to authenticated
  using (public.teacher_reads_announcement(school_id, audience, grade, class_id));

create policy school_events_parent_select on public.school_events
  for select to authenticated
  using (public.parent_reads_announcement(school_id, audience, grade, class_id));

create policy school_events_admin_insert on public.school_events
  for insert to authenticated
  with check (
    public.auth_role() = 'admin'
    and school_id = public.auth_school()
    and created_by = auth.uid()
    -- Admins only see their own school's classes, so this also keeps other schools' classes out.
    and (class_id is null or exists (select 1 from public.classes c where c.id = class_id and c.school_id = public.auth_school()))
  );

create policy school_events_admin_delete on public.school_events
  for delete to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school());
