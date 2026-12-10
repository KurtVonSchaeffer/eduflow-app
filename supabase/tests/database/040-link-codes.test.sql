-- Link codes, rate-limited redemption, parent incident view (spec §3).
--
-- Design note: verify_link_code / redeem_link_code do NOT raise on a bad code or when
-- rate limited. A raise would roll back the recorded failed attempt (PostgREST runs each
-- RPC in one transaction), defeating the rate limit. They record the attempt (unless it was
-- already blocked by the rate limit) and return NULL; the Next.js caller maps NULL to 'Invalid or expired link code.'.
begin;
select plan(78);

-- ---------------------------------------------------------------------------
-- Fixture (postgres = privileged session)
-- ---------------------------------------------------------------------------
-- Ruling R4: the pepper may already exist (seed); create it only if missing.
select vault.create_secret('test-pepper-' || gen_random_uuid()::text, 'link_code_pepper')
where not exists (select 1 from vault.secrets where name = 'link_code_pepper');

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset

select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('parent', :'sa') as parent2_a \gset
select tests.create_user('parent', :'sa') as parent3_a \gset
select tests.create_user('parent', :'sa', 'invited') as parent_invited \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('parent', :'sb') as parent_b \gset

insert into classes (school_id, name, academic_year) values (:'sa', 'A1', '2026-2027') returning id as class_a \gset
insert into class_teachers (class_id, teacher_id) values (:'class_a', :'teacher_a');
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sam', 'One', 'A-1', :'class_a') returning id as s_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sue', 'Two', 'A-2', :'class_a') returning id as s2_a \gset
insert into students (school_id, first_name, last_name, admission_number, class_id)
  values (:'sa', 'Sid', 'Three', 'A-3', :'class_a') returning id as s3_a \gset

insert into students (school_id, first_name, last_name, admission_number)
  values (:'sb', 'Bea', 'Beta', 'B-1') returning id as s_b \gset

-- Unique ip hashes so pre-existing local rows never interfere.
select 'ip1-' || gen_random_uuid() as ip1, 'ip2-' || gen_random_uuid() as ip2,
       'ip3-' || gen_random_uuid() as ip3, 'ip4-' || gen_random_uuid() as ip4,
       'ipx-' || gen_random_uuid() as ipx, 'ipp-' || gen_random_uuid() as ipp,
       'ipr-' || gen_random_uuid() as ipr \gset

-- ---------------------------------------------------------------------------
-- Function shape: definer, pinned search_path, execute grants
-- ---------------------------------------------------------------------------
select is(
  (select count(*)::int from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in ('normalize_link_code', 'generate_link_code', 'revoke_link_code',
                       'verify_link_code', 'redeem_link_code', 'link_code_hash')
     and exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')),
  6, 'all link-code functions pin search_path');
select is(
  (select count(*)::int from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and p.proname in ('generate_link_code', 'revoke_link_code', 'verify_link_code', 'redeem_link_code')),
  4, 'generate/revoke/verify/redeem are security definer');
select ok(not has_function_privilege('authenticated', 'public.redeem_link_code(text,uuid,text)', 'execute'),
  'authenticated has no execute on redeem_link_code');
select ok(not has_function_privilege('anon', 'public.redeem_link_code(text,uuid,text)', 'execute'),
  'anon has no execute on redeem_link_code');
select ok(not has_function_privilege('authenticated', 'public.verify_link_code(text,text)', 'execute'),
  'authenticated has no execute on verify_link_code');
select ok(has_function_privilege('service_role', 'public.redeem_link_code(text,uuid,text)', 'execute'),
  'service_role can execute redeem_link_code');
select ok(has_function_privilege('service_role', 'public.verify_link_code(text,text)', 'execute'),
  'service_role can execute verify_link_code');
select ok(not has_function_privilege('anon', 'public.generate_link_code(uuid)', 'execute'),
  'anon has no execute on generate_link_code');
select ok(not has_function_privilege('authenticated', 'public.link_code_hash(text)', 'execute')
          and not has_function_privilege('service_role', 'public.link_code_hash(text)', 'execute'),
  'link_code_hash is not callable by API roles');

-- ---------------------------------------------------------------------------
-- normalize_link_code
-- ---------------------------------------------------------------------------
select is(public.normalize_link_code(' sja-7kq m2p '), 'SJA7KQM2P', 'normalize uppercases and strips separators');
select is(public.normalize_link_code('SJA-7KQ-M2P'), 'SJA7KQM2P', 'normalize strips dashes');

-- ---------------------------------------------------------------------------
-- generate_link_code
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select public.generate_link_code(:'s_a') as code1 \gset
select tests.clear_authentication();

select matches(:'code1'::text, '^SJA-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$', 'generate returns formatted code');
select is((select count(*)::int from student_link_codes where student_id = :'s_a' and revoked_at is null), 1,
  'generate stores one active code');
select ok(not exists (select 1 from student_link_codes
                      where code_hash in (:'code1', public.normalize_link_code(:'code1'))),
  'generate stores no plaintext code');
select matches((select code_hash from student_link_codes where student_id = :'s_a' and revoked_at is null),
  '^[0-9a-f]{64}$', 'code_hash is a sha256 hex digest');
select is((select code_last4 from student_link_codes where student_id = :'s_a' and revoked_at is null),
  right(public.normalize_link_code(:'code1'), 4), 'code_last4 is last 4 of normalized code');
select is((select created_by from student_link_codes where student_id = :'s_a' and revoked_at is null),
  :'admin_a'::uuid, 'created_by is the calling admin');
select is((select count(*)::int from audit_log
           where action = 'link_code.generated' and entity_id = :'s_a' and actor_id = :'admin_a' and school_id = :'sa'),
  1, 'generate writes link_code.generated audit row');

-- ---------------------------------------------------------------------------
-- generate/revoke authorization (ruling R16)
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select throws_ok(format('select public.generate_link_code(%L)', :'s_a'), '42501', null, 'teacher cannot generate');
select throws_ok(format('select public.revoke_link_code(%L)', :'s_a'), '42501', null, 'teacher cannot revoke');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select throws_ok(format('select public.generate_link_code(%L)', :'s_a'), '42501', null, 'parent cannot generate');
select throws_ok(format('select public.redeem_link_code(%L, %L, %L)', :'code1', :'parent_a', :'ipx'),
  '42501', null, 'authenticated role cannot call redeem');
select throws_ok(format('select public.verify_link_code(%L, %L)', :'code1', :'ipx'),
  '42501', null, 'authenticated role cannot call verify');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select throws_ok(format('select public.generate_link_code(%L)', :'s_a'), '42501', null,
  'admin of another school cannot generate');
select throws_ok(format('select public.revoke_link_code(%L)', :'s_a'), '42501', null,
  'admin of another school cannot revoke');
select throws_ok(format('select public.generate_link_code(%L)', gen_random_uuid()), '42501', null,
  'generate for unknown student is denied');
select tests.clear_authentication();

update profiles set status = 'deactivated' where id = :'admin_b';
select tests.authenticate_as(:'admin_b');
select throws_ok(format('select public.generate_link_code(%L)', :'s_b'), '42501', null,
  'deactivated admin cannot generate (own-school student, status is the only reason)');
select tests.clear_authentication();

set local role anon;
select throws_ok(format('select public.generate_link_code(%L)', :'s_a'), '42501', null, 'anon cannot generate');
select tests.clear_authentication();

select is((select count(*)::int from student_link_codes where student_id = :'s_a'), 1,
  'denied calls created no codes');

-- service role (no auth.uid()) cannot generate either
select tests.authenticate_as_service_role();
select throws_ok(format('select public.generate_link_code(%L)', :'s_a'), '42501', null,
  'service role without a user cannot generate');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Regenerate revokes previous
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select public.generate_link_code(:'s_a') as code2 \gset
select tests.clear_authentication();

select isnt(:'code2'::text, :'code1'::text, 'regenerate returns a new code');
select results_eq(
  format('select count(*) filter (where revoked_at is null)::int, count(*) filter (where revoked_at is not null)::int from student_link_codes where student_id = %L', :'s_a'),
  'values (1, 1)', 'regenerate revokes previous: one active, one revoked');

select tests.authenticate_as_service_role();
select is(public.redeem_link_code(:'code1', :'parent_a', :'ipx'), null::uuid,
  'regenerate revokes previous: old code fails redeem (returns null)');
select is(public.verify_link_code(:'code1', :'ipx'), null::uuid, 'old code fails verify');
select is(public.verify_link_code(:'code2', :'ipx'), :'sa'::uuid, 'verify returns the school of a valid code');
select is(public.redeem_link_code(lower(replace(:'code2', '-', ' ')), :'parent_a', :'ipx'), :'s_a'::uuid,
  'redeem accepts unnormalized code (lowercase, spaces, no dashes)');
select is(public.redeem_link_code(:'code2', :'parent_a', :'ipx'), :'s_a'::uuid,
  'redeem is idempotent: second redeem returns student');
select tests.clear_authentication();

select is((select count(*)::int from guardianships where parent_id = :'parent_a' and student_id = :'s_a'), 1,
  'redeem is idempotent: one guardianship row');

select tests.authenticate_as_service_role();
select is(public.redeem_link_code(:'code2', :'parent2_a', :'ipx'), :'s_a'::uuid, 'two guardians share one code');
-- p_parent validation: active parent of the student's school only
select is(public.redeem_link_code(:'code2', :'parent_b', :'ipp'), null::uuid,
  'redeem rejects a parent of another school');
select is(public.redeem_link_code(:'code2', :'parent_invited', :'ipp'), null::uuid,
  'redeem rejects a non-active parent');
select is(public.redeem_link_code(:'code2', :'teacher_a', :'ipp'), null::uuid,
  'redeem rejects a non-parent profile');
select is(public.redeem_link_code(:'code2', gen_random_uuid(), :'ipp'), null::uuid,
  'redeem rejects an unknown parent id');
select tests.clear_authentication();

select is((select count(*)::int from guardianships where student_id = :'s_a'), 2,
  'two guardians share one code: exactly the two valid parents linked');
select is((select count(*)::int from audit_log where action = 'guardian.linked' and entity_id = :'s_a'), 2,
  'each new guardianship is audited once');
select is((select count(*)::int from link_code_attempts where ip_hash = :'ipx' and succeeded), 4,
  'successful redemptions and verifications are recorded as succeeded');

-- ---------------------------------------------------------------------------
-- Revoke
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select lives_ok(format('select public.revoke_link_code(%L)', :'s_a'), 'admin revokes code');
select tests.clear_authentication();

select is((select count(*)::int from student_link_codes where student_id = :'s_a' and revoked_at is null), 0,
  'revoke leaves no active code');
select is((select count(*)::int from audit_log where action = 'link_code.revoked' and entity_id = :'s_a' and actor_id = :'admin_a'),
  1, 'revoke writes link_code.revoked audit row');

select tests.authenticate_as_service_role();
select is(public.redeem_link_code(:'code2', :'parent3_a', :'ipr'), null::uuid,
  'revoked code fails (returns null; caller shows ''Invalid or expired link code.'')');
select is(public.verify_link_code(:'code2', :'ipr'), null::uuid, 'revoked code fails verify');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Rate limit: <=5 failed / 15 min, <=20 failed / 60 min per ip_hash, checked before comparing
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select public.generate_link_code(:'s2_a') as code3 \gset
select tests.clear_authentication();

select tests.authenticate_as_service_role();
-- 'SJA-000-000' can never match: 0 is not in the alphabet
select is((select count(*)::int from generate_series(1, 5) g
           where public.redeem_link_code('SJA-000-000', :'parent_a', :'ip1') is null), 5,
  'rate limit: 5 bad attempts from ip1 return null');
select tests.clear_authentication();

select is((select count(*)::int from link_code_attempts where ip_hash = :'ip1' and not succeeded), 5,
  'rate limit: failed attempts are persisted');

select tests.authenticate_as_service_role();
select is(public.redeem_link_code(:'code3', :'parent_a', :'ip1'), null::uuid,
  'rate limit: correct code from ip1 fails after 5 failures');
select is(public.verify_link_code(:'code3', :'ip1'), null::uuid,
  'rate limit: verify from ip1 also blocked');
select is(public.redeem_link_code(:'code3', :'parent_a', :'ip2'), :'s2_a'::uuid,
  'rate limit: correct code from ip2 succeeds');
select tests.clear_authentication();

select is((select count(*)::int from link_code_attempts where ip_hash = :'ip1' and not succeeded), 5,
  'rate limit: blocked attempts are not recorded, so they cannot extend the block');
select is((select count(*)::int from guardianships where parent_id = :'parent_a' and student_id = :'s2_a'), 1,
  'rate limit: only the ip2 redemption linked the child');

-- hourly window: 20 failures 20-39 min ago block; 19 in window (+ older ones) do not
insert into link_code_attempts (ip_hash, attempted_at, succeeded)
  select :'ip3', now() - interval '20 minutes' - g * interval '1 minute', false from generate_series(0, 19) g;
insert into link_code_attempts (ip_hash, attempted_at, succeeded)
  select :'ip4', now() - interval '20 minutes' - g * interval '1 minute', false from generate_series(0, 18) g;
insert into link_code_attempts (ip_hash, attempted_at, succeeded)
  select :'ip4', now() - interval '61 minutes' - g * interval '1 minute', false from generate_series(0, 29) g;
-- successes never count toward the limit
insert into link_code_attempts (ip_hash, attempted_at, succeeded)
  select :'ip4', now() - interval '1 minute', true from generate_series(1, 10);

select tests.authenticate_as_service_role();
select is(public.redeem_link_code(:'code3', :'parent2_a', :'ip3'), null::uuid,
  'rate limit: 20 failures in the last hour block the correct code');
select is(public.redeem_link_code(:'code3', :'parent2_a', :'ip4'), :'s2_a'::uuid,
  'rate limit: 19 failures in the hour (older and successful attempts ignored) still allow');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- parent_incidents view
-- ---------------------------------------------------------------------------
create function pg_temp.mk_incident(p_student uuid, p_status text, p_title text)
returns uuid language sql as $$
  insert into public.incidents (school_id, student_id, reported_by, type, severity, title, description,
                                occurred_at, status, parent_summary, review_note)
  select s.school_id, p_student, (select ct.teacher_id from public.class_teachers ct where ct.class_id = s.class_id limit 1),
         'behavioural', 'low', p_title, 'secret internal description', now(),
         p_status::public.incident_status, 'summary ' || p_title, 'internal note'
  from public.students s where s.id = p_student
  returning id
$$;
select pg_temp.mk_incident(:'s_a', 'approved', 'appr-s_a');
select pg_temp.mk_incident(:'s_a', 'submitted', 'sub-s_a');
select pg_temp.mk_incident(:'s_a', 'draft', 'draft-s_a');
select pg_temp.mk_incident(:'s_a', 'rejected', 'rej-s_a');
select pg_temp.mk_incident(:'s_a', 'withdrawn', 'wd-s_a');
select pg_temp.mk_incident(:'s3_a', 'approved', 'appr-s3_a');

select columns_are('public', 'parent_incidents',
  array['id', 'student_id', 'type', 'occurred_at', 'title', 'parent_summary', 'reviewed_at'],
  'parent_incidents exposes only the spec columns');
select hasnt_column('public', 'parent_incidents', 'description', 'parent_incidents has no description column');
select hasnt_column('public', 'parent_incidents', 'review_note', 'parent_incidents has no review_note column');
select ok((select 'security_barrier=true' = any (reloptions) from pg_class where oid = 'public.parent_incidents'::regclass),
  'parent_incidents is a security_barrier view');

select tests.authenticate_as(:'parent_a');
select results_eq('select title, parent_summary from parent_incidents order by title',
  $$values ('appr-s_a'::text, 'summary appr-s_a'::text)$$,
  'parent_incidents shows only approved for own child');
select is_empty('select 1 from incidents', 'parent still cannot read incidents directly');
select throws_ok($$insert into parent_incidents (title) values ('x')$$, '42501', null,
  'parent cannot write through parent_incidents');
select tests.clear_authentication();

select tests.authenticate_as(:'parent2_a');
select results_eq('select title from parent_incidents', array['appr-s_a'], 'second guardian sees the approved incident');
select tests.clear_authentication();
update profiles set status = 'deactivated' where id = :'parent2_a';
select tests.authenticate_as(:'parent2_a');
select is_empty('select 1 from parent_incidents', 'deactivated parent sees nothing in parent_incidents');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select is_empty('select 1 from parent_incidents', 'teacher sees no rows (guards no student)');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select is_empty('select 1 from parent_incidents', 'admin sees no rows (guards no student)');
select tests.clear_authentication();

set local role anon;
select throws_ok('select 1 from parent_incidents', '42501', null, 'anon cannot select parent_incidents');
select tests.clear_authentication();

-- ---------------------------------------------------------------------------
-- Carried from Task 4 review
-- ---------------------------------------------------------------------------
select ok(not has_table_privilege('service_role', 'public.audit_log', 'TRUNCATE'),
  'service_role cannot truncate audit_log');

select tests.authenticate_as(:'teacher_a');
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, created_at)
  values (:'sa', :'s_a', :'teacher_a', 'other', 'low', 'backdated', 'd', now(), '2000-01-01');
select tests.clear_authentication();
select is((select created_at from incidents where title = 'backdated'), now(),
  'non-privileged incident insert forces created_at = now()');

-- ---------------------------------------------------------------------------
-- Carried from Task 5 review: one active row per code_hash
-- ---------------------------------------------------------------------------
insert into students (school_id, first_name, last_name, admission_number)
  values (:'sa', 'Dup', 'One', 'A-D1') returning id as sd1 \gset
insert into students (school_id, first_name, last_name, admission_number)
  values (:'sa', 'Dup', 'Two', 'A-D2') returning id as sd2 \gset
insert into student_link_codes (student_id, code_hash) values (:'sd1', 'dup-hash');
select throws_ok(format($q$insert into student_link_codes (student_id, code_hash) values (%L, 'dup-hash')$q$, :'sd2'),
  '23505', null, 'two active link codes cannot share a code_hash');
select lives_ok(format($q$insert into student_link_codes (student_id, code_hash, revoked_at) values (%L, 'dup-hash', now())$q$, :'sd2'),
  'a revoked row may share a code_hash');

-- ---------------------------------------------------------------------------
-- Missing pepper (deleted inside this transaction only)
-- ---------------------------------------------------------------------------
delete from vault.secrets where name = 'link_code_pepper';
select tests.authenticate_as(:'admin_a');
select throws_ok(format('select public.generate_link_code(%L)', :'s3_a'), 'P0001', 'link code pepper not configured',
  'generate raises when pepper is missing');
select tests.clear_authentication();
select tests.authenticate_as_service_role();
select throws_ok(format('select public.redeem_link_code(%L, %L, %L)', :'code3', :'parent3_a', :'ipx'),
  'P0001', 'link code pepper not configured', 'redeem raises when pepper is missing');
select tests.clear_authentication();

select * from finish();
rollback;
