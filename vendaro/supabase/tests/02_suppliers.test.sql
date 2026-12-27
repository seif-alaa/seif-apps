begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
\ir setup/helpers.psql
select plan(48);
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('staff@test.dev') as staff \gset
select pg_temp.new_user('other@test.dev') as other \gset
select pg_temp.new_user('boss@test.dev') as boss \gset
insert into admins values (:'boss');

-- a company is separate from its people
select pg_temp.act_as(:'other');
select lives_ok($$select create_supplier_company('Other Co', 'en')$$, 'any account can start a supplier company');
select is((select role from supplier_members), 'owner', 'its creator is the owner');
select throws_ok($$select create_supplier_company('Second', 'en')$$, 'P0001', 'already_has_company', 'one company per person at launch');
reset role;
select pg_temp.new_supplier(:'owner', 'Nile Caps') as sup \gset
insert into supplier_members values (:'sup', :'staff', 'staff');
select pass('a staff member can be added with no schema change');

select pg_temp.act_as(:'staff');
select is((select count(*) from supplier_members where supplier_id = :'sup'), 2::bigint, 'staff see their team');
select is_empty('select * from supplier_private', 'staff cannot read legal and contact details');
select throws_ok(format('select save_supplier_details(%L, ''X'')', :'sup'), '42501', null, 'staff cannot change legal details');
select throws_ok(format('insert into supplier_members values (%L, %L, ''owner'')', :'sup', :'other'), '42501', null, 'staff cannot add members');
select throws_ok('update supplier_members set role = ''owner''', '42501', null, 'staff cannot promote themselves');
reset role;
select pg_temp.act_as(:'other');
select throws_ok(format('insert into supplier_members values (%L, %L, ''owner'')', :'sup', :'other'), '42501', null, 'an outsider cannot join a company');
select is_empty(format('select * from supplier_private where supplier_id = %L', :'sup'), 'an outsider cannot read private details');
select throws_ok(format('select save_supplier_details(%L, ''X'')', :'sup'), '42501', null, 'an outsider cannot change a company');
reset role;

-- visibility
prepare seen as select count(*) from suppliers where id = :'sup';
select pg_temp.act_as(null);
select is((select count(*) from suppliers), 1::bigint, 'visitors see only the approved supplier with a plan');
select throws_ok('select * from supplier_private', '42501', null, 'visitors cannot read private details');
select throws_ok('select * from supplier_state', '42501', null, 'visitors cannot read approval state');
select throws_ok('select * from supplier_documents', '42501', null, 'visitors cannot read documents');
reset role;
update supplier_subscriptions set status = 'trial';
select pg_temp.act_as(null); select results_eq('seen', 'select 1::bigint', 'free period: visible'); reset role;
update supplier_subscriptions set status = 'cancelled';
select pg_temp.act_as(null); select results_eq('seen', 'select 1::bigint', 'cancelled: visible until the paid period ends'); reset role;
update supplier_subscriptions set status = 'active', current_period_end = now() - interval '1 second';
select pg_temp.act_as(null); select results_eq('seen', 'select 0::bigint', 'period over: hidden at once, with no job running'); reset role;
update supplier_subscriptions set status = 'payment_failed', grace_ends_at = now() + interval '1 day';
select pg_temp.act_as(null); select results_eq('seen', 'select 1::bigint', 'payment failed: visible during grace'); reset role;
update supplier_subscriptions set grace_ends_at = now() - interval '1 second';
select pg_temp.act_as(null); select results_eq('seen', 'select 0::bigint', 'grace over: hidden'); reset role;
update supplier_subscriptions set status = 'active', current_period_end = now() + interval '9 days';
update supplier_verifications set quality_passed_on = null where supplier_id = :'sup';
select pg_temp.act_as(null); select results_eq('seen', 'select 0::bigint', 'no quality check: hidden, even when paid'); reset role;
update supplier_verifications set quality_passed_on = current_date - 5 where supplier_id = :'sup';
update supplier_state set approved_at = null where supplier_id = :'sup';
select pg_temp.act_as(null); select results_eq('seen', 'select 0::bigint', 'paying does not buy approval'); reset role;
update supplier_state set approved_at = now(), suspended_at = now() where supplier_id = :'sup';
select pg_temp.act_as(null); select results_eq('seen', 'select 0::bigint', 'suspended: hidden'); reset role;
select pg_temp.act_as(:'owner'); select results_eq('seen', 'select 1::bigint', 'the owner still sees their own company');
select throws_ok('update supplier_state set suspended_at = null', '42501', null, 'the owner cannot lift a suspension');
select throws_ok('update supplier_subscriptions set current_period_end = now() + interval ''1 year''', '42501', null, 'the owner cannot extend a plan');
reset role;
update supplier_state set suspended_at = null where supplier_id = :'sup';

-- re-checking
insert into supplier_documents (supplier_id, kind, storage_path, status) values (:'sup', 'tax_card', :'sup' || '/old.pdf', 'current');
select pg_temp.act_as(:'owner');
select throws_ok('update supplier_private set legal_name = ''Sneaky''', '42501', null, 'legal name cannot be edited directly');
select throws_ok('update suppliers set track = ''without_factory''', '42501', null, 'track cannot be edited directly');
select lives_ok('update supplier_private set contact_name = ''New person''', 'contact person can');
select is(save_supplier_details(:'sup', 'New Legal Name', 'New address', 'without_factory'), 'in_review', 'a change after approval goes to review');
select is(add_supplier_document(:'sup', 'tax_card', :'sup' || '/new.pdf'), 'in_review', 'so does a new document');
select throws_ok(format('select add_supplier_document(%L, ''other'', ''someone-else/file.pdf'')', :'sup'), '23514', null, 'a document must sit in the company''s own folder');
select is((select legal_name || '|' || factory_address from supplier_private), 'Old Legal Name|Old address', 'old details stay');
select throws_ok(format('select review_supplier_change(%L, true)', (select id from supplier_change_requests)), '42501', null, 'an owner cannot approve their own change');
reset role;
select is((select count(*) from supplier_change_requests where status = 'pending'), 1::bigint, 'everything waits in one request');
select id as req from supplier_change_requests where status = 'pending' \gset
select pg_temp.act_as(null);
select is((select track from suppliers where id = :'sup'), 'own_factory', 'the public still sees the old track');
reset role;
select pg_temp.act_as(:'boss');
select throws_ok(format('select review_supplier_change(%L, false)', :'req'), 'P0001', 'reason_required', 'a rejection needs a reason');
select lives_ok(format('select review_supplier_change(%L, true, null, current_date + 180)', :'req'), 'an admin approves');
reset role;
select is((select s.track || '|' || p.legal_name || '|' || p.factory_address from suppliers s join supplier_private p on p.supplier_id = s.id where s.id = :'sup'),
  'without_factory|New Legal Name|New address', 'the new details go live');
select results_eq('select status from supplier_documents order by storage_path', array['current', 'replaced'], 'the new document replaces the old one');
select is((select last_checked_on from supplier_verifications where supplier_id = :'sup'), current_date, 'the last check date is today');
select is((select recheck_on from supplier_state where supplier_id = :'sup'), current_date + 180, 'the re-check date is stored');
select is((select count(*) from admin_log where action = 'supplier_change_approved' and admin_id = :'boss'), 1::bigint, 'the decision is logged');

-- reject, and take back
select pg_temp.act_as(:'owner');
select is(save_supplier_details(:'sup', 'Third Name'), 'in_review', 'another change opens a new request');
select is(save_supplier_details(:'sup', 'New Legal Name'), 'saved', 'typing the live value again withdraws it');
reset role;

-- private files
insert into storage.objects (bucket_id, name) values ('supplier-documents', :'sup' || '/new.pdf');
select pg_temp.act_as(:'owner'); select isnt_empty('select 1 from storage.objects', 'the owner reads their file'); reset role;
select pg_temp.act_as(:'other'); select is_empty('select 1 from storage.objects', 'another supplier does not'); reset role;
select * from finish();
rollback;
