-- Incident CSV export: audit_incident_export(filters, rows).
begin;
select plan(16);

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('parent', :'sa') as parent_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
select tests.create_user('admin', :'sa', 'deactivated') as admin_off \gset

-- ---------------------------------------------------------------------------
-- Function shape and grants
-- ---------------------------------------------------------------------------
select has_function('public', 'audit_incident_export', array['jsonb', 'integer'], 'audit_incident_export exists');
select is(
  (select p.prosecdef and exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
   from pg_proc p where p.oid = 'public.audit_incident_export(jsonb, int)'::regprocedure),
  true, 'audit_incident_export is security definer with a pinned search_path');
select ok(not has_function_privilege('anon', 'public.audit_incident_export(jsonb, int)', 'execute'),
  'anon cannot execute audit_incident_export');
select ok(has_function_privilege('authenticated', 'public.audit_incident_export(jsonb, int)', 'execute'),
  'authenticated can execute audit_incident_export');

-- ---------------------------------------------------------------------------
-- Who may call it
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'teacher_a');
select throws_ok($$ select public.audit_incident_export('{"status":"all"}', 3) $$,
  '42501', null, 'teacher cannot record an export');
select tests.clear_authentication();

select tests.authenticate_as(:'parent_a');
select throws_ok($$ select public.audit_incident_export('{"status":"all"}', 3) $$,
  '42501', null, 'parent cannot record an export');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_off');
select throws_ok($$ select public.audit_incident_export('{"status":"all"}', 3) $$,
  '42501', null, 'deactivated admin cannot record an export');
select tests.clear_authentication();

select is((select count(*)::int from audit_log where action = 'incidents.exported'), 0,
  'refused calls wrote no audit entry');

-- ---------------------------------------------------------------------------
-- Admin: one entry for their school, as them, with filters and row count
-- ---------------------------------------------------------------------------
select tests.authenticate_as(:'admin_a');
select lives_ok(
  $$ select public.audit_incident_export('{"q":"amara","status":"approved","from":"2026-10-01","to":"2026-10-31"}', 42) $$,
  'admin can record an export');
select throws_ok($$ select public.audit_incident_export('[]', 1) $$,
  '22023', null, 'filters must be an object');
select throws_ok($$ select public.audit_incident_export('{}', 10001) $$,
  '22023', null, 'rows above the 10,000 cap are refused');
select throws_ok($$ select public.audit_incident_export('{}', -1) $$,
  '22023', null, 'negative rows are refused');
select tests.clear_authentication();

select is((select count(*)::int from audit_log where action = 'incidents.exported'), 1,
  'exactly one audit entry was written');
select results_eq(
  $$ select school_id, actor_id, entity, entity_id from audit_log where action = 'incidents.exported' $$,
  format($$ values (%L::uuid, %L::uuid, 'incident'::text, null::uuid) $$, :'sa', :'admin_a'),
  'audit entry has the admin''s school and the admin as actor');
select is(
  (select details from audit_log where action = 'incidents.exported'),
  '{"filters":{"q":"amara","status":"approved","from":"2026-10-01","to":"2026-10-31"},"rows":42}'::jsonb,
  'audit entry stores the filters and row count');

-- The other school's admin cannot see it.
select tests.authenticate_as(:'admin_b');
select is((select count(*)::int from audit_log where action = 'incidents.exported'), 0,
  'another school''s admin cannot read the entry');
select tests.clear_authentication();

select * from finish();
rollback;
