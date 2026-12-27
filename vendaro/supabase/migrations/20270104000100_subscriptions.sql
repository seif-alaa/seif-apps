-- Phase E: one monthly plan. Price, free period and grace are settings. Payment never touches approval or the badge.
-- No table here has a place for card details, and references that look like a card number are refused.

-- ---------------------------------------------------------------- settings: one row
create table public.plan_settings (
  id boolean primary key default true check (id),
  price numeric(12, 2) check (price > 0),
  currency_code text not null default 'EGP' references public.currencies,
  free_days int not null default 0 check (free_days between 0 and 730),
  grace_days int not null default 7 check (grace_days between 0 and 60),
  -- How to pay outside the site, per language. Empty: that way is not offered.
  instructions jsonb not null default '{}' check (jsonb_typeof(instructions) = 'object' and length(instructions::text) <= 9000),
  is_example boolean not null default false, -- set by the demo data, cleared when an admin saves
  updated_at timestamptz not null default now()
);
insert into public.plan_settings default values;
create trigger touch before update on public.plan_settings for each row execute function app.touch_updated_at();

alter table public.supplier_subscriptions
  add column provider text check (provider ~ '^[a-z_]+$'), -- empty: paid outside the site, never renews by itself
  add column provider_ref text,
  add column price numeric(12, 2), -- what was agreed. A new price in the settings does not change a running subscription
  add column currency_code text references public.currencies,
  add column last_event_at timestamptz,
  add column reminded_for timestamptz,
  add constraint provider_together check ((provider is null) = (provider_ref is null));
create unique index one_subscription_per_ref on public.supplier_subscriptions (provider, provider_ref) where provider is not null;

create table public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers on delete cascade,
  provider text check (provider ~ '^[a-z_]+$'), -- empty: outside the site
  amount numeric(12, 2) not null check (amount > 0),
  currency_code text not null references public.currencies,
  months int not null default 1 check (months between 1 and 24),
  -- started: at the payment page. claimed: the supplier says it is paid, an admin checks. The rest is final.
  status text not null check (status in ('started', 'claimed', 'paid', 'failed', 'refused')),
  reference text check (char_length(reference) <= 120),
  note text check (char_length(note) <= 1000),
  covers_until timestamptz,
  created_by uuid references auth.users on delete set null,
  decided_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index on public.subscription_payments (supplier_id, created_at desc);
create unique index one_open_claim on public.subscription_payments (supplier_id) where status = 'claimed';
-- Every message of a provider, once. Only its id: the message itself is never kept.
create table app.payment_events (provider text, event_id text, primary key (provider, event_id), received_at timestamptz not null default now());

-- ---------------------------------------------------------------- the state of a plan
-- The only definition. Dates decide on every read, so a stopped job never keeps a plan alive.
-- Online plans get one day after the renewal date for the provider's message to arrive.
create function app.plan_status(sub public.supplier_subscriptions) returns text language sql stable set search_path = '' as $$
  select case
    when sub.supplier_id is null then 'none'
    when sub.status in ('trial', 'active', 'cancelled') and sub.current_period_end > now() then sub.status
    when sub.status = 'active' and sub.provider is not null and sub.current_period_end + interval '1 day' > now() then 'active'
    when sub.status = 'payment_failed' and sub.grace_ends_at > now() then 'payment_failed'
    else 'expired' end $$;
create or replace function app.supplier_access(p_supplier uuid) returns text language sql stable security definer set search_path = '' as $$
  select case
    when st.suspended_at is not null then 'suspended'
    when st.approved_at is null or v.interview_passed_on is null or v.quality_passed_on is null then 'not_approved'
    when app.plan_status(sub) in ('none', 'expired') then 'expired'
    else 'public' end
  from public.suppliers s
  left join public.supplier_state st on st.supplier_id = s.id
  left join public.supplier_verifications v on v.supplier_id = s.id
  left join public.supplier_subscriptions sub on sub.supplier_id = s.id
  where s.id = p_supplier $$;

create function app.looks_like_card(p text) returns boolean language plpgsql immutable set search_path = '' as $$
declare d text; n int; total int; x int; i int;
begin
  for d in select m[1] from regexp_matches(regexp_replace(translate(coalesce(p, ''), '٠١٢٣٤٥٦٧٨٩', '0123456789'), '[ .-]', '', 'g'), '(\d+)', 'g') m loop
    n := length(d); total := 0;
    if n between 13 and 19 and d ~ '^[3-6]' then
      for i in 1..n loop
        x := substr(d, n - i + 1, 1)::int;
        if i % 2 = 0 then x := x * 2; if x > 9 then x := x - 9; end if; end if;
        total := total + x;
      end loop;
      if total % 10 = 0 then return true; end if;
    end if;
  end loop;
  return false;
end $$;
alter table public.subscription_payments add constraint no_card_numbers check (not app.looks_like_card(reference) and not app.looks_like_card(note));

insert into public.notification_kinds values ('plan_ending', 'account', '0'), ('plan_ended', 'account', '0'), ('payment_received', 'account', '0'), ('payment_failed', 'account', '0'), ('payment_refused', 'account', '0');

-- Online subscriptions the provider must stop charging: whatever ended or replaced them. Kept until the provider confirms.
create table app.provider_stops (provider text, provider_ref text, primary key (provider, provider_ref), created_at timestamptz not null default now());
create function app.stop_at_provider() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.provider is not null and old.status not in ('cancelled', 'expired') and (new.status = 'expired' or new.provider_ref is distinct from old.provider_ref) then
    insert into app.provider_stops (provider, provider_ref) values (old.provider, old.provider_ref) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger stop_at_provider after update on public.supplier_subscriptions for each row execute function app.stop_at_provider();

-- An open plan page follows by itself.
create function app.ping_plan() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform app.ping(user_id, '{"notification": true}') from public.supplier_members where supplier_id = new.supplier_id and role = 'owner'; return null; end $$;
create trigger ping after insert or update on public.supplier_subscriptions for each row execute function app.ping_plan();
create trigger ping after update on public.subscription_payments for each row execute function app.ping_plan();

-- The subscription, locked, for a company that may have one.
create function app.lock_plan(p_supplier uuid) returns public.supplier_subscriptions language plpgsql security definer set search_path = '' as $$
declare sub public.supplier_subscriptions;
begin
  perform 1 from public.supplier_state where supplier_id = p_supplier and approved_at is not null for update;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  select * into sub from public.supplier_subscriptions where supplier_id = p_supplier for update;
  return sub;
end $$;
-- Adds paid months after whatever is still running, so paying early loses nothing.
create function app.add_paid_months(p_payment uuid, p_until timestamptz default null) returns void language plpgsql security definer set search_path = '' as $$
declare p public.subscription_payments; sub public.supplier_subscriptions; v_from timestamptz; v_until timestamptz;
begin
  select * into p from public.subscription_payments where id = p_payment;
  sub := app.lock_plan(p.supplier_id);
  v_from := case when app.plan_status(sub) in ('trial', 'active', 'cancelled') then greatest(sub.current_period_end, now()) else now() end;
  v_until := coalesce(p_until, v_from + make_interval(months => p.months));
  insert into public.supplier_subscriptions (supplier_id, status, current_period_end) values (p.supplier_id, 'active', v_until)
    on conflict (supplier_id) do update set status = 'active', current_period_end = excluded.current_period_end, grace_ends_at = null;
  update public.subscription_payments set status = 'paid', covers_until = v_until, decided_at = now() where id = p_payment;
end $$;

-- ---------------------------------------------------------------- supplier: paid outside the site
create function public.claim_offline_payment(p_supplier uuid, p_reference text) returns uuid language plpgsql security definer set search_path = '' as $$
declare s public.plan_settings; sub public.supplier_subscriptions; v uuid;
begin
  if not app.is_owner(p_supplier) then raise exception 'not_allowed' using errcode = '42501'; end if;
  sub := app.lock_plan(p_supplier);
  select * into s from public.plan_settings;
  if exists (select 1 from public.supplier_state where supplier_id = p_supplier and suspended_at is not null) then raise exception 'plan_suspended' using errcode = 'P0001'; end if;
  if s.price is null or s.instructions = '{}' then raise exception 'plan_unavailable' using errcode = 'P0001'; end if;
  if sub.provider is not null and app.plan_status(sub) <> 'expired' then raise exception 'paid_online' using errcode = 'P0001'; end if;
  if app.looks_like_card(p_reference) then raise exception 'card_number' using errcode = 'P0001'; end if;
  if exists (select 1 from public.subscription_payments where supplier_id = p_supplier and status = 'claimed') then raise exception 'already_claimed' using errcode = 'P0001'; end if;
  insert into public.subscription_payments (supplier_id, amount, currency_code, status, reference, created_by) values (p_supplier, s.price, s.currency_code, 'claimed', nullif(trim(p_reference), ''), (select auth.uid())) returning id into v;
  return v;
end $$;

-- ---------------------------------------------------------------- admin
create function public.save_plan_settings(p_price numeric, p_currency text, p_free_days int, p_grace_days int, p_instructions jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  if not exists (select 1 from public.currencies where code = p_currency and is_active) then raise exception 'bad_currency' using errcode = '23514'; end if;
  update public.plan_settings set price = p_price, currency_code = p_currency, free_days = p_free_days, grace_days = p_grace_days, instructions = jsonb_strip_nulls(p_instructions), is_example = false where id;
  insert into public.admin_log (admin_id, action, target_type, target_id, details) values ((select auth.uid()), 'plan_settings_saved', 'plan', 'settings', jsonb_build_object('price', p_price, 'currency', p_currency, 'free_days', p_free_days, 'grace_days', p_grace_days));
end $$;
create function public.admin_plan_settings() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform app.require_admin(); return (select to_jsonb(s) from public.plan_settings s); end $$;
create function public.record_offline_payment(p_supplier uuid, p_months int, p_amount numeric, p_currency text, p_reference text) returns void language plpgsql security definer set search_path = '' as $$
declare sub public.supplier_subscriptions; v uuid;
begin
  perform app.require_admin();
  sub := app.lock_plan(p_supplier);
  if sub.provider is not null and app.plan_status(sub) <> 'expired' then raise exception 'paid_online' using errcode = 'P0001'; end if;
  if app.looks_like_card(p_reference) then raise exception 'card_number' using errcode = 'P0001'; end if;
  if exists (select 1 from public.subscription_payments where supplier_id = p_supplier and status = 'claimed') then raise exception 'claim_open' using errcode = 'P0001'; end if; -- or the same money counts twice
  insert into public.subscription_payments (supplier_id, amount, currency_code, months, status, reference, created_by, decided_by) values (p_supplier, p_amount, p_currency, p_months, 'claimed', nullif(trim(p_reference), ''), (select auth.uid()), (select auth.uid())) returning id into v;
  update public.supplier_subscriptions set provider = null, provider_ref = null, price = null, currency_code = null where supplier_id = p_supplier;
  perform app.add_paid_months(v);
  perform app.log_admin('payment_recorded', 'supplier', p_supplier, jsonb_build_object('payment', v, 'amount', p_amount, 'currency', p_currency, 'months', p_months));
  perform app.notify_supplier(p_supplier, 'payment_received', v::text, true);
end $$;
create function public.decide_payment(p_payment uuid, p_received boolean, p_reason text default null) returns void language plpgsql security definer set search_path = '' as $$
declare p public.subscription_payments;
begin
  perform app.require_admin();
  select * into p from public.subscription_payments where id = p_payment and status = 'claimed' for update;
  if p.id is null then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  update public.subscription_payments set decided_by = (select auth.uid()) where id = p.id;
  if p_received then
    if exists (select 1 from public.supplier_subscriptions s where s.supplier_id = p.supplier_id and s.provider is not null and app.plan_status(s) <> 'expired') then raise exception 'paid_online' using errcode = 'P0001'; end if;
    update public.supplier_subscriptions set provider = null, provider_ref = null, price = null, currency_code = null where supplier_id = p.supplier_id;
    perform app.add_paid_months(p.id);
  else
    if coalesce(trim(p_reason), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
    update public.subscription_payments set status = 'refused', note = trim(p_reason), decided_at = now() where id = p.id;
  end if;
  perform app.log_admin(case when p_received then 'payment_recorded' else 'payment_refused' end, 'supplier', p.supplier_id, jsonb_build_object('payment', p.id, 'amount', p.amount, 'currency', p.currency_code));
  perform app.notify_supplier(p.supplier_id, case when p_received then 'payment_received' else 'payment_refused' end, p.id::text, true);
end $$;
-- Dates by hand, as before. Not for online plans: the provider keeps the dates there.
create or replace function public.set_supplier_plan(p_supplier uuid, p_kind text, p_until date, p_zone text) returns void language plpgsql security definer set search_path = '' as $$
declare sub public.supplier_subscriptions;
begin
  perform app.require_admin();
  if p_kind not in ('trial', 'active') then raise exception 'bad_kind' using errcode = '23514'; end if;
  if p_until is null or p_until < (now() at time zone p_zone)::date or p_until > current_date + 1100 then raise exception 'bad_date' using errcode = 'P0001'; end if;
  sub := app.lock_plan(p_supplier);
  if sub.provider is not null and app.plan_status(sub) <> 'expired' then raise exception 'paid_online' using errcode = 'P0001'; end if;
  insert into public.supplier_subscriptions (supplier_id, status, current_period_end) values (p_supplier, p_kind, (p_until + 1)::timestamp at time zone p_zone)
    on conflict (supplier_id) do update set status = excluded.status, current_period_end = excluded.current_period_end, grace_ends_at = null, provider = null, provider_ref = null, price = null, currency_code = null;
  perform app.log_admin('plan_set', 'supplier', p_supplier, jsonb_build_object('kind', p_kind, 'until', p_until));
end $$;
create or replace function public.end_supplier_plan(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  update public.supplier_subscriptions set status = 'expired', current_period_end = least(current_period_end, now()), grace_ends_at = null, provider = null, provider_ref = null, price = null, currency_code = null where supplier_id = p_supplier and status <> 'expired';
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin('plan_ended', 'supplier', p_supplier);
  perform app.notify_supplier(p_supplier, 'plan_ended', p_supplier::text, true);
end $$;
-- The free period starts with the approval. A second approval never gives a second one.
create function app.start_free_period() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.supplier_subscriptions (supplier_id, status, current_period_end)
    select new.supplier_id, 'trial', now() + make_interval(days => free_days) from public.plan_settings where free_days > 0 on conflict (supplier_id) do nothing;
  return null;
end $$;
create trigger free_period after update of approved_at on public.supplier_state for each row when (old.approved_at is null and new.approved_at is not null) execute function app.start_free_period();

-- ---------------------------------------------------------------- what the pages show
create function public.my_plan(p_supplier uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', app.plan_status(sub), 'until', sub.current_period_end, 'graceUntil', sub.grace_ends_at, 'online', sub.provider is not null and app.plan_status(sub) <> 'expired',
    'price', case when sub.provider is not null and app.plan_status(sub) <> 'expired' then sub.price else o.price end, 'currency', case when sub.provider is not null and app.plan_status(sub) <> 'expired' then sub.currency_code else o.currency_code end,
    'newPrice', o.price, 'newCurrency', o.currency_code, 'freeDays', o.free_days, 'instructions', o.instructions, 'approved', st.approved_at is not null, 'suspended', st.suspended_at is not null,
    'claimed', exists (select 1 from public.subscription_payments p where p.supplier_id = p_supplier and p.status = 'claimed'))
  from public.supplier_state st cross join public.plan_settings o left join public.supplier_subscriptions sub on sub.supplier_id = st.supplier_id
  where st.supplier_id = p_supplier and (app.is_member(p_supplier) or (select app.is_admin())) $$;
create function public.admin_subscriptions(p_locale text, p_status text default null, p_limit int default 25, p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_admin();
  return (with rows as (
      select st.supplier_id, st.approved_at, app.plan_status(sub) as status, case when app.plan_status(sub) = 'payment_failed' then sub.grace_ends_at else sub.current_period_end end as until, sub.provider is not null as online,
        exists (select 1 from public.subscription_payments p where p.supplier_id = st.supplier_id and p.status = 'claimed') as claimed
      from public.supplier_state st left join public.supplier_subscriptions sub on sub.supplier_id = st.supplier_id where st.approved_at is not null),
    hits as (select * from rows where p_status is null or status = p_status or (p_status = 'claimed' and claimed))
    select jsonb_build_object('total', (select count(*) from hits), 'items', coalesce((select jsonb_agg(jsonb_build_object('supplierId', h.supplier_id, 'supplier', app.supplier_name(h.supplier_id, p_locale) ->> 'name', 'status', h.status, 'until', h.until, 'online', h.online, 'claimed', h.claimed) order by h.claimed desc, h.until nulls first, h.supplier_id)
      from (select * from hits order by claimed desc, until nulls first, supplier_id limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)) h), '[]')));
end $$;

-- ---------------------------------------------------------------- online: for the server only, which speaks to the provider
create function public.start_online_payment(p_supplier uuid, p_user uuid, p_provider text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s public.plan_settings; sub public.supplier_subscriptions; v uuid; v_running boolean;
begin
  if not exists (select 1 from public.supplier_members where supplier_id = p_supplier and user_id = p_user and role = 'owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  sub := app.lock_plan(p_supplier); v_running := app.plan_status(sub) in ('trial', 'active', 'cancelled');
  select * into s from public.plan_settings;
  if exists (select 1 from public.supplier_state where supplier_id = p_supplier and suspended_at is not null) then raise exception 'plan_suspended' using errcode = 'P0001'; end if;
  if s.price is null then raise exception 'plan_unavailable' using errcode = 'P0001'; end if;
  if sub.provider is not null and app.plan_status(sub) <> 'expired' then raise exception 'paid_online' using errcode = 'P0001'; end if;
  if exists (select 1 from public.subscription_payments where supplier_id = p_supplier and status = 'claimed') then raise exception 'already_claimed' using errcode = 'P0001'; end if;
  insert into public.subscription_payments (supplier_id, provider, amount, currency_code, status, created_by) values (p_supplier, p_provider, s.price, s.currency_code, 'started', p_user) returning id into v;
  -- renewsOn: a free or paid period that is still running stays, and the paid month follows it.
  return jsonb_build_object('payment', v, 'amount', s.price, 'currency', s.currency_code, 'renewsOn', (case when v_running then greatest(sub.current_period_end, now()) else now() end) + interval '1 month');
end $$;
-- A checked message of the provider. Twice the same, late or in the wrong order changes nothing. Answers what happened.
create function public.apply_payment_event(p_provider text, p_event text, p_kind text, p_ref text, p_at timestamptz, p_payment uuid default null, p_amount numeric default null, p_currency text default null, p_until timestamptz default null)
returns text language plpgsql security definer set search_path = '' as $$
declare p public.subscription_payments; sub public.supplier_subscriptions; v uuid;
begin
  if p_kind not in ('paid', 'failed', 'ended') or coalesce(p_event, '') = '' or coalesce(p_ref, '') = '' or p_at is null then raise exception 'bad_event' using errcode = '23514'; end if;
  insert into app.payment_events (provider, event_id) values (p_provider, p_event) on conflict do nothing;
  if not found then return 'repeated'; end if;
  if p_payment is not null then -- the first payment, begun on our page
    select * into p from public.subscription_payments where id = p_payment and provider = p_provider for update;
    if p.id is null then raise exception 'unknown_payment' using errcode = 'P0001'; end if;
    -- Declined, then paid at the second try on the same page: money moved, so it counts.
    if p.status <> 'started' and not (p.status = 'failed' and p_kind = 'paid') then return 'ignored'; end if;
    if p_kind <> 'paid' then update public.subscription_payments set status = 'failed', decided_at = now() where id = p.id; return 'failed'; end if; -- no grace: nothing was running on it
    if p_amount is distinct from p.amount or p_currency is distinct from p.currency_code then raise exception 'amount_mismatch' using errcode = 'P0001'; end if;
    sub := app.lock_plan(p.supplier_id);
    if sub.provider is not null and app.plan_status(sub) <> 'expired' then raise exception 'paid_twice' using errcode = 'P0001'; end if;
    update public.supplier_subscriptions set provider = null, provider_ref = null where supplier_id = p.supplier_id;
    perform app.add_paid_months(p.id, p_until);
    update public.supplier_subscriptions set provider = p_provider, provider_ref = p_ref, price = p.amount, currency_code = p.currency_code, last_event_at = p_at where supplier_id = p.supplier_id;
    perform app.notify_supplier(p.supplier_id, 'payment_received', p.id::text, true);
    return 'started';
  end if;
  select * into sub from public.supplier_subscriptions where provider = p_provider and provider_ref = p_ref for update;
  if sub.supplier_id is null then raise exception 'unknown_subscription' using errcode = 'P0001'; end if;
  if p_kind = 'paid' then
    if p_amount is distinct from sub.price or p_currency is distinct from sub.currency_code then raise exception 'amount_mismatch' using errcode = 'P0001'; end if;
    if p_until is null then raise exception 'bad_event' using errcode = '23514'; end if;
    insert into public.subscription_payments (supplier_id, provider, amount, currency_code, status, covers_until, decided_at) values (sub.supplier_id, p_provider, p_amount, p_currency, 'paid', p_until, now());
    update public.supplier_subscriptions set status = case when status in ('cancelled', 'expired') then 'cancelled' else 'active' end, current_period_end = greatest(current_period_end, p_until), grace_ends_at = null, last_event_at = greatest(last_event_at, p_at) where supplier_id = sub.supplier_id;
    return 'renewed';
  end if;
  if p_at <= sub.last_event_at then return 'ignored'; end if;
  if p_kind = 'failed' then
    insert into public.subscription_payments (supplier_id, provider, amount, currency_code, status, decided_at) values (sub.supplier_id, p_provider, sub.price, sub.currency_code, 'failed', now());
    -- Only the first failure starts the grace period. Trying again and again does not make it longer.
    if sub.status = 'active' then
      update public.supplier_subscriptions set status = 'payment_failed', grace_ends_at = greatest(sub.current_period_end, p_at) + make_interval(days => (select grace_days from public.plan_settings)), last_event_at = p_at where supplier_id = sub.supplier_id;
      perform app.notify_supplier(sub.supplier_id, 'payment_failed', sub.supplier_id::text, true);
    end if;
    return 'failed';
  end if;
  update public.supplier_subscriptions set status = case when status = 'payment_failed' then 'expired' else 'cancelled' end, grace_ends_at = null, last_event_at = p_at where supplier_id = sub.supplier_id and status <> 'expired';
  if sub.status = 'payment_failed' then perform app.notify_supplier(sub.supplier_id, 'plan_ended', sub.supplier_id::text, true); end if;
  return 'ended';
end $$;
-- After the provider has stopped or continued the renewal. Listings stay until the paid date.
create function public.set_plan_renewal(p_supplier uuid, p_user uuid, p_renew boolean) returns void language plpgsql security definer set search_path = '' as $$
declare sub public.supplier_subscriptions;
begin
  if not exists (select 1 from public.supplier_members where supplier_id = p_supplier and user_id = p_user and role = 'owner') then raise exception 'not_allowed' using errcode = '42501'; end if;
  sub := app.lock_plan(p_supplier);
  if sub.provider is null or app.plan_status(sub) <> all (case when p_renew then array['cancelled'] else array['active', 'payment_failed'] end) then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  update public.supplier_subscriptions set status = case when p_renew then 'active' when sub.status = 'payment_failed' then 'expired' else 'cancelled' end, grace_ends_at = null where supplier_id = p_supplier;
end $$;
-- Run often, by any number of servers. Reminds five days before a plan ends that will not renew, says when one has ended,
-- and returns the online subscriptions the provider must stop.
create function public.run_plan_jobs() returns table (provider text, provider_ref text) language plpgsql security definer set search_path = '' as $$
declare sub public.supplier_subscriptions;
begin
  for sub in select s.* from public.supplier_subscriptions s join public.supplier_state st on st.supplier_id = s.supplier_id where st.suspended_at is null and s.reminded_for is distinct from s.current_period_end
      and (s.status = 'trial' or (s.status = 'active' and s.provider is null)) and s.current_period_end between now() and now() + interval '5 days' for update of s skip locked loop
    update public.supplier_subscriptions s set reminded_for = s.current_period_end where s.supplier_id = sub.supplier_id;
    perform app.notify_supplier(sub.supplier_id, 'plan_ending', sub.supplier_id::text, true);
  end loop;
  for sub in select s.* from public.supplier_subscriptions s where s.status <> 'expired' and app.plan_status(s) = 'expired' for update skip locked loop
    update public.supplier_subscriptions s set status = 'expired', grace_ends_at = null where s.supplier_id = sub.supplier_id;
    perform app.notify_supplier(sub.supplier_id, 'plan_ended', sub.supplier_id::text, true);
  end loop;
  return query select s.provider, s.provider_ref from app.provider_stops s order by s.created_at limit 50;
end $$;
create function public.provider_stopped(p_provider text, p_ref text) returns void language sql security definer set search_path = '' as $$
  delete from app.provider_stops where provider = p_provider and provider_ref = p_ref $$;

-- ---------------------------------------------------------------- who may do what
alter table public.plan_settings enable row level security;
alter table public.subscription_payments enable row level security;
alter table app.payment_events enable row level security;
alter table app.provider_stops enable row level security;
revoke all on public.plan_settings, public.subscription_payments, app.payment_events, app.provider_stops from public, anon, authenticated;
-- The offer is public: a supplier should know the price before applying.
grant select (price, currency_code, free_days) on public.plan_settings to anon, authenticated;
create policy "the offer" on public.plan_settings for select to anon, authenticated using (true);
grant select on public.subscription_payments to authenticated;
create policy "owner and admins" on public.subscription_payments for select to authenticated using (app.is_owner(supplier_id) or (select app.is_admin()));
grant select, update on public.plan_settings to service_role;
grant select, insert, update, delete on public.subscription_payments to service_role;

revoke execute on all functions in schema app from public;
revoke execute on function public.claim_offline_payment(uuid, text), public.save_plan_settings(numeric, text, int, int, jsonb), public.record_offline_payment(uuid, int, numeric, text, text), public.decide_payment(uuid, boolean, text), public.my_plan(uuid), public.admin_plan_settings(),
  public.admin_subscriptions(text, text, int, int), public.start_online_payment(uuid, uuid, text), public.apply_payment_event(text, text, text, text, timestamptz, uuid, numeric, text, timestamptz), public.set_plan_renewal(uuid, uuid, boolean), public.run_plan_jobs(), public.provider_stopped(text, text) from public, anon, authenticated;
grant execute on function public.claim_offline_payment(uuid, text), public.save_plan_settings(numeric, text, int, int, jsonb), public.record_offline_payment(uuid, int, numeric, text, text), public.decide_payment(uuid, boolean, text), public.my_plan(uuid), public.admin_plan_settings(),
  public.admin_subscriptions(text, text, int, int) to authenticated;
grant execute on function app.looks_like_card(text) to service_role; -- the table's own check needs it
grant execute on function public.start_online_payment(uuid, uuid, text), public.apply_payment_event(text, text, text, text, timestamptz, uuid, numeric, text, timestamptz), public.set_plan_renewal(uuid, uuid, boolean), public.run_plan_jobs(), public.provider_stopped(text, text) to service_role;
