begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
\ir setup/helpers.psql
select no_plan();

-- ---------------------------------------------------------------- nothing opened by accident
select is((select string_agg(c.oid::regclass::text, ', ') from pg_class c where c.relnamespace in ('public'::regnamespace, 'app'::regnamespace) and c.relkind in ('r', 'p') and not c.relrowsecurity), null, 'every table has row security on');
select is((select string_agg(p.oid::regprocedure::text, ', ') from pg_proc p where p.pronamespace in ('public'::regnamespace, 'app'::regnamespace) and p.prosecdef and not coalesce(p.proconfig::text like '%search_path%', false)), null, 'every function with extra rights has a fixed search path');
select set_eq($$select p.proname::text from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')$$,
  array['product_text', 'search_suppliers', 'supplier_page', 'product_page', 'search_products'], 'visitors can call these functions and no others');
select set_eq($$select c.relname::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'p') and has_any_column_privilege('anon', c.oid, 'select')$$,
  array['currencies', 'categories', 'languages', 'countries', 'cities', 'legal_documents', 'current_legal_documents', 'suppliers', 'supplier_texts', 'supplier_verifications', 'product_texts', 'units', 'supplier_categories',
    'products', 'customisation_options', 'product_customisations', 'product_photos', 'supplier_photos', 'plan_settings'], 'visitors can read these tables and no others');
select is((select string_agg(c.relname, ', ') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'p') and has_any_column_privilege('anon', c.oid, 'insert, update')), null, 'visitors can write to no table');
select set_eq($$select c.relname::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'p') and has_any_column_privilege('authenticated', c.oid, 'insert, update')$$,
  array['profiles', 'supplier_private', 'saved_products', 'saved_suppliers', 'sourcing_requests'], 'signed-in people write to these tables directly and to no others');
select is((select string_agg(c.relname, ', ') from pg_class c where c.relnamespace = 'app'::regnamespace and c.relkind in ('r', 'v') and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('authenticated', c.oid, 'select'))), null, 'the private tables are closed');
select set_eq($$select p.proname::text from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('service_role', p.oid, 'execute') and not has_function_privilege('authenticated', p.oid, 'execute')$$,
  array['hit_rate_limit', 'claim_deliveries', 'finish_delivery', 'count_product_view', 'sitemap_entries', 'start_online_payment', 'apply_payment_event', 'set_plan_renewal', 'run_plan_jobs', 'provider_stopped', 'files_to_remove', 'files_removed'], 'only the server can call these');
select is((select string_agg(id, ', ') from storage.buckets where public), null, 'no file store is public');

-- ---------------------------------------------------------------- deleting an account
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('staff@test.dev', '{"display_name":"Staff One"}') as staff \gset
select pg_temp.new_user('fresh@test.dev') as fresh \gset
select pg_temp.new_user('buyer@test.dev', '{"display_name":"Sara Adel"}') as buyer \gset
select pg_temp.new_user('quiet@test.dev', '{"display_name":"Quiet One"}') as quiet \gset
select pg_temp.new_user('boss@test.dev') as boss \gset
insert into admins values (:'boss');
select pg_temp.new_supplier(:'owner', 'Nile Caps') as sup \gset
insert into supplier_members values (:'sup', :'staff', 'staff');
select pg_temp.new_supplier(:'fresh', 'Fresh Caps') as sup2 \gset
update supplier_private set legal_name = 'Nile Caps LLC', contact_name = 'Omar Said', contact_email = 'omar@nile.test', contact_phone = '+20 100 000 0000' where supplier_id = :'sup';
insert into supplier_documents (supplier_id, kind, storage_path, status) values (:'sup', 'tax_card', :'sup' || '/tax.pdf', 'current');
insert into supplier_photos (supplier_id, kind, storage_path) values (:'sup', 'factory', :'sup' || '/f.webp');
insert into conversations (buyer_id, supplier_id) values (:'buyer', :'sup') returning id as talk \gset
insert into messages (conversation_id, sender_id, sender_side, body) values (:'talk', :'buyer', 'buyer', 'Can you make 500?'), (:'talk', :'staff', 'supplier', 'Yes.');
insert into sourcing_requests (buyer_id, product) values (:'buyer', 'Aprons') returning id as req \gset
insert into request_files (request_id, storage_path, name, content_type) values (:'req', :'req' || '/a.webp', 'a.webp', 'image/webp');
update profiles set phone = '+20 100 123 4567', company_name = 'Sara Co' where id = :'buyer';
delete from app.file_removals;
create function pg_temp.asked(p uuid) returns uuid language sql as $$ select id from account_deletion_requests where user_id = p and status = 'pending' $$;
insert into account_deletion_requests (user_id) values (:'buyer'), (:'quiet'), (:'owner'), (:'fresh'), (:'boss');
select pg_temp.asked(:'buyer') as r_buyer, pg_temp.asked(:'quiet') as r_quiet, pg_temp.asked(:'owner') as r_owner, pg_temp.asked(:'fresh') as r_fresh, pg_temp.asked(:'boss') as r_boss \gset

select pg_temp.act_as(:'buyer');
select throws_ok(format('select delete_account(%L)', :'r_buyer'), '42501', null, 'a person cannot carry it out, not even for themselves');
select throws_ok('select files_to_remove()', '42501', null, 'or see which files go'); reset role;
select pg_temp.act_as(null);
select throws_ok(format('select delete_account(%L)', :'r_buyer'), '42501', null, 'a visitor cannot'); reset role;
select pg_temp.act_as(:'boss');
select throws_ok(format('select delete_account(%L)', :'staff'), 'P0001', 'wrong_stage', 'nobody is deleted without having asked');
select throws_ok(format('select delete_account(%L)', :'r_boss'), 'P0001', 'is_admin', 'an admin is not deleted by accident');
select lives_ok(format('select delete_account(%L)', :'r_buyer'), 'an admin deletes a buyer');
select throws_ok(format('select delete_account(%L)', :'r_buyer'), 'P0001', 'wrong_stage', 'once'); reset role;
select is((select count(*)::int from auth.users where id = :'buyer'), 0, 'the login and the email are gone');
select is((select row(display_name, company_name, phone)::text from profiles where id = :'buyer'), '(,,)', 'name, company and phone are gone');
select is((select count(*)::int from messages where conversation_id = :'talk'), 2, 'the messages stay');
select is((select count(*)::int from sourcing_requests where buyer_id = :'buyer'), 0, 'the requests are gone');
select is((select string_agg(bucket || ':' || path, ',') from app.file_removals), 'request-files:' || :'req' || '/a.webp', 'and their files are on the list');
select is((select count(*)::int from admin_log where action = 'account_deleted' and target_id = :'buyer' and details::text not like '%Sara%'), 1, 'it is logged without the name');
select pg_temp.act_as(:'owner');
select is(conversation_view(:'talk', 'en') ->> 'state', 'gone', 'the supplier can read but not write');
select is(conversation_view(:'talk', 'en') ->> 'deleted', 'true', 'and sees that the account was deleted');
select is(conversation_view(:'talk', 'en') ->> 'name', null, 'without a name');
select throws_ok(format('select send_message(''Hello?'', gen_random_uuid(), %L)', :'talk'), '42501', 'conversation_read_only', 'no new message goes to nobody'); reset role;
-- A sign-in that is still open on some device cannot bring anything back.
select pg_temp.act_as(:'buyer');
with u as (update profiles set display_name = 'Back again' where id = :'buyer' returning 1) select is((select count(*)::int from u), 0, 'an old session cannot write a name again');
select throws_ok(format('select send_message(''Hi'', gen_random_uuid(), null, %L)', :'sup'), null, null, 'or start a conversation'); reset role;
select pg_temp.act_as(:'boss');
select lives_ok(format('select delete_account(%L)', :'r_quiet'), 'a person who never wrote'); reset role;
select is((select count(*)::int from profiles where id = :'quiet'), 0, 'leaves nothing');

-- a supplier
delete from app.file_removals;
select is(app.supplier_access(:'sup'), 'public', 'before: the company is public');
select pg_temp.act_as(:'boss');
select lives_ok(format('select delete_account(%L)', :'r_owner'), 'the only owner is deleted');
select lives_ok(format('select delete_account(%L)', :'r_fresh'), 'and an owner nobody ever wrote to');
select throws_ok(format('select restore_supplier(%L)', :'sup'), 'P0001', 'wrong_stage', 'a closed company cannot be opened again'); reset role;
select is(app.supplier_access(:'sup'), 'suspended', 'the company is hidden');
select is((select row(legal_name, contact_name, contact_email, contact_phone)::text from supplier_private where supplier_id = :'sup'), '(,,,)', 'its private details are gone');
select is((select count(*)::int from supplier_documents where supplier_id = :'sup') + (select count(*)::int from supplier_members where supplier_id = :'sup'), 0, 'its documents and members too');
select is((select array_agg(path order by path) from app.file_removals where path like :'sup' || '%'), array[:'sup' || '/f-480.webp', :'sup' || '/f-960.webp', :'sup' || '/f.webp', :'sup' || '/tax.pdf'], 'with every copy of every file');
select is((select display_name from supplier_texts where supplier_id = :'sup' and locale = 'en'), 'Nile Caps', 'buyers still see which company they wrote to');
select is((select count(*)::int from suppliers where id = :'sup2'), 0, 'a company without conversations or payments leaves nothing');
select is((select count(*)::int from profiles where id = :'staff' and display_name is not null) + (select count(*)::int from auth.users where id = :'staff'), 2, 'staff keep their own account');
set local role service_role;
select lives_ok(format('select files_removed(''supplier-documents'', array[%L])', :'sup' || '/tax.pdf'), 'the server ticks off a file'); reset role;
select is((select count(*)::int from app.file_removals where path = :'sup' || '/tax.pdf'), 0, 'and it leaves the list');
-- However the login goes, the details go.
delete from auth.users where id = :'staff';
select is((select row(display_name, deleted_at is not null)::text from profiles where id = :'staff'), '(,t)', 'deleting a login elsewhere has the same effect');

select * from finish();
rollback;
