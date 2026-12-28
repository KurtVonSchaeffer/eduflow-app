-- The language a parent reads EduFlow and its emails in. Staff screens are English only.
alter table public.profiles add column language text not null default 'en'
  constraint profiles_language_known check (language in ('en', 'af'));
grant update (language) on public.profiles to authenticated;

-- Replaces 20261101000200's profiles_guard, adding the language rule.
create or replace function public.profiles_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.is_privileged_session() then
    return new;
  end if;

  if (new.role, new.school_id, new.email) is distinct from (old.role, old.school_id, old.email) then
    raise exception 'profile role, school_id and email can only be changed by the service role';
  end if;
  if old.role = 'super_admin' and public.auth_role() = 'admin' then
    raise exception 'an admin cannot change a super_admin profile';
  end if;
  if new.status is distinct from old.status
     and not (public.auth_role() = 'admin' and public.auth_school() = old.school_id) then
    raise exception 'profile status can only be changed by an admin of the same school';
  end if;
  if new.email_alerts is distinct from old.email_alerts and old.id is distinct from auth.uid() then
    raise exception 'email alerts can only be changed by the account holder';
  end if;
  if new.language is distinct from old.language and old.id is distinct from auth.uid() then
    raise exception 'the language can only be changed by the account holder';
  end if;
  return new;
end $$;
