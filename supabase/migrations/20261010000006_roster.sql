-- Roster support (Task 12).

-- 1. Search column: one parameterised ILIKE on this column replaces building PostgREST
--    .or() filter strings from user input.
alter table public.students
  add column search_text text generated always as
    (lower(first_name || ' ' || last_name || ' ' || admission_number)) stored;
create index students_search_text_idx on public.students (school_id, search_text);

-- 2. Admins may see the last 4 characters and age of a student's active code
--    (student_link_codes itself stays unreadable for every API role).
create function public.link_code_status(p_student uuid)
returns table (last4 text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.assert_link_code_admin(p_student);
  return query
    select c.code_last4, c.created_at
    from public.student_link_codes c
    where c.student_id = p_student and c.revoked_at is null;
end $$;

revoke execute on function public.link_code_status(uuid) from public, anon, service_role;
grant execute on function public.link_code_status(uuid) to authenticated;

-- 3. Withdrawing a student revokes their active link code (ruling R21).
create function public.students_revoke_codes_on_withdraw() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.student_link_codes set revoked_at = now()
  where student_id = new.id and revoked_at is null;
  return new;
end $$;

revoke execute on function public.students_revoke_codes_on_withdraw() from public, anon, authenticated, service_role;

create trigger students_revoke_codes_on_withdraw
  after update of status on public.students
  for each row
  when (new.status = 'withdrawn' and old.status is distinct from 'withdrawn')
  execute function public.students_revoke_codes_on_withdraw();
