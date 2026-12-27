begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
\ir setup/helpers.psql
select plan(17);
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('staff@test.dev') as staff \gset
select pg_temp.new_supplier(:'owner', 'Nile Caps') as sup \gset
insert into supplier_members values (:'sup', :'staff', 'staff');
select id as cat from categories where slug = 'caps' \gset
insert into products (supplier_id, category_id, review, published_at) values (:'sup', :'cat', 'approved', now()) returning id as p \gset

select throws_ok(format('update products set status = ''live'' where id = %L', :'p'), '23514', null, 'MOQ is required before publishing');
update products set moq = 100 where id = :'p';
select throws_ok(format('do $x$ begin update products set status = ''live'' where id = %L; set constraints all immediate; end $x$', :'p'), '23514', null, 'a name is required before publishing');
set constraints all deferred;
insert into product_texts values (:'p', 'en', 'Structured cap', null), (:'p', 'ar', null, 'كاب قطن مقوّى');
select pg_temp.act_as(null); select is((select count(*) from products), 0::bigint, 'visitors do not see drafts');
select is((select count(*) from product_texts), 0::bigint, 'or their text'); reset role;
select pg_temp.act_as(:'staff'); select is((select count(*) from products), 1::bigint, 'staff see their drafts'); reset role;
select lives_ok(format('do $x$ begin update products set status = ''live'' where id = %L; set constraints all immediate; end $x$', :'p'), 'it publishes with a name in one language');
set constraints all deferred;

select pg_temp.act_as(null);
select is((select count(*) from products), 1::bigint, 'visitors see it live');
select results_eq(format('select * from product_text(%L, ''ar'')', :'p'), $$values ('Structured cap', 'en', 'كاب قطن مقوّى', 'ar')$$, 'Arabic page: name falls back, description does not');
select results_eq(format('select * from product_text(%L, ''en'')', :'p'), $$values ('Structured cap', 'en', 'كاب قطن مقوّى', 'ar')$$, 'English page: description falls back');
select throws_ok('update products set moq = 1', '42501', null, 'visitors cannot write');
reset role;
insert into product_texts values (:'p', 'ar', 'كاب مقوّى', 'كاب قطن مقوّى') on conflict (product_id, locale) do update set name = excluded.name;
select is((select name || name_locale from product_text(:'p', 'ar')), 'كاب مقوّىar', 'the page language wins when both exist');
select throws_ok(format('insert into product_texts values (%L, ''fr'', ''Casquette'', null)', :'p'), '23503', null, 'a language must be registered');
select throws_ok(format('do $x$ begin delete from product_texts where product_id = %L; set constraints all immediate; end $x$', :'p'), '23514', null, 'a live product cannot lose its last name');
set constraints all deferred;

update supplier_subscriptions set current_period_end = now() - interval '1 second';
select pg_temp.act_as(null); select is((select count(*) from products), 0::bigint, 'plan over: products are hidden');
select is((select count(*) from product_text(:'p', 'en')), 0::bigint, 'and so is their text'); reset role;
update supplier_subscriptions set current_period_end = now() + interval '1 day';
update supplier_state set suspended_at = now();
select pg_temp.act_as(null); select is((select count(*) from products), 0::bigint, 'suspended: products are hidden'); reset role;
select pg_temp.act_as(:'owner'); select is((select count(*) from products), 1::bigint, 'the owner keeps their list'); reset role;
select * from finish();
rollback;
