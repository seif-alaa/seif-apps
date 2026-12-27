begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
\ir setup/helpers.psql
select plan(41);
create function pg_temp.start_conversation(p_supplier uuid, p_body text, p_key uuid default gen_random_uuid()) returns jsonb language sql as $$ select public.send_message(p_body, p_key, null, p_supplier) $$;
grant execute on function pg_temp.start_conversation(uuid, text, uuid) to anon, authenticated;
select pg_temp.new_user('buyer-private@test.dev', '{"display_name":"Sara"}') as buyer \gset
select pg_temp.new_user('buyer2@test.dev') as buyer2 \gset
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('staff@test.dev') as staff \gset
select pg_temp.new_user('rival@test.dev') as rival \gset
select pg_temp.new_user('boss@test.dev') as boss \gset
insert into admins values (:'boss');
update profiles set phone = '+20 122 222 2222' where id = :'buyer';
select pg_temp.new_supplier(:'owner', 'Nile Caps') as sup \gset
insert into supplier_members values (:'sup', :'staff', 'staff');
select pg_temp.new_supplier(:'rival', 'Rival Caps') as sup2 \gset
prepare say as select send_message('hello', gen_random_uuid(), id) from conversations where supplier_id = :'sup' and (buyer_id = auth.uid() or app.is_member(supplier_id));

select pg_temp.act_as(null);
select throws_ok(format('select pg_temp.start_conversation(%L, ''hi'')', :'sup'), '42501', null, 'visitors cannot send'); reset role;
select pg_temp.act_as(:'buyer');
select throws_ok(format('insert into conversations (buyer_id, supplier_id) values (%L, %L)', :'buyer', :'sup'), '42501', null, 'a conversation cannot be opened by hand');
select throws_ok(format('select pg_temp.start_conversation(%L, ''   '')', :'sup'), '23514', null, 'an empty message opens nothing');
select lives_ok(format('select pg_temp.start_conversation(%L, ''hi'', ''00000000-0000-4000-8000-000000000001'')', :'sup'), 'a buyer messages a public supplier');
select lives_ok(format('select pg_temp.start_conversation(%L, ''hi'', ''00000000-0000-4000-8000-000000000001'')', :'sup'), 'a retry is safe');
select is((select count(*) from messages), 1::bigint, 'and is not sent twice');
select is((select sender_side from messages), 'buyer', 'the side is set by the database');
select throws_ok($$insert into messages (conversation_id, sender_side, body) select id, 'supplier', 'x' from conversations$$, '42501', null, 'the side cannot be faked');
select throws_ok('update messages set body = ''x''', '42501', null, 'messages cannot be edited');
reset role;
select is((select count(*) from conversations), 1::bigint, 'one conversation per buyer and supplier');
select pg_temp.act_as(:'owner');
select throws_ok(format('select pg_temp.start_conversation(%L, ''hi'')', :'sup'), '42501', null, 'a supplier cannot message itself');
select lives_ok('say', 'the owner replies'); reset role;
select pg_temp.act_as(:'staff'); select lives_ok('say', 'staff reply too'); reset role;
select pg_temp.act_as(:'rival');
select is((select count(*) from messages), 0::bigint, 'another supplier reads nothing');
select throws_ok(format('insert into messages (conversation_id, body) values (%L, ''x'')', (select gen_random_uuid())), null, null, 'and writes nothing');
select lives_ok(format('select pg_temp.start_conversation(%L, ''I also buy'')', :'sup'), 'a supplier owner can also buy from another supplier'); reset role;
select pg_temp.act_as(:'boss');
select is((select count(*) from messages) + (select count(*) from conversations), 0::bigint, 'an admin cannot read conversations'); reset role;

-- contact privacy
select id as conv from conversations where buyer_id = :'buyer' \gset
select pg_temp.act_as(:'owner');
select is_empty(format('select * from profiles where id = %L', :'buyer'), 'a supplier cannot open the buyer''s profile');
select unalike(p::text, '%122 222%', 'the buyer''s phone is not shared') from conversation_view(:'conv', 'en') p;
select unalike(p::text, '%@%', 'nor is any email') from conversation_view(:'conv', 'en') p;
select is((select conversation_view(:'conv', 'en') ->> 'name'), 'Sara', 'the buyer''s name is'); reset role;
select pg_temp.act_as(:'buyer');
select is_empty('select * from supplier_private', 'a buyer cannot read supplier contact details'); reset role;
select pg_temp.act_as(:'buyer2');
select is(conversation_view(:'conv', 'en'), null, 'outsiders learn nothing about a conversation'); reset role;
select is_empty($$select table_name, column_name from information_schema.column_privileges where table_schema = 'public'
  and grantee in ('anon', 'PUBLIC') and column_name ~ '(email|phone)'$$, 'no contact column anywhere is readable by visitors');
select results_eq($$select distinct table_name::text collate "default" from information_schema.column_privileges where table_schema = 'public'
  and grantee = 'authenticated' and privilege_type = 'SELECT' and column_name ~ '(email|phone)' order by 1$$,
  array['profiles', 'supplier_private'], 'contact columns exist only in the two owner-only tables');

-- expired
update supplier_subscriptions set current_period_end = now() - interval '1 second' where supplier_id = :'sup';
select pg_temp.act_as(:'buyer'); select lives_ok('say', 'expired: the buyer can continue');
select is((select conversation_view(:'conv', 'en') ->> 'name'), 'Nile Caps', 'and still sees who they are talking to'); reset role;
select pg_temp.act_as(:'owner'); select lives_ok('say', 'expired: the supplier can continue'); reset role;
select pg_temp.act_as(:'buyer2'); select throws_ok(format('select pg_temp.start_conversation(%L, ''hi'')', :'sup'), '42501', 'supplier_unavailable', 'expired: no new buyer can start'); reset role;
-- suspended
update supplier_state set suspended_at = now() where supplier_id = :'sup';
select pg_temp.act_as(:'buyer'); select throws_ok('say', '42501', null, 'suspended: the buyer cannot write');
select throws_ok(format('select pg_temp.start_conversation(%L, ''hi'')', :'sup'), '42501', 'conversation_read_only', 'suspended: not through the other door either');
select isnt_empty('select 1 from messages', 'suspended: history stays readable'); reset role;
select pg_temp.act_as(:'owner'); select throws_ok('say', '42501', null, 'suspended: the supplier cannot write'); reset role;
update supplier_state set suspended_at = null where supplier_id = :'sup';
update supplier_subscriptions set current_period_end = now() + interval '9 days' where supplier_id = :'sup';

-- sourcing requests
select pg_temp.act_as(:'buyer');
select lives_ok($$insert into sourcing_requests (product, quantity) values ('Caps with logo', 500)$$, 'a buyer posts a request'); reset role;
select id as r from sourcing_requests \gset
select pg_temp.act_as(:'owner'); select is_empty('select 1 from sourcing_requests', 'suppliers do not see it');
select throws_ok(format('select match_sourcing_request(%L, %L)', :'r', :'sup'), '42501', null, 'and cannot match themselves'); reset role;
select pg_temp.act_as(:'buyer2'); select is_empty('select 1 from sourcing_requests', 'other buyers do not see it'); reset role;
select pg_temp.act_as(:'boss'); select lives_ok(format('select match_sourcing_request(%L, %L)', :'r', :'sup'), 'an admin sees and matches it'); reset role;
select pg_temp.act_as(:'owner'); select isnt_empty('select 1 from sourcing_requests', 'the matched supplier sees it');
select is_empty(format('select phone from profiles where id = %L', :'buyer'), 'without the buyer''s contact details'); reset role;
select pg_temp.act_as(:'rival'); select is_empty('select 1 from sourcing_requests union all select 1 from sourcing_request_matches', 'other suppliers see neither it nor the match'); reset role;
select * from finish();
rollback;
