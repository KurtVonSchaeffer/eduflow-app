-- Parents may learn the name (only) of their child's homeroom teacher; staff of the
-- school may too. Everyone else gets NULL. Profiles RLS is unchanged.
create function public.class_homeroom_name(p_class uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.full_name
  from public.classes c
  join public.profiles p on p.id = c.homeroom_teacher_id
  where c.id = p_class
    and (
      (public.auth_role() in ('admin', 'teacher') and c.school_id = public.auth_school())
      or (public.auth_role() = 'parent' and exists (
        select 1 from public.students s where s.class_id = c.id and public.guards_student(s.id)
      ))
    );
$$;

revoke execute on function public.class_homeroom_name(uuid) from public, anon, service_role;
grant execute on function public.class_homeroom_name(uuid) to authenticated;
