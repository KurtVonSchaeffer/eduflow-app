-- Bulk learner CSV import (feature 1).

-- 1. Classes gain a grade: 0 = Grade R, 1-12 = Grade 1-12, null = not set.
alter table public.classes
  add column grade smallint check (grade between 0 and 12);

-- 2. import_students: one all-or-nothing import for the caller's school.
--    payload is a JSON array of objects with keys
--      admission_number, first_name, last_name, date_of_birth (YYYY-MM-DD or blank),
--      class_name (blank = no class / keep current class), grade (0-12 or null).
--    The app validates first; every rule is checked again here (never trust the client).
--    - Classes are matched by name (case-insensitive, newest academic year first);
--      a missing class is created with the rows' grade and the school's latest academic year.
--    - Learners are matched by (school_id, admission_number): new ones are inserted, existing
--      ones updated. A blank date of birth or class keeps the learner's current value.
--    - Status is never touched, so withdrawn learners stay withdrawn.
--    - One audit_log row 'students.imported' records the counts.
--    Returns {"created", "updated", "unchanged", "classes_created"}.
create function public.import_students(payload jsonb) returns jsonb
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

  -- Row-by-row validation; the first bad row aborts the whole import.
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
      if r.dob::date > pg_catalog.current_date then  -- an impossible date raises 22008 here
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

  -- Admission numbers are unique within the file (compared upper-cased, as stored).
  select x.adm into r
  from (select pg_catalog.upper(pg_catalog.btrim(e.elem->>'admission_number')) as adm
        from pg_catalog.jsonb_array_elements(payload) as e(elem)) x
  group by x.adm having count(*) > 1
  limit 1;
  if found then
    raise exception 'admission number % appears more than once', r.adm using errcode = '22023';
  end if;

  -- New classes (no class of that name in the school yet) need one grade per name.
  select pg_catalog.lower(m.cname) as cname into r
  from (
    select pg_catalog.btrim(e.elem->>'class_name') as cname,
           nullif(pg_catalog.btrim(coalesce(e.elem->>'grade', '')), '')::smallint as grade
    from pg_catalog.jsonb_array_elements(payload) as e(elem)
    where pg_catalog.btrim(coalesce(e.elem->>'class_name', '')) <> ''
  ) m
  where not exists (select 1 from public.classes c
                    where c.school_id = v_school and pg_catalog.lower(c.name) = pg_catalog.lower(m.cname))
  group by pg_catalog.lower(m.cname)
  having count(distinct m.grade) > 1
  limit 1;
  if found then
    raise exception 'new class % has more than one grade', r.cname using errcode = '22023';
  end if;

  select max(c.academic_year) into v_year from public.classes c where c.school_id = v_school;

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
                    where c.school_id = v_school and pg_catalog.lower(c.name) = pg_catalog.lower(m.cname))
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
            where src.cname is not null and c.school_id = v_school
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

revoke execute on function public.import_students(jsonb) from public, anon, service_role;
grant execute on function public.import_students(jsonb) to authenticated;
