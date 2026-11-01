-- A grade head reads grade announcements for the grade they head, even without teaching a class in it.
begin;
select plan(3);

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_user('teacher', :'sa') as head \gset
select tests.create_user('teacher', :'sa') as other \gset

insert into classes (school_id, name, academic_year, grade) values (:'sa', '7A', '2026-2027', 7);
insert into grade_heads (school_id, profile_id, grade) values (:'sa', :'head', 7);
insert into announcements (school_id, title, body, audience, grade) values (:'sa', 'Grade 7 camp', 'Camp forms due.', 'grade', 7);
insert into announcements (school_id, title, body, audience, grade) values (:'sa', 'Grade 8 camp', 'Camp forms due.', 'grade', 8);

select tests.authenticate_as(:'head');
select is((select count(*)::int from announcements where title = 'Grade 7 camp'), 1, 'grade head reads their grade''s announcement');
select is((select count(*)::int from announcements where title = 'Grade 8 camp'), 0, 'grade head does not read another grade''s announcement');
select tests.clear_authentication();

select tests.authenticate_as(:'other');
select is((select count(*)::int from announcements where audience = 'grade'), 0, 'a teacher with no classes and no grade does not read grade announcements');
select tests.clear_authentication();

select * from finish();
rollback;
