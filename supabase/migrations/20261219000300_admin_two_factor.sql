-- Administrators need two-factor sign-in. Every admin policy and function goes through auth_role() and
-- auth_school(), so an admin session that has only passed the password step (aal1) gets neither: a stolen
-- password is useless against the database API too. Teachers and parents are unaffected.
create or replace function public.auth_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and p.status = 'active'
    and (p.role not in ('admin', 'super_admin') or auth.jwt() ->> 'aal' = 'aal2')
$$;

create or replace function public.auth_school() returns uuid
language sql stable security definer set search_path = public as $$
  select p.school_id from public.profiles p
  where p.id = auth.uid() and p.status = 'active'
    and (p.role not in ('admin', 'super_admin') or auth.jwt() ->> 'aal' = 'aal2')
$$;
