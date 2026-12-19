-- link_code_attempts grows with every code entered. The lockout looks back at most an hour,
-- so keep 90 days for investigating abuse and purge the rest monthly.
create function public.purge_link_code_attempts() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_deleted integer;
begin
  delete from public.link_code_attempts where attempted_at < now() - interval '90 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end $$;

revoke execute on function public.purge_link_code_attempts() from public, anon, authenticated, service_role;

select cron.schedule('purge-link-code-attempts', '30 3 1 * *', 'select public.purge_link_code_attempts()');
