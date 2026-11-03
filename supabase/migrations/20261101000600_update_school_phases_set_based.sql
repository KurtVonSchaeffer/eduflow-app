-- Phase overlap check, made robust to deferred firing.
-- A deferred constraint trigger fires with NEW as the row was when the event was queued. If a
-- phase was inserted and then edited in the same transaction (a new school's default phases,
-- then an admin edit), the queued insert event still carries the old range and reported a false
-- overlap. The check now reads the row's current range, and skips rows that no longer exist.
create or replace function public.school_phases_no_overlap() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  cur public.school_phases;
begin
  select * into cur from public.school_phases where id = new.id;
  if not found then
    return null;
  end if;
  if exists (
    select 1 from public.school_phases p
    where p.school_id = cur.school_id
      and p.id <> cur.id
      and p.min_grade <= cur.max_grade
      and cur.min_grade <= p.max_grade
  ) then
    raise exception 'phase grade ranges must not overlap';
  end if;
  return null;
end $$;

-- Save all phases in one UPDATE so every row has its new range before any check runs.
create or replace function public.update_school_phases(payload jsonb) returns void
language plpgsql volatile set search_path = '' as $$
declare
  v_expected int;
  v_count int;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'not authorized to change phases' using errcode = '42501';
  end if;
  if payload is null or pg_catalog.jsonb_typeof(payload) <> 'array' then
    raise exception 'payload must be a JSON array of phases' using errcode = '22023';
  end if;

  v_expected := pg_catalog.jsonb_array_length(payload);

  update public.school_phases p
     set name = x.name, min_grade = x.min_grade, max_grade = x.max_grade,
         parent_wording_guidance = x.guidance
    from (
      select (e->>'id')::uuid as id,
             pg_catalog.btrim(coalesce(e->>'name', '')) as name,
             (e->>'min_grade')::smallint as min_grade,
             (e->>'max_grade')::smallint as max_grade,
             pg_catalog.btrim(coalesce(e->>'parent_wording_guidance', '')) as guidance
      from pg_catalog.jsonb_array_elements(payload) as e
    ) x
   where p.id = x.id and p.school_id = public.auth_school();
  get diagnostics v_count = row_count;
  if v_count <> v_expected then
    raise exception 'phase not found' using errcode = '42501';
  end if;

  set constraints public.school_phases_no_overlap immediate;
end $$;
