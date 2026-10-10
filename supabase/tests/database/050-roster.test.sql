-- Roster support (Task 12): search column, link-code status for admins,
-- and withdrawal revoking the student's active link code (ruling R21).
begin;
select plan(11);

select vault.create_secret('test-pepper-' || gen_random_uuid()::text, 'link_code_pepper')
where not exists (select 1 from vault.secrets where name = 'link_code_pepper');

select tests.create_school('Alpha', 'SJA') as sa \gset
select tests.create_school('Beta', 'BET') as sb \gset
select tests.create_user('admin', :'sa') as admin_a \gset
select tests.create_user('teacher', :'sa') as teacher_a \gset
select tests.create_user('admin', :'sb') as admin_b \gset
insert into students (school_id, first_name, last_name, admission_number)
  values (:'sa', 'Zoë', 'O''Neil', 'A-77') returning id as s_a \gset

-- search_text
select has_column('public', 'students', 'search_text', 'students.search_text exists');
select is((select search_text from students where id = :'s_a'), 'zoë o''neil a-77', 'search_text is lowercased name + admission number');
update students set first_name = 'Zara' where id = :'s_a';
select is((select search_text from students where id = :'s_a'), 'zara o''neil a-77', 'search_text follows edits');

-- link_code_status
select tests.authenticate_as(:'admin_a');
select is_empty($$ select * from public.link_code_status('$$ || :'s_a' || $$') $$, 'no code yet: empty status');
select public.generate_link_code(:'s_a') as code \gset
select is((select last4 from public.link_code_status(:'s_a')), right(replace(:'code', '-', ''), 4), 'status shows last 4 of the active code');
select isnt((select created_at from public.link_code_status(:'s_a')), null, 'status shows when it was created');
select tests.clear_authentication();

select tests.authenticate_as(:'teacher_a');
select throws_ok($$ select * from public.link_code_status('$$ || :'s_a' || $$') $$, '42501', null, 'teacher cannot read link code status');
select tests.clear_authentication();

select tests.authenticate_as(:'admin_b');
select throws_ok($$ select * from public.link_code_status('$$ || :'s_a' || $$') $$, '42501', null, 'other school admin cannot read link code status');
select tests.clear_authentication();

-- withdrawal revokes the active code
select tests.authenticate_as(:'admin_a');
update students set status = 'withdrawn' where id = :'s_a';
select is_empty($$ select * from public.link_code_status('$$ || :'s_a' || $$') $$, 'withdrawal revokes the active link code');
select tests.clear_authentication();
select is((select count(*)::int from student_link_codes where student_id = :'s_a' and revoked_at is null), 0, 'no active code rows remain');
select is((select count(*)::int from student_link_codes where student_id = :'s_a'), 1, 'revoked code row is kept for history');

select * from finish();
rollback;
