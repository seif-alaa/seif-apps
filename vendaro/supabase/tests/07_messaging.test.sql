begin;
set local client_min_messages = warning;
truncate conversations, suppliers, sourcing_requests cascade; -- demo data; rolled back at the end
\ir setup/helpers.psql
select no_plan();
select pg_temp.new_user('buyer@test.dev', '{"display_name":"Sara"}') as buyer \gset
select pg_temp.new_user('buyer2@test.dev', '{"display_name":"Omar"}') as buyer2 \gset
select pg_temp.new_user('owner@test.dev') as owner \gset
select pg_temp.new_user('staff@test.dev') as staff \gset
select pg_temp.new_user('rival@test.dev') as rival \gset
select pg_temp.new_user('boss@test.dev') as boss \gset
insert into admins values (:'boss');
select pg_temp.new_supplier(:'owner', 'Nile Caps') as sup \gset
insert into supplier_members values (:'sup', :'staff', 'staff');
select pg_temp.new_supplier(:'rival', 'Rival Caps') as sup2 \gset
create function pg_temp.write(p_body text, p_conversation uuid default null, p_supplier uuid default null, p_files jsonb default '[]', p_request uuid default null) returns uuid language sql as $$
  select (public.send_message(p_body, gen_random_uuid(), p_conversation, p_supplier, null, p_request, p_files) ->> 'conversation')::uuid $$;
create function pg_temp.files(p_user uuid, n int) returns jsonb language sql as $$ select jsonb_agg(jsonb_build_object('path', p_user || '/' || i || '.webp', 'name', 'cap ' || i || '.webp', 'type', 'image/webp', 'bytes', 10)) from generate_series(1, n) i $$;
grant execute on function pg_temp.write(text, uuid, uuid, jsonb, uuid), pg_temp.files(uuid, int), pg_temp.act_as(uuid) to anon, authenticated;
insert into storage.objects (bucket_id, name) select 'message-files', :'buyer' || '/' || i || '.webp' from generate_series(1, 6) i;

-- ---------------------------------------------------------------- writing, files, counts
select pg_temp.act_as(null);
select throws_ok(format('select pg_temp.write(''hi'', null, %L)', :'sup'), '42501', null, 'visitors cannot write');
select throws_ok('select my_counts()', '42501', null, 'or count anything'); reset role;
select pg_temp.act_as(:'buyer');
select pg_temp.write('Can you embroider?', null, :'sup') as conv \gset
select throws_ok(format('insert into messages (conversation_id, body) values (%L, ''x'')', :'conv'), '42501', null, 'the table cannot be written directly');
select throws_ok(format('select pg_temp.write(''  '', %L)', :'conv'), '23514', 'empty_message', 'a message needs text or a file');
select lives_ok(format('select pg_temp.write('''', %L, null, pg_temp.files(%L, 5))', :'conv', :'buyer'), 'files alone are a message');
select throws_ok(format('select pg_temp.write('''', %L, null, pg_temp.files(%L, 6))', :'conv', :'buyer'), 'P0001', 'too_many_files', 'five files at most');
select throws_ok(format('select pg_temp.write('''', %L, null, pg_temp.files(%L, 1))', :'conv', :'owner'), '23514', 'bad_path', 'a file must be in the sender''s own folder');
select throws_ok(format('select pg_temp.write('''', %L, null, ''[{"path":"%s/missing.webp","name":"x","type":"image/webp","bytes":1}]'')', :'conv', :'buyer'), '23514', 'bad_path', 'and must exist');
select is((my_counts() ->> 'buyer')::int, 0, 'my own messages are not unread'); reset role;
select id as att from message_attachments limit 1 \gset
select pg_temp.act_as(:'owner');
select is((my_counts() ->> 'supplier')::int, 1, 'the owner has one conversation with something new');
select is((my_conversations('supplier', 'en') -> 'items' -> 0 ->> 'unread')::int, 2, 'with two new messages');
select is(my_conversations('supplier', 'en') -> 'items' -> 0 ->> 'name', 'Sara', 'from Sara');
select isnt_empty(format('select 1 from message_attachments where id = %L', :'att'), 'the owner may open the file');
select mark_conversation_read(:'conv', now() + interval '1 hour');
select is((my_counts() ->> 'supplier')::int, 0, 'reading clears the count');
select is((my_counts() ->> 'notifications')::int, 0, 'and its notification'); reset role;
select pg_temp.act_as(:'staff'); select is((my_counts() ->> 'supplier')::int, 1, 'each person has their own count'); reset role;
select pg_temp.act_as(:'rival');
select is_empty('select 1 from message_attachments', 'another supplier sees no files');
select is(conversation_messages(:'conv', 'en'), null, 'or messages');
select lives_ok(format('select mark_conversation_read(%L, now())', :'conv'), 'marking somebody else''s conversation does nothing'); reset role;
select is_empty(format('select 1 from conversation_reads where user_id = %L', :'rival'), 'really nothing');

-- ---------------------------------------------------------------- notifications by channel
select is((select string_agg(k.kind || ' ' || k.times, ',') from notifications k where user_id = :'staff'), 'message 2', 'two messages, one notification');
select is((select count(*)::int from notification_deliveries d join notifications n on n.id = d.notification_id where n.user_id = :'staff' and d.channel = 'email'), 1, 'and one email');
select is((select count(*)::int from claim_deliveries('email')), 0, 'which waits, in case the person is reading already');
update notification_deliveries set next_attempt_at = now() - interval '1 second';
select results_eq($$select address, notification ->> 'name' from claim_deliveries('email')$$, $$values ('staff@test.dev', 'Sara')$$, 'only the person who did not read gets an email');
select is((select status from notification_deliveries d join notifications n on n.id = d.notification_id where n.user_id = :'owner'), 'skipped', 'the other one is dropped');
select is((select count(*)::int from claim_deliveries('email')), 0, 'a taken delivery is not sent twice');
select finish_delivery(id, 'mail server down') from notification_deliveries where status = 'pending';
select is((select status || ' ' || (next_attempt_at > now()) from notification_deliveries where error is not null), 'pending true', 'a failure is tried again later');
update notification_deliveries set attempts = 5 where status = 'pending'; select finish_delivery(id, 'down') from notification_deliveries where status = 'pending';
select is((select count(*)::int from notification_deliveries where status = 'failed'), 1, 'five times at most');
select pg_temp.act_as(:'buyer');
select lives_ok($$select set_notification_preference('messages', 'email', false)$$, 'emails can be switched off by topic');
select throws_ok($$select set_notification_preference('account', 'email', false)$$, '23514', null, 'but not about the account');
select throws_ok($$select set_notification_preference('messages', 'in_app', false)$$, '23514', null, 'or inside the app');
select throws_ok('select 1 from notification_deliveries', '42501', null, 'deliveries are not readable');
select throws_ok($$select * from claim_deliveries('email')$$, '42501', null, 'or claimable by people'); reset role;
select pg_temp.act_as(:'staff'); select pg_temp.write('Yes, we can', :'conv'); reset role;
select is((select count(*)::int from notification_deliveries d join notifications n on n.id = d.notification_id where n.user_id = :'buyer'), 0, 'no email after switching it off');
select is((select count(*)::int from notifications where user_id = :'buyer'), 1, 'the notification is still there');
insert into notification_channels values ('sms');
select pg_temp.act_as(:'buyer2'); select pg_temp.write('Hello', null, :'sup') as conv2 \gset
reset role;
select is((select string_agg(distinct channel, ',' order by channel) from notification_deliveries d join notifications n on n.id = d.notification_id where n.conversation_id = :'conv2'), 'email,sms', 'a new channel needs one row and no other change');
delete from notification_deliveries where channel = 'sms'; delete from notification_channels where code = 'sms';
select pg_temp.act_as(:'rival'); select is_empty('select 1 from notifications', 'nobody sees another person''s notifications'); reset role;

-- live signals
select isnt_empty(format('select 1 from realtime.messages where topic = %L', 'user:' || :'owner'), 'open pages are told');
select is_empty($$select 1 from realtime.messages where payload::text ~ '(embroider|Hello)'$$, 'without the text of any message');
select pg_temp.act_as(:'owner'); select set_config('realtime.topic', 'user:' || :'owner', true);
select isnt_empty('select 1 from realtime.messages', 'a person can listen to their own channel'); select set_config('realtime.topic', 'user:' || :'buyer', true);
select is_empty('select 1 from realtime.messages', 'and to no other'); reset role;

-- ---------------------------------------------------------------- reply time from real answers
select is(app.reply_minutes(:'sup'), null, 'one answer is not enough');
select pg_temp.new_user('b' || i || '@test.dev') from generate_series(1, 5) i;
create temp table people as select id, row_number() over (order by email) as n from auth.users where email ~ '^b\d@';
insert into conversations (buyer_id, supplier_id) select id, :'sup' from people;
insert into messages (conversation_id, sender_id, body, created_at) select c.id, c.buyer_id, 'q', now() - interval '3 days' from conversations c join people p on p.id = c.buyer_id;
insert into messages (conversation_id, sender_id, body, created_at) select c.id, c.buyer_id, 'q again', now() - interval '3 days' + interval '5 minutes' from conversations c join people p on p.id = c.buyer_id;
delete from app.reply_times where conversation_id = :'conv';
insert into messages (conversation_id, sender_id, body, created_at) select c.id, :'owner', 'a', now() - interval '3 days' + p.n * interval '1 hour' from conversations c join people p on p.id = c.buyer_id where p.n < 5;
select is(app.reply_minutes(:'sup'), null, 'four answered conversations are not enough');
select is(app.supplier_card(:'sup', 'en') ->> 'replyMinutes', null, 'so buyers see nothing');
insert into messages (conversation_id, sender_id, body, created_at) select c.id, :'owner', 'a', now() - interval '3 days' + interval '5 hours' from conversations c join people p on p.id = c.buyer_id where p.n = 5;
select is(app.reply_minutes(:'sup'), 180, 'five are: the median, counted from the first question');
insert into messages (conversation_id, sender_id, body) select c.id, :'owner', 'one more thing' from conversations c join people p on p.id = c.buyer_id;
select is(app.reply_minutes(:'sup'), 180, 'a message nobody asked for does not change it');
select pg_temp.act_as(null); select is(app_card, '180', 'visitors see it') from (select supplier_page(:'sup', 'en') ->> 'replyMinutes' as app_card) x; reset role;
select pg_temp.act_as(:'boss');
select is(admin_message_numbers() - 'messages', '{"conversations": 7, "answered": 6, "replyMinutes": 180}'::jsonb, 'the admin numbers come from the same rows'); reset role;
select pg_temp.act_as(:'owner'); select throws_ok('select admin_message_numbers()', '42501', null, 'only for admins'); reset role;

-- ---------------------------------------------------------------- blocks and limits
select pg_temp.act_as(:'owner'); select set_block(:'conv', true);
select throws_ok(format('select pg_temp.write(''x'', %L)', :'conv'), '42501', 'conversation_read_only', 'after a block neither side writes'); reset role;
select pg_temp.act_as(:'buyer');
select throws_ok(format('select pg_temp.write(''x'', null, %L)', :'sup'), '42501', 'conversation_read_only', 'not through the supplier page either');
select is(conversation_view(:'conv', 'en') ->> 'state', 'blocked', 'the other side is told nobody can write');
select is_empty('select 1 from conversation_blocks', 'not who did it');
select lives_ok(format('select set_block(%L, false)', :'conv'), 'and cannot take it back');
select is(conversation_view(:'conv', 'en') ->> 'state', 'blocked', 'it is still blocked'); reset role;
select pg_temp.act_as(:'staff'); select set_block(:'conv', false); reset role;
select pg_temp.act_as(:'buyer'); select lives_ok(format('select pg_temp.write(''thanks'', %L)', :'conv'), 'the side that blocked can open it again');
select lives_ok(format('select pg_temp.write(i::text, %L) from generate_series(1, 27) i', :'conv'), 'thirty messages in five minutes are fine');
select throws_ok(format('select pg_temp.write(''x'', %L)', :'conv'), 'P0001', 'too_fast', 'the next one waits'); reset role;

-- ---------------------------------------------------------------- reports: the only way in for an admin
select pg_temp.act_as(:'boss');
select is_empty('select 1 from messages', 'an admin reads no messages');
select is_empty('select 1 from message_attachments', 'and no files');
select is(conversation_messages(:'conv', 'en'), null, 'not through the function for participants either'); reset role;
select pg_temp.act_as(:'rival'); select throws_ok(format('select report_conversation(%L, ''spam'', '''')', :'conv'), '42501', 'not_allowed', 'outsiders cannot report'); reset role;
select pg_temp.act_as(:'buyer');
select lives_ok(format('select report_conversation(%L, ''fraud'', ''asks for money'')', :'conv'), 'a buyer reports');
select throws_ok(format('select report_conversation(%L, ''spam'', '''')', :'conv'), 'P0001', 'already_reported', 'once at a time');
select throws_ok('select admin_reports(''en'')', '42501', null, 'and cannot see the list of reports'); reset role;
select id as rep from conversation_reports \gset
select pg_temp.act_as(:'owner'); select is_empty('select 1 from conversation_reports', 'the other side is not told');
select throws_ok(format('select read_reported_conversation(%L, ''en'')', :'rep'), '42501', null, 'and cannot use the admin''s door'); reset role;
select pg_temp.act_as(:'boss');
select unalike(admin_reports('en')::text, '%embroider%', 'the list of reports shows no message text');
select is_empty('select 1 from message_attachments', 'a report alone opens no files');
select alike(read_reported_conversation(:'rep', 'en')::text, '%embroider%', 'an admin reads a reported conversation');
select isnt_empty(format('select 1 from admin_log where action = ''conversation_read'' and target_id = %L and admin_id = %L', :'conv', :'boss'), 'and that is logged');
select isnt_empty(format('select 1 from message_attachments where id = %L', :'att'), 'then its files open too');
select lives_ok(format('select close_report(%L, true, ''Fraud'')', :'rep'), 'the admin closes the report and the conversation');
select throws_ok(format('select read_reported_conversation(%L, ''en'')', :'rep'), 'P0001', 'not_reported', 'after that it is private again');
select is_empty('select 1 from message_attachments', 'files as well'); reset role;
select pg_temp.act_as(:'owner'); select throws_ok(format('select pg_temp.write(''x'', %L)', :'conv'), '42501', 'conversation_read_only', 'nobody writes in a closed conversation'); reset role;
select is((select count(*)::int from notifications where user_id = :'buyer' and kind = 'report_reviewed'), 1, 'the person who reported is told');
select pg_temp.act_as(:'boss'); select reopen_conversation(:'rep'); reset role;
select is(app.conversation_state(:'conv'), 'open', 'it can be opened again');

-- ---------------------------------------------------------------- sourcing requests
select pg_temp.act_as(:'buyer2');
insert into sourcing_requests (product, quantity) values ('Caps with logo', 500) returning id as req \gset
reset role;
insert into storage.objects (bucket_id, name) values ('request-files', :'req' || '/a.pdf');
select pg_temp.act_as(:'rival'); select throws_ok(format('select add_request_file(%L, %L, ''a'', ''application/pdf'')', :'req', :'req' || '/a.pdf'), '42501', null, 'others cannot add files');
select throws_ok(format('select pg_temp.write(''We can'', null, %L, ''[]'', %L)', :'sup2', :'req'), '42501', 'not_allowed', 'a supplier that was not matched cannot answer'); reset role;
select pg_temp.act_as(:'buyer2'); select lives_ok(format('select add_request_file(%L, %L, ''a.pdf'', ''application/pdf'')', :'req', :'req' || '/a.pdf'), 'the buyer adds a file'); reset role;
select pg_temp.act_as(:'boss');
select match_sourcing_request(:'req', :'sup2'); select match_sourcing_request(:'req', :'sup2'); reset role;
select is((select string_agg(kind || ' ' || times, ',') from notifications where user_id = :'rival'), 'request_match 1', 'the supplier hears once');
select pg_temp.act_as(:'owner'); select is_empty('select 1 from request_files', 'an unmatched supplier sees no files'); reset role;
select pg_temp.act_as(:'rival');
select isnt_empty('select 1 from request_files', 'the matched one does');
select throws_ok(format('select close_request(%L)', :'req'), '42501', null, 'but cannot close the request');
select pg_temp.write('We can make these', null, :'sup2', '[]', :'req') as conv3 \gset
reset role;
select is((select buyer_id from conversations where id = :'conv3'), :'buyer2'::uuid, 'the answer opens a conversation with the buyer');
select is((select string_agg(kind, ',') from notifications where user_id = :'buyer2' and conversation_id = :'conv3'), 'request_answer', 'who hears it is an answer');
select is((select waiting_since from conversations where id = :'conv3'), null, 'a supplier''s first message is not a question to answer');
select pg_temp.act_as(:'boss'); select unmatch_sourcing_request(:'req', :'sup2'); reset role;
select is((select status from sourcing_requests where id = :'req'), 'open', 'without suppliers the request is open again');
select pg_temp.act_as(:'rival'); select is_empty('select 1 from sourcing_requests', 'and the supplier no longer sees it'); reset role;
select pg_temp.act_as(:'buyer2'); select close_request(:'req');
select lives_ok($$insert into sourcing_requests (product) select 'x' from generate_series(1, 9)$$, 'ten requests a day');
select throws_ok($$insert into sourcing_requests (product) values ('x')$$, 'P0001', 'too_many_requests', 'no more'); reset role;
select pg_temp.act_as(:'boss'); select throws_ok(format('select match_sourcing_request(%L, %L)', :'req', :'sup2'), 'P0001', 'request_closed', 'a closed request is not matched');
select throws_ok('select 1 from visitor_drafts', '42501', null, 'drafts of visitors are for the server only, not even admins'); reset role;

-- ---------------------------------------------------------------- news and account events
select id as caps from categories where slug = 'caps' \gset
insert into saved_suppliers (user_id, supplier_id) values (:'buyer', :'sup'), (:'staff', :'sup');
insert into products (supplier_id, category_id, moq) values (:'sup', :'caps', 10) returning id as prod \gset
insert into product_texts (product_id, locale, name) values (:'prod', 'en', 'New cap');
update products set status = 'live', review = 'approved', published_at = now() where id = :'prod';
select is((select count(*)::int from notifications where kind = 'saved_news' and user_id = :'buyer'), 1, 'a new product is news for people who saved the supplier');
select is((select count(*)::int from notifications where kind = 'saved_news'), 1, 'but not for its own staff');
update products set status = 'not_taking_orders' where id = :'prod'; update products set status = 'live' where id = :'prod';
select is((select times from notifications where kind = 'saved_news'), 1, 'and only the first time');
update supplier_state set suspended_at = now() where supplier_id = :'sup2';
select is((select count(*)::int from notifications where kind = 'supplier_suspended' and user_id = :'rival'), 1, 'a suspension is announced');

-- sort by fastest reply
insert into products (supplier_id, category_id, moq, status, review, published_at) values (:'sup2', :'caps', 10, 'live', 'approved', now() + interval '1 hour') returning id as prod2 \gset
insert into product_texts (product_id, locale, name) values (:'prod2', 'en', 'Newer cap'); update supplier_state set suspended_at = null where supplier_id = :'sup2';
select pg_temp.act_as(null);
select is(search_products('en') -> 'items' -> 0 ->> 'name', 'Newer cap', 'newest first by default');
select is(search_products('en', p_sort => 'reply') -> 'items' -> 0 ->> 'name', 'New cap', 'or the supplier with a known reply time'); reset role;
select * from finish();
rollback;
