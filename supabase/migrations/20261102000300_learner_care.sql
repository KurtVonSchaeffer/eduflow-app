-- Learner contacts and medical notes (school gaps spec §3).
--   student_contacts  up to 6 people to call about a learner
--   student_medical   one row per learner: allergies, conditions, medication, doctor, notes
-- Access (Decision in the spec):
--   admins of the learner's school read and write (also for withdrawn learners)
--   the learner's teachers and grade heads read (active learners only)
--   parents linked to the learner read and write (active learners only)
--   super admins have NO policy: health data is special personal information under POPIA
-- Every change is audited with who made it. Audit details list which fields changed and
-- never copy the text itself (audit_log is readable by super admins).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.student_contacts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id),
  student_id uuid not null references public.students (id) on delete cascade,
  name text not null,
  relationship text not null,
  phone text not null,
  alt_phone text,
  email text,
  is_emergency boolean not null default false,
  priority smallint not null default 1,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  constraint student_contacts_name_length check (pg_catalog.char_length(pg_catalog.btrim(name)) between 1 and 80),
  constraint student_contacts_relationship_length check (pg_catalog.char_length(pg_catalog.btrim(relationship)) between 1 and 40),
  constraint student_contacts_phone_format check (
    pg_catalog.char_length(phone) between 1 and 30 and phone ~ '^[0-9+() -]*[0-9][0-9+() -]*$'
  ),
  constraint student_contacts_alt_phone_format check (
    alt_phone is null or (pg_catalog.char_length(alt_phone) between 1 and 30 and alt_phone ~ '^[0-9+() -]*[0-9][0-9+() -]*$')
  ),
  constraint student_contacts_email_format check (
    email is null or (pg_catalog.char_length(email) between 3 and 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+$')
  ),
  constraint student_contacts_priority_range check (priority between 1 and 6),
  constraint student_contacts_notes_length check (pg_catalog.char_length(notes) <= 300)
);
create index student_contacts_student_idx on public.student_contacts (student_id, priority, created_at);
create index student_contacts_school_idx on public.student_contacts (school_id);
create index student_contacts_updated_by_idx on public.student_contacts (updated_by);

create table public.student_medical (
  student_id uuid primary key references public.students (id) on delete cascade,
  school_id uuid not null references public.schools (id),
  allergies text not null default '',
  conditions text not null default '',
  medication text not null default '',
  doctor_name text not null default '',
  doctor_phone text not null default '',
  notes text not null default '',
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint student_medical_allergies_length check (pg_catalog.char_length(allergies) <= 500),
  constraint student_medical_conditions_length check (pg_catalog.char_length(conditions) <= 500),
  constraint student_medical_medication_length check (pg_catalog.char_length(medication) <= 500),
  constraint student_medical_doctor_name_length check (pg_catalog.char_length(doctor_name) <= 80),
  constraint student_medical_doctor_phone_format check (
    doctor_phone = '' or (pg_catalog.char_length(doctor_phone) <= 30 and doctor_phone ~ '^[0-9+() -]*[0-9][0-9+() -]*$')
  ),
  constraint student_medical_notes_length check (pg_catalog.char_length(notes) <= 1000)
);
create index student_medical_school_idx on public.student_medical (school_id);
create index student_medical_updated_by_idx on public.student_medical (updated_by);

-- ---------------------------------------------------------------------------
-- Integrity (all sessions): school_id follows the learner's school and never moves;
-- student_id never moves; updated_by/updated_at always come from the database;
-- a learner has at most 6 contacts.
-- SECURITY DEFINER so the student lookup and lock work whatever the caller's RLS.
-- ---------------------------------------------------------------------------
create function public.learner_care_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  if tg_op = 'UPDATE' then
    if new.school_id is distinct from old.school_id then
      raise exception '%.school_id is immutable', tg_table_name;
    end if;
    if new.student_id is distinct from old.student_id then
      raise exception '%.student_id is immutable', tg_table_name;
    end if;
  else
    -- Lock the learner so concurrent inserts cannot pass the contact limit together.
    select s.school_id into v_school from public.students s where s.id = new.student_id for no key update;
    if not found then
      raise exception 'learner not found';
    end if;
    if new.school_id is null then
      new.school_id := v_school;
    elsif new.school_id is distinct from v_school then
      raise exception 'school_id must match the learner''s school';
    end if;
    if tg_table_name = 'student_contacts' and (
      select pg_catalog.count(*) from public.student_contacts c where c.student_id = new.student_id
    ) >= 6 then
      raise exception 'A learner can have up to 6 contacts.';
    end if;
  end if;
  new.updated_at := pg_catalog.now();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger student_contacts_guard
  before insert or update on public.student_contacts
  for each row execute function public.learner_care_guard();

create trigger student_medical_guard
  before insert or update on public.student_medical
  for each row execute function public.learner_care_guard();

-- ---------------------------------------------------------------------------
-- Audit: student_contact.created / .updated / .deleted, student_medical.updated / .deleted.
-- details: the learner and the names of the fields that changed. Never the values.
-- ---------------------------------------------------------------------------
create function public.student_contacts_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.student_contacts%rowtype;
  v_changed text[] := '{}';
begin
  if tg_op = 'DELETE' then v_row := old; else v_row := new; end if;
  if tg_op = 'UPDATE' then
    if new.name is distinct from old.name then v_changed := pg_catalog.array_append(v_changed, 'name'::text); end if;
    if new.relationship is distinct from old.relationship then v_changed := pg_catalog.array_append(v_changed, 'relationship'::text); end if;
    if new.phone is distinct from old.phone then v_changed := pg_catalog.array_append(v_changed, 'phone'::text); end if;
    if new.alt_phone is distinct from old.alt_phone then v_changed := pg_catalog.array_append(v_changed, 'alt_phone'::text); end if;
    if new.email is distinct from old.email then v_changed := pg_catalog.array_append(v_changed, 'email'::text); end if;
    if new.is_emergency is distinct from old.is_emergency then v_changed := pg_catalog.array_append(v_changed, 'is_emergency'::text); end if;
    if new.priority is distinct from old.priority then v_changed := pg_catalog.array_append(v_changed, 'priority'::text); end if;
    if new.notes is distinct from old.notes then v_changed := pg_catalog.array_append(v_changed, 'notes'::text); end if;
    if pg_catalog.cardinality(v_changed) = 0 then
      return null;
    end if;
  end if;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_row.school_id, auth.uid(),
          case tg_op when 'INSERT' then 'student_contact.created'
                     when 'UPDATE' then 'student_contact.updated'
                     else 'student_contact.deleted' end,
          'student_contact', v_row.id,
          case when tg_op = 'UPDATE'
               then pg_catalog.jsonb_build_object('student_id', v_row.student_id, 'changed', pg_catalog.to_jsonb(v_changed))
               else pg_catalog.jsonb_build_object('student_id', v_row.student_id) end);
  return null;
end $$;

create trigger student_contacts_audit
  after insert or update or delete on public.student_contacts
  for each row execute function public.student_contacts_audit();

create function public.student_medical_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.student_medical%rowtype;
  v_changed text[] := '{}';
begin
  if tg_op = 'DELETE' then
    insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
    values (old.school_id, auth.uid(), 'student_medical.deleted', 'student_medical', old.student_id,
            pg_catalog.jsonb_build_object('student_id', old.student_id));
    return null;
  end if;
  v_row := new;
  if tg_op = 'INSERT' then
    if new.allergies <> '' then v_changed := pg_catalog.array_append(v_changed, 'allergies'::text); end if;
    if new.conditions <> '' then v_changed := pg_catalog.array_append(v_changed, 'conditions'::text); end if;
    if new.medication <> '' then v_changed := pg_catalog.array_append(v_changed, 'medication'::text); end if;
    if new.doctor_name <> '' then v_changed := pg_catalog.array_append(v_changed, 'doctor_name'::text); end if;
    if new.doctor_phone <> '' then v_changed := pg_catalog.array_append(v_changed, 'doctor_phone'::text); end if;
    if new.notes <> '' then v_changed := pg_catalog.array_append(v_changed, 'notes'::text); end if;
  else
    if new.allergies is distinct from old.allergies then v_changed := pg_catalog.array_append(v_changed, 'allergies'::text); end if;
    if new.conditions is distinct from old.conditions then v_changed := pg_catalog.array_append(v_changed, 'conditions'::text); end if;
    if new.medication is distinct from old.medication then v_changed := pg_catalog.array_append(v_changed, 'medication'::text); end if;
    if new.doctor_name is distinct from old.doctor_name then v_changed := pg_catalog.array_append(v_changed, 'doctor_name'::text); end if;
    if new.doctor_phone is distinct from old.doctor_phone then v_changed := pg_catalog.array_append(v_changed, 'doctor_phone'::text); end if;
    if new.notes is distinct from old.notes then v_changed := pg_catalog.array_append(v_changed, 'notes'::text); end if;
    if pg_catalog.cardinality(v_changed) = 0 then
      return null;
    end if;
  end if;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_row.school_id, auth.uid(), 'student_medical.updated', 'student_medical', v_row.student_id,
          pg_catalog.jsonb_build_object('student_id', v_row.student_id, 'changed', pg_catalog.to_jsonb(v_changed)));
  return null;
end $$;

create trigger student_medical_audit
  after insert or update or delete on public.student_medical
  for each row execute function public.student_medical_audit();

revoke execute on function
  public.learner_care_guard(), public.student_contacts_audit(), public.student_medical_audit()
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- RLS helpers (security definer: they read students/guardianships without RLS).
-- ---------------------------------------------------------------------------

-- Caller is an active parent of the caller's school linked to this ACTIVE learner.
create function public.guards_active_student(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'parent' and exists (
    select 1
    from public.guardianships g
    join public.students s on s.id = g.student_id
    where g.parent_id = auth.uid()
      and g.student_id = p_student
      and s.status = 'active'
      and s.school_id = public.auth_school()
  )
$$;

-- Caller is a teacher of this ACTIVE learner's class or heads its grade (own school).
-- teaches_student() and heads_student() already require an active learner.
create function public.staff_reads_student_care(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.auth_role() = 'teacher'
    and (public.teaches_student(p_student) or public.heads_student(p_student))
$$;

revoke execute on function public.guards_active_student(uuid), public.staff_reads_student_care(uuid) from public, anon;
grant execute on function public.guards_active_student(uuid), public.staff_reads_student_care(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.student_contacts enable row level security;
alter table public.student_medical enable row level security;

revoke truncate, references, trigger on public.student_contacts, public.student_medical from anon, authenticated;
revoke all on public.student_contacts, public.student_medical from anon;

-- Admins: their school, any learner status.
create policy student_contacts_admin_all on public.student_contacts
  for all to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

create policy student_medical_admin_all on public.student_medical
  for all to authenticated
  using (public.auth_role() = 'admin' and school_id = public.auth_school())
  with check (public.auth_role() = 'admin' and school_id = public.auth_school());

-- Teachers and grade heads: read only.
create policy student_contacts_teacher_select on public.student_contacts
  for select to authenticated
  using (school_id = public.auth_school() and public.staff_reads_student_care(student_id));

create policy student_medical_teacher_select on public.student_medical
  for select to authenticated
  using (school_id = public.auth_school() and public.staff_reads_student_care(student_id));

-- Linked parents: read and write while the learner is active.
create policy student_contacts_parent_select on public.student_contacts
  for select to authenticated
  using (school_id = public.auth_school() and public.guards_active_student(student_id));

create policy student_contacts_parent_insert on public.student_contacts
  for insert to authenticated
  with check (school_id = public.auth_school() and public.guards_active_student(student_id));

create policy student_contacts_parent_update on public.student_contacts
  for update to authenticated
  using (school_id = public.auth_school() and public.guards_active_student(student_id))
  with check (school_id = public.auth_school() and public.guards_active_student(student_id));

create policy student_contacts_parent_delete on public.student_contacts
  for delete to authenticated
  using (school_id = public.auth_school() and public.guards_active_student(student_id));

create policy student_medical_parent_select on public.student_medical
  for select to authenticated
  using (school_id = public.auth_school() and public.guards_active_student(student_id));

create policy student_medical_parent_insert on public.student_medical
  for insert to authenticated
  with check (school_id = public.auth_school() and public.guards_active_student(student_id));

create policy student_medical_parent_update on public.student_medical
  for update to authenticated
  using (school_id = public.auth_school() and public.guards_active_student(student_id))
  with check (school_id = public.auth_school() and public.guards_active_student(student_id));
