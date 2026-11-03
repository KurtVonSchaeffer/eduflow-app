-- Year-end rollover (school gaps, feature 5).

-- 1. Classes can be archived. Archived classes are hidden from lists and pickers by default,
--    keep their history (learners who left, class announcements) and can't be changed.
alter table public.classes
  add column archived_at timestamptz;

create index classes_school_active_idx on public.classes (school_id, academic_year) where archived_at is null;

-- 2. An archived class can't be edited. The only change allowed is un-archiving it
--    (archived_at back to null with every other column unchanged). Only admins can update
--    classes under RLS (classes_admin_all), so in practice only admins can un-archive.
create function public.classes_archive_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.archived_at is not null then
    if new.archived_at is null
       and (new.name, new.academic_year, new.grade, new.homeroom_teacher_id, new.school_id, new.created_at)
           is not distinct from
           (old.name, old.academic_year, old.grade, old.homeroom_teacher_id, old.school_id, old.created_at) then
      return new;
    end if;
    raise exception 'This class is archived. Restore it before making changes.';
  end if;
  return new;
end $$;

create trigger classes_archive_guard
  before update on public.classes
  for each row execute function public.classes_archive_guard();

-- 3. Archived classes can't receive learners or teachers (all sessions).
create function public.students_class_not_archived() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.class_id is not null
     and (tg_op = 'INSERT' or new.class_id is distinct from old.class_id)
     and exists (select 1 from public.classes c where c.id = new.class_id and c.archived_at is not null) then
    raise exception 'That class is archived. Learners can''t be added to it.';
  end if;
  return new;
end $$;

create trigger students_class_not_archived
  before insert or update of class_id on public.students
  for each row execute function public.students_class_not_archived();

create function public.class_teachers_class_not_archived() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.classes c where c.id = new.class_id and c.archived_at is not null) then
    raise exception 'That class is archived. Teachers can''t be added to it.';
  end if;
  return new;
end $$;

create trigger class_teachers_class_not_archived
  before insert or update on public.class_teachers
  for each row execute function public.class_teachers_class_not_archived();

revoke execute on function public.students_class_not_archived(), public.class_teachers_class_not_archived()
  from public, anon, authenticated, service_role;

-- 4. rollover_year: one all-or-nothing year-end rollover for the caller's school.
--    payload: {
--      "academic_year": "2027-2028",                     -- YYYY-YYYY, consecutive years
--      "classes": [
--        { "class_id": "<uuid>", "move_to": { "name": "Grade 6A", "grade": 6 } },
--        { "class_id": "<uuid>", "leaving": true }
--      ]
--    }
--    - Every listed class must belong to the caller's school, be active (not archived) and
--      be from an earlier academic year (or have none). Each class is listed once.
--    - Targets are matched by name (case-insensitive): several old classes may move into one
--      new class. A target that already exists (active) in the new year is reused; otherwise it
--      is created once with the given grade (0 = Grade R, 1-12, or null). Teachers are not
--      carried over.
--    - Active learners of "move_to" classes move to the target; active learners of "leaving"
--      classes are withdrawn (the withdraw trigger cancels their link codes). Withdrawn learners
--      stay in their old class, so history keeps pointing there.
--    - Every listed class is archived. One audit_log row 'classes.rolled_over' records the counts.
--    Returns {"academic_year", "classes_created", "learners_moved", "learners_withdrawn", "classes_archived"}.
create function public.rollover_year(payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_year text;
  v_items jsonb;
  v_total int;
  v_created int := 0;
  v_moved int := 0;
  v_withdrawn int := 0;
  v_archived int := 0;
  v_result jsonb;
  v_leaving boolean;
  v_name text;
  v_grade text;
  v_class record;
  r record;
begin
  v_school := public.auth_school();
  if public.auth_role() is distinct from 'admin' or v_school is null then
    raise exception 'not authorized to roll over the school year' using errcode = '42501';
  end if;

  if payload is null or pg_catalog.jsonb_typeof(payload) <> 'object' then
    raise exception 'payload must be a JSON object' using errcode = '22023';
  end if;

  v_year := pg_catalog.btrim(coalesce(payload->>'academic_year', ''));
  if v_year !~ '^\d{4}-\d{4}$' then
    raise exception 'the new year must look like 2027-2028' using errcode = '22023';
  end if;
  if pg_catalog.split_part(v_year, '-', 2)::int <> pg_catalog.split_part(v_year, '-', 1)::int + 1 then
    raise exception 'the new year must be two consecutive years, like 2027-2028' using errcode = '22023';
  end if;

  v_items := payload->'classes';
  if v_items is null or pg_catalog.jsonb_typeof(v_items) <> 'array' then
    raise exception 'classes must be a JSON array' using errcode = '22023';
  end if;
  v_total := pg_catalog.jsonb_array_length(v_items);
  if v_total = 0 then
    raise exception 'there are no classes to roll over' using errcode = '22023';
  end if;
  if v_total > 500 then
    raise exception 'too many classes (maximum 500)' using errcode = '22023';
  end if;

  -- Item-by-item validation; the first bad item aborts the whole rollover.
  for r in
    select e.n, e.elem
    from pg_catalog.jsonb_array_elements(v_items) with ordinality as e(elem, n)
  loop
    if pg_catalog.jsonb_typeof(r.elem) <> 'object' then
      raise exception 'class %: not an object', r.n using errcode = '22023';
    end if;
    if coalesce(r.elem->>'class_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'class %: class_id is missing or not valid', r.n using errcode = '22023';
    end if;

    v_leaving := coalesce(r.elem->'leaving' = 'true'::jsonb, false);
    if v_leaving then
      if r.elem ? 'move_to' then
        raise exception 'class %: choose either a new class or leaving, not both', r.n using errcode = '22023';
      end if;
    else
      if pg_catalog.jsonb_typeof(r.elem->'move_to') is distinct from 'object' then
        raise exception 'class %: choose a new class or mark it as leaving', r.n using errcode = '22023';
      end if;
      v_name := pg_catalog.btrim(coalesce(r.elem->'move_to'->>'name', ''));
      if v_name = '' or pg_catalog.length(v_name) > 60 then
        raise exception 'class %: the new class name is missing or too long', r.n using errcode = '22023';
      end if;
      if coalesce(pg_catalog.jsonb_typeof(r.elem->'move_to'->'grade'), 'null') <> 'null' then
        v_grade := r.elem->'move_to'->>'grade';
        if pg_catalog.jsonb_typeof(r.elem->'move_to'->'grade') <> 'number'
           or v_grade !~ '^\d{1,2}$' or v_grade::int > 12 then
          raise exception 'class %: grade must be 0 (Grade R) to 12', r.n using errcode = '22023';
        end if;
      end if;
    end if;

    select c.name, c.academic_year, c.archived_at into v_class
    from public.classes c
    where c.id = (r.elem->>'class_id')::uuid and c.school_id = v_school;
    if not found then
      raise exception 'class %: class not found', r.n using errcode = '22023';
    end if;
    if v_class.archived_at is not null then
      raise exception 'class % is already archived', v_class.name using errcode = '22023';
    end if;
    if v_class.academic_year is not null and v_class.academic_year >= v_year then
      raise exception 'class % is already in % or later', v_class.name, v_year using errcode = '22023';
    end if;
  end loop;

  -- Each class is listed once.
  if (select count(distinct (e.elem->>'class_id')::uuid) from pg_catalog.jsonb_array_elements(v_items) as e(elem)) <> v_total then
    raise exception 'a class is listed more than once' using errcode = '22023';
  end if;

  -- Old classes merging into one new class must agree on its grade.
  select m.lname into r
  from (
    select pg_catalog.lower(pg_catalog.btrim(e.elem->'move_to'->>'name')) as lname,
           case when pg_catalog.jsonb_typeof(e.elem->'move_to'->'grade') = 'number'
                then (e.elem->'move_to'->>'grade')::smallint end as grade
    from pg_catalog.jsonb_array_elements(v_items) as e(elem)
    where e.elem ? 'move_to'
  ) m
  group by m.lname
  having count(distinct coalesce(m.grade, -1)) > 1
  limit 1;
  if found then
    raise exception 'new class % has more than one grade', r.lname using errcode = '22023';
  end if;

  -- A target can't be an archived class of the new year.
  select c.name into r
  from public.classes c
  where c.school_id = v_school and c.academic_year = v_year and c.archived_at is not null
    and pg_catalog.lower(c.name) in (
      select pg_catalog.lower(pg_catalog.btrim(e.elem->'move_to'->>'name'))
      from pg_catalog.jsonb_array_elements(v_items) as e(elem)
      where e.elem ? 'move_to')
  limit 1;
  if found then
    raise exception 'class % for % is archived; restore it first', r.name, v_year using errcode = '22023';
  end if;

  -- Create each new class once (first spelling wins), unless it already exists in the new year.
  insert into public.classes (school_id, name, academic_year, grade)
  select v_school, t.name, v_year, t.grade
  from (
    select distinct on (pg_catalog.lower(pg_catalog.btrim(e.elem->'move_to'->>'name')))
           pg_catalog.btrim(e.elem->'move_to'->>'name') as name,
           case when pg_catalog.jsonb_typeof(e.elem->'move_to'->'grade') = 'number'
                then (e.elem->'move_to'->>'grade')::smallint end as grade
    from pg_catalog.jsonb_array_elements(v_items) with ordinality as e(elem, n)
    where e.elem ? 'move_to'
    order by pg_catalog.lower(pg_catalog.btrim(e.elem->'move_to'->>'name')), e.n
  ) t
  where not exists (
    select 1 from public.classes c
    where c.school_id = v_school and c.academic_year = v_year
      and pg_catalog.lower(c.name) = pg_catalog.lower(t.name));
  get diagnostics v_created = row_count;

  -- Move active learners to their new class.
  update public.students s
  set class_id = (
    select c.id from public.classes c
    where c.school_id = v_school and c.academic_year = v_year and c.archived_at is null
      and pg_catalog.lower(c.name) = m.lname
    order by c.created_at, c.id
    limit 1)
  from (
    select (e.elem->>'class_id')::uuid as old_id,
           pg_catalog.lower(pg_catalog.btrim(e.elem->'move_to'->>'name')) as lname
    from pg_catalog.jsonb_array_elements(v_items) as e(elem)
    where e.elem ? 'move_to'
  ) m
  where s.class_id = m.old_id and s.school_id = v_school and s.status = 'active';
  get diagnostics v_moved = row_count;

  -- Withdraw active learners of leaving classes (they keep their old class for history).
  update public.students s
  set status = 'withdrawn'
  where s.school_id = v_school and s.status = 'active'
    and s.class_id in (
      select (e.elem->>'class_id')::uuid
      from pg_catalog.jsonb_array_elements(v_items) as e(elem)
      where coalesce(e.elem->'leaving' = 'true'::jsonb, false));
  get diagnostics v_withdrawn = row_count;

  -- Archive every listed class.
  update public.classes c
  set archived_at = pg_catalog.now()
  where c.school_id = v_school
    and c.id in (select (e.elem->>'class_id')::uuid from pg_catalog.jsonb_array_elements(v_items) as e(elem));
  get diagnostics v_archived = row_count;

  v_result := pg_catalog.jsonb_build_object(
    'academic_year', v_year,
    'classes_created', v_created,
    'learners_moved', v_moved,
    'learners_withdrawn', v_withdrawn,
    'classes_archived', v_archived);

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'classes.rolled_over', 'class', null, v_result);

  return v_result;
end $$;

revoke execute on function public.rollover_year(jsonb) from public, anon, service_role;
grant execute on function public.rollover_year(jsonb) to authenticated;

-- 5. import_students ignores archived classes: names match active classes only, and new
--    classes get the latest academic year of the active classes. Otherwise unchanged from
--    20261101000100_csv_import.sql.
create or replace function public.import_students(payload jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
  v_year text;
  v_total int;
  v_classes_created int := 0;
  v_created int := 0;
  v_changed int := 0;
  v_result jsonb;
  r record;
begin
  v_school := public.auth_school();
  if public.auth_role() is distinct from 'admin' or v_school is null then
    raise exception 'not authorized to import learners' using errcode = '42501';
  end if;

  if payload is null or pg_catalog.jsonb_typeof(payload) <> 'array' then
    raise exception 'payload must be a JSON array of rows' using errcode = '22023';
  end if;
  v_total := pg_catalog.jsonb_array_length(payload);
  if v_total = 0 then
    raise exception 'the file has no learners' using errcode = '22023';
  end if;
  if v_total > 2000 then
    raise exception 'too many rows (maximum 2000)' using errcode = '22023';
  end if;

  for r in
    select e.n,
           pg_catalog.jsonb_typeof(e.elem) as kind,
           pg_catalog.btrim(coalesce(e.elem->>'admission_number', '')) as adm,
           pg_catalog.btrim(coalesce(e.elem->>'first_name', '')) as fn,
           pg_catalog.btrim(coalesce(e.elem->>'last_name', '')) as ln,
           pg_catalog.btrim(coalesce(e.elem->>'date_of_birth', '')) as dob,
           pg_catalog.btrim(coalesce(e.elem->>'class_name', '')) as cname,
           pg_catalog.btrim(coalesce(e.elem->>'grade', '')) as grade
    from pg_catalog.jsonb_array_elements(payload) with ordinality as e(elem, n)
  loop
    if r.kind <> 'object' then
      raise exception 'row %: not an object', r.n using errcode = '22023';
    end if;
    if r.adm = '' or pg_catalog.length(r.adm) > 30 then
      raise exception 'row %: admission number is missing or too long', r.n using errcode = '22023';
    end if;
    if r.fn = '' or pg_catalog.length(r.fn) > 80 then
      raise exception 'row %: first name is missing or too long', r.n using errcode = '22023';
    end if;
    if r.ln = '' or pg_catalog.length(r.ln) > 80 then
      raise exception 'row %: last name is missing or too long', r.n using errcode = '22023';
    end if;
    if r.dob <> '' then
      if r.dob !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'row %: date of birth must be YYYY-MM-DD', r.n using errcode = '22023';
      end if;
      if r.dob::date > current_date then
        raise exception 'row %: date of birth is in the future', r.n using errcode = '22023';
      end if;
    end if;
    if pg_catalog.length(r.cname) > 60 then
      raise exception 'row %: class name is too long', r.n using errcode = '22023';
    end if;
    if r.grade <> '' then
      if r.grade !~ '^\d{1,2}$' then
        raise exception 'row %: grade must be 0 (Grade R) to 12', r.n using errcode = '22023';
      end if;
      if r.grade::int > 12 then
        raise exception 'row %: grade must be 0 (Grade R) to 12', r.n using errcode = '22023';
      end if;
    end if;
  end loop;

  select x.adm into r
  from (select pg_catalog.upper(pg_catalog.btrim(e.elem->>'admission_number')) as adm
        from pg_catalog.jsonb_array_elements(payload) as e(elem)) x
  group by x.adm having count(*) > 1
  limit 1;
  if found then
    raise exception 'admission number % appears more than once', r.adm using errcode = '22023';
  end if;

  select pg_catalog.lower(m.cname) as cname into r
  from (
    select pg_catalog.btrim(e.elem->>'class_name') as cname,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'grade', '')), '')::smallint as grade
    from pg_catalog.jsonb_array_elements(payload) as e(elem)
    where pg_catalog.btrim(coalesce(e.elem->>'class_name', '')) <> ''
  ) m
  where not exists (select 1 from public.classes c
                    where c.school_id = v_school and c.archived_at is null
                      and pg_catalog.lower(c.name) = pg_catalog.lower(m.cname))
  group by pg_catalog.lower(m.cname)
  having count(distinct m.grade) > 1
  limit 1;
  if found then
    raise exception 'new class % has more than one grade', r.cname using errcode = '22023';
  end if;

  select coalesce(
    (select max(c.academic_year) from public.classes c where c.school_id = v_school and c.archived_at is null),
    (select max(c.academic_year) from public.classes c where c.school_id = v_school))
  into v_year;

  insert into public.classes (school_id, name, academic_year, grade)
  select distinct on (pg_catalog.lower(m.cname)) v_school, m.cname, v_year,
         max(m.grade) over (partition by pg_catalog.lower(m.cname))
  from (
    select e.n,
           pg_catalog.btrim(e.elem->>'class_name') as cname,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'grade', '')), '')::smallint as grade
    from pg_catalog.jsonb_array_elements(payload) with ordinality as e(elem, n)
    where pg_catalog.btrim(coalesce(e.elem->>'class_name', '')) <> ''
  ) m
  where not exists (select 1 from public.classes c
                    where c.school_id = v_school and c.archived_at is null
                      and pg_catalog.lower(c.name) = pg_catalog.lower(m.cname))
  order by pg_catalog.lower(m.cname), m.n;
  get diagnostics v_classes_created = row_count;

  select count(*) into v_created
  from pg_catalog.jsonb_array_elements(payload) as e(elem)
  where not exists (
    select 1 from public.students s
    where s.school_id = v_school
      and s.admission_number = pg_catalog.upper(pg_catalog.btrim(e.elem->>'admission_number')));

  with src as (
    select e.n,
           pg_catalog.upper(pg_catalog.btrim(e.elem->>'admission_number')) as adm,
           pg_catalog.btrim(e.elem->>'first_name') as fn,
           pg_catalog.btrim(e.elem->>'last_name') as ln,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'date_of_birth', '')), '')::date as dob,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'class_name', '')), '') as cname
    from pg_catalog.jsonb_array_elements(payload) with ordinality as e(elem, n)
  ), up as (
    insert into public.students as st (school_id, first_name, last_name, date_of_birth, admission_number, class_id)
    select v_school, src.fn, src.ln, src.dob, src.adm,
           (select c.id from public.classes c
            where src.cname is not null and c.school_id = v_school and c.archived_at is null
              and pg_catalog.lower(c.name) = pg_catalog.lower(src.cname)
            order by c.academic_year desc nulls last, c.created_at desc
            limit 1)
    from src
    order by src.n
    on conflict (school_id, admission_number) do update
      set first_name = excluded.first_name,
          last_name = excluded.last_name,
          date_of_birth = coalesce(excluded.date_of_birth, st.date_of_birth),
          class_id = coalesce(excluded.class_id, st.class_id)
      where (st.first_name, st.last_name, st.date_of_birth, st.class_id)
            is distinct from
            (excluded.first_name, excluded.last_name,
             coalesce(excluded.date_of_birth, st.date_of_birth), coalesce(excluded.class_id, st.class_id))
    returning 1
  )
  select count(*) into v_changed from up;

  v_result := pg_catalog.jsonb_build_object(
    'created', v_created,
    'updated', v_changed - v_created,
    'unchanged', v_total - v_changed,
    'classes_created', v_classes_created);

  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), 'students.imported', 'student', null, v_result || pg_catalog.jsonb_build_object('rows', v_total));

  return v_result;
end $$;
