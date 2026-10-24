-- Final-review hardening for demo requests: atomic rate-limited insert (I3) and retention (I4).
begin;
select plan(11);

-- I3: submit_demo_request is the only insert path and enforces limits atomically.
select is(public.submit_demo_request('A', 'Principal', 'One School', 'a@one.co', null, '200_500', null, 'ip-1'), 'ok', 'first request accepted');
select is(public.submit_demo_request('A', 'Principal', 'Two School', 'a@two.co', null, '200_500', null, 'ip-1'), 'ok', 'second request accepted');
select is(public.submit_demo_request('A', 'Principal', 'Three School', 'a@three.co', null, '200_500', null, 'ip-1'), 'ok', 'third request accepted');
select is(public.submit_demo_request('A', 'Principal', 'Four School', 'a@four.co', null, '200_500', null, 'ip-1'), 'rate_limited', 'fourth request from same client refused');
select is((select count(*)::int from demo_requests where school_name = 'Four School'), 0, 'refused request not stored');

insert into demo_requests (full_name, role, school_name, email, learner_band, consented_at, ip_hash)
  select 'X', 'Y', 'Flood ' || g, 'f' || g || '@x.co', 'under_200', now(), 'flood-' || g from generate_series(1, 47) g;
select is(public.submit_demo_request('B', 'Bursar', 'Late School', 'b@late.co', null, 'under_200', null, 'ip-2'), 'rate_limited', '50 requests site-wide per hour refuses new clients');

select tests.authenticate_as(tests.create_user('super_admin', null));
select throws_ok($$ select public.submit_demo_request('C','C','C','c@c.co',null,'under_200',null,'ip-3') $$, '42501', null, 'authenticated users cannot call submit_demo_request');
select tests.clear_authentication();

-- I4: closed_at tracks closing; purge removes old closed (12 months) and stale open (24 months) requests.
insert into demo_requests (full_name, role, school_name, email, learner_band, consented_at, ip_hash, created_at)
  values ('Old', 'Closed', 'Old Closed', 'o@c.co', 'under_200', now(), 'r1', now() - interval '3 years') returning id as old_closed \gset
update demo_requests set status = 'closed' where id = :'old_closed';
select isnt((select closed_at from demo_requests where id = :'old_closed'), null, 'closing a request records closed_at');
update demo_requests set closed_at = now() - interval '13 months' where id = :'old_closed';

insert into demo_requests (full_name, role, school_name, email, learner_band, consented_at, ip_hash, created_at, status)
  values ('Stale', 'Open', 'Stale Open', 's@o.co', 'under_200', now(), 'r2', now() - interval '25 months', 'contacted'),
         ('Recent', 'Closed', 'Recent Closed', 'r@c.co', 'under_200', now(), 'r3', now() - interval '25 months', 'new');
update demo_requests set status = 'closed' where school_name = 'Recent Closed';

select public.purge_demo_requests();
select is((select count(*)::int from demo_requests where school_name in ('Old Closed', 'Stale Open')), 0, 'purge deletes closed >12 months and open >24 months');
select is((select count(*)::int from demo_requests where school_name = 'Recent Closed'), 1, 'recently closed requests are kept');

select ok(exists (select 1 from cron.job where jobname = 'purge-demo-requests'), 'monthly purge is scheduled');

select * from finish();
rollback;
