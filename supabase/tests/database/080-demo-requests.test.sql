-- demo_requests: only the platform super-admin may read or update them (spec §3.1).
begin;
select plan(11);

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_user('super_admin', null) as sup \gset
select tests.create_user('admin', :'sa') as adm \gset
select tests.create_user('teacher', :'sa') as tch \gset
select tests.create_user('parent', :'sa') as par \gset

insert into demo_requests (full_name, role, school_name, email, learner_band, consented_at, ip_hash, created_at, updated_at)
values ('Thandi M', 'Principal', 'Hillview Primary', 'thandi@hillview.co.za', '200_500', now(), 'h1', now() - interval '1 day', now() - interval '1 day')
returning id as req \gset
insert into demo_requests (full_name, role, school_name, email, learner_band, consented_at, ip_hash)
values ('Sipho K', 'Bursar', 'Ridge College', 'sipho@ridge.co.za', 'over_1000', now(), 'h2');

select has_table('public', 'demo_requests', 'demo_requests exists');

select tests.authenticate_as(:'sup');
select is((select count(*)::int from demo_requests), 2, 'super_admin sees all requests');
update demo_requests set status = 'contacted', internal_note = 'called' where id = :'req';
select is((select internal_note from demo_requests where id = :'req'), 'called', 'super_admin can update status and note');
select throws_ok($$ update demo_requests set email = 'x@y.z' $$, '42501', null, 'super_admin cannot update email');
select tests.clear_authentication();

select is((select status::text from demo_requests where id = :'req'), 'contacted', 'status change persisted');
select ok((select updated_at > created_at from demo_requests where id = :'req'), 'updated_at advances on update');

select tests.authenticate_as(:'adm');
select is((select count(*)::int from demo_requests), 0, 'school admin sees no requests');
select tests.clear_authentication();
select tests.authenticate_as(:'tch');
select is((select count(*)::int from demo_requests), 0, 'teacher sees no requests');
select tests.clear_authentication();
select tests.authenticate_as(:'par');
select is((select count(*)::int from demo_requests), 0, 'parent sees no requests');
select throws_ok($$ insert into demo_requests (full_name, role, school_name, email, learner_band, consented_at, ip_hash) values ('a','b','c','d@e.f','under_200',now(),'z') $$, '42501', null, 'authenticated cannot insert');
select tests.clear_authentication();

set local role anon;
select throws_ok($$ insert into demo_requests (full_name, role, school_name, email, learner_band, consented_at, ip_hash) values ('a','b','c','d@e.f','under_200',now(),'z') $$, '42501', null, 'anon cannot insert');
reset role;

select * from finish();
rollback;
