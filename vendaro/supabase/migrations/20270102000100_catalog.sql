-- Phase C: products, search, saved items, listing review, categories admin, basic plan control.
-- Suppliers and admins act only through the functions below. No table here takes direct writes, except saved items.

alter table public.units add column singular jsonb;
update public.units u set singular = v.s::jsonb from (values ('piece', '{"en":"piece","ar":"قطعة"}'), ('set', '{"en":"set","ar":"طقم"}'),
  ('kg', '{"en":"kg","ar":"كيلو"}'), ('metre', '{"en":"m","ar":"متر"}')) v(code, s) where v.code = u.code;
alter table public.units alter column singular set not null;

-- Other words people use for a category, in any language. Only used for search.
alter table public.categories add column search_terms text not null default '' check (char_length(search_terms) <= 500);
update public.categories c set search_terms = v.t from (values
  ('clothing', 'clothes apparel garments wear ملابس أزياء هدوم'), ('caps', 'cap hat hats headwear snapback كاب قبعة قبعات طاقية'),
  ('hoodies', 'hoodie sweatshirt sweater pullover هودي سويت شيرت'), ('t-shirts', 'tee tees tshirt top تيشيرت تي شيرت قميص')) v(slug, t) where v.slug = c.slug;

create table public.customisation_options (
  code text primary key check (code ~ '^[a-z_]+$'),
  names jsonb not null check (jsonb_typeof(names) = 'object' and names ?& array['en', 'ar']),
  sort_order int not null default 0
);
insert into public.customisation_options values
  ('embroidery', '{"en":"Embroidery","ar":"تطريز"}', 1), ('printing', '{"en":"Printing","ar":"طباعة"}', 2), ('labels', '{"en":"Your own labels","ar":"علامتك على المنتج"}', 3),
  ('colours', '{"en":"Your own colours","ar":"ألوان حسب الطلب"}', 4), ('sizes', '{"en":"Your own sizes","ar":"مقاسات حسب الطلب"}', 5), ('packaging', '{"en":"Your own packaging","ar":"تغليف خاص بك"}', 6);

-- ---------------------------------------------------------------- products
alter table public.products
  add column review text not null default 'none' check (review in ('none', 'waiting', 'approved', 'refused')),
  add column review_note text check (char_length(review_note) between 1 and 1000),
  add column submitted_at timestamptz,
  add column published_at timestamptz,
  add column hidden_at timestamptz,
  add column hidden_reason text check (char_length(hidden_reason) between 1 and 1000),
  add constraint hidden_has_reason check ((hidden_at is null) = (hidden_reason is null));
update public.products set review = 'approved', published_at = created_at where status <> 'draft';
alter table public.products add constraint published_is_approved check (status = 'draft' or (review = 'approved' and published_at is not null));
create index on public.products (review, submitted_at) where review = 'waiting';
create index on public.products (published_at desc) where status <> 'draft';

create table public.product_customisations (
  product_id uuid not null references public.products on delete cascade,
  option_code text not null references public.customisation_options,
  primary key (product_id, option_code)
);
create table public.product_photos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  storage_path text not null unique,
  position int not null default 0,
  uploaded_at timestamptz not null default now()
);
create index on public.product_photos (product_id, position);
-- Photos the owner chose to show buyers. Application photos stay private until then.
alter table public.supplier_photos add column on_profile boolean not null default false;
alter table public.supplier_photos drop constraint supplier_photos_kind_check;
alter table public.supplier_photos add constraint supplier_photos_kind_check check (kind in ('sample', 'factory', 'profile'));

create table public.product_views (
  product_id uuid not null references public.products on delete cascade,
  day date not null default current_date,
  views int not null default 0,
  primary key (product_id, day)
);
create table public.saved_suppliers (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  supplier_id uuid not null references public.suppliers on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, supplier_id)
);
create table public.saved_products (
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index on public.saved_suppliers (supplier_id);
create index on public.saved_products (product_id);
-- Words and number of results. Nobody's name, address or account.
create table public.search_events (
  id bigint generated always as identity primary key,
  query text not null check (char_length(query) between 1 and 100),
  locale text not null references public.languages,
  results int not null check (results >= 0),
  created_at timestamptz not null default now()
);
create index on public.search_events (created_at) where results = 0;

-- ---------------------------------------------------------------- who sees a product
create or replace function app.is_public_product(p_product uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.products p where p.id = p_product and p.status <> 'draft' and p.hidden_at is null and app.is_public_supplier(p.supplier_id)) $$;
drop policy "public or own" on public.products;
create policy "public or own" on public.products for select using (
  (status <> 'draft' and hidden_at is null and app.is_public_supplier(supplier_id)) or app.is_member(supplier_id) or (select app.is_admin()));

-- ---------------------------------------------------------------- search words
create extension if not exists fuzzystrmatch with schema extensions;

-- One spelling for أإآ/ا, ة/ه, ى/ي, no vowel marks, Western digits, simple plurals cut. The same for stored text and for what people type.
create function app.words(p_text text) returns text[] language sql immutable set search_path = '' as $$
  with clean as (select translate(regexp_replace(lower(coalesce(p_text, '')), '[ً-ْٰـ]', '', 'g'), 'أإآٱةىؤئ٠١٢٣٤٥٦٧٨٩', 'ااااهيوي0123456789') as t),
  raw as (
    select regexp_split_to_table(regexp_replace(t, '[^a-z0-9؀-ۿ]+', ' ', 'g'), ' ') as w from clean
    union -- "t-shirt" is also found as "tshirt"
    select regexp_split_to_table(regexp_replace(regexp_replace(t, '(\S)[-‐‑](\S)', '\1\2', 'g'), '[^a-z0-9؀-ۿ]+', ' ', 'g'), ' ') from clean),
  stem as (select case
      when w ~ '^[a-z]{3,}s$' then left(w, -1)
      when w ~ '^ال.{3,}$' then regexp_replace(substr(w, 3), '(?<=.{3})(ات|ه)$', '')
      else regexp_replace(w, '(?<=.{3})(ات|ه)$', '') end as w from raw
    where w <> '' and w not in ('and', 'or', 'the', 'a', 'of', 'for', 'with', 'in', 'to', 'و', 'او', 'من', 'في', 'مع', 'على', 'الي'))
  select coalesce(array_agg(distinct w), '{}') from stem $$;
-- What a person typed: "t-shirt" must not ask for both forms at once.
create function app.query_words(p_text text) returns text[] language sql immutable set search_path = '' as $$
  select coalesce((array_agg(distinct x))[1:8], '{}') from unnest(app.words(regexp_replace(left(coalesce(p_text, ''), 100), '[-‐‑]', ' ', 'g'))) x $$;

-- product_id is null for the supplier's own words.
create table app.search_words (
  supplier_id uuid not null references public.suppliers on delete cascade,
  product_id uuid references public.products on delete cascade,
  word text not null,
  weight real not null
);
create index on app.search_words (word text_pattern_ops);
create index on app.search_words (product_id);
create index on app.search_words (supplier_id) where product_id is null;
alter table app.search_words enable row level security;

create function app.category_words(p_category uuid) returns text language sql stable security definer set search_path = '' as $$
  with recursive up as (select * from public.categories where id = p_category union all select c.* from public.categories c join up on c.id = up.parent_id)
  select string_agg((select string_agg(v, ' ') from jsonb_each_text(up.names) j(k, v)) || ' ' || up.search_terms, ' ') from up $$;
create function app.index_product(p_product uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from app.search_words where product_id = p_product;
  insert into app.search_words (supplier_id, product_id, word, weight)
    select p.supplier_id, p.id, w, max(part.weight) from public.products p cross join lateral (
      select string_agg(name, ' '), 1.0::real from public.product_texts where product_id = p.id
      union all select app.category_words(p.category_id), 0.8
      union all select string_agg(display_name, ' '), 0.7 from public.supplier_texts where supplier_id = p.supplier_id
      union all select string_agg(v, ' '), 0.5 from public.product_customisations pc join public.customisation_options o on o.code = pc.option_code, jsonb_each_text(o.names) j(k, v) where pc.product_id = p.id
      union all select string_agg(description, ' '), 0.3 from public.product_texts where product_id = p.id) part(t, weight),
      unnest(app.words(part.t)) w where p.id = p_product group by 1, 2, 3;
end $$;
create function app.index_supplier(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from app.search_words where supplier_id = p_supplier and product_id is null;
  insert into app.search_words (supplier_id, product_id, word, weight)
    select s.id, null::uuid, w, max(part.weight) from public.suppliers s cross join lateral (
      select string_agg(display_name, ' '), 1.0::real from public.supplier_texts where supplier_id = s.id
      union all select string_agg(app.category_words(category_id), ' '), 0.7 from public.supplier_categories where supplier_id = s.id
      union all select string_agg(v, ' '), 0.5 from public.cities c, jsonb_each_text(c.names) j(k, v) where c.id = s.city_id
      union all select string_agg(about, ' '), 0.3 from public.supplier_texts where supplier_id = s.id) part(t, weight),
      unnest(app.words(part.t)) w where s.id = p_supplier group by 1, 2, 3;
end $$;

create function app.reindex() returns trigger language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old)); v uuid;
begin
  case tg_table_name
    when 'products' then perform app.index_product((r ->> 'id')::uuid);
    when 'product_texts', 'product_customisations' then perform app.index_product((r ->> 'product_id')::uuid);
    when 'suppliers' then perform app.index_supplier((r ->> 'id')::uuid);
    when 'supplier_categories' then perform app.index_supplier((r ->> 'supplier_id')::uuid);
    when 'supplier_texts' then
      perform app.index_supplier((r ->> 'supplier_id')::uuid);
      perform app.index_product(id) from public.products where supplier_id = (r ->> 'supplier_id')::uuid;
    when 'categories' then
      for v in with recursive down as (select (r ->> 'id')::uuid as id union select c.id from public.categories c join down on c.parent_id = down.id) select id from down loop
        perform app.index_product(id) from public.products where category_id = v;
        perform app.index_supplier(supplier_id) from public.supplier_categories where category_id = v;
      end loop;
  end case;
  return null;
end $$;
create trigger reindex after insert or update of category_id on public.products for each row execute function app.reindex();
create trigger reindex after insert or update or delete on public.product_texts for each row execute function app.reindex();
create trigger reindex after insert or delete on public.product_customisations for each row execute function app.reindex();
create trigger reindex after insert or update of city_id on public.suppliers for each row execute function app.reindex();
create trigger reindex after insert or delete on public.supplier_categories for each row execute function app.reindex();
create trigger reindex after insert or update or delete on public.supplier_texts for each row execute function app.reindex();
create trigger reindex after update of names, search_terms, parent_id on public.categories for each row execute function app.reindex();
select app.index_product(id) from public.products;
select app.index_supplier(id) from public.suppliers;

-- Every typed word must match. A word is looked up as typed first; only when nothing starts with it are small typos allowed.
create function app.matches(p_query text, p_products boolean) returns table (id uuid, score real, typo boolean)
language plpgsql stable security definer set search_path = '' as $$
declare q text[] := app.query_words(p_query);
begin
  return query
  with typed as (select w, exists (select 1 from app.search_words s where s.word like w || '%' and (s.product_id is not null) = p_products) as known from unnest(q) w),
  near as (select t.w, s.*, extensions.levenshtein_less_equal(left(s.word, 60), left(t.w, 60), 2) as d from typed t join app.search_words s
    on abs(char_length(s.word) - char_length(t.w)) <= 2 where not t.known and char_length(t.w) >= 4 and (s.product_id is not null) = p_products),
  nearest as (select w, min(d) as d from near group by w),
  found as (
    select t.w, case when p_products then s.product_id else s.supplier_id end as target, max(s.weight * case when s.word = t.w then 1 else 0.8 end) as points, false as guessed
      from typed t join app.search_words s on s.word like t.w || '%' where t.known and (s.product_id is not null) = p_products group by 1, 2
    union all -- only the closest spelling
    select n.w, case when p_products then n.product_id else n.supplier_id end, max(n.weight * 0.5), true
      from near n join nearest x on x.w = n.w and x.d = n.d where n.d <= case when char_length(n.w) = 4 then 1 else 2 end group by 1, 2)
  select f.target, sum(f.points)::real, bool_or(f.guessed) from found f group by f.target having count(*) = cardinality(q);
end $$;

-- ---------------------------------------------------------------- what buyers see. Names only, never contact or legal details.
create function app.local_name(p_names jsonb, p_locale text) returns text language sql immutable set search_path = '' as $$ select coalesce(p_names ->> p_locale, p_names ->> 'en') $$;
create function app.product_card(p_product uuid, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', n.name, 'nameLocale', n.locale, 'supplierId', p.supplier_id, 'supplier', s.display_name, 'supplierLocale', s.locale,
    'moq', p.moq, 'unit', app.local_name(u.names, p_locale), 'unitOne', app.local_name(u.singular, p_locale), 'priceMin', p.price_min, 'priceMax', p.price_max, 'currency', p.currency_code,
    'leadMin', p.lead_time_min_days, 'leadMax', p.lead_time_max_days, 'takingOrders', p.status = 'live', 'demo', sup.is_demo,
    'photo', (select ph.id from public.product_photos ph where ph.product_id = p.id order by ph.position, ph.uploaded_at limit 1))
  from public.products p join public.units u on u.code = p.moq_unit join public.suppliers sup on sup.id = p.supplier_id
  left join lateral (select t.name, t.locale from public.product_texts t where t.product_id = p.id and t.name is not null order by (t.locale = p_locale) desc, t.locale limit 1) n on true
  left join lateral (select t.display_name, t.locale from public.supplier_texts t where t.supplier_id = p.supplier_id and t.display_name is not null order by (t.locale = p_locale) desc, t.locale limit 1) s on true
  where p.id = p_product $$;
-- MOQ and lead time come from the products buyers can see, so there is nothing to show without products.
create function app.supplier_card(p_supplier uuid, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'name', n.display_name, 'nameLocale', n.locale, 'track', s.track, 'demo', s.is_demo,
    'city', app.local_name(c.names, p_locale), 'country', app.local_name(co.names, p_locale),
    'categories', (select coalesce(jsonb_agg(app.local_name(k.names, p_locale) order by k.sort_order), '[]') from public.supplier_categories sc join public.categories k on k.id = sc.category_id where sc.supplier_id = s.id),
    'photo', (select ph.id from public.supplier_photos ph where ph.supplier_id = s.id and ph.on_profile order by ph.uploaded_at limit 1), 'products', m.products,
    'moqMin', case when m.units = 1 then m.moq_min end, 'moqMax', case when m.units = 1 then m.moq_max end, 'unit', case when m.units = 1 then app.local_name(u.names, p_locale) end,
    'leadMin', m.lead_min, 'leadMax', m.lead_max)
  from public.suppliers s left join public.cities c on c.id = s.city_id left join public.countries co on co.code = s.country_code
  left join lateral (select t.display_name, t.locale from public.supplier_texts t where t.supplier_id = s.id and t.display_name is not null order by (t.locale = p_locale) desc, t.locale limit 1) n on true
  cross join lateral (select count(*)::int as products, count(distinct moq_unit) as units, min(moq_unit) as unit, min(moq) as moq_min, max(moq) as moq_max,
    min(lead_time_min_days) as lead_min, max(lead_time_max_days) as lead_max from public.products p where p.supplier_id = s.id and p.status <> 'draft' and p.hidden_at is null) m
  left join public.units u on u.code = m.unit where s.id = p_supplier $$;
create function app.category_tree(p_slug text) returns setof uuid language sql stable security definer set search_path = '' as $$
  with recursive down as (select id from public.categories where slug = p_slug and is_active union select c.id from public.categories c join down on c.parent_id = down.id) select id from down $$;

-- Every category with each one under it, itself included. A wide category counts a product or supplier once.
create function app.category_pairs() returns table (slug text, under_id uuid, under_slug text) language sql stable security definer set search_path = '' as $$
  with recursive p as (select k.slug, k.id, k.slug as under_slug from public.categories k where k.is_active union select p.slug, c.id, c.slug from public.categories c join p on c.parent_id = p.id) select * from p $$;
create function public.search_products(p_locale text, p_query text default null, p_category text default null, p_moq_from int default null, p_moq_to int default null,
  p_made text[] default null, p_lead int default null, p_currency text default null, p_price_from numeric default null, p_price_to numeric default null, p_cities text[] default null,
  p_sort text default 'best', p_limit int default 24, p_offset int default 0, p_supplier uuid default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  with sup as materialized (select s.id, s.track, c.slug as city from public.suppliers s left join public.cities c on c.id = s.city_id
    where (p_supplier is null or s.id = p_supplier) and app.is_public_supplier(s.id)),
  hit as materialized (select * from app.matches(p_query, true) where coalesce(trim(p_query), '') <> ''),
  base as materialized (select p.id, p.moq, p.status, p.lead_time_max_days as lead, p.published_at, coalesce(h.score, 0) as score, s.track, s.city, k.slug as category,
      p_category is null or p.category_id in (select app.category_tree(p_category)) as f_category,
      (p_moq_from is null or p.moq >= p_moq_from) and (p_moq_to is null or p.moq <= p_moq_to) as f_moq,
      p_made is null or s.track = any (p_made) as f_made,
      p_lead is null or coalesce(p.lead_time_max_days <= p_lead, false) as f_lead,
      (p_price_from is null and p_price_to is null) or coalesce(p.currency_code = p_currency and p.price_min <= coalesce(p_price_to, p.price_min)
        and coalesce(p.price_max, p.price_min) >= coalesce(p_price_from, 0), false) as f_price,
      p_cities is null or coalesce(s.city = any (p_cities), false) as f_city
    from public.products p join sup s on s.id = p.supplier_id join public.categories k on k.id = p.category_id left join hit h on h.id = p.id
    where p.status <> 'draft' and p.hidden_at is null and (coalesce(trim(p_query), '') = '' or h.id is not null)),
  shown as (select *, row_number() over (order by status = 'not_taking_orders', case when p_sort = 'moq' then moq end, case when p_sort = 'lead' then lead end nulls last, score desc, published_at desc, id) as n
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

create function public.search_suppliers(p_locale text, p_query text default null, p_category text default null, p_made text[] default null, p_cities text[] default null, p_limit int default 24, p_offset int default 0)
returns jsonb language sql stable security definer set search_path = '' as $$
  with hit as materialized (select * from app.matches(p_query, false) where coalesce(trim(p_query), '') <> ''),
  base as materialized (select s.id, s.track, c.slug as city, coalesce(h.score, 0) as score, st.approved_at,
      p_category is null or exists (select 1 from public.supplier_categories sc where sc.supplier_id = s.id and sc.category_id in (select app.category_tree(p_category))) as f_category,
      p_made is null or s.track = any (p_made) as f_made, p_cities is null or coalesce(c.slug = any (p_cities), false) as f_city
    from public.suppliers s join public.supplier_state st on st.supplier_id = s.id left join public.cities c on c.id = s.city_id left join hit h on h.id = s.id
    where app.is_public_supplier(s.id) and (coalesce(trim(p_query), '') = '' or h.id is not null)),
  shown as (select *, row_number() over (order by score desc, approved_at desc, id) as n from base where f_category and f_made and f_city)
  select jsonb_build_object('total', (select count(*) from shown), 'similar', coalesce((select bool_or(typo) from hit), false),
    'items', (select coalesce(jsonb_agg(app.supplier_card(x.id, p_locale) order by x.n), '[]') from shown x where x.n > greatest(p_offset, 0) and x.n <= greatest(p_offset, 0) + least(greatest(p_limit, 1), 48)),
    'category', (select coalesce(jsonb_object_agg(g, c), '{}') from (select k.slug as g, count(distinct b.id) as c from base b join public.supplier_categories sc on sc.supplier_id = b.id join app.category_pairs() k on k.under_id = sc.category_id where f_made and f_city group by 1) x),
    'made', (select coalesce(jsonb_object_agg(g, c), '{}') from (select track as g, count(*) as c from base where track is not null and f_category and f_city group by 1) x),
    'city', (select coalesce(jsonb_object_agg(g, c), '{}') from (select city as g, count(*) as c from base where city is not null and f_category and f_made group by 1) x),
    'without', (select jsonb_build_object('category', count(*) filter (where f_made and f_city), 'made', count(*) filter (where f_category and f_city), 'city', count(*) filter (where f_category and f_made)) from base)) $$;

create function public.supplier_page(p_supplier uuid, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select app.supplier_card(s.id, p_locale) || jsonb_build_object('about', d.about, 'aboutLocale', d.locale,
    'interviewOn', v.interview_passed_on, 'qualityOn', v.quality_passed_on, 'lastCheckedOn', v.last_checked_on,
    'photos', (select coalesce(jsonb_agg(ph.id order by ph.uploaded_at), '[]') from public.supplier_photos ph where ph.supplier_id = s.id and ph.on_profile))
  from public.suppliers s join public.supplier_verifications v on v.supplier_id = s.id
  left join lateral (select t.about, t.locale from public.supplier_texts t where t.supplier_id = s.id and t.about is not null order by (t.locale = p_locale) desc, t.locale limit 1) d on true
  where s.id = p_supplier and app.is_public_supplier(s.id) $$;
create function public.product_page(p_product uuid, p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select app.product_card(p.id, p_locale) || jsonb_build_object('description', d.description, 'descriptionLocale', d.locale, 'samples', p.sample_available,
    'category', app.local_name(k.names, p_locale), 'categorySlug', k.slug,
    'options', (select coalesce(jsonb_agg(app.local_name(o.names, p_locale) order by o.sort_order), '[]') from public.product_customisations pc join public.customisation_options o on o.code = pc.option_code where pc.product_id = p.id),
    'photos', (select coalesce(jsonb_agg(ph.id order by ph.position, ph.uploaded_at), '[]') from public.product_photos ph where ph.product_id = p.id),
    'maker', public.supplier_page(p.supplier_id, p_locale))
  from public.products p join public.categories k on k.id = p.category_id
  left join lateral (select t.description, t.locale from public.product_texts t where t.product_id = p.id and t.description is not null order by (t.locale = p_locale) desc, t.locale limit 1) d on true
  where p.id = p_product and app.is_public_product(p.id) $$;
-- Saved things that are hidden now are only counted.
create function public.my_saved(p_locale text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'suppliers', (select coalesce(jsonb_agg(app.supplier_card(supplier_id, p_locale) order by created_at desc) filter (where app.is_public_supplier(supplier_id)), '[]') from public.saved_suppliers where user_id = (select auth.uid())),
    'products', (select coalesce(jsonb_agg(app.product_card(product_id, p_locale) order by created_at desc) filter (where app.is_public_product(product_id)), '[]') from public.saved_products where user_id = (select auth.uid())),
    'hiddenSuppliers', (select count(*) from public.saved_suppliers where user_id = (select auth.uid()) and not app.is_public_supplier(supplier_id)),
    'hiddenProducts', (select count(*) from public.saved_products where user_id = (select auth.uid()) and not app.is_public_product(product_id))) $$;

-- ---------------------------------------------------------------- what suppliers do. Staff may manage products.
create function app.lock_product(p_product uuid) returns public.products language plpgsql security definer set search_path = '' as $$
declare p public.products; v_state public.supplier_state;
begin
  select * into p from public.products where id = p_product for update;
  if p.id is null or not app.is_member(p.supplier_id) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into v_state from public.supplier_state where supplier_id = p.supplier_id;
  if v_state.approved_at is null or v_state.suspended_at is not null then raise exception 'not_approved' using errcode = 'P0001'; end if;
  return p;
end $$;
create function public.save_product(p_supplier uuid, p_product uuid, p_names jsonb, p_descriptions jsonb, p_category uuid, p_moq int, p_unit text, p_price_min numeric, p_price_max numeric,
  p_currency text, p_lead_min int, p_lead_max int, p_samples boolean, p_options text[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_product; v_old public.products; v_state public.supplier_state; l text;
begin
  if not app.is_member(p_supplier) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not exists (select 1 from jsonb_each_text(p_names) j(k, v) where trim(v) <> '') then raise exception 'name_required' using errcode = '23514'; end if;
  if v_id is null then
    select * into v_state from public.supplier_state where supplier_id = p_supplier for update;
    if v_state.approved_at is null or v_state.suspended_at is not null then raise exception 'not_approved' using errcode = 'P0001'; end if;
    if (select count(*) from public.products where supplier_id = p_supplier) >= 500 then raise exception 'too_many_products' using errcode = 'P0001'; end if;
  else
    v_old := app.lock_product(v_id);
    if v_old.supplier_id <> p_supplier then raise exception 'not_allowed' using errcode = '42501'; end if;
    if v_old.status <> 'draft' and p_moq is null then raise exception 'moq_required' using errcode = 'P0001'; end if;
  end if;
  if not exists (select 1 from public.categories where id = p_category and (is_active or id = v_old.category_id)) then raise exception 'bad_category' using errcode = '23514'; end if;
  if v_id is null then
    insert into public.products (supplier_id, category_id, moq, moq_unit, price_min, price_max, currency_code, lead_time_min_days, lead_time_max_days, sample_available)
      values (p_supplier, p_category, p_moq, p_unit, p_price_min, p_price_max, case when p_price_min is not null then p_currency end, p_lead_min, p_lead_max, p_samples) returning id into v_id;
  else
    update public.products set category_id = p_category, moq = p_moq, moq_unit = p_unit, price_min = p_price_min, price_max = p_price_max, currency_code = case when p_price_min is not null then p_currency end,
      lead_time_min_days = p_lead_min, lead_time_max_days = p_lead_max, sample_available = p_samples where id = v_id;
  end if;
  foreach l in array array['en', 'ar'] loop
    if nullif(trim(p_names ->> l), '') is null and nullif(trim(p_descriptions ->> l), '') is null then
      delete from public.product_texts where product_id = v_id and locale = l;
    else
      insert into public.product_texts (product_id, locale, name, description) values (v_id, l, nullif(trim(p_names ->> l), ''), nullif(trim(p_descriptions ->> l), ''))
        on conflict (product_id, locale) do update set name = excluded.name, description = excluded.description;
    end if;
  end loop;
  delete from public.product_customisations where product_id = v_id and not option_code = any (coalesce(p_options, '{}'));
  insert into public.product_customisations select v_id, o from unnest(coalesce(p_options, '{}')) o on conflict do nothing;
  return v_id;
end $$;

-- A supplier's first three products wait for an admin. After that, publishing is instant.
create function public.set_product_status(p_product uuid, p_status text) returns text language plpgsql security definer set search_path = '' as $$
declare p public.products := app.lock_product(p_product);
begin
  if p_status = 'draft' then
    update public.products set status = 'draft', review = case when review = 'waiting' then 'none' else review end where id = p.id;
    return 'draft';
  elsif p_status = 'not_taking_orders' then
    if p.status = 'draft' then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
    update public.products set status = p_status where id = p.id;
    return p_status;
  elsif p_status is distinct from 'live' then raise exception 'bad_status' using errcode = '23514';
  end if;
  if p.moq is null then raise exception 'moq_required' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.product_texts where product_id = p.id and name is not null) then raise exception 'name_required' using errcode = '23514'; end if;
  perform 1 from public.supplier_state where supplier_id = p.supplier_id for update; -- two at once count one after the other
  if p.review <> 'approved' and (select count(*) from public.products where supplier_id = p.supplier_id and review = 'approved') < 3 then
    update public.products set review = 'waiting', review_note = null, submitted_at = case when review = 'waiting' then submitted_at else now() end where id = p.id;
    return 'waiting';
  end if;
  update public.products set status = 'live', review = 'approved', review_note = null, published_at = coalesce(published_at, now()) where id = p.id;
  return 'live';
end $$;
-- Returns the files to remove from storage.
create function public.delete_product(p_product uuid) returns text[] language plpgsql security definer set search_path = '' as $$
declare p public.products := app.lock_product(p_product); v text[];
begin
  if p.hidden_at is not null then raise exception 'hidden_by_admin' using errcode = 'P0001'; end if;
  select coalesce(array_agg(storage_path), '{}') into v from public.product_photos where product_id = p.id;
  delete from public.products where id = p.id;
  return v;
end $$;
create function public.add_product_photo(p_product uuid, p_path text) returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.products := app.lock_product(p_product); v uuid;
begin
  if p_path not like p.supplier_id::text || '/%' then raise exception 'bad_path' using errcode = '23514'; end if;
  if (select count(*) from public.product_photos where product_id = p.id) >= 8 then raise exception 'too_many_files' using errcode = 'P0001'; end if;
  insert into public.product_photos (product_id, storage_path, position) values (p.id, p_path, (select coalesce(max(position), 0) + 1 from public.product_photos where product_id = p.id)) returning id into v;
  return v;
end $$;
create function public.remove_product_photo(p_photo uuid) returns text language plpgsql security definer set search_path = '' as $$
declare v public.product_photos;
begin
  select * into v from public.product_photos where id = p_photo;
  perform app.lock_product(v.product_id);
  delete from public.product_photos where id = p_photo;
  return v.storage_path;
end $$;
create function public.make_main_photo(p_photo uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v public.product_photos;
begin
  select * into v from public.product_photos where id = p_photo;
  perform app.lock_product(v.product_id);
  update public.product_photos set position = (select min(position) - 1 from public.product_photos where product_id = v.product_id) where id = p_photo;
end $$;

create function app.lock_profile(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_owner(p_supplier);
  perform 1 from public.supplier_state where supplier_id = p_supplier and approved_at is not null and suspended_at is null for update;
  if not found then raise exception 'not_approved' using errcode = 'P0001'; end if;
end $$;
create function public.save_supplier_about(p_supplier uuid, p_about jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.lock_profile(p_supplier);
  insert into public.supplier_texts (supplier_id, locale, about) select p_supplier, l, nullif(trim(p_about ->> l), '') from unnest(array['en', 'ar']) l
    where nullif(trim(p_about ->> l), '') is not null or exists (select 1 from public.supplier_texts t where t.supplier_id = p_supplier and t.locale = l)
    on conflict (supplier_id, locale) do update set about = excluded.about;
end $$;
create function public.add_profile_photo(p_supplier uuid, p_path text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform app.lock_profile(p_supplier);
  if (select count(*) from public.supplier_photos where supplier_id = p_supplier and kind = 'profile') >= 10 then raise exception 'too_many_files' using errcode = 'P0001'; end if;
  insert into public.supplier_photos (supplier_id, kind, storage_path, on_profile) values (p_supplier, 'profile', p_path, true) returning id into v;
  return v;
end $$;
create function public.show_photo_on_profile(p_photo uuid, p_show boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  select supplier_id into v from public.supplier_photos where id = p_photo;
  perform app.lock_profile(v);
  update public.supplier_photos set on_profile = p_show where id = p_photo;
end $$;
-- Application photos belong to the checks and stay.
create function public.remove_profile_photo(p_photo uuid) returns text language plpgsql security definer set search_path = '' as $$
declare v public.supplier_photos;
begin
  select * into v from public.supplier_photos where id = p_photo;
  perform app.lock_profile(v.supplier_id);
  if v.kind <> 'profile' then raise exception 'not_editable' using errcode = 'P0001'; end if;
  delete from public.supplier_photos where id = p_photo;
  return v.storage_path;
end $$;
create function public.supplier_visibility(p_supplier uuid) returns text language sql stable security definer set search_path = '' as $$
  select app.supplier_access(p_supplier) where app.is_member(p_supplier) or app.is_admin() $$;

-- ---------------------------------------------------------------- what admins do
create function public.review_product(p_product uuid, p_approve boolean, p_note text default null) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform app.require_admin();
  if not p_approve and coalesce(trim(p_note), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  if p_approve then update public.products set review = 'approved', review_note = null, status = 'live', published_at = coalesce(published_at, now()) where id = p_product and review = 'waiting' returning id into v_id;
  else update public.products set review = 'refused', review_note = trim(p_note) where id = p_product and review = 'waiting' returning id into v_id; end if;
  if v_id is null then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin(case when p_approve then 'product_approved' else 'product_refused' end, 'product', p_product, case when p_approve then '{}' else jsonb_build_object('reason', trim(p_note)) end);
end $$;
create function public.hide_product(p_product uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  if coalesce(trim(p_reason), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  update public.products set hidden_at = now(), hidden_reason = trim(p_reason) where id = p_product and hidden_at is null;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin('product_hidden', 'product', p_product, jsonb_build_object('reason', trim(p_reason)));
end $$;
create function public.unhide_product(p_product uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  update public.products set hidden_at = null, hidden_reason = null where id = p_product and hidden_at is not null;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin('product_unhidden', 'product', p_product);
end $$;
create function public.save_category(p_category uuid, p_names jsonb, p_slug text, p_parent uuid, p_terms text, p_sort int, p_active boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid := p_category;
begin
  perform app.require_admin();
  if coalesce(trim(p_names ->> 'en'), '') = '' or coalesce(trim(p_names ->> 'ar'), '') = '' then raise exception 'name_required' using errcode = '23514'; end if;
  if exists (select 1 from public.categories where slug = p_slug and id is distinct from v) then raise exception 'slug_taken' using errcode = 'P0001'; end if;
  if v is not null and p_parent is not null and exists (with recursive down as (select v as id union select c.id from public.categories c join down on c.parent_id = down.id) select 1 from down where id = p_parent) then
    raise exception 'bad_parent' using errcode = 'P0001';
  end if;
  if v is null then
    insert into public.categories (names, slug, parent_id, search_terms, sort_order, is_active) values (p_names, p_slug, p_parent, coalesce(p_terms, ''), coalesce(p_sort, 0), p_active) returning id into v;
  else
    update public.categories set names = p_names, slug = p_slug, parent_id = p_parent, search_terms = coalesce(p_terms, ''), sort_order = coalesce(p_sort, 0), is_active = p_active where id = v;
    if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  end if;
  perform app.log_admin('category_saved', 'category', v, jsonb_build_object('slug', p_slug));
  return v;
end $$;
-- Until Phase E: an admin gives a free period, or records an offline payment, up to and including a day. Never touches approval.
create function public.set_supplier_plan(p_supplier uuid, p_kind text, p_until date, p_zone text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  if p_kind not in ('trial', 'active') then raise exception 'bad_kind' using errcode = '23514'; end if;
  if p_until is null or p_until < (now() at time zone p_zone)::date or p_until > current_date + 1100 then raise exception 'bad_date' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.supplier_state where supplier_id = p_supplier and approved_at is not null) then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  insert into public.supplier_subscriptions (supplier_id, status, current_period_end) values (p_supplier, p_kind, (p_until + 1)::timestamp at time zone p_zone)
    on conflict (supplier_id) do update set status = excluded.status, current_period_end = excluded.current_period_end, grace_ends_at = null;
  perform app.log_admin('plan_set', 'supplier', p_supplier, jsonb_build_object('kind', p_kind, 'until', p_until));
end $$;
create function public.end_supplier_plan(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  update public.supplier_subscriptions set status = 'expired', current_period_end = least(current_period_end, now()), grace_ends_at = null where supplier_id = p_supplier and status <> 'expired';
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin('plan_ended', 'supplier', p_supplier);
end $$;
create function public.searches_without_results(p_days int default 30) returns table (query text, times bigint, last_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_admin();
  return query select e.query, count(*), max(e.created_at) from public.search_events e where e.results = 0 and e.created_at > now() - make_interval(days => least(p_days, 365)) group by 1 order by 2 desc, 3 desc limit 20;
end $$;

-- ---------------------------------------------------------------- counted by the server only
create function public.count_product_view(p_product uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.product_views (product_id, views) select p_product, 1 where app.is_public_product(p_product) on conflict (product_id, day) do update set views = public.product_views.views + 1 $$;

-- 10,000 pages in two languages stay well under what one sitemap may hold.
create function public.sitemap_entries() returns table (path text) language sql stable security definer set search_path = '' as $$
  (select '/search?category=' || slug from public.categories where is_active order by slug)
  union all (select '/suppliers/' || id from public.suppliers where not is_demo and app.is_public_supplier(id) order by created_at desc limit 5000)
  union all (select '/products/' || p.id from public.products p join public.suppliers s on s.id = p.supplier_id where not s.is_demo and app.is_public_product(p.id) order by p.published_at desc limit 10000) $$;

-- ---------------------------------------------------------------- access
alter table public.customisation_options enable row level security;
alter table public.product_customisations enable row level security;
alter table public.product_photos enable row level security;
alter table public.product_views enable row level security;
alter table public.saved_suppliers enable row level security;
alter table public.saved_products enable row level security;
alter table public.search_events enable row level security;
revoke all on public.customisation_options, public.product_customisations, public.product_photos, public.product_views, public.saved_suppliers, public.saved_products, public.search_events from anon, authenticated;
revoke all on app.search_words from public, anon, authenticated;
revoke execute on all functions in schema app from public;

grant select on public.customisation_options, public.product_customisations, public.product_photos, public.supplier_photos to anon, authenticated;
create policy "read" on public.customisation_options for select using (true);
create policy "with product" on public.product_customisations for select using (app.is_public_product(product_id) or app.is_product_member(product_id) or (select app.is_admin()));
create policy "with product" on public.product_photos for select using (app.is_public_product(product_id) or app.is_product_member(product_id) or (select app.is_admin()));
create policy "chosen for the profile" on public.supplier_photos for select using (on_profile and app.is_public_supplier(supplier_id));
grant select on public.product_views to authenticated;
create policy "members" on public.product_views for select to authenticated using (app.is_product_member(product_id) or (select app.is_admin()));
grant select, delete on public.saved_suppliers, public.saved_products to authenticated;
grant insert (supplier_id) on public.saved_suppliers to authenticated;
grant insert (product_id) on public.saved_products to authenticated;
create policy "own" on public.saved_suppliers for select to authenticated using (user_id = (select auth.uid()));
create policy "own" on public.saved_products for select to authenticated using (user_id = (select auth.uid()));
create policy "remove own" on public.saved_suppliers for delete to authenticated using (user_id = (select auth.uid()));
create policy "remove own" on public.saved_products for delete to authenticated using (user_id = (select auth.uid()));
create policy "save public" on public.saved_suppliers for insert to authenticated with check (user_id = (select auth.uid()) and app.is_public_supplier(supplier_id));
create policy "save public" on public.saved_products for insert to authenticated with check (user_id = (select auth.uid()) and app.is_public_product(product_id));

revoke execute on function public.count_product_view(uuid) from public, anon, authenticated;
grant execute on function public.count_product_view(uuid) to service_role;
grant select, insert on public.search_events to service_role;
grant execute on function public.search_products(text, text, text, int, int, text[], int, text, numeric, numeric, text[], text, int, int, uuid),
  public.search_suppliers(text, text, text, text[], text[], int, int), public.supplier_page(uuid, text), public.product_page(uuid, text) to anon, authenticated;
grant execute on function public.my_saved(text), public.supplier_visibility(uuid),
  public.save_product(uuid, uuid, jsonb, jsonb, uuid, int, text, numeric, numeric, text, int, int, boolean, text[]), public.set_product_status(uuid, text), public.delete_product(uuid),
  public.add_product_photo(uuid, text), public.remove_product_photo(uuid), public.make_main_photo(uuid),
  public.save_supplier_about(uuid, jsonb), public.add_profile_photo(uuid, text), public.show_photo_on_profile(uuid, boolean), public.remove_profile_photo(uuid),
  public.review_product(uuid, boolean, text), public.hide_product(uuid, text), public.unhide_product(uuid), public.save_category(uuid, jsonb, text, uuid, text, int, boolean),
  public.set_supplier_plan(uuid, text, date, text), public.end_supplier_plan(uuid), public.searches_without_results(int) to authenticated;

-- Private: the app reads a photo's row as the visitor first, so the policies above decide.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('product-photos', 'product-photos', false, 10485760, array['image/webp']);
