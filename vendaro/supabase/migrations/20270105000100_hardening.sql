-- Faster search and lists, indexes, and carrying out account deletion.

-- ---------------------------------------------------------------- who is public, for one supplier or for all at once
create view app.access as
  select s.id as supplier_id, case
    when st.suspended_at is not null then 'suspended'
    when st.approved_at is null or v.interview_passed_on is null or v.quality_passed_on is null then 'not_approved'
    when app.plan_status(sub) in ('none', 'expired') then 'expired'
    else 'public' end as access
  from public.suppliers s
  left join public.supplier_state st on st.supplier_id = s.id
  left join public.supplier_verifications v on v.supplier_id = s.id
  left join public.supplier_subscriptions sub on sub.supplier_id = s.id;
revoke all on app.access from public, anon, authenticated;
create or replace function app.supplier_access(p_supplier uuid) returns text language sql stable security definer set search_path = '' as $$
  select access from app.access where supplier_id = p_supplier $$;

-- ---------------------------------------------------------------- search
-- The same answers as before. A word is now found through the index, and spellings are compared once per different word.
create or replace function app.matches(p_query text, p_products boolean) returns table (id uuid, score real, typo boolean)
language plpgsql stable security definer set search_path = '' as $$
declare q text[] := app.query_words(p_query);
begin
  return query
  with typed as (select w, exists (select 1 from app.search_words s where s.word operator(pg_catalog.~>=~) w and s.word operator(pg_catalog.~<~) (w || chr(1114111)) and (s.product_id is not null) = p_products) as known from unnest(q) w),
  -- Every different word once, with a jump from one to the next in the index.
  spelling as (
    with recursive step as (
      (select s.word from app.search_words s where exists (select 1 from typed where not known) order by s.word using operator(pg_catalog.~<~) limit 1)
      union all select (select s.word from app.search_words s where s.word operator(pg_catalog.~>~) step.word order by s.word using operator(pg_catalog.~<~) limit 1) from step where step.word is not null)
    select word from step where word is not null),
  near as (select t.w, s.word, extensions.levenshtein_less_equal(left(s.word, 60), left(t.w, 60), 2) as d from typed t join spelling s
    on abs(char_length(s.word) - char_length(t.w)) <= 2 where not t.known and char_length(t.w) >= 4
      and exists (select 1 from app.search_words x where x.word = s.word and (x.product_id is not null) = p_products)),
  nearest as (select w, min(d) as d from near group by w),
  found as (
    select t.w, case when p_products then s.product_id else s.supplier_id end as target, max(s.weight * case when s.word = t.w then 1 else 0.8 end) as points, false as guessed
      from typed t join app.search_words s on s.word operator(pg_catalog.~>=~) t.w and s.word operator(pg_catalog.~<~) (t.w || chr(1114111)) where t.known and (s.product_id is not null) = p_products group by 1, 2
    union all -- only the closest spelling
    select n.w, case when p_products then s.product_id else s.supplier_id end, max(s.weight * 0.5), true
      from near n join nearest x on x.w = n.w and x.d = n.d join app.search_words s on s.word = n.word
      where n.d <= case when char_length(n.w) = 4 then 1 else 2 end and (s.product_id is not null) = p_products group by 1, 2)
  select f.target, sum(f.points)::real, bool_or(f.guessed) from found f group by f.target having count(*) = cardinality(q);
end $$;
-- Only the line that asks who is public changed: for all suppliers at once.
CREATE OR REPLACE FUNCTION public.search_products(p_locale text, p_query text DEFAULT NULL::text, p_category text DEFAULT NULL::text, p_moq_from integer DEFAULT NULL::integer, p_moq_to integer DEFAULT NULL::integer, p_made text[] DEFAULT NULL::text[], p_lead integer DEFAULT NULL::integer, p_currency text DEFAULT NULL::text, p_price_from numeric DEFAULT NULL::numeric, p_price_to numeric DEFAULT NULL::numeric, p_cities text[] DEFAULT NULL::text[], p_sort text DEFAULT 'best'::text, p_limit integer DEFAULT 24, p_offset integer DEFAULT 0, p_supplier uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with sup as materialized (select s.id, s.track, c.slug as city, case when p_sort = 'reply' then app.reply_minutes(s.id) end as reply from public.suppliers s left join public.cities c on c.id = s.city_id
    where (p_supplier is null or s.id = p_supplier) and s.id in (select supplier_id from app.access where access = 'public')),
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
      'price', count(*) filter (where f_category and f_moq and f_made and f_lead and f_city), 'city', count(*) filter (where f_category and f_moq and f_made and f_lead and f_price)) from base)) $function$;
CREATE OR REPLACE FUNCTION public.search_suppliers(p_locale text, p_query text DEFAULT NULL::text, p_category text DEFAULT NULL::text, p_made text[] DEFAULT NULL::text[], p_cities text[] DEFAULT NULL::text[], p_limit integer DEFAULT 24, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with hit as materialized (select * from app.matches(p_query, false) where coalesce(trim(p_query), '') <> ''),
  base as materialized (select s.id, s.track, c.slug as city, coalesce(h.score, 0) as score, st.approved_at,
      p_category is null or exists (select 1 from public.supplier_categories sc where sc.supplier_id = s.id and sc.category_id in (select app.category_tree(p_category))) as f_category,
      p_made is null or s.track = any (p_made) as f_made, p_cities is null or coalesce(c.slug = any (p_cities), false) as f_city
    from public.suppliers s join public.supplier_state st on st.supplier_id = s.id left join public.cities c on c.id = s.city_id left join hit h on h.id = s.id
    where s.id in (select supplier_id from app.access where access = 'public') and (coalesce(trim(p_query), '') = '' or h.id is not null)),
  shown as (select *, row_number() over (order by score desc, approved_at desc, id) as n from base where f_category and f_made and f_city)
  select jsonb_build_object('total', (select count(*) from shown), 'similar', coalesce((select bool_or(typo) from hit), false),
    'items', (select coalesce(jsonb_agg(app.supplier_card(x.id, p_locale) order by x.n), '[]') from shown x where x.n > greatest(p_offset, 0) and x.n <= greatest(p_offset, 0) + least(greatest(p_limit, 1), 48)),
    'category', (select coalesce(jsonb_object_agg(g, c), '{}') from (select k.slug as g, count(distinct b.id) as c from base b join public.supplier_categories sc on sc.supplier_id = b.id join app.category_pairs() k on k.under_id = sc.category_id where f_made and f_city group by 1) x),
    'made', (select coalesce(jsonb_object_agg(g, c), '{}') from (select track as g, count(*) as c from base where track is not null and f_category and f_city group by 1) x),
    'city', (select coalesce(jsonb_object_agg(g, c), '{}') from (select city as g, count(*) as c from base where city is not null and f_category and f_made group by 1) x),
    'without', (select jsonb_build_object('category', count(*) filter (where f_made and f_city), 'made', count(*) filter (where f_category and f_city), 'city', count(*) filter (where f_category and f_made)) from base)) $function$;

-- Search engines take 50,000 addresses per file, and each page has two.
create or replace function public.sitemap_entries() returns table (path text) language sql stable security definer set search_path = '' as $$
  with open as materialized (select a.supplier_id as id from app.access a join public.suppliers s on s.id = a.supplier_id where a.access = 'public' and not s.is_demo)
  select '/search?category=' || slug from public.categories where is_active
  union all (select '/suppliers/' || s.id from public.suppliers s join open using (id) order by s.created_at desc limit 5000)
  union all (select '/products/' || p.id from public.products p join open o on o.id = p.supplier_id where p.status <> 'draft' and p.hidden_at is null order by p.published_at desc limit 15000) $$;

-- ---------------------------------------------------------------- indexes for deleting and for lists that grow
create index on public.messages (product_id) where product_id is not null;
create index on public.message_attachments (conversation_id);
create index on public.conversation_reads (user_id);
create index on public.conversation_reports (reporter_id);
create index on public.supplier_documents (change_request_id) where change_request_id is not null;
create index on public.sourcing_requests (category_id);
create index on app.reply_times (conversation_id);
alter table app.reply_times enable row level security;

-- ---------------------------------------------------------------- files to delete
-- Rows and files live in different places. The row goes at once, the file is listed here, and the server deletes it and ticks it off.
create table app.file_removals (bucket text not null, path text not null, created_at timestamptz not null default now(), primary key (bucket, path));
alter table app.file_removals enable row level security;
create function app.remove_files(p_bucket text, p_paths text[]) returns void language sql security definer set search_path = '' as $$
  insert into app.file_removals (bucket, path) select p_bucket, p from unnest(p_paths) p where p is not null on conflict do nothing $$;
create function public.files_to_remove(p_limit int default 200) returns table (bucket text, path text) language sql stable security definer set search_path = '' as $$
  select bucket, path from app.file_removals order by created_at limit least(greatest(p_limit, 1), 500) $$;
create function public.files_removed(p_bucket text, p_paths text[]) returns void language sql security definer set search_path = '' as $$
  delete from app.file_removals where bucket = p_bucket and path = any (p_paths) $$;

-- ---------------------------------------------------------------- deleting an account
-- A person's messages stay with the people they wrote to, without a name. So a profile can outlive its login, empty.
alter table public.profiles add column deleted_at timestamptz;
alter table public.supplier_state add column deleted_at timestamptz;
alter table public.profiles drop constraint profiles_id_fkey;
drop policy "update own" on public.profiles;
create policy "update own" on public.profiles for update to authenticated using (id = (select auth.uid()) and deleted_at is null) with check (id = (select auth.uid()) and deleted_at is null);

-- However a login is deleted, also from the login server's own pages, the personal details go with it.
create function app.forget_person() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform app.remove_files('request-files', array(select f.storage_path from public.request_files f join public.sourcing_requests r on r.id = f.request_id where r.buyer_id = old.id));
  delete from public.sourcing_requests where buyer_id = old.id;
  if not exists (select 1 from public.conversations where buyer_id = old.id) and not exists (select 1 from public.messages where sender_id = old.id) then
    delete from public.profiles where id = old.id;
    return null;
  end if;
  update public.conversations set closed_at = coalesce(closed_at, now()), waiting_since = null where buyer_id = old.id;
  delete from public.saved_products where user_id = old.id;
  delete from public.saved_suppliers where user_id = old.id;
  delete from public.notifications where user_id = old.id;
  delete from public.notification_preferences where user_id = old.id;
  delete from public.conversation_reads where user_id = old.id;
  update public.profiles set display_name = null, company_name = null, phone = null, deleted_at = now() where id = old.id;
  return null;
end $$;
create trigger forget_person after delete on auth.users for each row execute function app.forget_person();

-- A company nobody is left to run. Without conversations or payments nothing remains. Otherwise it stays, hidden for good, with its name, products and payments only.
create function app.close_company(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_photos text[] := array(select storage_path from public.supplier_photos where supplier_id = p_supplier);
begin
  perform app.remove_files('supplier-documents', array(select storage_path from public.supplier_documents where supplier_id = p_supplier));
  perform app.remove_files('supplier-photos', v_photos || array(select regexp_replace(p, '\.webp$', '-' || w || '.webp') from unnest(v_photos) p, unnest(array[480, 960]) w));
  delete from public.supplier_members where supplier_id = p_supplier;
  update public.supplier_subscriptions set status = 'expired', current_period_end = least(current_period_end, now()), grace_ends_at = null, provider = null, provider_ref = null, price = null, currency_code = null where supplier_id = p_supplier;
  if not exists (select 1 from public.conversations where supplier_id = p_supplier) and not exists (select 1 from public.subscription_payments where supplier_id = p_supplier and status = 'paid') then
    v_photos := array(select ph.storage_path from public.product_photos ph join public.products p on p.id = ph.product_id where p.supplier_id = p_supplier);
    perform app.remove_files('product-photos', v_photos || array(select regexp_replace(p, '\.webp$', '-' || w || '.webp') from unnest(v_photos) p, unnest(array[480, 960]) w));
    delete from public.suppliers where id = p_supplier;
    return;
  end if;
  insert into public.supplier_state (supplier_id) values (p_supplier) on conflict do nothing;
  update public.supplier_state set suspended_at = coalesce(suspended_at, now()), suspended_reason = coalesce(suspended_reason, 'Account deleted'), deleted_at = now() where supplier_id = p_supplier;
  delete from public.supplier_photos where supplier_id = p_supplier;
  delete from public.supplier_documents where supplier_id = p_supplier;
  delete from public.supplier_change_requests where supplier_id = p_supplier;
  delete from public.applications where supplier_id = p_supplier;
  delete from public.supplier_private where supplier_id = p_supplier;
  insert into public.supplier_private (supplier_id) values (p_supplier);
  update public.supplier_texts set about = null where supplier_id = p_supplier;
end $$;

-- Only for a person who asked. Everything happens or nothing does. Cannot be undone.
create function public.delete_account(p_request uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_supplier uuid; v_closed int := 0;
begin
  perform app.require_admin();
  select user_id into v_user from public.account_deletion_requests where id = p_request and status = 'pending' for update;
  if v_user is null then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  if exists (select 1 from public.admins where user_id = v_user) then raise exception 'is_admin' using errcode = 'P0001'; end if;
  for v_supplier in select m.supplier_id from public.supplier_members m where m.user_id = v_user and m.role = 'owner'
      and not exists (select 1 from public.supplier_members o where o.supplier_id = m.supplier_id and o.role = 'owner' and o.user_id <> v_user) loop
    perform app.close_company(v_supplier);
    v_closed := v_closed + 1;
  end loop;
  -- No name in the log: that would keep what was just deleted.
  perform app.log_admin('account_deleted', 'user', v_user, jsonb_build_object('companies', v_closed));
  delete from auth.users where id = v_user;
end $$;
create or replace function public.restore_supplier(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  update public.supplier_state set suspended_at = null, suspended_reason = null where supplier_id = p_supplier and suspended_at is not null and deleted_at is null;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin('supplier_restored', 'supplier', p_supplier);
end $$;
create or replace function app.conversation_state(p_conversation uuid) returns text language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.profiles p where p.id = c.buyer_id and p.deleted_at is not null) or exists (select 1 from public.supplier_state s where s.supplier_id = c.supplier_id and s.deleted_at is not null) then 'gone'
    when app.supplier_access(c.supplier_id) not in ('public', 'expired') then 'suspended' when c.closed_at is not null then 'closed'
    when exists (select 1 from public.conversation_blocks b where b.conversation_id = c.id) then 'blocked' else 'open' end
  from public.conversations c where c.id = p_conversation $$;
create or replace function app.other_party(c public.conversations, p_side text, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when p_side = 'buyer' then app.supplier_name(c.supplier_id, p_locale)
    else (select jsonb_build_object('name', p.display_name, 'company', p.company_name, 'deleted', p.deleted_at is not null) from public.profiles p where p.id = c.buyer_id) end $$;

-- ---------------------------------------------------------------- access
revoke all on all functions in schema app from public;
revoke execute on function public.files_to_remove(int), public.files_removed(text, text[]), public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to authenticated;
grant execute on function public.files_to_remove(int), public.files_removed(text, text[]) to service_role;
