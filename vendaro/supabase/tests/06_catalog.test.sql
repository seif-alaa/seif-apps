begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
\ir setup/helpers.psql
select no_plan();
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('staff@test.dev') as staff \gset
select pg_temp.new_user('other@test.dev') as other \gset
select pg_temp.new_user('buyer@test.dev') as buyer \gset
select pg_temp.new_user('admin@test.dev') as admin \gset
insert into admins values (:'admin');
select pg_temp.new_supplier(:'owner', 'Zahran Factory') as sup \gset
select pg_temp.new_supplier(:'other', 'Delta Printing') as sup2 \gset
insert into supplier_members values (:'sup', :'staff', 'staff');
insert into supplier_texts values (:'sup', 'ar', 'مصنع زهران', null);
update suppliers set city_id = (select id from cities where slug = 'cairo'), country_code = 'EG' where id = :'sup';
update suppliers set city_id = (select id from cities where slug = 'giza'), country_code = 'EG', track = 'without_factory' where id = :'sup2';
select id as caps from categories where slug = 'caps' \gset
select id as hoodies from categories where slug = 'hoodies' \gset
select id as clothing from categories where slug = 'clothing' \gset
create function pg_temp.save(p_sup uuid, p_id uuid, en text, ar text, cat uuid, moq int, pmin numeric default null, pmax numeric default null, lead int default null) returns uuid language sql as $$
  select public.save_product(p_sup, p_id, jsonb_build_object('en', en, 'ar', ar), '{"en":"","ar":""}', cat, moq, 'piece', pmin, pmax, 'EGP', lead, lead, true, array['embroidery']) $$;
create function pg_temp.names(p_q text) returns text language sql as $$
  select coalesce(string_agg(x ->> 'name', ', ' order by x ->> 'name'), '') from jsonb_array_elements(public.search_products('en', p_q) -> 'items') x $$;
create function pg_temp.total(p jsonb) returns int language sql as $$ select (p ->> 'total')::int $$;
grant execute on function pg_temp.save(uuid, uuid, text, text, uuid, int, numeric, numeric, int), pg_temp.names(text), pg_temp.total(jsonb), pg_temp.act_as(uuid) to anon, authenticated;

-- ---------------------------------------------------------------- publishing
select pg_temp.act_as(:'staff');
select pg_temp.save(:'sup', null, 'Structured cap', 'كاب مقوّى', :'caps', null) as p1 \gset
select throws_ok(format('select set_product_status(%L, ''live'')', :'p1'), 'P0001', 'moq_required', 'MOQ is required before publishing');
select lives_ok(format('select pg_temp.save(%L, %L, ''Structured cap'', ''كاب مقوّى'', %L, 100, 90, 120, 20)', :'sup', :'p1', :'caps'), 'staff edit a product');
select is(set_product_status(:'p1', 'live'), 'waiting', 'a first product waits for an admin');
select throws_ok(format('update products set status = ''live'' where id = %L', :'p1'), '42501', null, 'a supplier cannot write the table');
select throws_ok(format('select review_product(%L, true)', :'p1'), '42501', null, 'or review a product');
select throws_ok(format('select set_supplier_plan(%L, ''active'', current_date + 30, ''Africa/Cairo'')', :'sup'), '42501', null, 'or give itself a plan');
select throws_ok(format('select set_product_status(%L, ''not_taking_orders'')', :'p1'), 'P0001', 'wrong_stage', 'a waiting product cannot skip the review');
reset role;
select pg_temp.act_as(null); select is(pg_temp.total(search_products('en')), 0, 'a waiting product is not public');
select is(product_page(:'p1', 'en'), null, 'nor its page'); reset role;
select pg_temp.act_as(:'other');
select throws_ok(format('select pg_temp.save(%L, %L, ''Mine'', '''', %L, 1)', :'sup', :'p1', :'caps'), '42501', null, 'another supplier cannot edit it');
select throws_ok(format('select pg_temp.save(%L, %L, ''Mine'', '''', %L, 1)', :'sup2', :'p1', :'caps'), '42501', null, 'not even as their own');
select throws_ok(format('select set_product_status(%L, ''draft'')', :'p1'), '42501', null, 'or its status');
select throws_ok(format('select delete_product(%L)', :'p1'), '42501', null, 'or delete it');
select throws_ok(format('select add_product_photo(%L, ''x/y.webp'')', :'p1'), '42501', null, 'or add photos');
select throws_ok(format('select save_supplier_about(%L, ''{"en":"x"}'')', :'sup'), '42501', null, 'or change the profile'); reset role;
select pg_temp.act_as(:'admin');
select throws_ok(format('select review_product(%L, false, '' '')', :'p1'), 'P0001', 'reason_required', 'a refusal needs a reason');
select lives_ok(format('select review_product(%L, false, ''Add a clearer photo'')', :'p1'), 'an admin refuses'); reset role;
select pg_temp.act_as(:'owner');
select is((select review || ': ' || review_note from products where id = :'p1'), 'refused: Add a clearer photo', 'the supplier reads why');
select is(set_product_status(:'p1', 'live'), 'waiting', 'and sends it again'); reset role;
select pg_temp.act_as(:'admin'); select review_product(:'p1', true);
select throws_ok(format('select review_product(%L, true)', :'p1'), 'P0001', 'wrong_stage', 'a decision is made once'); reset role;
select pg_temp.act_as(null); select is(pg_temp.names(null), 'Structured cap', 'approved: buyers see it');
select throws_ok(format('select count_product_view(%L)', :'p1'), '42501', null, 'visitors cannot raise the counter'); reset role;
select pg_temp.act_as(:'owner');
select throws_ok(format('select pg_temp.save(%L, %L, ''Structured cap'', '''', %L, null)', :'sup', :'p1', :'caps'), 'P0001', 'moq_required', 'a live product keeps its MOQ');
select throws_ok(format('select pg_temp.save(%L, %L, '' '', '' '', %L, 100)', :'sup', :'p1', :'caps'), '23514', 'name_required', 'and a name');
select pg_temp.save(:'sup', null, 'Zip hoodie', 'هودي بسوستة', :'hoodies', 300, null, null, 45) as p2 \gset
select pg_temp.save(:'sup', null, 'Red shirt', 'تيشيرت أحمر', (select id from categories where slug = 't-shirts'), 50, 60, 60, 10) as p3 \gset
select pg_temp.save(:'sup', null, 'Beanie', '', :'caps', 500) as p4 \gset
select is(set_product_status(:'p2', 'live') || set_product_status(:'p3', 'live'), 'waitingwaiting', 'the second and third wait too'); reset role;
select pg_temp.act_as(:'admin'); select review_product(:'p2', true), review_product(:'p3', true); reset role;
select pg_temp.act_as(:'owner'); select is(set_product_status(:'p4', 'live'), 'live', 'after three approvals publishing is instant');
select is(set_product_status(:'p4', 'draft') || set_product_status(:'p1', 'not_taking_orders'), 'draftnot_taking_orders', 'products can be taken down or paused'); reset role;
select pg_temp.act_as(null);
select is((product_page(:'p1', 'en') ->> 'takingOrders'), 'false', 'a paused product stays visible and says so');
select is(pg_temp.names(null), 'Red shirt, Structured cap, Zip hoodie', 'a draft disappears'); reset role;

-- ---------------------------------------------------------------- search
select pg_temp.act_as(null);
select is(pg_temp.names('hoodie'), 'Zip hoodie', 'English word');
select is(pg_temp.names('hodie'), 'Zip hoodie', 'small typo');
select is(pg_temp.names('shrit'), 'Red shirt', 'swapped letters');
select is(pg_temp.names('tshirt'), 'Red shirt', 'tshirt finds T-shirts');
select is(pg_temp.names('t-shirts'), 'Red shirt', 'so does t-shirts');
select is(pg_temp.names('احمر'), 'Red shirt', 'ا finds أ');
select is(pg_temp.names('قبعه'), 'Structured cap', 'ه finds ة, through the words of the category');
select is(pg_temp.names('مقوي'), 'Structured cap', 'ي finds ى, vowel marks do not matter');
select is(pg_temp.names('الهودى'), 'Zip hoodie', 'with ال and ى');
select is(pg_temp.names('تيشرت'), 'Red shirt', 'small typo in Arabic');
select is(concat(search_products('en', 'hodie') ->> 'similar', search_products('en', 'hoodie') ->> 'similar'), 'truefalse', 'it says when it guessed the spelling');
select is(pg_temp.names('red embroidery'), 'Red shirt', 'every word must match');
select is(pg_temp.names('red hoodie'), '', 'two words of different products find nothing');
select is(pg_temp.names('zahran'), 'Red shirt, Structured cap, Zip hoodie', 'the supplier name finds its products');
select is(pg_temp.names('submarine'), '', 'an unrelated word finds nothing');
select is(pg_temp.names('100% _'), '', 'signs are not wildcards');
select is(pg_temp.names('!!!'), '', 'only signs find nothing');
select is((search_products('ar', 'hoodie') -> 'items' -> 0 ->> 'name'), 'هودي بسوستة', 'an English search on an Arabic page shows Arabic names');
select is((search_products('ar') -> 'items' -> 0 ->> 'supplier'), 'مصنع زهران', 'and the Arabic supplier name');

select is(pg_temp.total(search_products('en', p_category => 'caps')), 1, 'filter: category');
select is(pg_temp.total(search_products('en', p_category => 'clothing')), 3, 'a wide category holds the narrow ones');
select is(pg_temp.total(search_products('en', p_moq_from => 60, p_moq_to => 200)), 1, 'filter: MOQ');
select is(pg_temp.total(search_products('en', p_made => array['without_factory'])), 0, 'filter: production');
select is(pg_temp.total(search_products('en', p_lead => 20)), 2, 'filter: lead time');
select is(pg_temp.total(search_products('en', p_currency => 'EGP', p_price_from => 100)), 1, 'filter: a price range that overlaps');
select is(pg_temp.total(search_products('en', p_currency => 'USD', p_price_from => 1)), 0, 'prices are not converted');
select is(pg_temp.total(search_products('en', p_cities => array['cairo'])), 3, 'filter: city');
select is(search_products('en', p_lead => 20) -> 'category', '{"caps": 1, "clothing": 2, "t-shirts": 1}', 'counts follow the other filters');
select is(search_products('en', p_category => 'caps', p_moq_to => 60) -> 'without' ->> 'moq', '1', 'it knows which filter hides results');
select is((search_products('en', p_sort => 'moq') -> 'items' -> 0 ->> 'name'), 'Red shirt', 'lowest MOQ first');
select is((search_products('en', p_sort => 'lead') -> 'items' -> 0 ->> 'name'), 'Red shirt', 'shortest lead time first');
select is((search_products('en') -> 'items' -> 2 ->> 'name'), 'Structured cap', 'paused products come last');
select is(jsonb_array_length(search_products('en', p_limit => 2, p_offset => 2) -> 'items'), 1, 'pages');
reset role;
insert into supplier_categories select :'sup', id from categories where slug in ('caps', 'hoodies', 't-shirts') on conflict do nothing;
select pg_temp.act_as(:'buyer');
select is(search_suppliers('en', 'zahran') -> 'category', '{"caps": 1, "hoodies": 1, "clothing": 1, "t-shirts": 1}', 'a supplier in three categories counts once in the wide one');
select is(pg_temp.total(search_suppliers('en', 'zahran')), 1, 'suppliers are found by name');
select is(pg_temp.total(search_suppliers('en', 'zarhan')), 1, 'with a typo');
select is(supplier_page(:'sup', 'en') ->> 'moqMin' || '-' || (supplier_page(:'sup', 'en') ->> 'moqMax'), '50-300', 'the MOQ range comes from visible products');
select is(supplier_page(:'sup2', 'en') -> 'moqMin', 'null', 'no products, no range');
select is_empty(format('select 1 where concat(supplier_page(%L, ''en''), product_page(%L, ''en''), search_products(''en''), search_suppliers(''en'')) ~ ''private@|Old Legal|Old address|100 000''', :'sup', :'p1'), 'no contact or legal detail in anything public');
reset role;

-- ---------------------------------------------------------------- photos and profile
select pg_temp.act_as(:'owner');
select add_product_photo(:'p1', :'sup' || '/a.webp') as ph1 \gset
select add_product_photo(:'p1', :'sup' || '/b.webp') as ph2 \gset
select add_product_photo(:'p4', :'sup' || '/c.webp') as ph3 \gset
select throws_ok(format('select add_product_photo(%L, %L)', :'p1', :'sup2' || '/x.webp'), '23514', 'bad_path', 'a photo sits in its own folder');
select make_main_photo(:'ph2'); select is(product_page(:'p1', 'en') ->> 'photo', :'ph2', 'the owner chooses the main photo');
select save_supplier_about(:'sup', '{"en":"We sew.","ar":""}'); select add_profile_photo(:'sup', :'sup' || '/p.webp') as pp \gset
reset role;
insert into supplier_photos (supplier_id, kind, storage_path) values (:'sup', 'factory', :'sup' || '/f.webp') returning id as fp \gset
select pg_temp.act_as(null);
select is((select count(*) from product_photos), 2::bigint, 'visitors see photos of public products only');
select is((select count(*) from supplier_photos), 1::bigint, 'and only profile photos the owner chose');
select is(supplier_page(:'sup', 'ar') ->> 'about', 'We sew.', 'the profile text falls back too'); reset role;
select pg_temp.act_as(:'owner'); select show_photo_on_profile(:'fp', true);
select throws_ok(format('select remove_profile_photo(%L)', :'fp'), 'P0001', 'not_editable', 'photos from the application stay'); reset role;
select pg_temp.act_as(null); select is((select count(*) from supplier_photos), 2::bigint, 'until shown'); reset role;
select pg_temp.act_as(:'staff'); select throws_ok(format('select show_photo_on_profile(%L, false)', :'fp'), '42501', null, 'the profile is for the owner'); reset role;

-- ---------------------------------------------------------------- saved
select pg_temp.act_as(null); select throws_ok(format('insert into saved_suppliers (supplier_id) values (%L)', :'sup'), '42501', null, 'saving needs an account'); reset role;
select pg_temp.act_as(:'buyer');
insert into saved_suppliers (supplier_id) values (:'sup'); insert into saved_products (product_id) values (:'p1');
select throws_ok(format('insert into saved_products (product_id) values (%L)', :'p4'), '42501', null, 'a draft cannot be saved');
select throws_ok(format('insert into saved_products (product_id, user_id) values (%L, %L)', :'p2', :'other'), '42501', null, 'or for someone else');
select is(jsonb_array_length(my_saved('en') -> 'suppliers') + jsonb_array_length(my_saved('en') -> 'products'), 2, 'the buyer has two saved items'); reset role;
select pg_temp.act_as(:'other'); select is((select count(*) from saved_suppliers), 0::bigint, 'nobody else sees them'); reset role;
select pg_temp.act_as(:'owner'); select is((select count(*) from saved_suppliers), 0::bigint, 'not even the supplier'); reset role;

-- ---------------------------------------------------------------- an admin hides a listing, then the supplier
select pg_temp.act_as(:'admin'); select hide_product(:'p1', 'Copied photos'); reset role;
select pg_temp.act_as(null); select is(product_page(:'p1', 'en'), null, 'hidden at once');
select is((select count(*) from products where id = :'p1') + (select count(*) from product_photos), 0::bigint, 'with its photos'); reset role;
select pg_temp.act_as(:'owner');
select set_product_status(:'p1', 'live'); select is(product_page(:'p1', 'en'), null, 'the supplier cannot undo it');
select throws_ok(format('select delete_product(%L)', :'p1'), 'P0001', 'hidden_by_admin', 'or delete the evidence');
select is((select hidden_reason from products where id = :'p1'), 'Copied photos', 'but reads the reason'); reset role;
select pg_temp.act_as(:'admin'); select unhide_product(:'p1');
select suspend_supplier(:'sup', 'Under review'); reset role;
select pg_temp.act_as(null);
select is(pg_temp.total(search_products('en')) + pg_temp.total(search_suppliers('en', 'zahran')), 0, 'suspended: gone from search');
select ok(supplier_page(:'sup', 'en') is null and product_page(:'p2', 'en') is null, 'and both pages');
select is((select count(*) from product_photos) + (select count(*) from supplier_photos), 0::bigint, 'and every photo'); reset role;
select pg_temp.act_as(:'owner'); select throws_ok(format('select set_product_status(%L, ''live'')', :'p4'), 'P0001', 'not_approved', 'a suspended supplier cannot publish'); reset role;
select pg_temp.act_as(:'buyer'); select is(my_saved('en') ->> 'hiddenSuppliers', '1', 'saved but hidden is only counted'); reset role;
select pg_temp.act_as(:'admin'); select restore_supplier(:'sup');

-- ---------------------------------------------------------------- plan
select end_supplier_plan(:'sup'); reset role;
select pg_temp.act_as(null); select is(pg_temp.total(search_products('en')), 0, 'plan ended: hidden'); reset role;
select pg_temp.act_as(:'owner'); select is(supplier_visibility(:'sup'), 'expired', 'the owner is told'); reset role;
select pg_temp.act_as(:'buyer'); select is(supplier_visibility(:'sup'), null, 'others are not'); reset role;
select pg_temp.act_as(:'admin');
select throws_ok(format('select set_supplier_plan(%L, ''active'', current_date - 3, ''Africa/Cairo'')', :'sup'), 'P0001', 'bad_date', 'a plan ends in the future');
select set_supplier_plan(:'sup', 'trial', current_date + 1, 'Africa/Cairo'); reset role;
select pg_temp.act_as(null); select is(pg_temp.total(search_products('en')), 3, 'a free period shows the supplier again'); reset role;
insert into suppliers default values returning id as raw \gset
insert into supplier_state (supplier_id) values (:'raw'); insert into supplier_verifications (supplier_id) values (:'raw');
select pg_temp.act_as(:'admin');
select throws_ok(format('select set_supplier_plan(%L, ''active'', current_date + 30, ''Africa/Cairo'')', :'raw'), 'P0001', 'wrong_stage', 'a plan cannot stand in for approval');

-- ---------------------------------------------------------------- categories
select throws_ok(format('select save_category(%L, ''{"en":"Clothing","ar":"ملابس"}'', ''clothing'', %L, '''', 1, true)', :'clothing', :'caps'), 'P0001', 'bad_parent', 'a category cannot sit inside itself');
select throws_ok('select save_category(null, ''{"en":"Caps","ar":"كابات"}'', ''caps'', null, '''', 1, true)', 'P0001', 'slug_taken', 'one address per category');
select save_category(:'hoodies', '{"en":"Hoodies","ar":"هوديز"}', 'hoodies', :'clothing', 'jumper', 2, true); reset role;
select pg_temp.act_as(null); select is(pg_temp.names('jumper'), 'Zip hoodie', 'new search words work at once'); reset role;
select pg_temp.act_as(:'owner'); select throws_ok('select save_category(null, ''{"en":"X","ar":"س"}'', ''x'', null, '''', 1, true)', '42501', null, 'only admins change categories');
select throws_ok('select * from searches_without_results()', '42501', null, 'or read searches'); reset role;
select is_empty($$select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef
  and has_function_privilege('anon', p.oid, 'execute') and p.proname not in ('search_products', 'search_suppliers', 'supplier_page', 'product_page', 'has_accepted_terms')$$, 'visitors can call nothing else that bypasses the rules');
select * from finish();
rollback;
