-- Marks and report cards.
--   assessments      a test or task a teacher of the class sets for a term. Parents see their own child's
--                    mark once it is shared.
--   marks            one learner's mark; no row means no mark (absent, exempt), which never counts against them.
--   report_comments  the teachers' comment on a learner's term.
--   report_cards     what parents get: a fixed copy the office releases per class and term. Changing marks
--                    later changes nothing until it is released again.
-- A class belongs to one school year, so class + term says which report it is.
-- Marks, comments and reports are written only by the functions below.

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  class_id uuid not null references public.classes (id) on delete cascade,
  term smallint not null,
  subject text not null,
  title text not null,
  out_of smallint not null,
  date date not null,
  shared boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint assessments_term check (term between 1 and 4),
  constraint assessments_subject_length check (pg_catalog.char_length(pg_catalog.btrim(subject)) between 1 and 60),
  constraint assessments_title_length check (pg_catalog.char_length(pg_catalog.btrim(title)) between 1 and 120),
  constraint assessments_out_of check (out_of between 1 and 1000)
);
create index assessments_class_idx on public.assessments (class_id, term, date);
create index assessments_school_idx on public.assessments (school_id);
create index assessments_created_by_idx on public.assessments (created_by);

create table public.marks (
  assessment_id uuid not null references public.assessments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  mark numeric(5, 1) not null,
  primary key (assessment_id, student_id),
  constraint marks_not_negative check (mark >= 0)
);
create index marks_student_idx on public.marks (student_id);

create table public.report_comments (
  -- Its own id: a key made of class_id and student_id would make the API see a second link between
  -- classes and students, and refuse every existing query that joins them.
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  term smallint not null,
  comment text not null,
  constraint report_comments_once unique (class_id, term, student_id),
  constraint report_comments_term check (term between 1 and 4),
  constraint report_comments_length check (pg_catalog.char_length(comment) between 1 and 600)
);
create index report_comments_student_idx on public.report_comments (student_id);

create table public.report_cards (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null,
  school_id uuid not null references public.schools (id),
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  term smallint not null,
  class_name text not null,
  academic_year text not null,
  subjects jsonb not null,
  comment text not null,
  released_at timestamptz not null default now(),
  constraint report_cards_once unique (class_id, term, student_id)
);
create index report_cards_student_idx on public.report_cards (student_id);
create index report_cards_school_idx on public.report_cards (school_id);
create index report_cards_release_idx on public.report_cards (release_id);

-- ---------------------------------------------------------------------------
-- Who reads what
-- ---------------------------------------------------------------------------

-- Caller may work with this class's marks: its teachers, and the school's admins.
create function public.works_with_marks(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.classes c
    where c.id = p_class and c.school_id = public.auth_school()
      and (public.auth_role() = 'admin' or (public.auth_role() = 'teacher' and public.teaches_class(c.id)))
  )
$$;

-- The class of an assessment (without RLS, so the marks policy doesn't depend on the assessments one).
create function public.assessment_class(p_assessment uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select a.class_id from public.assessments a where a.id = p_assessment
$$;

-- Caller is a parent whose active child has a mark in this shared assessment.
create function public.parent_sees_assessment(p_assessment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.assessments a
    join public.marks m on m.assessment_id = a.id
    where a.id = p_assessment and a.shared and public.guards_active_student(m.student_id)
  )
$$;

revoke execute on function public.works_with_marks(uuid), public.assessment_class(uuid), public.parent_sees_assessment(uuid) from public, anon;
grant execute on function public.works_with_marks(uuid), public.assessment_class(uuid), public.parent_sees_assessment(uuid) to authenticated;

alter table public.assessments enable row level security;
alter table public.marks enable row level security;
alter table public.report_comments enable row level security;
alter table public.report_cards enable row level security;
revoke all on public.assessments, public.marks, public.report_comments, public.report_cards from anon, authenticated;
grant select, insert, delete on public.assessments to authenticated;
grant select on public.marks, public.report_comments to authenticated;
grant select, delete on public.report_cards to authenticated;

create policy assessments_staff_select on public.assessments
  for select to authenticated using (public.works_with_marks(class_id));
create policy assessments_parent_select on public.assessments
  for select to authenticated using (public.parent_sees_assessment(id));
create policy assessments_teacher_insert on public.assessments
  for insert to authenticated
  with check (
    public.auth_role() = 'teacher'
    and public.works_with_marks(class_id)
    and school_id = public.auth_school()
    and created_by = auth.uid()
    and not shared
    and exists (select 1 from public.classes c where c.id = class_id and c.archived_at is null)
  );
create policy assessments_teacher_delete on public.assessments
  for delete to authenticated
  using (
    public.auth_role() = 'teacher' and public.works_with_marks(class_id)
    and exists (select 1 from public.classes c where c.id = class_id and c.archived_at is null)
  );

create policy marks_staff_select on public.marks
  for select to authenticated using (public.works_with_marks(public.assessment_class(assessment_id)));
create policy marks_parent_select on public.marks
  for select to authenticated using (public.guards_active_student(student_id) and public.parent_sees_assessment(assessment_id));

create policy report_comments_staff_select on public.report_comments
  for select to authenticated using (public.works_with_marks(class_id));

create policy report_cards_staff_select on public.report_cards
  for select to authenticated using (public.works_with_marks(class_id));
create policy report_cards_parent_select on public.report_cards
  for select to authenticated using (public.guards_active_student(student_id));
-- An admin takes back a report released by mistake.
create policy report_cards_admin_delete on public.report_cards
  for delete to authenticated using (public.auth_role() = 'admin' and school_id = public.auth_school());

-- ---------------------------------------------------------------------------
-- Writing
-- ---------------------------------------------------------------------------

-- A teacher of this class that is not archived, or an error.
create function public.require_marks_teacher(p_class uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.auth_role() is distinct from 'teacher' or not public.works_with_marks(p_class) then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if exists (select 1 from public.classes c where c.id = p_class and c.archived_at is not null) then
    raise exception 'This class is archived. Its marks can''t be changed.';
  end if;
end $$;

-- Saves the marks of the class's current learners: p_rows is [{student_id, mark}], with null for no mark.
create function public.save_marks(p_assessment uuid, p_shared boolean, p_rows jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_a public.assessments%rowtype;
begin
  select * into v_a from public.assessments a where a.id = p_assessment;
  perform public.require_marks_teacher(v_a.class_id);

  if exists (
    select 1 from pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid, mark numeric)
    where not exists (select 1 from public.students s where s.id = r.student_id and s.class_id = v_a.class_id and s.status = 'active')
  ) then
    raise exception 'The class list has changed. Reload the page and try again.';
  end if;
  if exists (select 1 from pg_catalog.jsonb_to_recordset(p_rows) r(mark numeric) where r.mark < 0 or r.mark > v_a.out_of) then
    raise exception 'Marks must be between 0 and %.', v_a.out_of;
  end if;

  delete from public.marks m
  using pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid, mark numeric)
  where m.assessment_id = p_assessment and m.student_id = r.student_id and r.mark is null;
  insert into public.marks (assessment_id, student_id, mark)
  select p_assessment, r.student_id, r.mark
  from pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid, mark numeric)
  where r.mark is not null
  on conflict (assessment_id, student_id) do update set mark = excluded.mark;
  update public.assessments a set shared = p_shared where a.id = p_assessment;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_a.school_id, auth.uid(), 'marks.saved', 'assessment', p_assessment,
          pg_catalog.jsonb_build_object('subject', v_a.subject, 'title', v_a.title, 'term', v_a.term, 'shared', p_shared));
end $$;

-- Saves the term comments: p_rows is [{student_id, comment}]; an empty comment removes it.
create function public.save_report_comments(p_class uuid, p_term smallint, p_rows jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_marks_teacher(p_class);
  if exists (
    select 1 from pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid)
    where not exists (select 1 from public.students s where s.id = r.student_id and s.class_id = p_class and s.status = 'active')
  ) then
    raise exception 'The class list has changed. Reload the page and try again.';
  end if;
  delete from public.report_comments c
  using pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid)
  where c.class_id = p_class and c.term = p_term and c.student_id = r.student_id;
  insert into public.report_comments (class_id, student_id, term, comment)
  select p_class, r.student_id, p_term, pg_catalog.btrim(r.comment)
  from pg_catalog.jsonb_to_recordset(p_rows) r(student_id uuid, comment text)
  where pg_catalog.btrim(coalesce(r.comment, '')) <> '';
end $$;

-- What each active learner's report for the term says now. A subject's percentage is all marks earned out
-- of all marks available, so a test out of 50 counts five times a quiz out of 10.
create function public.report_preview(p_class uuid, p_term smallint)
returns table (student_id uuid, subjects jsonb, comment text)
language sql stable security definer set search_path = '' as $$
  select s.id,
    coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('subject', x.subject, 'percent', x.percent) order by x.subject)
      from (
        select min(pg_catalog.btrim(a.subject) collate "C") as subject, pg_catalog.round(100 * sum(m.mark) / sum(a.out_of)) as percent
        from public.assessments a
        join public.marks m on m.assessment_id = a.id
        where a.class_id = p_class and a.term = p_term and m.student_id = s.id
        group by pg_catalog.lower(pg_catalog.btrim(a.subject))
      ) x
    ), '[]'::jsonb),
    coalesce((select c.comment from public.report_comments c where c.class_id = p_class and c.term = p_term and c.student_id = s.id), '')
  from public.students s
  where s.class_id = p_class and s.status = 'active' and public.works_with_marks(p_class)
$$;

-- An admin releases (or releases again) a class's reports to parents. Learners without marks get none.
create function public.release_reports(p_class uuid, p_term smallint) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_release uuid := pg_catalog.gen_random_uuid();
  v_count integer;
begin
  if public.auth_role() is distinct from 'admin' or not public.works_with_marks(p_class) then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if p_term is null or p_term not between 1 and 4 then
    raise exception 'Choose a term.';
  end if;
  if exists (select 1 from public.classes c where c.id = p_class and c.academic_year is null) then
    raise exception 'This class has no academic year. Edit the class to add one, then release the reports.';
  end if;

  -- A learner still in the class whose marks were all removed since the last release has no report any more.
  -- Learners who have left the class keep the report they were given.
  delete from public.report_cards rc
  using public.report_preview(p_class, p_term) p
  where rc.class_id = p_class and rc.term = p_term and rc.student_id = p.student_id and p.subjects = '[]'::jsonb;
  insert into public.report_cards (release_id, school_id, class_id, student_id, term, class_name, academic_year, subjects, comment)
  select v_release, c.school_id, c.id, p.student_id, p_term, c.name, c.academic_year, p.subjects, p.comment
  from public.report_preview(p_class, p_term) p
  join public.classes c on c.id = p_class
  where p.subjects <> '[]'::jsonb
  on conflict (class_id, term, student_id) do update
    set release_id = excluded.release_id, class_name = excluded.class_name, academic_year = excluded.academic_year,
        subjects = excluded.subjects, comment = excluded.comment, released_at = pg_catalog.now();
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'There are no marks for this class and term yet.';
  end if;

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (public.auth_school(), auth.uid(), 'reports.released', 'class', p_class,
          pg_catalog.jsonb_build_object('term', p_term, 'learners', v_count));
  return v_release;
end $$;

revoke execute on function
  public.require_marks_teacher(uuid), public.save_marks(uuid, boolean, jsonb), public.save_report_comments(uuid, smallint, jsonb),
  public.report_preview(uuid, smallint), public.release_reports(uuid, smallint)
  from public, anon, authenticated;
grant execute on function
  public.save_marks(uuid, boolean, jsonb), public.save_report_comments(uuid, smallint, jsonb),
  public.report_preview(uuid, smallint), public.release_reports(uuid, smallint)
  to authenticated;

-- Parents to tell about a release: one row each, naming their own children in it (as for homework and fees).
create function public.report_alert_recipients(p_release uuid)
returns table (email text, school_name text, first_names text[], student_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select p.email, sc.name, pg_catalog.array_agg(s.first_name order by s.first_name, s.id), pg_catalog.array_agg(s.id order by s.first_name, s.id)
  from public.report_cards r
  join public.students s on s.id = r.student_id and s.status = 'active'
  join public.schools sc on sc.id = r.school_id and sc.parent_email_alerts
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent' and p.status = 'active' and p.email_alerts
  join auth.users u on u.id = p.id and u.email_confirmed_at is not null
  where r.release_id = p_release
  group by p.id, sc.id
  order by p.id
$$;
revoke execute on function public.report_alert_recipients(uuid) from public, anon, authenticated;
grant execute on function public.report_alert_recipients(uuid) to service_role;
