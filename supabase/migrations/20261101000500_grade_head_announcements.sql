-- Grade heads read their grade's announcements, matching their read access to the grade's
-- classes, learners and incidents (20261101000400_grade_views). Same signature, so the teacher
-- read policy on announcements picks this up unchanged.
create or replace function public.teacher_reads_announcement(
  p_school uuid, p_audience public.announcement_audience, p_grade smallint, p_class uuid
) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'teacher'
    and p_school = public.auth_school()
    and case p_audience
      when 'school' then true
      when 'class' then public.teaches_class(p_class)
      when 'grade' then public.heads_grade(p_grade) or exists (
        select 1 from public.classes c
        where c.school_id = p_school and c.grade = p_grade and public.teaches_class(c.id)
      )
    end
$$;
