-- How long a finished order takes to reach a buyer in the supplier's country. With the lead time it gives the expected delivery for the MOQ.
alter table public.products
  add column delivery_min_days int check (delivery_min_days between 1 and 730),
  add column delivery_max_days int check (delivery_max_days >= delivery_min_days and delivery_max_days <= 730),
  add constraint delivery_from_first check (delivery_max_days is null or delivery_min_days is not null),
  add constraint delivery_needs_lead_time check (delivery_min_days is null or lead_time_min_days is not null); -- half a time would look like the whole time

drop function public.save_product(uuid, uuid, jsonb, jsonb, uuid, int, text, numeric, numeric, text, int, int, boolean, text[]);
CREATE FUNCTION public.save_product(p_supplier uuid, p_product uuid, p_names jsonb, p_descriptions jsonb, p_category uuid, p_moq integer, p_unit text, p_price_min numeric, p_price_max numeric, p_currency text, p_lead_min integer, p_lead_max integer, p_samples boolean, p_options text[], p_delivery_min integer DEFAULT NULL, p_delivery_max integer DEFAULT NULL)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    insert into public.products (supplier_id, category_id, moq, moq_unit, price_min, price_max, currency_code, lead_time_min_days, lead_time_max_days, delivery_min_days, delivery_max_days, sample_available)
      values (p_supplier, p_category, p_moq, p_unit, p_price_min, p_price_max, case when p_price_min is not null then p_currency end, p_lead_min, p_lead_max, p_delivery_min, p_delivery_max, p_samples) returning id into v_id;
  else
    update public.products set category_id = p_category, moq = p_moq, moq_unit = p_unit, price_min = p_price_min, price_max = p_price_max, currency_code = case when p_price_min is not null then p_currency end,
      lead_time_min_days = p_lead_min, lead_time_max_days = p_lead_max, delivery_min_days = p_delivery_min, delivery_max_days = p_delivery_max, sample_available = p_samples where id = v_id;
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
end $function$;
revoke execute on function public.save_product(uuid, uuid, jsonb, jsonb, uuid, int, text, numeric, numeric, text, int, int, boolean, text[], int, int) from public, anon;
grant execute on function public.save_product(uuid, uuid, jsonb, jsonb, uuid, int, text, numeric, numeric, text, int, int, boolean, text[], int, int) to authenticated;
CREATE OR REPLACE FUNCTION public.product_page(p_product uuid, p_locale text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select app.product_card(p.id, p_locale) || jsonb_build_object('description', d.description, 'descriptionLocale', d.locale, 'samples', p.sample_available, 'deliveryMin', p.delivery_min_days, 'deliveryMax', p.delivery_max_days,
    'category', app.local_name(k.names, p_locale), 'categorySlug', k.slug,
    'options', (select coalesce(jsonb_agg(app.local_name(o.names, p_locale) order by o.sort_order), '[]') from public.product_customisations pc join public.customisation_options o on o.code = pc.option_code where pc.product_id = p.id),
    'photos', (select coalesce(jsonb_agg(ph.id order by ph.position, ph.uploaded_at), '[]') from public.product_photos ph where ph.product_id = p.id),
    'maker', public.supplier_page(p.supplier_id, p_locale))
  from public.products p join public.categories k on k.id = p.category_id
  left join lateral (select t.description, t.locale from public.product_texts t where t.product_id = p.id and t.description is not null order by (t.locale = p_locale) desc, t.locale limit 1) d on true
  where p.id = p_product and app.is_public_product(p.id) $function$;
