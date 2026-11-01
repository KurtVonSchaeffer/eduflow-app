-- Save all phases in one UPDATE. Row-by-row updates fired the overlap check against a
-- half-saved state (moving Intermediate to 3-6 before Foundation shrank to 0-2 looked like an
-- overlap). In one statement every row has its new range before any check runs.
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
