-- Products. Text is one row per language. Screens and write rules arrive in Phase C.

create table public.products (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers on delete cascade,
  category_id uuid not null references public.categories,
  moq int check (moq > 0),
  moq_unit text not null default 'piece',
  price_min numeric(12, 2) check (price_min > 0),
  price_max numeric(12, 2) check (price_max >= price_min),
  currency_code text references public.currencies,
  lead_time_min_days int check (lead_time_min_days > 0),
  lead_time_max_days int check (lead_time_max_days >= lead_time_min_days),
  sample_available boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'live', 'not_taking_orders')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint moq_before_publishing check (status = 'draft' or moq is not null),
  constraint price_needs_currency check (price_min is null or currency_code is not null)
);
create index on public.products (supplier_id);
create index on public.products (category_id) where status = 'live';
create trigger touch before update on public.products for each row execute function app.touch_updated_at();

create table public.product_texts (
  product_id uuid not null references public.products on delete cascade,
  locale text not null references public.languages,
  name text check (char_length(trim(name)) between 1 and 160),
  description text check (char_length(trim(description)) between 1 and 6000),
  primary key (product_id, locale)
);

-- A published product always has a name in at least one language, checked at commit from both sides.
create function app.check_published_name() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if tg_table_name = 'products' then v_id := new.id; else v_id := old.product_id; end if;
  if exists (select 1 from public.products where id = v_id and status <> 'draft')
     and not exists (select 1 from public.product_texts where product_id = v_id and name is not null) then
    raise exception 'name_required' using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger published_name after insert or update of status on public.products
  deferrable initially deferred for each row execute function app.check_published_name();
create constraint trigger published_name after update or delete on public.product_texts
  deferrable initially deferred for each row execute function app.check_published_name();

-- Name and description fall back separately. The returned locale tells the page which lang and dir to set.
create function public.product_text(p_product uuid, p_locale text)
returns table (name text, name_locale text, description text, description_locale text)
language sql stable security invoker set search_path = '' as $$
  select n.name, n.locale, d.description, d.locale from (select 1) one
  left join lateral (select t.name, t.locale from public.product_texts t where t.product_id = p_product and t.name is not null
    order by (t.locale = p_locale) desc, t.locale limit 1) n on true
  left join lateral (select t.description, t.locale from public.product_texts t where t.product_id = p_product and t.description is not null
    order by (t.locale = p_locale) desc, t.locale limit 1) d on true
  where n.name is not null or d.description is not null $$;

create function app.is_public_product(p_product uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.products p where p.id = p_product and p.status <> 'draft' and app.is_public_supplier(p.supplier_id)) $$;
create function app.is_product_member(p_product uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.products p where p.id = p_product and app.is_member(p.supplier_id)) $$;

alter table public.products enable row level security;
alter table public.product_texts enable row level security;
revoke all on public.products, public.product_texts from anon, authenticated;
revoke execute on all functions in schema app from public;
grant select on public.products, public.product_texts to anon, authenticated;
create policy "public or own" on public.products for select using (
  (status <> 'draft' and app.is_public_supplier(supplier_id)) or app.is_member(supplier_id) or (select app.is_admin()));
create policy "public or own" on public.product_texts for select using (
  app.is_public_product(product_id) or app.is_product_member(product_id) or (select app.is_admin()));
grant execute on function app.is_public_product(uuid), app.is_product_member(uuid) to anon, authenticated;
grant execute on function public.product_text(uuid, text) to anon, authenticated;
