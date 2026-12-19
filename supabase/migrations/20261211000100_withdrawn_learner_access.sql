-- Parents lose access to a learner once the school withdraws them: the learner, their class
-- and homeroom teacher, their updates, shared files and read receipts all check this.
-- The guardianship is kept, so re-admitting the learner restores access.
create or replace function public.guards_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.guardianships g
    join public.students s on s.id = g.student_id
    where g.parent_id = auth.uid()
      and g.student_id = p_student
      and s.status = 'active'
  )
$$;
