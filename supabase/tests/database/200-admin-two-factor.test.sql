-- Two-factor sign-in: an admin or super admin who has only entered a password (aal1) has no rights.
begin;
select plan(12);

create temporary table ids as
select s.id as school, tests.create_user('admin', s.id) as admin, tests.create_user('teacher', s.id) as teacher,
       tests.create_user('super_admin', null) as super_admin
from (select tests.create_school('Two Factor School', 'TFA') as id) s;
grant select on ids to public;
insert into public.students (school_id, first_name, last_name, date_of_birth, admission_number)
select school, 'Test', 'Learner', '2015-01-01', 'TFA-001' from ids;
create temporary table learner as select s.id from public.students s join ids on ids.school = s.school_id;
grant select on learner to public;

select tests.authenticate_as((select admin from ids), 'aal1');
select is(public.auth_role(), null, 'password-only admin has no role');
select is(public.auth_school(), null, 'password-only admin has no school');
select is((select count(*)::int from public.students), 0, 'password-only admin sees no learners');
select is((select count(*)::int from public.profiles), 1, 'password-only admin sees only their own profile');
with changed as (update public.profiles set full_name = 'Hacked' returning 1)
select is((select count(*)::int from changed), 0, 'password-only admin cannot change profiles');
select throws_ok($$ select public.generate_link_code((select id from learner)) $$, '42501', null,
  'password-only admin cannot create link codes');
select tests.clear_authentication();

select tests.authenticate_as((select admin from ids), 'aal2');
select is(public.auth_role(), 'admin'::public.user_role, 'admin with a code has the admin role');
select is((select count(*)::int from public.students), 1, 'admin with a code sees the school''s learners');
select tests.clear_authentication();

select tests.authenticate_as((select super_admin from ids), 'aal1');
select is(public.auth_role(), null, 'password-only super admin has no role');
select is((select count(*)::int from public.schools), 0, 'password-only super admin sees no schools');
select tests.clear_authentication();

select tests.authenticate_as((select teacher from ids), 'aal1');
select is(public.auth_role(), 'teacher'::public.user_role, 'teachers do not need a code');
select is(public.auth_school(), (select school from ids), 'teachers keep their school');
select tests.clear_authentication();

select * from finish();
rollback;
