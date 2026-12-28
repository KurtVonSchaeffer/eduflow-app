-- Learning plans: private to their owner until shared with the school's staff, never seen by parents.
begin;
select no_plan();
-- Supabase blocks deleting storage rows by SQL unless this is set; here it stands in for the storage API.
select set_config('storage.allow_delete_query', 'true', true) as allow_delete \gset

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as owner \gset
select tests.create_user('teacher', :'sa') as colleague \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('teacher', :'sb') as teacher_b \gset
\set docx 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
select :'sa' || '/' || :'owner' || '/11111111-1111-4111-8111-111111111111-fractions.docx' as mine \gset
select :'sa' || '/' || :'owner' || '/22222222-2222-4222-8222-222222222222-spelling.docx' as spare \gset
select :'sa' || '/' || :'colleague' || '/33333333-3333-4333-8333-333333333333-x.docx' as theirs \gset
\set add 'insert into learning_plans (school_id, owner_id, title, subject, grade, year, term, path, file_name, size_bytes, mime_type) values (%L, %L, %L, %L, %s, 2026, 1, %L, %L, 100, %L)'
\set put 'insert into storage.objects (bucket_id, name, owner_id) values (%L, %L, %L)'

-- Adding
select tests.authenticate_as(:'owner');
select lives_ok(format(:'put', 'learning-plans', :'mine', :'owner'), 'a teacher uploads into their own folder');
select throws_ok(format(:'put', 'learning-plans', :'theirs', :'owner'), '42501', null, 'not into a colleague''s');
select throws_ok(format(:'put', 'learning-plans', 'loose.docx', :'owner'), '42501', null, 'or outside a folder');
select is((select count(*)::int from storage.objects where name = :'mine'), 1, 'they can read it back to have it checked');
select lives_ok(format(:'add', :'sa', :'owner', 'Fractions', 'Maths', 4, :'mine', 'fractions.docx', :'docx'), 'and add the plan');
select throws_ok(format(:'add', :'sa', :'colleague', 'x', 'Maths', 4, :'spare', 'x.docx', :'docx'), '42501', null, 'not in a colleague''s name');
select throws_ok(format(:'add', :'sa', :'owner', 'x', 'Maths', 4, :'theirs', 'x.docx', :'docx'), '42501', null, 'not with a colleague''s file');
select throws_ok(format(:'add', :'sa', :'owner', 'x', 'Maths', 13, :'spare', 'x.docx', :'docx'), '23514', null, 'not for a grade that does not exist');
select throws_ok(format(:'add', :'sa', :'owner', 'x', 'Maths', 4, :'spare', 'x.exe', 'application/x-msdownload'), '23514', null, 'not any kind of file');
select tests.clear_authentication();

-- Private
select tests.authenticate_as(:'colleague');
select is((select count(*)::int from learning_plans), 0, 'a colleague does not see a private plan');
select is((select count(*)::int from storage.objects where bucket_id = 'learning-plans'), 0, 'or its file');
select tests.clear_authentication();
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from learning_plans), 0, 'nor does an admin');
delete from learning_plans;
select tests.clear_authentication();
select is((select count(*)::int from learning_plans), 1, 'or remove it');

-- Shared
select tests.authenticate_as(:'owner');
update learning_plans set shared = true;
select throws_ok($$update learning_plans set path = 'x'$$, '42501', null, 'only sharing can change');
select tests.clear_authentication();
select tests.authenticate_as(:'colleague');
select is((select title from learning_plans), 'Fractions', 'a colleague sees a shared plan');
select is((select count(*)::int from storage.objects where bucket_id = 'learning-plans'), 1, 'and can open its file');
update learning_plans set shared = false;
delete from learning_plans;
delete from storage.objects where bucket_id = 'learning-plans';
select tests.clear_authentication();
select is((select shared from learning_plans), true, 'but cannot stop sharing or remove it');
select is((select count(*)::int from storage.objects where bucket_id = 'learning-plans'), 1, 'or its file');
select tests.authenticate_as(:'mom');
select is((select count(*)::int from learning_plans), 0, 'a parent never sees it');
select is((select count(*)::int from storage.objects where bucket_id = 'learning-plans'), 0, 'or its file');
select throws_ok(format(:'put', 'learning-plans', :'sa' || '/' || :'mom' || '/44444444-4444-4444-8444-444444444444-x.docx', :'mom'), '42501', null, 'or uploads one');
select tests.clear_authentication();
select tests.authenticate_as(:'teacher_b');
select is((select count(*)::int from learning_plans), 0, 'another school does not see it');
select is((select count(*)::int from storage.objects where bucket_id = 'learning-plans'), 0, 'or its file');
select tests.clear_authentication();

-- Removing
select tests.authenticate_as(:'admin_a');
select is((select count(*)::int from learning_plans), 1, 'an admin sees a shared plan');
delete from storage.objects where bucket_id = 'learning-plans';
delete from learning_plans;
select tests.clear_authentication();
select is((select count(*)::int from learning_plans) + (select count(*)::int from storage.objects where bucket_id = 'learning-plans'), 0, 'and can remove it with its file');

select * from finish();
rollback;
