-- A parent's language: only the two we have, and only their own to change.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_user('parent', :'sa') as mom \gset
select tests.create_user('parent', :'sa') as dad \gset
select tests.create_user('admin', :'sa') as boss \gset

select is((select language from profiles where id = :'mom'), 'en', 'English to start with');

select tests.authenticate_as(:'mom');
select lives_ok(format('update profiles set language = %L where id = %L', 'af', :'mom'), 'a parent can choose Afrikaans');
select throws_ok(format('update profiles set language = %L where id = %L', 'xx', :'mom'), '23514', null, 'but not a language we do not have');
update profiles set language = 'af' where id = :'dad';
select tests.clear_authentication();
select is((select language from profiles where id = :'mom'), 'af', 'the choice is kept');
select is((select language from profiles where id = :'dad'), 'en', 'another parent''s language stays as it was');

select tests.authenticate_as(:'boss');
select throws_ok(format('update profiles set language = %L where id = %L', 'en', :'mom'), 'P0001', 'the language can only be changed by the account holder', 'an admin cannot change it');
select tests.clear_authentication();

select * from finish();
rollback;
