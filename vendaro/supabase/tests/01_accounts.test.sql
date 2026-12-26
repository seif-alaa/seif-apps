begin;
\ir setup/helpers.psql
select plan(34);
select pg_temp.new_user('ali@test.dev', '{"display_name":"Ali","locale":"ar","accepted_terms":true}') as ali \gset
select pg_temp.new_user('mona@test.dev', '{"locale":"xx","role":"admin","is_admin":true}') as mona \gset
select pg_temp.new_user('boss@test.dev') as boss \gset
insert into admins values (:'boss');
update profiles set phone = '+20 111 111 1111' where id = :'mona';

select is((select display_name || '/' || locale from profiles where id = :'ali'), 'Ali/ar', 'profile is created from sign-up');
select is((select display_name from profiles where id = :'mona'), null, 'a missing name stays empty: the email never stands in for it');
select is((select locale from profiles where id = :'mona'), 'en', 'an unknown language falls back');
select is((select count(*) from terms_acceptances where user_id = :'ali'), 2::bigint, 'accepting terms is recorded for terms and privacy');
select is((select count(*) from terms_acceptances where user_id = :'mona'), 0::bigint, 'nothing is recorded without acceptance');

-- nobody becomes an admin
select pg_temp.act_as(:'mona');
select ok(not app.is_admin(), 'admin claims in sign-up data are ignored');
select throws_ok(format('insert into admins values (%L)', :'mona'), '42501', null, 'a user cannot add themselves to admins');
select throws_ok('update admins set created_at = now()', '42501', null, 'a user cannot update admins');
select throws_ok('delete from admins', '42501', null, 'a user cannot delete admins');
select throws_ok($$update profiles set id = gen_random_uuid()$$, '42501', null, 'profile id cannot change');
select is((select count(*) from admins), 0::bigint, 'a user cannot list admins');
select is((select count(*) from admin_log), 0::bigint, 'a user cannot read the admin log');
select throws_ok($$insert into admin_log (action, target_type, target_id) values ('x','x','x')$$, '42501', null, 'a user cannot write the admin log');
select throws_ok($$select hit_rate_limit('x', 1, 1)$$, '42501', null, 'a user cannot touch rate limits');
reset role;
select pg_temp.act_as(:'boss');
select ok(app.is_admin(), 'an admin is recognised');
select throws_ok(format('insert into admins values (%L)', :'mona'), '42501', null, 'even an admin cannot create admins from the site');
reset role;

-- profiles and contact details
select pg_temp.act_as(:'ali');
select is((select count(*) from profiles), 1::bigint, 'a user reads only their own profile');
select is_empty(format('select phone from profiles where id = %L', :'mona'), 'another user''s phone cannot be read');
select lives_ok($$update profiles set company_name = 'Ali Co'$$, 'a user updates their own profile');
select throws_ok('select email from auth.users', '42501', null, 'emails cannot be read');
reset role;
select is((select company_name from profiles where id = :'mona'), null, 'the update touched nobody else');
select pg_temp.act_as(null);
select throws_ok('select * from profiles', '42501', null, 'visitors cannot read profiles');
select throws_ok('select create_supplier_company(''X'', ''en'')', '42501', null, 'visitors cannot create a company');
reset role;

-- terms
select pg_temp.act_as(:'mona');
select ok(not has_accepted_terms(), 'missing acceptance is noticed');
select lives_ok($$select accept_terms('ar')$$, 'terms can be accepted later');
select ok(has_accepted_terms(), 'and then counts');
reset role;
insert into legal_documents (kind, version, published_at) values ('terms', 'test-newer', now());
select pg_temp.act_as(:'mona');
select ok(not has_accepted_terms(), 'a new version asks again');
select throws_ok(format('insert into terms_acceptances values (%L,''terms'',''test-newer'',''en'')', :'mona'), '42501', null, 'acceptance cannot be forged directly');

-- deletion requests
select lives_ok($$select request_account_deletion('  ')$$, 'a user can ask for deletion');
select lives_ok($$select request_account_deletion('again')$$, 'asking twice is harmless');
select is((select count(*) from account_deletion_requests where status = 'pending'), 1::bigint, 'there is one open request');
select lives_ok('select cancel_account_deletion()', 'it can be cancelled');
reset role;
select pg_temp.act_as(:'ali');
select is((select count(*) from account_deletion_requests), 0::bigint, 'others cannot see it');
reset role;
select is((select status from account_deletion_requests where user_id = :'mona'), 'cancelled', 'cancelling is stored');
select * from finish();
rollback;
