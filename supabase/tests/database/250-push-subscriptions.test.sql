-- Notification addresses: only known push services, and out of reach of every signed-in user.
begin;
select no_plan();

select tests.create_school('Alpha', 'ALP') as sa \gset
select tests.create_user('parent', :'sa') as mom \gset

select lives_ok(format('insert into push_subscriptions (profile_id, endpoint, p256dh, auth) values (%L, %L, %L, %L)', :'mom', e, 'k', 'a'), 'accepts ' || e)
from unnest(array[
  'https://fcm.googleapis.com/fcm/send/abc', 'https://web.push.apple.com/abc',
  'https://updates.push.services.mozilla.com/wpush/v2/abc', 'https://wns2-am3p.notify.windows.com/w/?token=abc'
]) e;
select throws_ok(format('insert into push_subscriptions (profile_id, endpoint, p256dh, auth) values (%L, %L, %L, %L)', :'mom', e, 'k', 'a'), '23514', null, 'refuses ' || e)
from unnest(array[
  'http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.test/x',
  'https://evil.test/https://fcm.googleapis.com/x', 'https://fcm.googleapis.com@evil.test/x', 'https://evilpush.apple.com/x'
]) e;

select tests.authenticate_as(:'mom');
select throws_ok('select * from push_subscriptions', '42501', null, 'not even your own can be read through the API');
select throws_ok(format('insert into push_subscriptions (profile_id, endpoint, p256dh, auth) values (%L, %L, %L, %L)', :'mom', 'https://fcm.googleapis.com/x', 'k', 'a'), '42501', null, 'or added');
select tests.clear_authentication();

select * from finish();
rollback;
