-- Sign-in and password-reset throttling: an attempt is checked and counted in one step per bucket
-- (hashed IP or email), only the server (service role) may claim or release, and old rows are purged.
begin;
select plan(11);

select is(cardinality(public.claim_attempt(array['t:ip:x', 't:email:a'], array[5, 2], 900)), 2, 'a claim under the limits counts in every bucket');
select isnt(public.claim_attempt(array['t:ip:x', 't:email:a'], array[5, 2], 900), null, 'the last allowed attempt succeeds');
select is(public.claim_attempt(array['t:ip:x', 't:email:a'], array[5, 2], 900), null, 'the next attempt is refused when one bucket is full');
select is((select count(*)::int from auth_attempts where bucket = 't:ip:x'), 2, 'a refused attempt is not counted in any bucket');
select isnt(public.claim_attempt(array['t:ip:x', 't:email:b'], array[5, 2], 900), null, 'other emails are counted separately');

select lives_ok($$ select public.release_attempt((select array_agg(id) from auth_attempts where bucket = 't:email:a')) $$, 'a claim can be released');
select isnt(public.claim_attempt(array['t:ip:x', 't:email:a'], array[5, 2], 900), null, 'released attempts no longer count');

insert into auth_attempts (bucket, attempted_at) values ('t:email:c', now() - interval '2 days');
select isnt(public.claim_attempt(array['t:email:c'], array[1], 3600), null, 'attempts outside the window do not count');
select is(public.purge_auth_attempts(), 1, 'purge deletes attempts older than a day');

select ok(
  not exists (
    select 1
    from unnest(array['anon', 'authenticated']) r,
         unnest(array['public.claim_attempt(text[], integer[], integer)', 'public.release_attempt(bigint[])', 'public.purge_auth_attempts()']) f
    where has_function_privilege(r, f, 'execute'))
  and not has_table_privilege('anon', 'public.auth_attempts', 'select')
  and not has_table_privilege('authenticated', 'public.auth_attempts', 'select'),
  'app users cannot claim, release, purge or read attempts');
select ok(exists (select 1 from cron.job where jobname = 'purge-auth-attempts'), 'daily purge is scheduled');

select * from finish();
rollback;
