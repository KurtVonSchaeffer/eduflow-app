-- Link-code attempts are kept 90 days (the lockout looks back at most an hour), then purged
-- monthly by pg_cron. Only the database itself may run the purge.
begin;
select plan(5);

insert into link_code_attempts (ip_hash, attempted_at, succeeded) values
  ('old-1', now() - interval '91 days', false),
  ('old-2', now() - interval '200 days', true),
  ('recent', now() - interval '89 days', false),
  ('today', now(), false);

select is(public.purge_link_code_attempts(), 2, 'purge reports how many attempts it deleted');
select is((select count(*)::int from link_code_attempts where ip_hash like 'old-%'), 0, 'attempts older than 90 days are deleted');
select is((select count(*)::int from link_code_attempts where ip_hash in ('recent', 'today')), 2, 'attempts from the last 90 days are kept');

select ok(
  not has_function_privilege('authenticated', 'public.purge_link_code_attempts()', 'execute')
  and not has_function_privilege('anon', 'public.purge_link_code_attempts()', 'execute'),
  'app users cannot run the purge');
select ok(exists (select 1 from cron.job where jobname = 'purge-link-code-attempts'), 'monthly purge is scheduled');

select * from finish();
rollback;
