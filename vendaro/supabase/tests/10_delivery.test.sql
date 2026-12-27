begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
\ir setup/helpers.psql
select no_plan();
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('rival@test.dev') as rival \gset
select pg_temp.new_supplier(:'owner', 'Nile Caps') as sup \gset
select id as caps from categories where slug = 'caps' \gset
create function pg_temp.save(p_sup uuid, p_id uuid, p_cat uuid, l1 int, l2 int, d1 int, d2 int) returns uuid language sql as $$
  select public.save_product(p_sup, p_id, '{"en":"Cap","ar":""}', '{"en":"","ar":""}', p_cat, 1200, 'piece', null, null, 'EGP', l1, l2, true, '{}', d1, d2) $$;
grant execute on function pg_temp.save(uuid, uuid, uuid, int, int, int, int), pg_temp.act_as(uuid) to anon, authenticated;
select pg_temp.act_as(:'owner');
select pg_temp.save(:'sup', null, :'caps', 14, 21, 3, 5) as p \gset
select is((select row(delivery_min_days, delivery_max_days)::text from products where id = :'p'), '(3,5)', 'the supplier saves a delivery time');
select throws_ok(format('select pg_temp.save(%L, %L, %L, null, null, 3, 5)', :'sup', :'p', :'caps'), '23514', null, 'not without a lead time');
select throws_ok(format('select pg_temp.save(%L, %L, %L, 14, 21, 5, 3)', :'sup', :'p', :'caps'), '23514', null, 'not backwards');
select throws_ok(format('select pg_temp.save(%L, %L, %L, 14, 21, null, 3)', :'sup', :'p', :'caps'), '23514', null, 'not half');
select throws_ok(format('select pg_temp.save(%L, %L, %L, 14, 21, 0, 3)', :'sup', :'p', :'caps'), '23514', null, 'not zero'); reset role;
select pg_temp.act_as(:'rival');
select throws_ok(format('select pg_temp.save(%L, %L, %L, 1, 1, 1, 1)', :'sup', :'p', :'caps'), '42501', null, 'nobody else can change it'); reset role;
update products set status = 'live', review = 'approved', published_at = now() where id = :'p';
select pg_temp.act_as(null);
select is(product_page(:'p', 'en') ->> 'deliveryMin' || '-' || (product_page(:'p', 'en') ->> 'deliveryMax'), '3-5', 'buyers get it with the product');
select throws_ok(format('select pg_temp.save(%L, %L, %L, 1, 1, 1, 1)', :'sup', :'p', :'caps'), '42501', null, 'visitors cannot save'); reset role;
select pg_temp.act_as(:'owner');
select lives_ok(format('select pg_temp.save(%L, %L, %L, 14, null, null, null)', :'sup', :'p', :'caps'), 'it stays optional'); reset role;
select is((select delivery_min_days from products where id = :'p'), null, 'and can be taken away');
select * from finish();
rollback;
