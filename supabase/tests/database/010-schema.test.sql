begin;
select plan(25);

select has_table('public', t, t || ' exists') from unnest(array[
  'schools','profiles','classes','class_teachers','students',
  'student_link_codes','guardianships','incidents','link_code_attempts','audit_log'
]) as t;
select has_type('public', t, t || ' enum exists') from unnest(array[
  'user_role','profile_status','student_status','incident_type','incident_severity','incident_status'
]) as t;

select tests.create_school('Alpha', 'ALP') as a \gset
select tests.create_school('Beta', 'BET') as b \gset

-- super_admin / school check
select tests.create_user('admin', :'a') as u1 \gset
select tests.create_user('teacher', :'a') as u2 \gset
select throws_ok(
  format($$update profiles set role = 'super_admin' where id = %L$$, :'u1'),
  '23514', null, 'super_admin must have null school');
select throws_ok(
  format($$update profiles set school_id = null where id = %L$$, :'u2'),
  '23514', null, 'non-super_admin must have a school');

-- admission number unique per school
insert into students (school_id, first_name, last_name, admission_number) values (:'a', 'A', 'B', 'ADM1');
select throws_ok(
  format($$insert into students (school_id, first_name, last_name, admission_number) values (%L, 'C', 'D', 'ADM1')$$, :'a'),
  '23505', null, 'admission number unique per school');
select lives_ok(
  format($$insert into students (school_id, first_name, last_name, admission_number) values (%L, 'C', 'D', 'ADM1')$$, :'b'),
  'same admission number allowed in another school');

-- link codes
select id as sid from students where school_id = :'a' limit 1 \gset
insert into student_link_codes (student_id, code_hash, code_last4) values (:'sid', 'h1', 'AAAA');
select throws_ok(
  format($$insert into student_link_codes (student_id, code_hash, code_last4) values (%L, 'h2', 'BBBB')$$, :'sid'),
  '23505', null, 'one active link code per student');
update student_link_codes set revoked_at = now() where student_id = :'sid';
select lives_ok(
  format($$insert into student_link_codes (student_id, code_hash, code_last4) values (%L, 'h2', 'BBBB')$$, :'sid'),
  'new code allowed after revoke');

-- guardianship pk
select tests.create_user('parent', :'a') as p \gset
insert into guardianships (parent_id, student_id) values (:'p', :'sid');
select throws_ok(
  format($$insert into guardianships (parent_id, student_id) values (%L, %L)$$, :'p', :'sid'),
  '23505', null, 'guardianship pk prevents duplicates');

-- incidents updated_at
select tests.create_user('teacher', :'a') as t \gset
insert into incidents (school_id, student_id, reported_by, type, severity, title, description, occurred_at, updated_at)
values (:'a', :'sid', :'t', 'other', 'low', 'T', 'D', now(), now() - interval '1 day') returning id as iid \gset
select is(
  (select updated_at > now() - interval '1 hour' from incidents where id = :'iid') , false, 'precondition: updated_at old');
update incidents set title = 'T2' where id = :'iid';
select ok((select updated_at > now() - interval '1 minute' from incidents where id = :'iid'), 'incidents.updated_at advances on update');

select * from finish();
rollback;
