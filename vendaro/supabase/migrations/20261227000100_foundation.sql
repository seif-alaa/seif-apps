-- Foundation: private helper schema, reference data, people, admins, legal acceptance.
-- Rule for every table: no access unless a grant AND a policy say so.

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- "app" is not exposed by the API. It holds the rules that policies call.
create schema app;
grant usage on schema app to anon, authenticated, service_role;

create function app.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------- reference data
create table public.languages (
  code text primary key check (code ~ '^[a-z]{2}$'),
  name text not null,
  direction text not null check (direction in ('ltr', 'rtl')),
  is_active boolean not null default true
);
insert into public.languages (code, name, direction) values ('en', 'English', 'ltr'), ('ar', 'العربية', 'rtl');

-- Names of reference rows are {"en": "...", "ar": "..."} so a new language is data, not a migration.
create table public.currencies (
  code text primary key check (code ~ '^[A-Z]{3}$'),
  names jsonb not null check (jsonb_typeof(names) = 'object' and names ?& array['en', 'ar']),
  is_active boolean not null default true
);
create table public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),
  names jsonb not null check (jsonb_typeof(names) = 'object' and names ?& array['en', 'ar']),
  is_active boolean not null default true
);
create table public.cities (
  id uuid primary key default gen_random_uuid(),
  country_code text not null references public.countries,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  names jsonb not null check (jsonb_typeof(names) = 'object' and names ?& array['en', 'ar']),
  is_active boolean not null default true,
  unique (country_code, slug)
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  names jsonb not null check (jsonb_typeof(names) = 'object' and names ?& array['en', 'ar']),
  -- Extra product fields this category asks for, e.g. fabric weight for clothing.
  field_schema jsonb not null default '[]' check (jsonb_typeof(field_schema) = 'array'),
  sort_order int not null default 0,
  is_active boolean not null default true,
  check (parent_id is distinct from id)
);
create index on public.categories (parent_id);

insert into public.currencies (code, names) values
  ('EGP', '{"en":"Egyptian pound","ar":"جنيه مصري"}'), ('USD', '{"en":"US dollar","ar":"دولار أمريكي"}');
insert into public.countries (code, names) values ('EG', '{"en":"Egypt","ar":"مصر"}');
insert into public.cities (country_code, slug, names) values
  ('EG', 'cairo', '{"en":"Cairo","ar":"القاهرة"}'),
  ('EG', 'giza', '{"en":"Giza","ar":"الجيزة"}'),
  ('EG', 'alexandria', '{"en":"Alexandria","ar":"الإسكندرية"}'),
  ('EG', 'mahalla-al-kubra', '{"en":"El Mahalla El Kubra","ar":"المحلة الكبرى"}'),
  ('EG', '10th-of-ramadan', '{"en":"10th of Ramadan City","ar":"العاشر من رمضان"}'),
  ('EG', 'port-said', '{"en":"Port Said","ar":"بورسعيد"}');
insert into public.categories (slug, names) values ('clothing', '{"en":"Clothing","ar":"ملابس"}');
insert into public.categories (parent_id, slug, names, sort_order)
  select c.id, v.slug, v.names::jsonb, v.n from public.categories c,
  (values ('caps', '{"en":"Caps","ar":"كابات"}', 1), ('hoodies', '{"en":"Hoodies","ar":"هوديز"}', 2),
          ('t-shirts', '{"en":"T-shirts","ar":"تيشيرتات"}', 3)) v(slug, names, n)
  where c.slug = 'clothing';

-- ---------------------------------------------------------------- people
-- Every account can buy. Selling comes from supplier_members. Admin comes from admins.
-- Email stays in auth.users. Phone is here and readable by its owner and admins only.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text check (char_length(display_name) between 1 and 80),
  company_name text check (char_length(company_name) between 1 and 120),
  phone text check (phone ~ '^\+?[0-9 ()-]{6,24}$'),
  locale text not null default 'en' references public.languages,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger touch before update on public.profiles for each row execute function app.touch_updated_at();

-- No client role can write here, whatever policy is added later. Use scripts/admin-create.mjs.
create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create function app.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;

create table public.admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.admin_log (created_at desc);

-- ---------------------------------------------------------------- terms and deletion
create table public.legal_documents (
  kind text not null check (kind in ('terms', 'privacy')),
  version text not null,
  published_at timestamptz not null default now(),
  primary key (kind, version)
);
insert into public.legal_documents (kind, version) values ('terms', 'draft-1'), ('privacy', 'draft-1');

create view public.current_legal_documents with (security_invoker = true) as
  select distinct on (kind) kind, version from public.legal_documents
  where published_at <= now() order by kind, published_at desc;

create table public.terms_acceptances (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,
  version text not null,
  locale text not null references public.languages,
  accepted_at timestamptz not null default now(),
  primary key (user_id, kind, version),
  foreign key (kind, version) references public.legal_documents
);

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  reason text check (char_length(reason) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'cancelled', 'completed')),
  requested_at timestamptz not null default now(),
  closed_at timestamptz
);
create unique index one_pending_deletion on public.account_deletion_requests (user_id) where status = 'pending';

-- Used by the server only (service role). Keys are hashed before they get here.
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);
create function public.hit_rate_limit(p_key text, p_max int, p_window_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
        v_hits int;
begin
  delete from public.rate_limits where window_start < now() - interval '1 day';
  insert into public.rate_limits as r (key, window_start) values (p_key, v_start)
    on conflict (key, window_start) do update set hits = r.hits + 1 returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- ---------------------------------------------------------------- new accounts
create function app.accept_current_terms(p_user uuid, p_locale text) returns void
language sql security definer set search_path = '' as $$
  insert into public.terms_acceptances (user_id, kind, version, locale)
  select p_user, kind, version, p_locale from public.current_legal_documents
  on conflict do nothing $$;

-- User metadata is written by the visitor, so only harmless fields are read from it.
create function app.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_locale text;
begin
  select code into v_locale from public.languages where code = new.raw_user_meta_data ->> 'locale';
  v_locale := coalesce(v_locale, 'en');
  insert into public.profiles (id, display_name, locale)
    values (new.id, nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80), ''), v_locale);
  if new.raw_user_meta_data ->> 'accepted_terms' = 'true' then
    perform app.accept_current_terms(new.id, v_locale);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function app.handle_new_user();

create function public.accept_terms(p_locale text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  perform app.accept_current_terms((select auth.uid()), p_locale);
end $$;

create function public.has_accepted_terms() returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.current_legal_documents d where not exists (
      select 1 from public.terms_acceptances a
      where a.user_id = (select auth.uid()) and a.kind = d.kind and a.version = d.version)) $$;

create function public.request_account_deletion(p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  insert into public.account_deletion_requests (user_id, reason)
    values ((select auth.uid()), nullif(trim(p_reason), '')) on conflict do nothing;
end $$;
create function public.cancel_account_deletion() returns void
language sql security definer set search_path = '' as $$
  update public.account_deletion_requests set status = 'cancelled', closed_at = now()
  where user_id = (select auth.uid()) and status = 'pending' $$;

-- ---------------------------------------------------------------- access
alter table public.languages enable row level security;
alter table public.currencies enable row level security;
alter table public.countries enable row level security;
alter table public.cities enable row level security;
alter table public.categories enable row level security;
alter table public.legal_documents enable row level security;
alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.admin_log enable row level security;
alter table public.terms_acceptances enable row level security;
alter table public.account_deletion_requests enable row level security;
alter table public.rate_limits enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema app from public;

grant select on public.languages, public.currencies, public.countries, public.cities, public.categories,
  public.legal_documents, public.current_legal_documents to anon, authenticated;
create policy "read" on public.languages for select using (is_active);
create policy "read" on public.currencies for select using (is_active);
create policy "read" on public.countries for select using (is_active);
create policy "read" on public.cities for select using (is_active);
create policy "read" on public.categories for select using (is_active);
create policy "read" on public.legal_documents for select using (published_at <= now());

grant select, update (display_name, company_name, phone, locale) on public.profiles to authenticated;
create policy "read own" on public.profiles for select to authenticated using (id = (select auth.uid()) or (select app.is_admin()));
create policy "update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select on public.admins, public.admin_log, public.terms_acceptances, public.account_deletion_requests to authenticated;
create policy "read own" on public.admins for select to authenticated using (user_id = (select auth.uid()));
create policy "admins read" on public.admin_log for select to authenticated using ((select app.is_admin()));
create policy "read own" on public.terms_acceptances for select to authenticated using (user_id = (select auth.uid()) or (select app.is_admin()));
create policy "read own" on public.account_deletion_requests for select to authenticated using (user_id = (select auth.uid()) or (select app.is_admin()));

grant execute on function app.is_admin() to anon, authenticated;
grant execute on function public.accept_terms(text), public.has_accepted_terms(),
  public.request_account_deletion(text), public.cancel_account_deletion() to authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
