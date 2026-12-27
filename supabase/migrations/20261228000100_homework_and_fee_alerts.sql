-- Who is emailed about new homework and new charges on a learner's fees account.
-- One row per parent, naming only their own children it concerns. Same rules as the other parent
-- alerts: school alerts on, own alerts on, active account, confirmed email, active learner.

-- Nothing while the class had other homework set in the hour before: one email covers both.
create function public.homework_alert_recipients(p_homework uuid)
returns table (email text, school_name text, first_names text[], student_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select p.email, sc.name, pg_catalog.array_agg(s.first_name order by s.first_name, s.id), pg_catalog.array_agg(s.id order by s.first_name, s.id)
  from public.homework h
  join public.students s on s.class_id = h.class_id and s.status = 'active'
  join public.schools sc on sc.id = h.school_id and sc.parent_email_alerts
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent' and p.status = 'active' and p.email_alerts
  join auth.users u on u.id = p.id and u.email_confirmed_at is not null
  where h.id = p_homework
    and not exists (
      select 1 from public.homework o
      where o.class_id = h.class_id
        and o.created_at >= h.created_at - interval '1 hour' and (o.created_at, o.id) < (h.created_at, h.id)
    )
  group by p.id, sc.id
  order by p.id
$$;

-- `p_charge` is one account line or a whole group charge. Payments and discounts email nobody.
-- A learner charged in the hour before is skipped: that email covers both.
create function public.fee_alert_recipients(p_charge uuid)
returns table (email text, school_name text, first_names text[], student_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select p.email, sc.name, pg_catalog.array_agg(s.first_name order by s.first_name, s.id), pg_catalog.array_agg(s.id order by s.first_name, s.id)
  from public.fee_entries e
  join public.students s on s.id = e.student_id and s.status = 'active'
  join public.schools sc on sc.id = e.school_id and sc.parent_email_alerts
  join public.guardianships g on g.student_id = s.id
  join public.profiles p on p.id = g.parent_id and p.role = 'parent' and p.status = 'active' and p.email_alerts
  join auth.users u on u.id = p.id and u.email_confirmed_at is not null
  where (e.id = p_charge or e.batch_id = p_charge)
    and e.amount_cents > 0
    and not exists (
      select 1 from public.fee_entries o
      where o.student_id = e.student_id and o.amount_cents > 0
        and o.created_at >= e.created_at - interval '1 hour' and (o.created_at, o.id) < (e.created_at, e.id)
    )
  group by p.id, sc.id
  order by p.id
$$;

revoke execute on function public.homework_alert_recipients(uuid), public.fee_alert_recipients(uuid)
  from public, anon, authenticated;
grant execute on function public.homework_alert_recipients(uuid), public.fee_alert_recipients(uuid) to service_role;

-- charge_fees() as before, except that the caller may choose the batch's id, so the app knows which
-- charge to email about. The default keeps the version of the app already live working.
drop function public.charge_fees(public.announcement_audience, smallint, uuid, text, integer, date);
create function public.charge_fees(
  p_audience public.announcement_audience, p_grade smallint, p_class uuid,
  p_description text, p_amount_cents integer, p_date date,
  p_batch uuid default pg_catalog.gen_random_uuid()
) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid := public.auth_school();
  v_students uuid[];
  v_to text;
begin
  if public.auth_role() is distinct from 'admin' then
    raise exception 'You do not have permission to do that.' using errcode = '42501';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Enter an amount above zero.';
  end if;

  select pg_catalog.array_agg(s.id) into v_students
  from public.students s
  left join public.classes c on c.id = s.class_id
  where s.school_id = v_school
    and s.status = 'active'
    and case p_audience
          when 'school' then true
          when 'grade' then c.grade = p_grade
          when 'class' then s.class_id = p_class
          else false
        end;
  if v_students is null then
    raise exception 'There are no active learners to charge.';
  end if;

  v_to := case p_audience
    when 'school' then 'Whole school'
    when 'grade' then case when p_grade = 0 then 'Grade R' else 'Grade ' || p_grade end
    else (select c.name from public.classes c where c.id = p_class)
  end;
  insert into public.fee_batches (id, school_id, description, charged_to, amount_cents, entry_date, learners, student_ids, created_by)
  values (p_batch, v_school, pg_catalog.btrim(p_description), v_to, p_amount_cents, p_date, pg_catalog.cardinality(v_students), v_students, auth.uid());
  insert into public.fee_entries (school_id, student_id, batch_id, amount_cents, description, entry_date, created_by)
  select v_school, s, p_batch, p_amount_cents, pg_catalog.btrim(p_description), p_date, auth.uid()
  from pg_catalog.unnest(v_students) s;
  return pg_catalog.cardinality(v_students);
end $$;
revoke execute on function public.charge_fees(public.announcement_audience, smallint, uuid, text, integer, date, uuid)
  from public, anon, service_role;
grant execute on function public.charge_fees(public.announcement_audience, smallint, uuid, text, integer, date, uuid) to authenticated;
