-- Final-review hardening: case-insensitive unique profile emails (C1) and a global
-- link-code failure circuit breaker (I5).
begin;
select plan(8);

select vault.create_secret('test-pepper-' || gen_random_uuid()::text, 'link_code_pepper')
where not exists (select 1 from vault.secrets where name = 'link_code_pepper');

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
update profiles set email = 'mixed@example.com' where id = :'parent_a';

-- C1: emails are unique regardless of case
select throws_ok(
  $$ update profiles set email = 'MIXED@example.com' where id = '$$ || :'admin_a' || $$' $$,
  '23505', null, 'profiles.email is unique case-insensitively');

-- I5: global breaker
insert into students (school_id, first_name, last_name, admission_number)
  values (:'sa', 'Kid', 'One', 'A-1') returning id as s_a \gset
select tests.authenticate_as(:'admin_a');
select public.generate_link_code(:'s_a') as code \gset
select tests.clear_authentication();

select isnt(public.verify_link_code(:'code', 'ip-fresh-1'), null, 'valid code verifies under normal load');

-- One noisy client stops counting once it is blocked, so it cannot trip the breaker alone.
select count(public.verify_link_code('SJA-000-000', 'ip-noisy')) from generate_series(1, 250);
select is((select count(*)::int from link_code_attempts where ip_hash = 'ip-noisy'), 5,
  'blocked verify attempts are not recorded');
select count(public.redeem_link_code('SJA-000-000', :'parent_a', 'ip-noisy-2')) from generate_series(1, 250);
select is((select count(*)::int from link_code_attempts where ip_hash = 'ip-noisy-2'), 5,
  'blocked redeem attempts are not recorded');

insert into link_code_attempts (ip_hash, succeeded, attempted_at)
  select 'flood-' || g, false, now() - interval '5 minutes' from generate_series(1, 200) g;
select isnt(public.verify_link_code(:'code', 'ip-fresh-2'), null,
  '200 failures/hour: a client with no recent failure can still use a valid code');
select is(public.verify_link_code(:'code', 'flood-1'), null,
  '200 failures/hour: a client with a recent failure is blocked');

insert into link_code_attempts (ip_hash, succeeded, attempted_at)
  select 'flood-' || g, false, now() - interval '5 minutes' from generate_series(201, 1000) g;
select is(public.verify_link_code(:'code', 'ip-fresh-4'), null, '1000 failures/hour blocks every client');

update link_code_attempts set attempted_at = now() - interval '2 hours' where ip_hash like 'flood-%';
select isnt(public.verify_link_code(:'code', 'ip-fresh-3'), null, 'breaker resets after an hour');

select * from finish();
rollback;
