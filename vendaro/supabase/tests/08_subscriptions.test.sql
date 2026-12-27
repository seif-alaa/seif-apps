begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
delete from admin_log;
\ir setup/helpers.psql
select no_plan();
update plan_settings set price = null, currency_code = 'EGP', free_days = 0, grace_days = 7, instructions = '{}', is_example = false;
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('staff@test.dev') as staff \gset
select pg_temp.new_user('rival@test.dev') as rival \gset
select pg_temp.new_user('buyer@test.dev', '{"display_name":"Sara"}') as buyer \gset
select pg_temp.new_user('boss@test.dev') as boss \gset
insert into admins values (:'boss');
select pg_temp.new_supplier(:'owner', 'Nile Caps') as sup \gset
insert into supplier_members values (:'sup', :'staff', 'staff');
select pg_temp.new_supplier(:'rival', 'Rival Caps') as sup2 \gset
delete from supplier_subscriptions;
create function pg_temp.sub(p uuid) returns supplier_subscriptions language sql as $$ select s from supplier_subscriptions s where supplier_id = p $$;
create function pg_temp.told(p_kind text, p_user uuid) returns int language sql as $$ select coalesce(sum(times), 0)::int from notifications where kind = p_kind and user_id = p_user $$;

-- ---------------------------------------------------------------- settings
select pg_temp.act_as(null);
select lives_ok('select price, currency_code, free_days from plan_settings', 'the offer is public');
select throws_ok('select instructions from plan_settings', '42501', null, 'the payment details are not');
select throws_ok('select my_plan(gen_random_uuid())', '42501', null, 'visitors have no plan');
select throws_ok('select count(*) from subscription_payments', '42501', null, 'and see no payments'); reset role;
select pg_temp.act_as(:'owner');
select throws_ok('update plan_settings set price = 1', '42501', null, 'a supplier cannot change the price');
select throws_ok('select save_plan_settings(1, ''EGP'', 700, 7, ''{}'')', '42501', null, 'not through the function either');
select throws_ok('select admin_plan_settings()', '42501', null, 'or read the settings');
select throws_ok(format('select claim_offline_payment(%L, null)', :'sup'), 'P0001', 'plan_unavailable', 'nothing to pay before there is a price'); reset role;
select pg_temp.act_as(:'boss');
select throws_ok('select save_plan_settings(-5, ''EGP'', 30, 7, ''{}'')', '23514', null, 'a price is above zero');
select throws_ok('select save_plan_settings(5, ''XYZ'', 30, 7, ''{}'')', '23514', 'bad_currency', 'in a known currency');
select throws_ok('select save_plan_settings(5, ''EGP'', 3000, 7, ''{}'')', '23514', null, 'with a sensible free period');
select lives_ok('select save_plan_settings(500, ''EGP'', 30, 7, ''{"en":"Bank transfer","ar":null}'')', 'an admin sets the offer');
select is((admin_plan_settings() ->> 'price')::numeric, 500::numeric, 'and reads it'); reset role;
select is((select instructions from plan_settings), '{"en":"Bank transfer"}'::jsonb, 'an empty language is left out');
select is((select count(*)::int from admin_log where action = 'plan_settings_saved' and (details ->> 'price')::numeric = 500), 1, 'the change is logged');

-- ---------------------------------------------------------------- the free period starts with approval
update supplier_state set approved_at = null where supplier_id = :'sup';
update supplier_state set approved_at = now() where supplier_id = :'sup';
select is((pg_temp.sub(:'sup')).status, 'trial', 'approval starts the free period');
select is((pg_temp.sub(:'sup')).current_period_end, now() + interval '30 days', 'for the days the admin chose');
select is(app.supplier_access(:'sup'), 'public', 'approved and free: public');
update supplier_subscriptions set current_period_end = now() - interval '1 second' where supplier_id = :'sup';
select is(app.supplier_access(:'sup'), 'expired', 'the free period ends by itself, without a job');
update supplier_state set approved_at = null where supplier_id = :'sup';
update supplier_state set approved_at = now() where supplier_id = :'sup';
select is(app.supplier_access(:'sup'), 'expired', 'a second approval gives no second free period');
update supplier_state set approved_at = null where supplier_id = :'sup2';
insert into supplier_subscriptions (supplier_id, status, current_period_end) values (:'sup2', 'active', now() + interval '1 year');
select is(app.supplier_access(:'sup2'), 'not_approved', 'a paid plan never makes a company public without approval');
select pg_temp.act_as(:'rival'); select throws_ok(format('select claim_offline_payment(%L, null)', :'sup2'), 'P0001', 'wrong_stage', 'and nobody pays before approval'); reset role;
select throws_ok(format('select start_online_payment(%L, %L, ''test'')', :'sup2', :'rival'), 'P0001', 'wrong_stage', 'online neither');
update supplier_state set approved_at = now() where supplier_id = :'sup2'; delete from supplier_subscriptions where supplier_id = :'sup2';

-- ---------------------------------------------------------------- paid outside the site
select pg_temp.act_as(:'staff');
select throws_ok(format('select claim_offline_payment(%L, ''x'')', :'sup'), '42501', 'not_allowed', 'staff do not pay');
select is((select count(*)::int from subscription_payments), 0, 'or see payments');
select is(my_plan(:'sup') ->> 'status', 'expired', 'but see the state of the plan'); reset role;
select pg_temp.act_as(:'rival');
select throws_ok(format('select claim_offline_payment(%L, ''x'')', :'sup'), '42501', 'not_allowed', 'nobody pays for another company');
select is(my_plan(:'sup'), null, 'or sees its plan'); reset role;
select pg_temp.act_as(:'owner');
select throws_ok(format('select claim_offline_payment(%L, ''card 4242 4242 4242 4242'')', :'sup'), 'P0001', 'card_number', 'a card number is refused');
select throws_ok(format('select claim_offline_payment(%L, ''٤٢٤٢-٤٢٤٢-٤٢٤٢-٤٢٤٢'')', :'sup'), 'P0001', 'card_number', 'in Arabic digits too');
select claim_offline_payment(:'sup', ' TR-100234 ') as claim \gset
select throws_ok(format('select claim_offline_payment(%L, ''again'')', :'sup'), 'P0001', 'already_claimed', 'one open claim at a time');
select is(my_plan(:'sup') ->> 'status', 'expired', 'saying it is paid does not start the plan');
select is((select reference from subscription_payments), 'TR-100234', 'the owner sees the payment');
select throws_ok(format('select decide_payment(%L, true)', :'claim'), '42501', null, 'and cannot confirm it');
select throws_ok('update subscription_payments set status = ''paid''', '42501', null, 'in no way');
select throws_ok(format('select record_offline_payment(%L, 1, 1, ''EGP'', null)', :'sup'), '42501', null, 'or record one'); reset role;
select throws_ok(format('insert into subscription_payments (supplier_id, amount, currency_code, status, note) values (%L, 1, ''EGP'', ''paid'', ''4242424242424242'')', :'sup'), '23514', null, 'the table itself refuses card numbers');
select jsonb_build_array(to_jsonb(s.approved_at), to_jsonb(v)) as before from supplier_state s join supplier_verifications v using (supplier_id) where supplier_id = :'sup' \gset
select pg_temp.act_as(:'boss');
select is(admin_subscriptions('en', 'claimed') -> 'items' -> 0 ->> 'supplier', 'Nile Caps', 'the admin sees who is waiting');
select throws_ok(format('select record_offline_payment(%L, 1, 500, ''EGP'', null)', :'sup'), 'P0001', 'claim_open', 'the same money is not counted twice');
select throws_ok(format('select decide_payment(%L, false, '' '')', :'claim'), 'P0001', 'reason_required', 'a refusal needs a reason');
select decide_payment(:'claim', false, 'No transfer arrived'); reset role;
select is(app.supplier_access(:'sup'), 'expired', 'refused: nothing starts');
select is(pg_temp.told('payment_refused', :'owner'), 1, 'the owner is told');
select pg_temp.act_as(:'owner'); select claim_offline_payment(:'sup', 'TR-100235') as claim \gset
reset role; select pg_temp.act_as(:'boss'); select decide_payment(:'claim', true);
select throws_ok(format('select decide_payment(%L, true)', :'claim'), 'P0001', 'wrong_stage', 'a payment is decided once'); reset role;
select is((pg_temp.sub(:'sup')).status, 'active', 'confirmed: active');
select is((pg_temp.sub(:'sup')).current_period_end, now() + interval '1 month', 'for one month');
select is(pg_temp.told('payment_received', :'owner'), 1, 'the owner is told');
select is(pg_temp.told('payment_received', :'staff'), 0, 'staff are not');
select pg_temp.act_as(:'boss'); select record_offline_payment(:'sup', 2, 1000, 'EGP', 'cash'); reset role;
select is((pg_temp.sub(:'sup')).current_period_end, now() + interval '1 month' + interval '2 months', 'paying early adds to the time that is left');
select is((select count(*)::int from admin_log where action in ('payment_recorded', 'payment_refused')), 3, 'every decision is logged');
select is((select jsonb_build_array(to_jsonb(s.approved_at), to_jsonb(v)) from supplier_state s join supplier_verifications v using (supplier_id) where supplier_id = :'sup'), :'before'::jsonb, 'approval and the badge have not changed');

-- ---------------------------------------------------------------- expiry: hidden, old conversations open, no new ones
select pg_temp.act_as(:'buyer'); select send_message('Hello', gen_random_uuid(), null, :'sup') ->> 'conversation' as conv \gset
reset role;
update supplier_subscriptions set current_period_end = now() where supplier_id = :'sup';
select pg_temp.act_as(:'buyer');
select is((select count(*)::int from suppliers where id = :'sup'), 0, 'plan over: hidden from buyers');
select lives_ok(format('select send_message(''Still there?'', gen_random_uuid(), %L)', :'conv'), 'their conversation stays open'); reset role;
select pg_temp.act_as(:'rival'); select throws_ok(format('select send_message(''Hi'', gen_random_uuid(), null, %L)', :'sup'), '42501', 'supplier_unavailable', 'nobody new can write'); reset role;
select pg_temp.act_as(:'owner'); select lives_ok(format('select send_message(''Yes'', gen_random_uuid(), %L)', :'conv'), 'the supplier can still answer'); reset role;

-- ---------------------------------------------------------------- the regular job
select run_plan_jobs();
select is((pg_temp.sub(:'sup')).status, 'expired', 'the job writes down what the dates already say');
select is(pg_temp.told('plan_ended', :'owner'), 1, 'and tells the owner');
select run_plan_jobs(); select is(pg_temp.told('plan_ended', :'owner'), 1, 'once');
insert into supplier_subscriptions (supplier_id, status, current_period_end) values (:'sup2', 'trial', now() + interval '6 days');
select run_plan_jobs(); select is(pg_temp.told('plan_ending', :'rival'), 0, 'no reminder too early');
update supplier_subscriptions set current_period_end = now() + interval '4 days' where supplier_id = :'sup2';
select run_plan_jobs(); select run_plan_jobs(); select is(pg_temp.told('plan_ending', :'rival'), 1, 'one reminder shortly before the end');

-- ---------------------------------------------------------------- online
select pg_temp.act_as(:'owner');
select throws_ok(format('select start_online_payment(%L, %L, ''test'')', :'sup', :'owner'), '42501', null, 'only the server talks to a provider');
select throws_ok('select apply_payment_event(''test'', ''e0'', ''paid'', ''r'', now())', '42501', null, 'nobody can fake a payment message');
select throws_ok(format('select set_plan_renewal(%L, %L, true)', :'sup', :'owner'), '42501', null, 'or change the renewal around the provider');
select throws_ok('select run_plan_jobs()', '42501', null, 'or run the job'); reset role;
select throws_ok(format('select start_online_payment(%L, %L, ''test'')', :'sup2', :'owner'), '42501', 'not_allowed', 'the server checks who asks');
select start_online_payment(:'sup2', :'rival', 'test') as begun \gset
select is((:'begun'::jsonb ->> 'renewsOn')::timestamptz, now() + interval '4 days' + interval '1 month', 'the paid month follows the free days');
select is((pg_temp.sub(:'sup2')).status, 'trial', 'opening the payment page changes nothing');
select :'begun'::jsonb ->> 'payment' as pay \gset
select throws_ok(format('select apply_payment_event(''test'', ''e1'', ''paid'', ''r1'', now(), %L, 5, ''EGP'')', :'pay'), 'P0001', 'amount_mismatch', 'a wrong amount is refused');
select throws_ok(format('select apply_payment_event(''other'', ''e1'', ''paid'', ''r1'', now(), %L, 500, ''EGP'')', :'pay'), 'P0001', 'unknown_payment', 'so is another provider');
select is(apply_payment_event('test', 'e1', 'paid', 'r1', now() - interval '1 hour', :'pay', 500, 'EGP', now() + interval '1 month'), 'started', 'paid: the plan starts');
select is(apply_payment_event('test', 'e1', 'paid', 'r1', now() - interval '1 hour', :'pay', 500, 'EGP', now() + interval '1 month'), 'repeated', 'the same message twice counts once');
select is((pg_temp.sub(:'sup2')).status || (pg_temp.sub(:'sup2')).provider_ref, 'activer1', 'active, and renewed by the provider');
select throws_ok(format('select start_online_payment(%L, %L, ''test'')', :'sup2', :'rival'), 'P0001', 'paid_online', 'nobody pays twice');
select pg_temp.act_as(:'rival'); select throws_ok(format('select claim_offline_payment(%L, null)', :'sup2'), 'P0001', 'paid_online', 'outside the site neither'); reset role;
select pg_temp.act_as(:'boss');
select throws_ok(format('select set_supplier_plan(%L, ''active'', current_date + 30, ''Africa/Cairo'')', :'sup2'), 'P0001', 'paid_online', 'the provider keeps the dates of an online plan');
select save_plan_settings(900, 'EGP', 30, 7, '{}'); reset role;
select pg_temp.act_as(:'rival'); select is((my_plan(:'sup2') ->> 'price')::numeric, 500::numeric, 'a new price does not change a running plan'); reset role;
update supplier_subscriptions set current_period_end = now() - interval '2 hours' where supplier_id = :'sup2';
select is(app.supplier_access(:'sup2'), 'public', 'a renewal message may be a little late');
select is(apply_payment_event('test', 'e2', 'paid', 'r1', now(), null, 500, 'EGP', now() + interval '1 month'), 'renewed', 'renewed');
select is((pg_temp.sub(:'sup2')).current_period_end, now() + interval '1 month', 'for the next month');
-- payment failed, grace, recovery
update supplier_subscriptions set current_period_end = now() - interval '2 hours', last_event_at = now() - interval '30 days' where supplier_id = :'sup2';
select is(apply_payment_event('test', 'e3', 'failed', 'r1', now() - interval '1 hour'), 'failed', 'a payment fails');
select is((pg_temp.sub(:'sup2')).grace_ends_at, now() - interval '1 hour' + interval '7 days', 'the grace period starts');
select is(app.supplier_access(:'sup2'), 'public', 'still public during grace');
select is(pg_temp.told('payment_failed', :'rival'), 1, 'the owner is told');
select apply_payment_event('test', 'e4', 'failed', 'r1', now() - interval '30 minutes');
select is((pg_temp.sub(:'sup2')).grace_ends_at, now() - interval '1 hour' + interval '7 days', 'failing again does not make it longer');
select is(apply_payment_event('test', 'e5', 'paid', 'r1', now(), null, 500, 'EGP', now() + interval '1 month'), 'renewed', 'then it is paid');
select is((pg_temp.sub(:'sup2')).status, 'active', 'and all is well');
select is(apply_payment_event('test', 'e6', 'failed', 'r1', now() - interval '10 minutes'), 'ignored', 'an old failure that arrives late changes nothing');
-- cancelled and continued
select throws_ok(format('select set_plan_renewal(%L, %L, false)', :'sup2', :'owner'), '42501', 'not_allowed', 'only the owner cancels');
select set_plan_renewal(:'sup2', :'rival', false);
select is((pg_temp.sub(:'sup2')).status || app.supplier_access(:'sup2'), 'cancelledpublic', 'cancelled: public until the paid date');
select set_plan_renewal(:'sup2', :'rival', true); select is((pg_temp.sub(:'sup2')).status, 'active', 'and can be continued');
select set_plan_renewal(:'sup2', :'rival', false);
update supplier_subscriptions set current_period_end = now() - interval '1 second' where supplier_id = :'sup2';
select is(app.supplier_access(:'sup2'), 'expired', 'cancelled plans get no extra day');
select is((select count(*)::int from run_plan_jobs()), 0, 'and need no stop at the provider');
-- grace over: hidden, and the provider must stop
select start_online_payment(:'sup2', :'rival', 'test') ->> 'payment' as pay \gset
select apply_payment_event('test', 'f1', 'paid', 'r2', now() - interval '9 days', :'pay', 900, 'EGP', now() + interval '1 month');
select apply_payment_event('test', 'f2', 'failed', 'r2', now() - interval '8 days');
update supplier_subscriptions set current_period_end = now() - interval '8 days', grace_ends_at = now() - interval '1 day' where supplier_id = :'sup2';
select is(app.supplier_access(:'sup2'), 'expired', 'grace over: hidden');
select results_eq('select provider_ref from run_plan_jobs()', array['r2'], 'the provider is told to stop');
select results_eq('select provider_ref from run_plan_jobs()', array['r2'], 'again and again, until it has');
select provider_stopped('test', 'r2'); select is_empty('select * from run_plan_jobs()', 'then no more');
select is(apply_payment_event('test', 'f3', 'paid', 'r2', now(), null, 900, 'EGP', now() + interval '20 days'), 'renewed', 'money that still arrives is honoured');
select is((pg_temp.sub(:'sup2')).status || app.supplier_access(:'sup2'), 'cancelledpublic', 'without another renewal');
-- a first payment that is declined gives no grace; ending by an admin stops the provider
select pg_temp.act_as(:'boss'); select end_supplier_plan(:'sup2'); reset role;
select is(app.supplier_access(:'sup2'), 'expired', 'an admin can end any plan');
select start_online_payment(:'sup2', :'rival', 'test') ->> 'payment' as pay \gset
select is(apply_payment_event('test', 'g1', 'failed', 'r3', now(), :'pay'), 'failed', 'the first payment is declined');
select is(app.supplier_access(:'sup2'), 'expired', 'so nothing starts, not even grace');
select is(apply_payment_event('test', 'g1b', 'paid', 'r3', now(), :'pay', 900, 'EGP', now() + interval '1 month'), 'started', 'paid at the second try: it starts after all');
select is(apply_payment_event('test', 'g1c', 'paid', 'r3', now(), :'pay', 900, 'EGP', now() + interval '1 month'), 'ignored', 'and counts once');
select pg_temp.act_as(:'boss'); select end_supplier_plan(:'sup2'); reset role; select provider_stopped('test', 'r3');
select start_online_payment(:'sup2', :'rival', 'test') ->> 'payment' as pay \gset
select apply_payment_event('test', 'g2', 'paid', 'r4', now(), :'pay', 900, 'EGP', now() + interval '1 month');
select pg_temp.act_as(:'boss'); select suspend_supplier(:'sup2', 'Fake papers'); reset role;
select is(app.supplier_access(:'sup2'), 'suspended', 'paying does not lift a suspension');
select throws_ok(format('select start_online_payment(%L, %L, ''test'')', :'sup2', :'rival'), 'P0001', 'plan_suspended', 'and a suspended company cannot start to pay');
select pg_temp.act_as(:'boss'); select end_supplier_plan(:'sup2'); reset role;
select results_eq('select provider_ref from run_plan_jobs()', array['r4'], 'ended by an admin: the provider must stop too');

select * from finish();
rollback;
