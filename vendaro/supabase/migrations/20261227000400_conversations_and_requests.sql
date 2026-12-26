-- Conversations and sourcing requests. Screens, limits, blocks and reports arrive in Phase D.

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  -- restrict: removing an account must anonymise it, never erase the other side's history.
  buyer_id uuid not null references public.profiles on delete restrict,
  supplier_id uuid not null references public.suppliers on delete restrict,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (buyer_id, supplier_id)
);
create index on public.conversations (supplier_id, last_message_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations on delete restrict,
  sender_id uuid not null default auth.uid() references public.profiles on delete restrict,
  sender_side text not null check (sender_side in ('buyer', 'supplier')),
  body text not null check (char_length(trim(body)) between 1 and 4000),
  product_id uuid references public.products on delete set null,
  client_key uuid not null default gen_random_uuid(), -- a retry with the same key cannot send twice
  created_at timestamptz not null default now(),
  unique (conversation_id, sender_id, client_key)
);
create index on public.messages (conversation_id, created_at);

create function app.in_conversation(p_conversation uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations c where c.id = p_conversation
    and (c.buyer_id = (select auth.uid()) or app.is_member(c.supplier_id))) $$;
-- Expired: both sides may keep writing. Suspended: nobody may.
create function app.can_write(p_conversation uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select app.in_conversation(p_conversation) and exists (select 1 from public.conversations c
    where c.id = p_conversation and app.supplier_access(c.supplier_id) in ('public', 'expired')) $$;

create function app.prepare_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.conversations;
begin
  select * into c from public.conversations where id = new.conversation_id;
  new.sender_side := case when c.buyer_id = new.sender_id then 'buyer' else 'supplier' end;
  if new.product_id is not null and not exists (select 1 from public.products where id = new.product_id and supplier_id = c.supplier_id) then
    raise exception 'wrong_product' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger prepare before insert on public.messages for each row execute function app.prepare_message();
create function app.bump_conversation() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.conversations set last_message_at = new.created_at where id = new.conversation_id; return null; end $$;
create trigger bump after insert on public.messages for each row execute function app.bump_conversation();

-- The only way to open a conversation. It never exists without a first message.
create function public.start_conversation(p_supplier uuid, p_body text, p_product uuid default null, p_client_key uuid default gen_random_uuid())
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_id uuid;
begin
  if v_user is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  select id into v_id from public.conversations where buyer_id = v_user and supplier_id = p_supplier;
  if v_id is null then
    if not app.is_public_supplier(p_supplier) or app.is_member(p_supplier) then
      raise exception 'supplier_unavailable' using errcode = '42501';
    end if;
    insert into public.conversations (buyer_id, supplier_id) values (v_user, p_supplier)
      on conflict (buyer_id, supplier_id) do update set buyer_id = excluded.buyer_id returning id into v_id;
  elsif not app.can_write(v_id) then
    raise exception 'conversation_read_only' using errcode = '42501';
  end if;
  insert into public.messages (conversation_id, sender_id, body, product_id, client_key)
    values (v_id, v_user, p_body, p_product, p_client_key) on conflict (conversation_id, sender_id, client_key) do nothing;
  return v_id;
end $$;

-- What each side may know about the other: names. Never an email or a phone number.
create function public.conversation_parties(p_conversation uuid, p_locale text)
returns table (buyer_name text, buyer_company text, supplier_name text, supplier_access text)
language sql stable security definer set search_path = '' as $$
  select p.display_name, p.company_name,
    (select t.display_name from public.supplier_texts t where t.supplier_id = c.supplier_id and t.display_name is not null
      order by (t.locale = p_locale) desc, t.locale limit 1),
    app.supplier_access(c.supplier_id)
  from public.conversations c join public.profiles p on p.id = c.buyer_id
  where c.id = p_conversation and app.in_conversation(c.id) $$;

-- ---------------------------------------------------------------- sourcing requests, private by default
create table public.sourcing_requests (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null default auth.uid() references public.profiles on delete cascade,
  category_id uuid references public.categories,
  product text not null check (char_length(trim(product)) between 1 and 200),
  details text check (char_length(details) <= 4000),
  quantity int check (quantity > 0),
  unit text not null default 'piece',
  budget numeric(14, 2) check (budget > 0),
  currency_code text references public.currencies,
  needed_by date,
  status text not null default 'open' check (status in ('open', 'matched', 'closed')),
  created_at timestamptz not null default now(),
  check (budget is null or currency_code is not null)
);
create index on public.sourcing_requests (buyer_id);
create table public.sourcing_request_matches (
  request_id uuid not null references public.sourcing_requests on delete cascade,
  supplier_id uuid not null references public.suppliers on delete cascade,
  matched_by uuid references auth.users on delete set null,
  matched_at timestamptz not null default now(),
  primary key (request_id, supplier_id)
);
create index on public.sourcing_request_matches (supplier_id);

create function app.is_request_buyer(p_request uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sourcing_requests where id = p_request and buyer_id = (select auth.uid())) $$;
create function app.is_matched_member(p_request uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sourcing_request_matches m where m.request_id = p_request
    and app.is_member(m.supplier_id) and app.supplier_access(m.supplier_id) <> 'suspended') $$;

create function public.match_sourcing_request(p_request uuid, p_supplier uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not app.is_public_supplier(p_supplier) then raise exception 'supplier_unavailable' using errcode = 'P0001'; end if;
  insert into public.sourcing_request_matches (request_id, supplier_id, matched_by) values (p_request, p_supplier, (select auth.uid())) on conflict do nothing;
  update public.sourcing_requests set status = 'matched' where id = p_request and status = 'open';
  insert into public.admin_log (admin_id, action, target_type, target_id, details)
    values ((select auth.uid()), 'request_matched', 'sourcing_request', p_request::text, jsonb_build_object('supplier', p_supplier));
end $$;

-- ---------------------------------------------------------------- access
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.sourcing_requests enable row level security;
alter table public.sourcing_request_matches enable row level security;
revoke all on public.conversations, public.messages, public.sourcing_requests, public.sourcing_request_matches from anon, authenticated;
revoke execute on all functions in schema app from public;

-- Admins have no policy here on purpose. Reading a conversation needs a report and is logged (Phase D).
grant select on public.conversations, public.messages to authenticated;
create policy "participants" on public.conversations for select to authenticated using (buyer_id = (select auth.uid()) or app.is_member(supplier_id));
create policy "participants" on public.messages for select to authenticated using (app.in_conversation(conversation_id));
grant insert (conversation_id, body, product_id, client_key) on public.messages to authenticated;
create policy "participants write" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and app.can_write(conversation_id));

grant select on public.sourcing_requests, public.sourcing_request_matches to authenticated;
grant insert (category_id, product, details, quantity, unit, budget, currency_code, needed_by) on public.sourcing_requests to authenticated;
create policy "buyer, matched or admin" on public.sourcing_requests for select to authenticated using (
  buyer_id = (select auth.uid()) or app.is_matched_member(id) or (select app.is_admin()));
create policy "buyer creates" on public.sourcing_requests for insert to authenticated with check (buyer_id = (select auth.uid()));
-- A supplier sees its own match, never who else was matched.
create policy "buyer, own match or admin" on public.sourcing_request_matches for select to authenticated using (
  app.is_member(supplier_id) or app.is_request_buyer(request_id) or (select app.is_admin()));

grant execute on function app.in_conversation(uuid), app.can_write(uuid), app.is_request_buyer(uuid), app.is_matched_member(uuid) to authenticated;
grant execute on function public.start_conversation(uuid, text, uuid, uuid), public.conversation_parties(uuid, text),
  public.match_sourcing_request(uuid, uuid) to authenticated;
