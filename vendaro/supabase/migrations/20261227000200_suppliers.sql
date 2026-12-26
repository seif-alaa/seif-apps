-- Supplier companies, separate from the people who run them.

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  slug text unique check (slug ~ '^[a-z0-9-]+$'),
  track text check (track in ('own_factory', 'without_factory')),
  country_code text references public.countries,
  city_id uuid references public.cities,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger touch before update on public.suppliers for each row execute function app.touch_updated_at();

create table public.supplier_texts (
  supplier_id uuid not null references public.suppliers on delete cascade,
  locale text not null references public.languages,
  display_name text check (char_length(trim(display_name)) between 1 and 120),
  about text check (char_length(trim(about)) between 1 and 4000),
  primary key (supplier_id, locale)
);

-- Launch has one owner per company. Staff rows already work in every rule below.
create table public.supplier_members (
  supplier_id uuid not null references public.suppliers on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'staff' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  primary key (supplier_id, user_id)
);
create index on public.supplier_members (user_id);

-- Never public. Legal name and factory address change only through save_supplier_details().
create table public.supplier_private (
  supplier_id uuid primary key references public.suppliers on delete cascade,
  legal_name text check (char_length(legal_name) between 1 and 200),
  factory_address text check (char_length(factory_address) between 1 and 500),
  contact_name text check (char_length(contact_name) between 1 and 80),
  contact_email text check (char_length(contact_email) <= 254 and contact_email ~ '^[^@\s]+@[^@\s]+$'),
  contact_phone text check (contact_phone ~ '^\+?[0-9 ()-]{6,24}$')
);

-- What the badge panel shows. Public with the supplier.
create table public.supplier_verifications (
  supplier_id uuid primary key references public.suppliers on delete cascade,
  interview_passed_on date,
  quality_passed_on date,
  last_checked_on date
);

-- Approval, suspension and re-check. Seen by members and admins, written by admins only.
create table public.supplier_state (
  supplier_id uuid primary key references public.suppliers on delete cascade,
  approved_at timestamptz,
  suspended_at timestamptz,
  suspended_reason text,
  recheck_on date
);

create table public.supplier_subscriptions (
  supplier_id uuid primary key references public.suppliers on delete cascade,
  status text not null check (status in ('trial', 'active', 'payment_failed', 'cancelled', 'expired')),
  current_period_end timestamptz not null,
  grace_ends_at timestamptz,
  updated_at timestamptz not null default now(),
  check (status <> 'payment_failed' or grace_ends_at is not null)
);
create trigger touch before update on public.supplier_subscriptions for each row execute function app.touch_updated_at();

create table public.supplier_change_requests (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers on delete cascade,
  requested_by uuid references auth.users on delete set null,
  legal_name text check (char_length(legal_name) between 1 and 200),
  factory_address text check (char_length(factory_address) between 1 and 500),
  track text check (track in ('own_factory', 'without_factory')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  decision_note text check (char_length(decision_note) <= 1000),
  decided_by uuid references auth.users on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_pending_change on public.supplier_change_requests (supplier_id) where status = 'pending';

create table public.supplier_documents (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers on delete cascade,
  kind text not null check (kind in ('commercial_register', 'tax_card', 'factory_licence', 'other')),
  storage_path text not null unique,
  status text not null check (status in ('current', 'pending', 'replaced', 'rejected')),
  change_request_id uuid references public.supplier_change_requests on delete set null,
  uploaded_at timestamptz not null default now(),
  check (storage_path like supplier_id::text || '/%'),
  check (status <> 'pending' or change_request_id is not null)
);
create index on public.supplier_documents (supplier_id);

-- ---------------------------------------------------------------- the rules
create function app.is_member(p_supplier uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.supplier_members where supplier_id = p_supplier and user_id = (select auth.uid())) $$;
create function app.is_owner(p_supplier uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.supplier_members where supplier_id = p_supplier and user_id = (select auth.uid()) and role = 'owner') $$;

-- THE visibility rule. Dates are compared on every read, so nothing depends on a scheduled job.
create function app.supplier_access(p_supplier uuid) returns text language sql stable security definer set search_path = '' as $$
  select case
    when st.suspended_at is not null then 'suspended'
    when st.approved_at is null or v.interview_passed_on is null or v.quality_passed_on is null then 'not_approved'
    when sub.status in ('trial', 'active', 'cancelled') and sub.current_period_end > now() then 'public'
    when sub.status = 'payment_failed' and sub.grace_ends_at > now() then 'public'
    else 'expired' end
  from public.suppliers s
  left join public.supplier_state st on st.supplier_id = s.id
  left join public.supplier_verifications v on v.supplier_id = s.id
  left join public.supplier_subscriptions sub on sub.supplier_id = s.id
  where s.id = p_supplier $$;
create function app.is_public_supplier(p_supplier uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(app.supplier_access(p_supplier) = 'public', false) $$;

-- ---------------------------------------------------------------- actions
create function public.create_supplier_company(p_display_name text, p_locale text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_id uuid;
begin
  if v_user is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0)); -- two clicks, one company
  if exists (select 1 from public.supplier_members where user_id = v_user) then
    raise exception 'already_has_company' using errcode = 'P0001';
  end if;
  insert into public.suppliers default values returning id into v_id;
  insert into public.supplier_texts (supplier_id, locale, display_name) values (v_id, p_locale, trim(p_display_name));
  insert into public.supplier_private (supplier_id) values (v_id);
  insert into public.supplier_state (supplier_id) values (v_id);
  insert into public.supplier_verifications (supplier_id) values (v_id);
  insert into public.supplier_members (supplier_id, user_id, role) values (v_id, v_user, 'owner');
  return v_id;
end $$;

create function app.pending_change(p_supplier uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.supplier_change_requests (supplier_id, requested_by) values (p_supplier, (select auth.uid()))
    on conflict (supplier_id) where status = 'pending' do nothing;
  select id into v_id from public.supplier_change_requests where supplier_id = p_supplier and status = 'pending' for update;
  return v_id;
end $$;

-- Before approval: saves. After approval: the live record stays as it is and an admin reviews the change.
-- Null means "not changing this field".
create function public.save_supplier_details(p_supplier uuid, p_legal_name text default null, p_factory_address text default null, p_track text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_id uuid; cur record;
begin
  if not app.is_owner(p_supplier) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select p.legal_name, p.factory_address, s.track, st.approved_at into cur
    from public.suppliers s join public.supplier_private p on p.supplier_id = s.id
    join public.supplier_state st on st.supplier_id = s.id where s.id = p_supplier for update of st;
  if cur.approved_at is null then
    update public.supplier_private set legal_name = coalesce(p_legal_name, legal_name),
      factory_address = coalesce(p_factory_address, factory_address) where supplier_id = p_supplier;
    update public.suppliers set track = coalesce(p_track, track) where id = p_supplier;
    return 'saved';
  end if;
  v_id := app.pending_change(p_supplier);
  -- Typing the live value again takes that field out of the request.
  update public.supplier_change_requests set
    legal_name = case when p_legal_name is null then legal_name else nullif(p_legal_name, cur.legal_name) end,
    factory_address = case when p_factory_address is null then factory_address else nullif(p_factory_address, cur.factory_address) end,
    track = case when p_track is null then track else nullif(p_track, cur.track) end
    where id = v_id;
  update public.supplier_change_requests r set status = 'withdrawn', decided_at = now()
    where id = v_id and legal_name is null and factory_address is null and track is null
    and not exists (select 1 from public.supplier_documents d where d.change_request_id = r.id and d.status = 'pending');
  return case when found then 'saved' else 'in_review' end;
end $$;

create function public.add_supplier_document(p_supplier uuid, p_kind text, p_path text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_approved boolean;
begin
  if not app.is_owner(p_supplier) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select approved_at is not null into v_approved from public.supplier_state where supplier_id = p_supplier for update;
  if v_approved then
    insert into public.supplier_documents (supplier_id, kind, storage_path, status, change_request_id)
      values (p_supplier, p_kind, p_path, 'pending', app.pending_change(p_supplier));
    return 'in_review';
  end if;
  insert into public.supplier_documents (supplier_id, kind, storage_path, status) values (p_supplier, p_kind, p_path, 'current');
  return 'saved';
end $$;

create function public.review_supplier_change(p_request uuid, p_approve boolean, p_note text default null, p_recheck_on date default null)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.supplier_change_requests;
begin
  if not app.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into r from public.supplier_change_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'not_pending' using errcode = 'P0001'; end if;
  if not p_approve and coalesce(trim(p_note), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;

  if p_approve then
    update public.supplier_private set legal_name = coalesce(r.legal_name, legal_name),
      factory_address = coalesce(r.factory_address, factory_address) where supplier_id = r.supplier_id;
    update public.suppliers set track = coalesce(r.track, track) where id = r.supplier_id;
    update public.supplier_documents d set status = 'replaced' where d.supplier_id = r.supplier_id and d.status = 'current'
      and d.kind in (select n.kind from public.supplier_documents n where n.change_request_id = r.id and n.status = 'pending');
    update public.supplier_documents set status = 'current' where change_request_id = r.id and status = 'pending';
    update public.supplier_verifications set last_checked_on = current_date where supplier_id = r.supplier_id;
    update public.supplier_state set recheck_on = p_recheck_on where supplier_id = r.supplier_id;
  else
    update public.supplier_documents set status = 'rejected' where change_request_id = r.id and status = 'pending';
  end if;
  update public.supplier_change_requests set status = case when p_approve then 'approved' else 'rejected' end,
    decision_note = p_note, decided_by = (select auth.uid()), decided_at = now() where id = r.id;
  insert into public.admin_log (admin_id, action, target_type, target_id, details)
    values ((select auth.uid()), case when p_approve then 'supplier_change_approved' else 'supplier_change_rejected' end,
      'supplier', r.supplier_id::text, jsonb_build_object('request', r.id));
end $$;

-- ---------------------------------------------------------------- access
alter table public.suppliers enable row level security;
alter table public.supplier_texts enable row level security;
alter table public.supplier_members enable row level security;
alter table public.supplier_private enable row level security;
alter table public.supplier_verifications enable row level security;
alter table public.supplier_state enable row level security;
alter table public.supplier_subscriptions enable row level security;
alter table public.supplier_change_requests enable row level security;
alter table public.supplier_documents enable row level security;

revoke all on public.suppliers, public.supplier_texts, public.supplier_members, public.supplier_private,
  public.supplier_verifications, public.supplier_state, public.supplier_subscriptions,
  public.supplier_change_requests, public.supplier_documents from anon, authenticated;
revoke execute on all functions in schema app from public;

grant select on public.suppliers, public.supplier_texts, public.supplier_verifications to anon, authenticated;
create policy "public or own" on public.suppliers for select using (app.is_public_supplier(id) or app.is_member(id) or (select app.is_admin()));
create policy "public or own" on public.supplier_texts for select using (app.is_public_supplier(supplier_id) or app.is_member(supplier_id) or (select app.is_admin()));
create policy "public or own" on public.supplier_verifications for select using (app.is_public_supplier(supplier_id) or app.is_member(supplier_id) or (select app.is_admin()));

grant select on public.supplier_members, public.supplier_private, public.supplier_state, public.supplier_subscriptions,
  public.supplier_change_requests, public.supplier_documents to authenticated;
create policy "own team" on public.supplier_members for select to authenticated using (app.is_member(supplier_id) or (select app.is_admin()));
create policy "members" on public.supplier_state for select to authenticated using (app.is_member(supplier_id) or (select app.is_admin()));
create policy "members" on public.supplier_subscriptions for select to authenticated using (app.is_member(supplier_id) or (select app.is_admin()));
-- Legal and contact details: owners, not staff.
create policy "owner" on public.supplier_private for select to authenticated using (app.is_owner(supplier_id) or (select app.is_admin()));
create policy "owner" on public.supplier_change_requests for select to authenticated using (app.is_owner(supplier_id) or (select app.is_admin()));
create policy "owner" on public.supplier_documents for select to authenticated using (app.is_owner(supplier_id) or (select app.is_admin()));
grant update (contact_name, contact_email, contact_phone) on public.supplier_private to authenticated;
create policy "owner updates contact" on public.supplier_private for update to authenticated using (app.is_owner(supplier_id)) with check (app.is_owner(supplier_id));

grant execute on function app.is_member(uuid), app.is_owner(uuid), app.is_public_supplier(uuid) to anon, authenticated;
grant execute on function public.create_supplier_company(text, text), public.save_supplier_details(uuid, text, text, text),
  public.add_supplier_document(uuid, text, text), public.review_supplier_change(uuid, boolean, text, date) to authenticated;

-- Private bucket. Files are only ever read by the owner or an admin; uploads go through the server (Phase B).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('supplier-documents', 'supplier-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
create policy "supplier documents: owner or admin reads" on storage.objects for select to authenticated using (
  bucket_id = 'supplier-documents' and ((select app.is_admin()) or exists (
    select 1 from public.supplier_members m where m.user_id = (select auth.uid()) and m.role = 'owner'
    and m.supplier_id::text = (storage.foldername(name))[1])));
