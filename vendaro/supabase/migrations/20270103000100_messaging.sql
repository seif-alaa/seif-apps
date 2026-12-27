-- Phase D: messages with files, unread counts, blocks and reports, sourcing requests with files, notifications by channel, reply times.

-- ---------------------------------------------------------------- conversations
alter table public.conversations
  add column waiting_since timestamptz, -- the buyer's oldest message without an answer
  add column closed_at timestamptz;     -- closed by an admin after a report
alter table public.messages drop constraint messages_body_check;
alter table public.messages add constraint messages_body_check check (char_length(body) <= 4000);
alter table public.messages add column request_id uuid references public.sourcing_requests on delete set null;
create unique index one_send_per_key on public.messages (sender_id, client_key);
create index on public.messages (sender_id, created_at desc);
create index on public.messages (request_id) where request_id is not null;

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages on delete cascade,
  conversation_id uuid not null references public.conversations on delete cascade,
  storage_path text not null unique,
  name text not null check (char_length(name) between 1 and 200),
  content_type text not null check (content_type in ('image/webp', 'application/pdf')),
  bytes int not null check (bytes > 0)
);
create index on public.message_attachments (message_id);
create table public.conversation_reads (
  conversation_id uuid not null references public.conversations on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  last_read_at timestamptz not null,
  primary key (conversation_id, user_id)
);
-- A side blocks the other side. Nobody can write until that side takes it back.
create table public.conversation_blocks (
  conversation_id uuid not null references public.conversations on delete cascade,
  side text not null check (side in ('buyer', 'supplier')),
  blocked_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  primary key (conversation_id, side)
);
create table public.conversation_reports (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete cascade,
  reporter_id uuid not null references public.profiles on delete cascade,
  side text not null check (side in ('buyer', 'supplier')),
  reason text not null check (reason in ('spam', 'abuse', 'fraud', 'other')),
  details text check (char_length(details) <= 2000),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references auth.users on delete set null,
  note text check (char_length(note) <= 2000)
);
create unique index one_open_report on public.conversation_reports (conversation_id, side) where closed_at is null;
-- One row per answered question. Reply times are calculated from these and nothing else.
create table app.reply_times (
  message_id uuid primary key references public.messages on delete cascade,
  supplier_id uuid not null references public.suppliers on delete cascade,
  conversation_id uuid not null references public.conversations on delete cascade,
  asked_at timestamptz not null,
  answered_at timestamptz not null
);
create index on app.reply_times (supplier_id, answered_at desc);

-- 'open', or why nobody can write.
create function app.conversation_state(p_conversation uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when app.supplier_access(c.supplier_id) not in ('public', 'expired') then 'suspended' when c.closed_at is not null then 'closed'
    when exists (select 1 from public.conversation_blocks b where b.conversation_id = c.id) then 'blocked' else 'open' end
  from public.conversations c where c.id = p_conversation $$;
create or replace function app.can_write(p_conversation uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select app.in_conversation(p_conversation) and app.conversation_state(p_conversation) = 'open' $$;
create function app.my_side(p_conversation uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when c.buyer_id = (select auth.uid()) then 'buyer' when app.is_member(c.supplier_id) then 'supplier' end from public.conversations c where c.id = p_conversation $$;

-- The median of real answers in 90 days, in minutes. Null until five conversations were answered.
create function app.reply_minutes(p_supplier uuid) returns int language sql stable security definer set search_path = '' as $$
  select case when count(distinct conversation_id) >= 5 then greatest(1, ceil(percentile_cont(0.5) within group (order by extract(epoch from answered_at - asked_at)) / 60))::int end
  from app.reply_times where supplier_id = p_supplier and answered_at > now() - interval '90 days' $$;

-- ---------------------------------------------------------------- notifications: one row per event and person, one delivery per channel
create table public.notification_channels (code text primary key check (code ~ '^[a-z_]+$'), is_active boolean not null default true);
insert into public.notification_channels values ('in_app'), ('email');
create table public.notification_kinds (
  code text primary key,
  topic text not null check (topic in ('messages', 'requests', 'saved', 'account')), -- 'account' cannot be switched off
  delay interval not null default '0' -- wait before other channels, so a person who is here already gets nothing twice
);
insert into public.notification_kinds values
  ('message', 'messages', '2 minutes'), ('request_answer', 'messages', '2 minutes'), ('request_match', 'requests', '0'), ('saved_news', 'saved', '30 minutes'),
  ('interview_invited', 'account', '0'), ('interview_cancelled', 'account', '0'), ('info_requested', 'account', '0'), ('application_approved', 'account', '0'), ('application_rejected', 'account', '0'),
  ('change_approved', 'account', '0'), ('change_rejected', 'account', '0'), ('product_approved', 'account', '0'), ('product_refused', 'account', '0'), ('product_hidden', 'account', '0'),
  ('supplier_suspended', 'account', '0'), ('supplier_restored', 'account', '0'), ('report_reviewed', 'account', '0');
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null references public.notification_kinds,
  group_key text not null, -- more of the same while unread adds to the count, not to the list
  times int not null default 1,
  -- Only links. Names are read when shown, so an old notification never keeps an old name.
  conversation_id uuid references public.conversations on delete cascade,
  supplier_id uuid references public.suppliers on delete cascade,
  product_id uuid references public.products on delete cascade,
  request_id uuid references public.sourcing_requests on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create unique index one_unread_per_group on public.notifications (user_id, kind, group_key) where read_at is null;
create index on public.notifications (user_id, created_at desc);
create index on public.notifications (conversation_id);
create index on public.notifications (supplier_id);
create index on public.notifications (product_id);
create index on public.notifications (request_id);
create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications on delete cascade,
  channel text not null references public.notification_channels,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index on public.notification_deliveries (notification_id);
create index on public.notification_deliveries (next_attempt_at) where status = 'pending';
create table public.notification_preferences (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  topic text not null check (topic in ('messages', 'requests', 'saved')),
  channel text not null references public.notification_channels check (channel <> 'in_app'),
  enabled boolean not null,
  primary key (user_id, topic, channel)
);

-- Tells a person's open pages that something changed. Ids only, never text. A failure here must not stop a message.
create function app.ping(p_user uuid, p_payload jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin perform realtime.send(p_payload, 'change', 'user:' || p_user, true); exception when others then raise warning 'ping: %', sqlerrm; end $$;

create function app.notify(p_user uuid, p_kind text, p_group text, p_conversation uuid default null, p_supplier uuid default null, p_product uuid default null, p_request uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.notifications; k public.notification_kinds;
begin
  select * into k from public.notification_kinds where code = p_kind;
  insert into public.notifications (user_id, kind, group_key, conversation_id, supplier_id, product_id, request_id) values (p_user, p_kind, p_group, p_conversation, p_supplier, p_product, p_request)
    on conflict (user_id, kind, group_key) where read_at is null do update set times = public.notifications.times + 1, created_at = now(), product_id = coalesce(excluded.product_id, public.notifications.product_id)
    returning * into v;
  -- At most one a day per channel for the same unread thing.
  insert into public.notification_deliveries (notification_id, channel, next_attempt_at)
    select v.id, c.code, now() + k.delay from public.notification_channels c where c.is_active and c.code <> 'in_app'
      and not exists (select 1 from public.notification_preferences p where p.user_id = p_user and p.topic = k.topic and p.channel = c.code and not p.enabled)
      and not exists (select 1 from public.notification_deliveries d where d.notification_id = v.id and d.channel = c.code and d.created_at > now() - interval '1 day');
  perform app.ping(p_user, '{"notification": true}');
end $$;
create function app.notify_supplier(p_supplier uuid, p_kind text, p_group text, p_owners boolean, p_product uuid default null, p_request uuid default null) returns void language sql security definer set search_path = '' as $$
  select app.notify(m.user_id, p_kind, p_group, null, p_supplier, p_product, p_request) from public.supplier_members m where m.supplier_id = p_supplier and (m.role = 'owner' or not p_owners) $$;

-- Changes an admin makes. Triggers, so every way of making the change tells the supplier.
create function app.notify_event() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_kind text := case new.kind when 'invited' then 'interview_invited' when 'interview_cancelled' then 'interview_cancelled' when 'info_requested' then 'info_requested' when 'approved' then 'application_approved' when 'rejected' then 'application_rejected' end;
begin
  if v_kind is not null then perform app.notify_supplier(app.application_supplier(new.application_id), v_kind, new.application_id::text, true); end if;
  return null;
end $$;
create trigger notify after insert on public.application_events for each row execute function app.notify_event();
create function app.notify_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform app.notify_supplier(new.supplier_id, 'change_' || new.status, new.id::text, true); return null; end $$;
create trigger notify after update of status on public.supplier_change_requests for each row when (old.status = 'pending' and new.status in ('approved', 'rejected')) execute function app.notify_change();
create function app.notify_suspension() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform app.notify_supplier(new.supplier_id, case when new.suspended_at is null then 'supplier_restored' else 'supplier_suspended' end, new.supplier_id::text, false); return null; end $$;
create trigger notify after update of suspended_at on public.supplier_state for each row when ((old.suspended_at is null) <> (new.suspended_at is null)) execute function app.notify_suspension();
create function app.notify_product() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_kind text := case when old.review = 'waiting' and new.review = 'approved' then 'product_approved' when old.review = 'waiting' and new.review = 'refused' then 'product_refused' when old.hidden_at is null and new.hidden_at is not null then 'product_hidden' end;
begin
  if v_kind is not null then perform app.notify_supplier(new.supplier_id, v_kind, new.id::text, false, new.id); end if;
  -- News from a saved supplier: a product buyers can see for the first time.
  if old.published_at is null and new.published_at is not null and app.is_public_product(new.id) then
    perform app.notify(s.user_id, 'saved_news', new.supplier_id::text, null, new.supplier_id, new.id) from public.saved_suppliers s
      where s.supplier_id = new.supplier_id and not exists (select 1 from public.supplier_members m where m.supplier_id = s.supplier_id and m.user_id = s.user_id);
  end if;
  return null;
end $$;
create trigger notify after update on public.products for each row execute function app.notify_product();

-- ---------------------------------------------------------------- open pages of both sides
create function app.ping_conversation(c public.conversations) returns void language sql security definer set search_path = '' as $$
  select app.ping(x.person, jsonb_build_object('conversation', c.id)) from (select c.buyer_id person union select user_id from public.supplier_members where supplier_id = c.supplier_id) x $$;
create function app.ping_closed() returns trigger language plpgsql security definer set search_path = '' as $$ begin perform app.ping_conversation(new); return null; end $$;
create trigger ping after update of closed_at on public.conversations for each row when (old.closed_at is distinct from new.closed_at) execute function app.ping_closed();
create function app.ping_blocked() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform app.ping_conversation(c) from public.conversations c where c.id = coalesce(new.conversation_id, old.conversation_id); return null; end $$;
create trigger ping after insert or delete on public.conversation_blocks for each row execute function app.ping_blocked();

-- ---------------------------------------------------------------- after every message
drop trigger bump on public.messages;
drop function app.bump_conversation();
create function app.after_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.conversations; v_person uuid;
begin
  select * into c from public.conversations where id = new.conversation_id for update;
  if new.sender_side = 'supplier' and c.waiting_since is not null then
    insert into app.reply_times values (new.id, c.supplier_id, c.id, c.waiting_since, greatest(new.created_at, c.waiting_since));
  end if;
  update public.conversations set last_message_at = greatest(last_message_at, new.created_at),
    waiting_since = case when new.sender_side = 'buyer' then coalesce(waiting_since, new.created_at) end where id = c.id;
  insert into public.conversation_reads values (c.id, new.sender_id, new.created_at)
    on conflict (conversation_id, user_id) do update set last_read_at = greatest(public.conversation_reads.last_read_at, excluded.last_read_at);
  perform app.ping_conversation(c);
  for v_person in select c.buyer_id union select user_id from public.supplier_members where supplier_id = c.supplier_id loop
    if (v_person = c.buyer_id) <> (new.sender_side = 'buyer') then
      perform app.notify(v_person, case when new.request_id is not null and new.sender_side = 'supplier' then 'request_answer' else 'message' end, c.id::text, c.id, null, new.product_id, new.request_id);
    end if;
  end loop;
  return null;
end $$;
create trigger after_message after insert on public.messages for each row execute function app.after_message();

-- ---------------------------------------------------------------- the only way to write
drop policy "participants write" on public.messages;
revoke insert on public.messages from authenticated;
revoke insert (conversation_id, body, product_id, client_key) on public.messages from authenticated;
drop function public.start_conversation(uuid, text, uuid, uuid);
drop function public.conversation_parties(uuid, text);

-- p_conversation: go on with one. p_supplier: a buyer writes to a supplier. p_supplier and p_request: a matched supplier answers a request.
create function public.send_message(p_body text, p_key uuid, p_conversation uuid default null, p_supplier uuid default null, p_product uuid default null, p_request uuid default null, p_files jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_body text := coalesce(trim(p_body), ''); c public.conversations; r public.sourcing_requests; v public.messages; f jsonb;
begin
  if v_user is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 1)); -- one message at a time per person, so limits and retries cannot race
  select * into v from public.messages where sender_id = v_user and client_key = p_key;
  if v.id is not null then return jsonb_build_object('id', v.id, 'conversation', v.conversation_id, 'created', false); end if;
  if v_body = '' and jsonb_array_length(p_files) = 0 then raise exception 'empty_message' using errcode = '23514'; end if;
  if jsonb_array_length(p_files) > 5 then raise exception 'too_many_files' using errcode = 'P0001'; end if;

  if p_request is not null then
    select * into r from public.sourcing_requests where id = p_request;
    if p_conversation is not null then select supplier_id into p_supplier from public.conversations where id = p_conversation and buyer_id = r.buyer_id; end if;
    if r.id is null or p_supplier is null or not app.is_member(p_supplier) or not app.is_matched_member(r.id) or not exists (select 1 from public.sourcing_request_matches m where m.request_id = r.id and m.supplier_id = p_supplier)
      then raise exception 'not_allowed' using errcode = '42501'; end if;
    if r.status = 'closed' then raise exception 'request_closed' using errcode = 'P0001'; end if;
  end if;
  if p_conversation is not null then
    select * into c from public.conversations where id = p_conversation and app.in_conversation(id);
    if c.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  else
    select * into c from public.conversations where supplier_id = p_supplier and buyer_id = coalesce(r.buyer_id, v_user);
    if c.id is null then
      if p_supplier is null or not app.is_public_supplier(p_supplier) or exists (select 1 from public.supplier_members where supplier_id = p_supplier and user_id = coalesce(r.buyer_id, v_user)) then
        raise exception 'supplier_unavailable' using errcode = '42501';
      end if;
      if r.id is null and (select count(*) from public.conversations where buyer_id = v_user and created_at > now() - interval '1 day') >= 20 then raise exception 'too_many_conversations' using errcode = 'P0001'; end if;
      insert into public.conversations (buyer_id, supplier_id) values (coalesce(r.buyer_id, v_user), p_supplier)
        on conflict (buyer_id, supplier_id) do update set buyer_id = excluded.buyer_id returning * into c;
    end if;
  end if;
  perform 1 from public.conversations where id = c.id for update; -- both sides one after the other, so times follow the order of saving
  if app.conversation_state(c.id) <> 'open' then raise exception 'conversation_read_only' using errcode = '42501'; end if;
  if (select count(*) from public.messages where sender_id = v_user and created_at > now() - interval '5 minutes') >= 30 then raise exception 'too_fast' using errcode = 'P0001'; end if;

  insert into public.messages (conversation_id, sender_id, body, product_id, request_id, client_key, created_at) values (c.id, v_user, v_body, p_product, p_request, p_key, clock_timestamp()) returning * into v;
  -- Files were checked and stored by the server under the sender's own folder. A path from anywhere else is refused.
  for f in select * from jsonb_array_elements(p_files) loop
    if f ->> 'path' not like v_user::text || '/%' or not exists (select 1 from storage.objects where bucket_id = 'message-files' and name = f ->> 'path') then raise exception 'bad_path' using errcode = '23514'; end if;
    insert into public.message_attachments (message_id, conversation_id, storage_path, name, content_type, bytes) values (v.id, c.id, f ->> 'path', left(f ->> 'name', 200), f ->> 'type', (f ->> 'bytes')::int);
  end loop;
  return jsonb_build_object('id', v.id, 'conversation', c.id, 'created', true);
end $$;

-- ---------------------------------------------------------------- reading
create function app.supplier_name(p_supplier uuid, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', t.display_name, 'nameLocale', t.locale) from public.supplier_texts t where t.supplier_id = p_supplier and t.display_name is not null order by (t.locale = p_locale) desc, t.locale limit 1 $$;
create function app.product_name(p_product uuid, p_locale text) returns text language sql stable security definer set search_path = '' as $$
  select t.name from public.product_texts t where t.product_id = p_product and t.name is not null order by (t.locale = p_locale) desc, t.locale limit 1 $$;
-- What one side may know about the other: names. Never an email or a phone number.
create function app.other_party(c public.conversations, p_side text, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when p_side = 'buyer' then app.supplier_name(c.supplier_id, p_locale)
    else (select jsonb_build_object('name', p.display_name, 'company', p.company_name) from public.profiles p where p.id = c.buyer_id) end $$;
create function app.message_list(p_conversation uuid, p_locale text, p_before timestamptz, p_limit int) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'side', m.sender_side, 'body', m.body, 'at', m.created_at, 'key', m.client_key,
      'product', (select jsonb_build_object('id', p.id, 'name', app.product_name(p.id, p_locale), 'moq', p.moq, 'unit', app.local_name(u.names, p_locale), 'public', app.is_public_product(p.id),
        'photo', case when app.is_public_product(p.id) then (select ph.id from public.product_photos ph where ph.product_id = p.id order by ph.position, ph.uploaded_at limit 1) end)
        from public.products p join public.units u on u.code = p.moq_unit where p.id = m.product_id),
      'request', (select jsonb_build_object('id', r.id, 'product', r.product) from public.sourcing_requests r where r.id = m.request_id),
      'files', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'type', a.content_type) order by a.name), '[]') from public.message_attachments a where a.message_id = m.id)) order by m.created_at, m.id), '[]')
  from (select * from public.messages where conversation_id = p_conversation and (p_before is null or created_at < p_before) order by created_at desc, id desc limit least(greatest(p_limit, 1), 200)) m $$;
create function public.conversation_messages(p_conversation uuid, p_locale text, p_before timestamptz default null) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when app.in_conversation(p_conversation) then app.message_list(p_conversation, p_locale, p_before, 50) end $$;
create function public.conversation_view(p_conversation uuid, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select app.other_party(c, app.my_side(c.id), p_locale) || jsonb_build_object('id', c.id, 'side', app.my_side(c.id), 'supplierId', c.supplier_id, 'public', app.is_public_supplier(c.supplier_id),
    'state', app.conversation_state(c.id), 'blockedByMe', exists (select 1 from public.conversation_blocks b where b.conversation_id = c.id and b.side = app.my_side(c.id)),
    'reported', exists (select 1 from public.conversation_reports r where r.conversation_id = c.id and r.side = app.my_side(c.id) and r.closed_at is null),
    'replyMinutes', case when app.my_side(c.id) = 'buyer' then app.reply_minutes(c.supplier_id) end)
  from public.conversations c where c.id = p_conversation and app.in_conversation(c.id) $$;
create function app.unread(p_conversation uuid, p_side text, p_user uuid) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.messages m where m.conversation_id = p_conversation and m.sender_side <> p_side
    and m.created_at > coalesce((select last_read_at from public.conversation_reads r where r.conversation_id = p_conversation and r.user_id = p_user), '-infinity') $$;
create function public.my_conversations(p_side text, p_locale text, p_limit int default 25, p_offset int default 0, p_waiting boolean default false) returns jsonb language sql stable security definer set search_path = '' as $$
  with mine as (select c.* from public.conversations c where case when p_side = 'buyer' then c.buyer_id = (select auth.uid()) else c.supplier_id in (select supplier_id from public.supplier_members where user_id = (select auth.uid())) end
      and (not p_waiting or (c.waiting_since > now() - interval '30 days' and app.conversation_state(c.id) = 'open'))),
  page as (select * from mine order by last_message_at desc, id limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0))
  select jsonb_build_object('total', (select count(*) from mine), 'items', coalesce((select jsonb_agg(app.other_party(c, p_side, p_locale) || jsonb_build_object('id', c.id, 'at', c.last_message_at, 'unread', app.unread(c.id, p_side, (select auth.uid())),
      'last', (select jsonb_build_object('body', left(m.body, 160), 'mine', m.sender_side = p_side, 'files', (select count(*) from public.message_attachments a where a.message_id = m.id)) from public.messages m where m.conversation_id = c.id order by m.created_at desc, m.id desc limit 1)) order by c.last_message_at desc, c.id) from page c), '[]')) $$;
-- Conversations with something new, and unread notifications.
create function public.my_counts() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'buyer', (select count(*) from public.conversations c where c.buyer_id = (select auth.uid()) and app.unread(c.id, 'buyer', c.buyer_id) > 0),
    'supplier', (select count(*) from public.supplier_members s join public.conversations c on c.supplier_id = s.supplier_id where s.user_id = (select auth.uid()) and app.unread(c.id, 'supplier', s.user_id) > 0),
    'notifications', (select count(*) from public.notifications n where n.user_id = (select auth.uid()) and n.read_at is null)) $$;
create function public.my_conversation_with(p_supplier uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.conversations where buyer_id = (select auth.uid()) and supplier_id = p_supplier $$;
create function public.mark_conversation_read(p_conversation uuid, p_until timestamptz) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.in_conversation(p_conversation) then return; end if;
  insert into public.conversation_reads values (p_conversation, (select auth.uid()), least(p_until, clock_timestamp()))
    on conflict (conversation_id, user_id) do update set last_read_at = greatest(public.conversation_reads.last_read_at, excluded.last_read_at);
  if app.unread(p_conversation, app.my_side(p_conversation), (select auth.uid())) = 0 then
    update public.notifications set read_at = now() where user_id = (select auth.uid()) and conversation_id = p_conversation and read_at is null and kind in ('message', 'request_answer');
  end if;
end $$;

-- ---------------------------------------------------------------- block and report
create function public.set_block(p_conversation uuid, p_blocked boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v_side text := app.my_side(p_conversation);
begin
  if v_side is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_blocked then insert into public.conversation_blocks (conversation_id, side, blocked_by) values (p_conversation, v_side, (select auth.uid())) on conflict do nothing;
  else delete from public.conversation_blocks where conversation_id = p_conversation and side = v_side; end if;
end $$;
create function public.report_conversation(p_conversation uuid, p_reason text, p_details text) returns void language plpgsql security definer set search_path = '' as $$
declare v_side text := app.my_side(p_conversation);
begin
  if v_side is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into public.conversation_reports (conversation_id, reporter_id, side, reason, details) values (p_conversation, (select auth.uid()), v_side, p_reason, nullif(trim(p_details), ''))
    on conflict (conversation_id, side) where closed_at is null do nothing;
  if not found then raise exception 'already_reported' using errcode = 'P0001'; end if;
end $$;
-- Who and why. No message text: that needs read_reported_conversation(), which is logged.
create function public.admin_reports(p_locale text, p_open boolean default true, p_limit int default 25, p_offset int default 0, p_report uuid default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_admin();
  return (with rows as (select r.*, c.supplier_id, c.buyer_id, c.closed_at as conversation_closed_at from public.conversation_reports r join public.conversations c on c.id = r.conversation_id
      where case when p_report is not null then r.id = p_report else (r.closed_at is null) = p_open end)
    select jsonb_build_object('total', (select count(*) from rows), 'items', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'side', x.side, 'reason', x.reason, 'details', x.details, 'at', x.created_at, 'closedAt', x.closed_at, 'note', x.note,
      'conversationId', x.conversation_id, 'conversationClosed', x.conversation_closed_at is not null, 'supplierId', x.supplier_id, 'supplier', app.supplier_name(x.supplier_id, p_locale) ->> 'name',
      'buyer', (select coalesce(p.display_name, p.company_name) from public.profiles p where p.id = x.buyer_id)) order by x.created_at desc) from (select * from rows order by created_at desc limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)) x), '[]')));
end $$;
create function public.read_reported_conversation(p_report uuid, p_locale text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v public.conversation_reports;
begin
  perform app.require_admin();
  select * into v from public.conversation_reports where id = p_report and closed_at is null;
  if v.id is null then raise exception 'not_reported' using errcode = 'P0001'; end if;
  perform app.log_admin('conversation_read', 'conversation', v.conversation_id, jsonb_build_object('report', v.id));
  return app.message_list(v.conversation_id, p_locale, null, 200);
end $$;
-- Files of a reported conversation: only while the report is open, and only for the admin whose reading is in the log.
create function app.admin_is_reading(p_conversation uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select app.is_admin() and exists (select 1 from public.conversation_reports where conversation_id = p_conversation and closed_at is null)
    and exists (select 1 from public.admin_log l where l.admin_id = (select auth.uid()) and l.action = 'conversation_read' and l.target_id = p_conversation::text and l.created_at > now() - interval '1 day') $$;
create function public.close_report(p_report uuid, p_close_conversation boolean, p_note text) returns void language plpgsql security definer set search_path = '' as $$
declare v public.conversation_reports;
begin
  perform app.require_admin();
  update public.conversation_reports set closed_at = now(), closed_by = (select auth.uid()), note = nullif(trim(p_note), '') where id = p_report and closed_at is null returning * into v;
  if v.id is null then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  if p_close_conversation then update public.conversations set closed_at = coalesce(closed_at, now()) where id = v.conversation_id; end if;
  perform app.log_admin(case when p_close_conversation then 'conversation_closed' else 'report_closed' end, 'conversation', v.conversation_id, jsonb_build_object('report', v.id));
  perform app.notify(v.reporter_id, 'report_reviewed', v.id::text, v.conversation_id);
end $$;
create function public.reopen_conversation(p_report uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform app.require_admin();
  update public.conversations set closed_at = null where id = (select conversation_id from public.conversation_reports where id = p_report) and closed_at is not null returning id into v;
  if v is null then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin('conversation_reopened', 'conversation', v);
end $$;

-- ---------------------------------------------------------------- sourcing requests
create table public.request_files (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.sourcing_requests on delete cascade,
  storage_path text not null unique check (storage_path like request_id::text || '/%'),
  name text not null check (char_length(name) between 1 and 200),
  content_type text not null check (content_type in ('image/webp', 'application/pdf')),
  uploaded_at timestamptz not null default now()
);
create index on public.request_files (request_id);
create function app.limit_requests() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.buyer_id::text, 2));
  if (select count(*) from public.sourcing_requests where buyer_id = new.buyer_id and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many_requests' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger limit_requests before insert on public.sourcing_requests for each row execute function app.limit_requests();
create function public.add_request_file(p_request uuid, p_path text, p_name text, p_type text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform 1 from public.sourcing_requests where id = p_request and buyer_id = (select auth.uid()) and status <> 'closed' for update;
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from public.request_files where request_id = p_request) >= 5 then raise exception 'too_many_files' using errcode = 'P0001'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'request-files' and name = p_path) then raise exception 'bad_path' using errcode = '23514'; end if;
  insert into public.request_files (request_id, storage_path, name, content_type) values (p_request, p_path, left(p_name, 200), p_type) returning id into v;
  return v;
end $$;
-- Returns the file to remove from storage.
create function public.remove_request_file(p_file uuid) returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  delete from public.request_files f where f.id = p_file and app.is_request_buyer(f.request_id) returning storage_path into v;
  if v is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  return v;
end $$;
create function public.close_request(p_request uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_request_buyer(p_request) and not app.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.sourcing_requests set status = 'closed' where id = p_request and status <> 'closed';
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  if not app.is_request_buyer(p_request) then perform app.log_admin('request_closed', 'sourcing_request', p_request); end if;
end $$;
create or replace function public.match_sourcing_request(p_request uuid, p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r public.sourcing_requests;
begin
  perform app.require_admin();
  select * into r from public.sourcing_requests where id = p_request for update;
  if r.id is null or r.status = 'closed' then raise exception 'request_closed' using errcode = 'P0001'; end if;
  -- Not to a hidden supplier, the buyer's own company, or a pair that blocked each other.
  if not app.is_public_supplier(p_supplier) or exists (select 1 from public.supplier_members where supplier_id = p_supplier and user_id = r.buyer_id)
    or exists (select 1 from public.conversations c where c.buyer_id = r.buyer_id and c.supplier_id = p_supplier and app.conversation_state(c.id) <> 'open') then raise exception 'supplier_unavailable' using errcode = 'P0001'; end if;
  insert into public.sourcing_request_matches (request_id, supplier_id, matched_by) values (p_request, p_supplier, (select auth.uid())) on conflict do nothing;
  if not found then return; end if;
  update public.sourcing_requests set status = 'matched' where id = p_request;
  perform app.log_admin('request_matched', 'sourcing_request', p_request, jsonb_build_object('supplier', p_supplier));
  perform app.notify_supplier(p_supplier, 'request_match', p_request::text, false, null, p_request);
end $$;
create function public.unmatch_sourcing_request(p_request uuid, p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  delete from public.sourcing_request_matches where request_id = p_request and supplier_id = p_supplier;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  delete from public.notifications where request_id = p_request and supplier_id = p_supplier and kind = 'request_match';
  update public.sourcing_requests set status = 'open' where id = p_request and status = 'matched' and not exists (select 1 from public.sourcing_request_matches where request_id = p_request);
  perform app.log_admin('request_unmatched', 'sourcing_request', p_request, jsonb_build_object('supplier', p_supplier));
end $$;

-- What a visitor wrote before signing in. Only the server reads it, with the random id from the visitor's own cookie.
create table public.visitor_drafts (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('message', 'request')),
  data jsonb not null check (pg_column_size(data) < 40000),
  created_at timestamptz not null default now()
);
create index on public.visitor_drafts (created_at);

-- ---------------------------------------------------------------- notifications: reading and sending
create function app.notification_view(n public.notifications, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', n.id, 'kind', n.kind, 'at', n.created_at, 'read', n.read_at is not null, 'times', n.times, 'conversationId', n.conversation_id, 'supplierId', n.supplier_id, 'productId', n.product_id, 'requestId', n.request_id,
    'side', case when c.id is not null then case when c.buyer_id = n.user_id then 'buyer' else 'supplier' end end,
    'name', coalesce(app.other_party(c, case when c.buyer_id = n.user_id then 'buyer' else 'supplier' end, p_locale) ->> 'name', app.supplier_name(n.supplier_id, p_locale) ->> 'name'),
    'product', app.product_name(n.product_id, p_locale), 'request', (select r.product from public.sourcing_requests r where r.id = n.request_id))
  from (select 1) one left join public.conversations c on c.id = n.conversation_id $$;
create function public.my_notifications(p_locale text, p_limit int default 25, p_offset int default 0) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('total', (select count(*) from public.notifications where user_id = (select auth.uid())),
    'items', coalesce((select jsonb_agg(app.notification_view(n, p_locale) order by n.created_at desc, n.id) from (select * from public.notifications where user_id = (select auth.uid()) order by created_at desc, id limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)) n), '[]')) $$;
create function public.mark_notifications_read(p_id uuid default null) returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = (select auth.uid()) and read_at is null and (p_id is null or id = p_id) $$;
create function public.set_notification_preference(p_topic text, p_channel text, p_enabled boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  insert into public.notification_preferences values ((select auth.uid()), p_topic, p_channel, p_enabled) on conflict (user_id, topic, channel) do update set enabled = excluded.enabled;
end $$;
-- For the sender of one channel. Several can run at once: a taken row is out of reach for five minutes, then tried again.
create function public.claim_deliveries(p_channel text, p_limit int default 20) returns table (id uuid, address text, locale text, notification jsonb) language plpgsql security definer set search_path = '' as $$
begin
  update public.notification_deliveries d set status = 'skipped', finished_at = now() from public.notifications n
    where n.id = d.notification_id and d.channel = p_channel and d.status = 'pending' and d.next_attempt_at <= now() and n.read_at is not null;
  return query
  with taken as (select d.id from public.notification_deliveries d where d.channel = p_channel and d.status = 'pending' and d.next_attempt_at <= now() order by d.next_attempt_at limit p_limit for update skip locked),
  held as (update public.notification_deliveries d set attempts = d.attempts + 1, next_attempt_at = now() + interval '5 minutes' from taken where d.id = taken.id returning d.id, d.notification_id)
  select h.id, u.email::text, p.locale, app.notification_view(n, p.locale) from held h join public.notifications n on n.id = h.notification_id join public.profiles p on p.id = n.user_id join auth.users u on u.id = n.user_id;
end $$;
create function public.finish_delivery(p_id uuid, p_error text default null) returns void language sql security definer set search_path = '' as $$
  update public.notification_deliveries set error = left(p_error, 500), status = case when p_error is null then 'sent' when attempts >= 5 then 'failed' else 'pending' end,
    finished_at = case when p_error is null or attempts >= 5 then now() end, next_attempt_at = now() + attempts * attempts * interval '1 minute' where id = p_id and status = 'pending' $$;

-- ---------------------------------------------------------------- numbers from real messages only
-- Demo suppliers are left out: these numbers are for decisions.
create function public.admin_message_numbers(p_days int default 30) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_admin();
  return (with real as (select c.* from public.conversations c join public.suppliers s on s.id = c.supplier_id where not s.is_demo),
    recent as (select c.id, (select m.sender_side from public.messages m where m.conversation_id = c.id order by m.created_at, m.id limit 1) as opened_by from real c where c.created_at > now() - make_interval(days => p_days)),
    asked as (select id, exists (select 1 from public.messages m where m.conversation_id = recent.id and m.sender_side = 'supplier') as answered from recent where opened_by = 'buyer')
    select jsonb_build_object('messages', (select count(*) from public.messages m join real on real.id = m.conversation_id where m.created_at > now() - make_interval(days => p_days)), 'conversations', (select count(*) from asked), 'answered', (select count(*) from asked where answered),
      'replyMinutes', (select ceil(percentile_cont(0.5) within group (order by extract(epoch from answered_at - asked_at)) / 60)::int from app.reply_times r join real on real.id = r.conversation_id where r.answered_at > now() - make_interval(days => p_days))));
end $$;
create function public.my_reply_time(p_supplier uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when app.is_member(p_supplier) then jsonb_build_object('minutes', app.reply_minutes(p_supplier),
    'answered', (select count(distinct conversation_id) from app.reply_times where supplier_id = p_supplier and answered_at > now() - interval '90 days')) end $$;

-- ---------------------------------------------------------------- the same as before, now with the reply time
create or replace function app.supplier_card(p_supplier uuid, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'name', n.display_name, 'nameLocale', n.locale, 'track', s.track, 'demo', s.is_demo,
    'city', app.local_name(c.names, p_locale), 'country', app.local_name(co.names, p_locale),
    'categories', (select coalesce(jsonb_agg(app.local_name(k.names, p_locale) order by k.sort_order), '[]') from public.supplier_categories sc join public.categories k on k.id = sc.category_id where sc.supplier_id = s.id),
    'photo', (select ph.id from public.supplier_photos ph where ph.supplier_id = s.id and ph.on_profile order by ph.uploaded_at limit 1), 'products', m.products,
    'moqMin', case when m.units = 1 then m.moq_min end, 'moqMax', case when m.units = 1 then m.moq_max end, 'unit', case when m.units = 1 then app.local_name(u.names, p_locale) end,
    'leadMin', m.lead_min, 'leadMax', m.lead_max, 'replyMinutes', app.reply_minutes(s.id))
  from public.suppliers s left join public.cities c on c.id = s.city_id left join public.countries co on co.code = s.country_code
  left join lateral (select t.display_name, t.locale from public.supplier_texts t where t.supplier_id = s.id and t.display_name is not null order by (t.locale = p_locale) desc, t.locale limit 1) n on true
  cross join lateral (select count(*)::int as products, count(distinct moq_unit) as units, min(moq_unit) as unit, min(moq) as moq_min, max(moq) as moq_max,
    min(lead_time_min_days) as lead_min, max(lead_time_max_days) as lead_max from public.products p where p.supplier_id = s.id and p.status <> 'draft' and p.hidden_at is null) m
  left join public.units u on u.code = m.unit where s.id = p_supplier $$;
create or replace function public.search_products(p_locale text, p_query text default null, p_category text default null, p_moq_from int default null, p_moq_to int default null,
  p_made text[] default null, p_lead int default null, p_currency text default null, p_price_from numeric default null, p_price_to numeric default null, p_cities text[] default null,
  p_sort text default 'best', p_limit int default 24, p_offset int default 0, p_supplier uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with sup as materialized (select s.id, s.track, c.slug as city, case when p_sort = 'reply' then app.reply_minutes(s.id) end as reply from public.suppliers s left join public.cities c on c.id = s.city_id
    where (p_supplier is null or s.id = p_supplier) and app.is_public_supplier(s.id)),
  hit as materialized (select * from app.matches(p_query, true) where coalesce(trim(p_query), '') <> ''),
  base as materialized (select p.id, p.moq, p.status, p.lead_time_max_days as lead, p.published_at, coalesce(h.score, 0) as score, s.track, s.city, s.reply, k.slug as category,
      p_category is null or p.category_id in (select app.category_tree(p_category)) as f_category,
      (p_moq_from is null or p.moq >= p_moq_from) and (p_moq_to is null or p.moq <= p_moq_to) as f_moq,
      p_made is null or s.track = any (p_made) as f_made,
      p_lead is null or coalesce(p.lead_time_max_days <= p_lead, false) as f_lead,
      (p_price_from is null and p_price_to is null) or coalesce(p.currency_code = p_currency and p.price_min <= coalesce(p_price_to, p.price_min)
        and coalesce(p.price_max, p.price_min) >= coalesce(p_price_from, 0), false) as f_price,
      p_cities is null or coalesce(s.city = any (p_cities), false) as f_city
    from public.products p join sup s on s.id = p.supplier_id join public.categories k on k.id = p.category_id left join hit h on h.id = p.id
    where p.status <> 'draft' and p.hidden_at is null and (coalesce(trim(p_query), '') = '' or h.id is not null)),
  shown as (select *, row_number() over (order by status = 'not_taking_orders', case when p_sort = 'moq' then moq end, case when p_sort = 'lead' then lead end nulls last, reply nulls last, score desc, published_at desc, id) as n
    from base where f_category and f_moq and f_made and f_lead and f_price and f_city)
  select jsonb_build_object(
    'total', (select count(*) from shown), 'similar', coalesce((select bool_or(typo) from hit), false),
    'items', (select coalesce(jsonb_agg(app.product_card(x.id, p_locale) order by x.n), '[]') from shown x where x.n > greatest(p_offset, 0) and x.n <= greatest(p_offset, 0) + least(greatest(p_limit, 1), 48)),
    'category', (select coalesce(jsonb_object_agg(g, c), '{}') from (select k.slug as g, count(*) as c from base join app.category_pairs() k on k.under_slug = base.category where f_moq and f_made and f_lead and f_price and f_city group by 1) x),
    'made', (select coalesce(jsonb_object_agg(g, c), '{}') from (select track as g, count(*) as c from base where track is not null and f_category and f_moq and f_lead and f_price and f_city group by 1) x),
    'city', (select coalesce(jsonb_object_agg(g, c), '{}') from (select city as g, count(*) as c from base where city is not null and f_category and f_moq and f_made and f_lead and f_price group by 1) x),
    'lead', (select jsonb_object_agg(d, (select count(*) from base where f_category and f_moq and f_made and f_price and f_city and lead <= d)) from unnest(array[7, 14, 30, 60]) d),
    -- How many there would be with one filter taken away.
    'without', (select jsonb_build_object('category', count(*) filter (where f_moq and f_made and f_lead and f_price and f_city), 'moq', count(*) filter (where f_category and f_made and f_lead and f_price and f_city),
      'made', count(*) filter (where f_category and f_moq and f_lead and f_price and f_city), 'lead', count(*) filter (where f_category and f_moq and f_made and f_price and f_city),
      'price', count(*) filter (where f_category and f_moq and f_made and f_lead and f_city), 'city', count(*) filter (where f_category and f_moq and f_made and f_lead and f_price)) from base)) $$;

-- ---------------------------------------------------------------- access
alter table public.message_attachments enable row level security;
alter table public.conversation_reads enable row level security;
alter table public.conversation_blocks enable row level security;
alter table public.conversation_reports enable row level security;
alter table public.request_files enable row level security;
alter table public.visitor_drafts enable row level security;
alter table public.notification_channels enable row level security;
alter table public.notification_kinds enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_deliveries enable row level security;
alter table public.notification_preferences enable row level security;
revoke all on public.message_attachments, public.conversation_reads, public.conversation_blocks, public.conversation_reports, public.request_files, public.visitor_drafts,
  public.notification_channels, public.notification_kinds, public.notifications, public.notification_deliveries, public.notification_preferences from anon, authenticated;
revoke all on app.reply_times from public, anon, authenticated;
revoke execute on all functions in schema app from public;

grant select on public.message_attachments, public.conversation_reads, public.conversation_blocks, public.conversation_reports, public.request_files, public.notifications, public.notification_preferences to authenticated;
create policy "participants, or an admin reading a report" on public.message_attachments for select to authenticated using (app.in_conversation(conversation_id) or app.admin_is_reading(conversation_id));
create policy "own" on public.conversation_reads for select to authenticated using (user_id = (select auth.uid()));
-- The blocked side is only told that nobody can write.
create policy "own side" on public.conversation_blocks for select to authenticated using (side = app.my_side(conversation_id));
create policy "own report or admin" on public.conversation_reports for select to authenticated using (reporter_id = (select auth.uid()) or (select app.is_admin()));
create policy "with request" on public.request_files for select to authenticated using (app.is_request_buyer(request_id) or app.is_matched_member(request_id) or (select app.is_admin()));
create policy "own" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "own" on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
grant execute on function app.my_side(uuid), app.admin_is_reading(uuid) to authenticated;

revoke execute on function public.send_message(text, uuid, uuid, uuid, uuid, uuid, jsonb), public.conversation_messages(uuid, text, timestamptz), public.conversation_view(uuid, text), public.my_conversations(text, text, int, int, boolean), public.my_counts(),
  public.my_conversation_with(uuid), public.mark_conversation_read(uuid, timestamptz), public.set_block(uuid, boolean), public.report_conversation(uuid, text, text), public.admin_reports(text, boolean, int, int, uuid),
  public.read_reported_conversation(uuid, text), public.close_report(uuid, boolean, text), public.reopen_conversation(uuid), public.add_request_file(uuid, text, text, text), public.remove_request_file(uuid), public.close_request(uuid),
  public.unmatch_sourcing_request(uuid, uuid), public.my_notifications(text, int, int), public.mark_notifications_read(uuid), public.set_notification_preference(text, text, boolean), public.claim_deliveries(text, int), public.finish_delivery(uuid, text),
  public.admin_message_numbers(int), public.my_reply_time(uuid) from public, anon, authenticated;
grant execute on function public.send_message(text, uuid, uuid, uuid, uuid, uuid, jsonb), public.conversation_messages(uuid, text, timestamptz), public.conversation_view(uuid, text), public.my_conversations(text, text, int, int, boolean), public.my_counts(),
  public.my_conversation_with(uuid), public.mark_conversation_read(uuid, timestamptz), public.set_block(uuid, boolean), public.report_conversation(uuid, text, text), public.admin_reports(text, boolean, int, int, uuid),
  public.read_reported_conversation(uuid, text), public.close_report(uuid, boolean, text), public.reopen_conversation(uuid), public.add_request_file(uuid, text, text, text), public.remove_request_file(uuid), public.close_request(uuid),
  public.unmatch_sourcing_request(uuid, uuid), public.my_notifications(text, int, int), public.mark_notifications_read(uuid), public.set_notification_preference(text, text, boolean), public.admin_message_numbers(int), public.my_reply_time(uuid) to authenticated;
grant execute on function public.claim_deliveries(text, int), public.finish_delivery(uuid, text) to service_role;
grant select, insert, delete on public.visitor_drafts to service_role;

-- A person listens only to their own channel.
create policy "own channel" on realtime.messages for select to authenticated using (extension = 'broadcast' and (select realtime.topic()) = 'user:' || (select auth.uid())::text);

-- Private. Nobody can write to them from outside: the server checks each file and stores it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('message-files', 'message-files', false, 10485760, array['image/webp', 'application/pdf']), ('request-files', 'request-files', false, 10485760, array['image/webp', 'application/pdf']);
