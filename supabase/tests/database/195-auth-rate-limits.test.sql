-- Sign-in and password-reset throttling: attempts are counted per bucket (hashed IP or email)
-- within a window, only the server (service role) may read or record them, and old rows are purged.
begin;
select plan(10);

select is(public.attempts_exceeded('sign_in:email:a', 3, 900), false, 'no attempts yet: not exceeded');
select public.record_attempts(array['sign_in:email:a', 'sign_in:ip:x']);
select public.record_attempts(array['sign_in:email:a']);
select is(public.attempts_exceeded('sign_in:email:a', 3, 900), false, 'two attempts under a limit of three: not exceeded');
select public.record_attempts(array['sign_in:email:a']);
select is(public.attempts_exceeded('sign_in:email:a', 3, 900), true, 'three attempts reach a limit of three: exceeded');
select is(public.attempts_exceeded('sign_in:email:b', 3, 900), false, 'other buckets are counted separately');
select is(public.attempts_exceeded('sign_in:ip:x', 1, 900), true, 'one call records every bucket it is given');

insert into auth_attempts (bucket, attempted_at) values ('reset:email:c', now() - interval '2 days');
select is(public.attempts_exceeded('reset:email:c', 1, 3600), false, 'attempts outside the window do not count');

select is(public.purge_auth_attempts(), 1, 'purge deletes attempts older than a day');

select ok(
  not has_function_privilege('authenticated', 'public.attempts_exceeded(text, integer, integer)', 'execute')
  and not has_function_privilege('anon', 'public.attempts_exceeded(text, integer, integer)', 'execute')
  and not has_function_privilege('authenticated', 'public.record_attempts(text[])', 'execute')
  and not has_function_privilege('anon', 'public.record_attempts(text[])', 'execute'),
  'app users cannot check or record attempts');
select ok(
  not has_table_privilege('authenticated', 'public.auth_attempts', 'select')
  and not has_table_privilege('anon', 'public.auth_attempts', 'select'),
  'app users cannot read attempts');
select ok(exists (select 1 from cron.job where jobname = 'purge-auth-attempts'), 'daily purge is scheduled');

select * from finish();
rollback;
