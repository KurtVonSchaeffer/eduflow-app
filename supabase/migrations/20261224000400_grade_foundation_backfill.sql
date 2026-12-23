-- Grade R–12 foundation, part 4: backfill existing schools. No drops, no deletes.
-- classes_archive_guard blocks UPDATEs on archived classes, so it is disabled only for
-- the class FK backfill and re-enabled before the migration commits.

-- Existing class years must fit academic_years.label (1–20 characters after trim).
do $$
declare
  v_id uuid;
  v_label text;
begin
  select c.id, c.academic_year into v_id, v_label
    from public.classes c
   where c.academic_year is not null
     and pg_catalog.char_length(pg_catalog.btrim(c.academic_year)) > 20
   limit 1;
  if found then
    raise exception 'classes.academic_year "%" on class % is longer than 20 characters and cannot be stored in academic_years.label',
      v_label, v_id;
  end if;
end $$;

-- 1. Grades 0–12 for every school.
select public.seed_school_grades(s.id) from public.schools s;

-- Link school_phases.phase_id for any CAPS-named phases created before part 1's name match
-- (already done in part 1) and refresh grades.school_phase_id.
update public.grades g
   set school_phase_id = sp.id
  from public.school_phases sp
 where g.school_id = sp.school_id
   and g.ordinal between sp.min_grade and sp.max_grade
   and g.school_phase_id is distinct from sp.id;

-- 2. Academic years from distinct class labels (including archived classes).
insert into public.academic_years (school_id, label, starts_on, ends_on, is_current)
select distinct c.school_id,
       pg_catalog.btrim(c.academic_year),
       case
         when pg_catalog.btrim(c.academic_year) ~ '^\d{4}-\d{4}$'
           then pg_catalog.make_date(pg_catalog.split_part(pg_catalog.btrim(c.academic_year), '-', 1)::int, 1, 1)
         when pg_catalog.btrim(c.academic_year) ~ '^\d{4}$'
           then pg_catalog.make_date(pg_catalog.btrim(c.academic_year)::int, 1, 1)
         else pg_catalog.date_trunc('year', pg_catalog.now())::date
       end,
       case
         when pg_catalog.btrim(c.academic_year) ~ '^\d{4}-\d{4}$'
           then pg_catalog.make_date(pg_catalog.split_part(pg_catalog.btrim(c.academic_year), '-', 1)::int, 12, 31)
         when pg_catalog.btrim(c.academic_year) ~ '^\d{4}$'
           then pg_catalog.make_date(pg_catalog.btrim(c.academic_year)::int, 12, 31)
         else (pg_catalog.date_trunc('year', pg_catalog.now()) + interval '1 year' - interval '1 day')::date
       end,
       false
  from public.classes c
 where c.academic_year is not null and pg_catalog.btrim(c.academic_year) <> ''
on conflict (school_id, label) do nothing;

-- Schools with no labelled year: one year labelled with the current calendar year.
insert into public.academic_years (school_id, label, starts_on, ends_on, is_current)
select s.id,
       pg_catalog.to_char(pg_catalog.now(), 'YYYY'),
       pg_catalog.make_date(pg_catalog.to_char(pg_catalog.now(), 'YYYY')::int, 1, 1),
       pg_catalog.make_date(pg_catalog.to_char(pg_catalog.now(), 'YYYY')::int, 12, 31),
       false
  from public.schools s
 where not exists (select 1 from public.academic_years y where y.school_id = s.id);

-- is_current: latest non-archived class year; else latest year overall.
update public.academic_years y
   set is_current = true
 where y.id = (
   select y2.id
     from public.academic_years y2
    where y2.school_id = y.school_id
    order by
      case when y2.label = (
        select c.academic_year from public.classes c
         where c.school_id = y.school_id
           and c.archived_at is null
           and c.academic_year is not null
           and pg_catalog.btrim(c.academic_year) <> ''
         order by c.academic_year desc
         limit 1
      ) then 0 else 1 end,
      y2.label desc
    limit 1
 )
   and not exists (
     select 1 from public.academic_years c where c.school_id = y.school_id and c.is_current
   );

-- 3. Classes: grade_id and academic_year_id. Disable the archive guard for this update (R1).
alter table public.classes disable trigger classes_archive_guard;

update public.classes c
   set grade_id = g.id
  from public.grades g
 where c.grade is not null
   and g.school_id = c.school_id
   and g.ordinal = c.grade
   and c.grade_id is null;

update public.classes c
   set academic_year_id = y.id
  from public.academic_years y
 where y.school_id = c.school_id
   and y.label = pg_catalog.btrim(c.academic_year)
   and c.academic_year is not null
   and pg_catalog.btrim(c.academic_year) <> ''
   and c.academic_year_id is null;

update public.classes c
   set academic_year_id = public.current_academic_year(c.school_id)
 where c.academic_year_id is null;

alter table public.classes enable trigger classes_archive_guard;

-- 4. Enrolments for students currently in a class. History before this PR is not reconstructed.
insert into public.student_enrolments (
  school_id, student_id, class_id, academic_year_id, status, started_on, ended_on
)
select s.school_id, s.id, s.class_id, c.academic_year_id,
       case when s.status = 'withdrawn' then 'withdrawn'::public.enrolment_status
            else 'enrolled'::public.enrolment_status end,
       s.created_at::date,
       case when s.status = 'withdrawn' then current_date else null end
  from public.students s
  join public.classes c on c.id = s.class_id
 where s.class_id is not null
   and c.academic_year_id is not null;

-- 5. Teaching assignments from class_teachers and homeroom.
insert into public.teaching_assignments (school_id, teacher_id, class_id, subject_id, academic_year_id, is_homeroom)
select c.school_id, ct.teacher_id, ct.class_id, null, c.academic_year_id,
       c.homeroom_teacher_id is not distinct from ct.teacher_id
  from public.class_teachers ct
  join public.classes c on c.id = ct.class_id
 where c.academic_year_id is not null
on conflict do nothing;

insert into public.teaching_assignments (school_id, teacher_id, class_id, subject_id, academic_year_id, is_homeroom)
select c.school_id, c.homeroom_teacher_id, c.id, null, c.academic_year_id, true
  from public.classes c
 where c.homeroom_teacher_id is not null
   and c.academic_year_id is not null
   and not exists (
     select 1 from public.teaching_assignments a
      where a.class_id = c.id and a.teacher_id = c.homeroom_teacher_id and a.subject_id is null
   );

update public.teaching_assignments a
   set is_homeroom = true
  from public.classes c
 where a.class_id = c.id
   and a.teacher_id = c.homeroom_teacher_id
   and a.subject_id is null
   and a.is_homeroom = false;

-- 6. Grade heads → current-year assignments.
insert into public.grade_head_assignments (school_id, profile_id, grade_id, academic_year_id)
select gh.school_id, gh.profile_id, g.id, public.current_academic_year(gh.school_id)
  from public.grade_heads gh
  join public.grades g on g.school_id = gh.school_id and g.ordinal = gh.grade
 where public.current_academic_year(gh.school_id) is not null
on conflict do nothing;

-- 7. Compulsory CAPS subjects for active grades.
insert into public.grade_subjects (school_id, grade_id, subject_id)
select g.school_id, g.id, s.id
  from public.grades g
  join public.subjects s on s.phase_id = g.phase_id and s.school_id is null and s.is_caps
 where g.is_active
   and (
     g.ordinal between 0 and 9
     or (g.ordinal between 10 and 12 and s.code in ('HL', 'FAL', 'MATH', 'MLIT', 'LO'))
   )
on conflict do nothing;

-- Assertions: fail the migration rather than leave a half-applied model.
do $$
declare
  v_bad int;
begin
  select count(*) into v_bad from public.schools s
   where (select count(*) from public.grades g where g.school_id = s.id) <> 13;
  if v_bad > 0 then
    raise exception 'backfill: every school must have 13 grades';
  end if;

  select count(*) into v_bad from public.schools s
   where (select count(*) from public.academic_years y where y.school_id = s.id and y.is_current) <> 1;
  if v_bad > 0 then
    raise exception 'backfill: every school must have exactly one current academic year';
  end if;

  if exists (select 1 from public.classes c where c.grade is not null and c.grade_id is null) then
    raise exception 'backfill: class with a grade is missing grade_id';
  end if;
  if exists (select 1 from public.classes c where c.academic_year_id is null) then
    raise exception 'backfill: class is missing academic_year_id';
  end if;

  if (select count(*) from public.students s where s.status = 'active' and s.class_id is not null)
     <> (select count(*) from public.student_enrolments e where e.status = 'enrolled') then
    raise exception 'backfill: open enrolments must match active students with a class';
  end if;

  if (
    select count(*) from (
      select ct.class_id, ct.teacher_id from public.class_teachers ct
      union
      select c.id, c.homeroom_teacher_id from public.classes c where c.homeroom_teacher_id is not null
    ) t
  ) <> (
    select count(*) from public.teaching_assignments a where a.subject_id is null
  ) then
    raise exception 'backfill: subject-null teaching assignments must match class_teachers union homeroom';
  end if;

  if (select count(*) from public.grade_heads) <> (select count(*) from public.grade_head_assignments) then
    raise exception 'backfill: grade_head_assignments must match grade_heads';
  end if;
end $$;
