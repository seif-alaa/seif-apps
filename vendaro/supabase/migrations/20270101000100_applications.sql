-- Phase B: supplier applications, interviews, checks, approval, suspension.
-- Suppliers and admins act only through the functions below. No table here takes direct writes.

create table public.units (
  code text primary key check (code ~ '^[a-z_]+$'),
  names jsonb not null check (jsonb_typeof(names) = 'object' and names ?& array['en', 'ar']),
  sort_order int not null default 0
);
insert into public.units values ('piece', '{"en":"pcs","ar":"قطعة"}', 1), ('set', '{"en":"sets","ar":"طقم"}', 2),
  ('kg', '{"en":"kg","ar":"كيلو"}', 3), ('metre', '{"en":"m","ar":"متر"}', 4);
alter table public.products add foreign key (moq_unit) references public.units;
alter table public.sourcing_requests add foreign key (unit) references public.units;

-- What the supplier makes. Public with the supplier.
create table public.supplier_categories (
  supplier_id uuid not null references public.suppliers on delete cascade,
  category_id uuid not null references public.categories on delete restrict,
  primary key (supplier_id, category_id)
);
create index on public.supplier_categories (category_id);

-- One row per attempt. Names, legal and contact details stay in their own tables.
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers on delete cascade,
  status text not null default 'draft' check (status in ('draft', 'applied', 'interview', 'quality_check', 'approved', 'rejected')),
  moq_min int check (moq_min > 0),
  moq_max int check (moq_max >= moq_min),
  unit text not null default 'piece' references public.units,
  lead_time_min_days int check (lead_time_min_days between 1 and 730),
  lead_time_max_days int check (lead_time_max_days between lead_time_min_days and 730),
  machines text check (char_length(machines) between 1 and 2000),
  monthly_capacity int check (monthly_capacity > 0),
  sourcing_method text check (char_length(sourcing_method) between 1 and 2000),
  makers text check (char_length(makers) between 1 and 2000),
  submitted_at timestamptz,
  decided_at timestamptz,
  rejected_from text check (rejected_from in ('applied', 'interview', 'quality_check')),
  rejection_reason text check (char_length(rejection_reason) between 1 and 2000),
  reapply_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'rejected' or (rejection_reason is not null and reapply_on is not null and rejected_from is not null)),
  check (status = 'draft' or submitted_at is not null)
);
create trigger touch before update on public.applications for each row execute function app.touch_updated_at();
create unique index one_open_application on public.applications (supplier_id) where status <> 'rejected';
create index on public.applications (status, submitted_at);

create table public.supplier_photos (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.suppliers on delete cascade,
  kind text not null check (kind in ('sample', 'factory')),
  storage_path text not null unique check (storage_path like supplier_id::text || '/%'),
  uploaded_at timestamptz not null default now()
);
create index on public.supplier_photos (supplier_id);

-- History the supplier may see. Never holds notes.
create table public.application_events (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.applications on delete cascade,
  kind text not null check (kind in ('submitted', 'invited', 'interview_booked', 'interview_cancelled', 'interview_passed',
    'quality_passed', 'info_requested', 'info_answered', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
create index on public.application_events (application_id, id);

-- Admins only.
create table public.application_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications on delete cascade,
  kind text not null check (kind in ('general', 'interview', 'quality')),
  checked_on date,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  author_id uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'general') = (checked_on is null))
);
create index on public.application_notes (application_id, created_at);

create table public.information_requests (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications on delete cascade,
  message text not null check (char_length(trim(message)) between 1 and 2000),
  answer text check (char_length(answer) <= 2000),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create unique index one_open_information_request on public.information_requests (application_id) where answered_at is null;
create index on public.information_requests (application_id);

create table public.interview_slots (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  minutes int not null check (minutes between 10 and 240),
  method text not null check (method in ('call', 'video', 'visit')),
  -- A link, a number or an address. Shown only to the supplier who booked.
  place text not null check (char_length(trim(place)) between 1 and 500),
  created_by uuid references auth.users on delete set null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index no_double_slots on public.interview_slots (created_by, starts_at) where cancelled_at is null;
create index on public.interview_slots (starts_at) where cancelled_at is null;

create table public.interview_bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.interview_slots on delete cascade,
  application_id uuid not null references public.applications on delete cascade,
  booked_at timestamptz not null default now(),
  cancelled_at timestamptz
);
create unique index one_booking_per_slot on public.interview_bookings (slot_id) where cancelled_at is null;
create unique index one_booking_per_application on public.interview_bookings (application_id) where cancelled_at is null;

-- ---------------------------------------------------------------- helpers
create function app.require_admin() returns void language plpgsql stable security definer set search_path = '' as $$
begin if not app.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if; end $$;
create function app.require_owner(p_supplier uuid) returns void language plpgsql stable security definer set search_path = '' as $$
begin if not app.is_owner(p_supplier) then raise exception 'not_allowed' using errcode = '42501'; end if; end $$;
create function app.log_admin(p_action text, p_type text, p_target uuid, p_details jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_log (admin_id, action, target_type, target_id, details) values ((select auth.uid()), p_action, p_type, p_target::text, p_details) $$;
create function app.add_event(p_application uuid, p_kind text) returns void language sql security definer set search_path = '' as $$
  insert into public.application_events (application_id, kind) values (p_application, p_kind) $$;
create function app.application_supplier(p_application uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select supplier_id from public.applications where id = p_application $$;

-- Locks the application so two actions cannot cross, and checks its stage.
create function app.lock_application(p_application uuid, variadic p_stages text[]) returns public.applications
language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  select * into a from public.applications where id = p_application for update;
  if a.id is null or not a.status = any (p_stages) then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  return a;
end $$;

-- Before approval, details change only while writing the application or answering a question from an admin.
create function app.lock_editable(p_supplier uuid) returns public.applications
language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  perform app.require_owner(p_supplier);
  select * into a from public.applications where supplier_id = p_supplier and status not in ('approved', 'rejected') for update;
  if a.id is null or (a.status <> 'draft' and not exists (
    select 1 from public.information_requests r where r.application_id = a.id and r.answered_at is null)) then
    raise exception 'not_editable' using errcode = 'P0001';
  end if;
  return a;
end $$;

-- ---------------------------------------------------------------- writing the application
create or replace function public.create_supplier_company(p_display_name text, p_locale text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_id uuid;
begin
  if v_user is null then raise exception 'not_signed_in' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if exists (select 1 from public.supplier_members where user_id = v_user) then
    raise exception 'already_has_company' using errcode = 'P0001';
  end if;
  insert into public.suppliers default values returning id into v_id;
  insert into public.supplier_texts (supplier_id, locale, display_name) values (v_id, p_locale, trim(p_display_name));
  insert into public.supplier_private (supplier_id) values (v_id);
  insert into public.supplier_state (supplier_id) values (v_id);
  insert into public.supplier_verifications (supplier_id) values (v_id);
  insert into public.supplier_members (supplier_id, user_id, role) values (v_id, v_user, 'owner');
  insert into public.applications (supplier_id) values (v_id);
  return v_id;
end $$;
insert into public.applications (supplier_id)
  select s.supplier_id from public.supplier_state s where s.approved_at is null
  and not exists (select 1 from public.applications a where a.supplier_id = s.supplier_id);

-- p_names is {"en": "...", "ar": "..."}. An empty name removes that language.
create function public.save_application_company(p_supplier uuid, p_names jsonb, p_legal_name text, p_track text, p_city uuid,
  p_contact_name text, p_contact_email text, p_contact_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.lock_editable(p_supplier);
  if not exists (select 1 from jsonb_each_text(p_names) where nullif(trim(value), '') is not null) then
    raise exception 'name_required' using errcode = '23514';
  end if;
  insert into public.supplier_texts (supplier_id, locale, display_name)
    select p_supplier, key, nullif(trim(value), '') from jsonb_each_text(p_names)
    on conflict (supplier_id, locale) do update set display_name = excluded.display_name;
  update public.suppliers set track = p_track, city_id = p_city, country_code = (select country_code from public.cities where id = p_city) where id = p_supplier;
  update public.supplier_private set legal_name = p_legal_name, contact_name = p_contact_name,
    contact_email = p_contact_email, contact_phone = p_contact_phone where supplier_id = p_supplier;
  update public.applications set updated_at = now() where supplier_id = p_supplier and status not in ('approved', 'rejected');
end $$;

create function public.save_application_production(p_supplier uuid, p_categories uuid[], p_moq_min int, p_moq_max int, p_unit text,
  p_lead_min int, p_lead_max int, p_factory_address text, p_machines text, p_capacity int, p_sourcing_method text, p_makers text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  a := app.lock_editable(p_supplier);
  delete from public.supplier_categories where supplier_id = p_supplier;
  insert into public.supplier_categories select distinct p_supplier, c.id from public.categories c where c.id = any (p_categories) and c.is_active;
  update public.supplier_private set factory_address = p_factory_address where supplier_id = p_supplier;
  update public.applications set moq_min = p_moq_min, moq_max = p_moq_max, unit = p_unit, lead_time_min_days = p_lead_min, lead_time_max_days = p_lead_max,
    machines = p_machines, monthly_capacity = p_capacity, sourcing_method = p_sourcing_method, makers = p_makers where id = a.id;
end $$;

create function public.add_supplier_photo(p_supplier uuid, p_kind text, p_path text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform app.lock_editable(p_supplier);
  if (select count(*) from public.supplier_photos where supplier_id = p_supplier and kind = p_kind) >= 10 then raise exception 'too_many_files' using errcode = 'P0001'; end if;
  insert into public.supplier_photos (supplier_id, kind, storage_path) values (p_supplier, p_kind, p_path) returning id into v_id;
  return v_id;
end $$;

-- Files can be taken out only while writing. After sending, a supplier can add but not remove evidence.
create function public.remove_supplier_file(p_supplier uuid, p_type text, p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare a public.applications; v_path text;
begin
  a := app.lock_editable(p_supplier);
  if a.status <> 'draft' then raise exception 'not_editable' using errcode = 'P0001'; end if;
  if p_type = 'photo' then
    delete from public.supplier_photos where id = p_id and supplier_id = p_supplier returning storage_path into v_path;
  else
    delete from public.supplier_documents where id = p_id and supplier_id = p_supplier and status = 'current' returning storage_path into v_path;
  end if;
  return v_path;
end $$;

-- Phase A let an unapproved supplier edit at any time. Now a sent application is locked too.
create or replace function public.add_supplier_document(p_supplier uuid, p_kind text, p_path text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_approved boolean;
begin
  perform app.require_owner(p_supplier);
  select approved_at is not null into v_approved from public.supplier_state where supplier_id = p_supplier for update;
  if (select count(*) from public.supplier_documents where supplier_id = p_supplier and status in ('current', 'pending')) >= 20 then raise exception 'too_many_files' using errcode = 'P0001'; end if;
  if v_approved then
    insert into public.supplier_documents (supplier_id, kind, storage_path, status, change_request_id)
      values (p_supplier, p_kind, p_path, 'pending', app.pending_change(p_supplier));
    return 'in_review';
  end if;
  perform app.lock_editable(p_supplier);
  insert into public.supplier_documents (supplier_id, kind, storage_path, status) values (p_supplier, p_kind, p_path, 'current');
  return 'saved';
end $$;
create or replace function public.save_supplier_details(p_supplier uuid, p_legal_name text default null, p_factory_address text default null, p_track text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_id uuid; cur record;
begin
  perform app.require_owner(p_supplier);
  select p.legal_name, p.factory_address, s.track, st.approved_at into cur
    from public.suppliers s join public.supplier_private p on p.supplier_id = s.id
    join public.supplier_state st on st.supplier_id = s.id where s.id = p_supplier for update of st;
  if cur.approved_at is null then
    perform app.lock_editable(p_supplier);
    update public.supplier_private set legal_name = coalesce(p_legal_name, legal_name),
      factory_address = coalesce(p_factory_address, factory_address) where supplier_id = p_supplier;
    update public.suppliers set track = coalesce(p_track, track) where id = p_supplier;
    return 'saved';
  end if;
  v_id := app.pending_change(p_supplier);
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

-- What still has to be filled in. The page shows this list and sending checks it again.
create function app.missing_answers(p_supplier uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select array_remove(array[
    case when not exists (select 1 from public.supplier_texts t where t.supplier_id = s.id and t.display_name is not null) then 'name' end,
    case when p.legal_name is null then 'legal_name' end,
    case when s.track is null then 'track' end,
    case when s.city_id is null then 'city' end,
    case when p.contact_name is null then 'contact_name' end,
    case when p.contact_email is null then 'contact_email' end,
    case when p.contact_phone is null then 'contact_phone' end,
    case when not exists (select 1 from public.supplier_categories c where c.supplier_id = s.id) then 'categories' end,
    case when a.moq_min is null or a.moq_max is null then 'moq' end,
    case when a.lead_time_min_days is null or a.lead_time_max_days is null then 'lead_time' end,
    case when s.track = 'own_factory' and p.factory_address is null then 'factory_address' end,
    case when s.track = 'own_factory' and a.machines is null then 'machines' end,
    case when s.track = 'own_factory' and a.monthly_capacity is null then 'capacity' end,
    case when s.track = 'without_factory' and a.sourcing_method is null then 'sourcing_method' end,
    case when s.track = 'without_factory' and a.makers is null then 'makers' end,
    case when not exists (select 1 from public.supplier_photos f where f.supplier_id = s.id and f.kind = 'sample') then 'sample_photos' end,
    case when s.track = 'own_factory' and not exists (select 1 from public.supplier_photos f where f.supplier_id = s.id and f.kind = 'factory') then 'factory_photos' end,
    case when not exists (select 1 from public.supplier_documents d where d.supplier_id = s.id and d.status = 'current') then 'documents' end
  ], null)
  from public.suppliers s join public.supplier_private p on p.supplier_id = s.id
  join lateral (select * from public.applications x where x.supplier_id = s.id order by x.created_at desc limit 1) a on true
  where s.id = p_supplier $$;
create function public.application_missing(p_supplier uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select case when app.is_owner(p_supplier) or app.is_admin() then app.missing_answers(p_supplier) end $$;

create function public.submit_application(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  a := app.lock_editable(p_supplier);
  if a.status <> 'draft' then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  if cardinality(app.missing_answers(p_supplier)) > 0 then raise exception 'incomplete' using errcode = 'P0001'; end if;
  update public.applications set status = 'applied', submitted_at = now() where id = a.id;
  perform app.add_event(a.id, 'submitted');
end $$;

create function public.answer_information_request(p_supplier uuid, p_answer text) returns void language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  a := app.lock_editable(p_supplier);
  if cardinality(app.missing_answers(p_supplier)) > 0 then raise exception 'incomplete' using errcode = 'P0001'; end if;
  update public.information_requests set answer = nullif(trim(p_answer), ''), answered_at = now() where application_id = a.id and answered_at is null;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.add_event(a.id, 'info_answered');
end $$;

create function public.reapply(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  perform app.require_owner(p_supplier);
  select * into a from public.applications where supplier_id = p_supplier order by created_at desc limit 1 for update;
  if a.status is distinct from 'rejected' then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  if current_date < a.reapply_on then raise exception 'too_early' using errcode = 'P0001'; end if;
  -- Answers carry over. Checks do not: they start again.
  insert into public.applications (supplier_id, moq_min, moq_max, unit, lead_time_min_days, lead_time_max_days, machines, monthly_capacity, sourcing_method, makers)
    values (p_supplier, a.moq_min, a.moq_max, a.unit, a.lead_time_min_days, a.lead_time_max_days, a.machines, a.monthly_capacity, a.sourcing_method, a.makers);
  update public.supplier_verifications set interview_passed_on = null, quality_passed_on = null, last_checked_on = null where supplier_id = p_supplier;
end $$;

-- ---------------------------------------------------------------- interviews
-- p_zone turns "10:00 on that day" into a moment, so a clock change cannot move an interview.
create function public.open_interview_slots(p_day date, p_time time, p_count int, p_minutes int, p_method text, p_place text, p_zone text) returns int
language plpgsql security definer set search_path = '' as $$
declare v_first timestamptz := (p_day + p_time) at time zone p_zone; v_made int;
begin
  perform app.require_admin();
  if v_first <= now() then raise exception 'in_the_past' using errcode = 'P0001'; end if;
  if p_count not between 1 and 20 then raise exception 'bad_count' using errcode = '23514'; end if;
  insert into public.interview_slots (starts_at, minutes, method, place, created_by)
    select v_first + make_interval(mins => p_minutes * n), p_minutes, p_method, trim(p_place), (select auth.uid()) from generate_series(0, p_count - 1) n
    on conflict do nothing;
  get diagnostics v_made = row_count;
  perform app.log_admin('slots_opened', 'user', (select auth.uid()), jsonb_build_object('count', v_made, 'from', v_first));
  return v_made;
end $$;

-- Free times, without the link or address.
create function public.available_interview_slots(p_supplier uuid) returns table (id uuid, starts_at timestamptz, minutes int, method text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.starts_at, s.minutes, s.method from public.interview_slots s
  where app.is_owner(p_supplier) and exists (select 1 from public.applications a where a.supplier_id = p_supplier and a.status = 'interview')
    and s.cancelled_at is null and s.starts_at > now() + interval '1 hour'
    and not exists (select 1 from public.interview_bookings b where b.slot_id = s.id and b.cancelled_at is null)
  order by s.starts_at limit 60 $$;

create function public.book_interview(p_supplier uuid, p_slot uuid) returns void language plpgsql security definer set search_path = '' as $$
declare a public.applications; s public.interview_slots;
begin
  perform app.require_owner(p_supplier);
  select * into a from public.applications where supplier_id = p_supplier and status = 'interview' for update;
  if a.id is null then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  if exists (select 1 from public.interview_bookings b join public.interview_slots x on x.id = b.slot_id
    where b.application_id = a.id and b.cancelled_at is null and x.starts_at <= now()) then
    raise exception 'interview_started' using errcode = 'P0001';
  end if;
  select * into s from public.interview_slots where id = p_slot for update;
  if s.id is null or s.cancelled_at is not null or s.starts_at <= now() + interval '1 hour'
    or exists (select 1 from public.interview_bookings where slot_id = p_slot and cancelled_at is null) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;
  update public.interview_bookings set cancelled_at = now() where application_id = a.id and cancelled_at is null;
  insert into public.interview_bookings (slot_id, application_id) values (p_slot, a.id);
  perform app.add_event(a.id, 'interview_booked');
end $$;

-- Also for a missed interview: the supplier can then choose again.
create function public.cancel_interview_slot(p_slot uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_application uuid;
begin
  perform app.require_admin();
  -- The slot is locked before the booking, in the same order as book_interview.
  update public.interview_slots set cancelled_at = now() where id = p_slot and cancelled_at is null;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  update public.interview_bookings set cancelled_at = now() where slot_id = p_slot and cancelled_at is null returning application_id into v_application;
  if v_application is not null then perform app.add_event(v_application, 'interview_cancelled'); end if;
  perform app.log_admin('slot_cancelled', 'interview_slot', p_slot, jsonb_strip_nulls(jsonb_build_object('application', v_application)));
end $$;

-- ---------------------------------------------------------------- review
create function public.invite_to_interview(p_application uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  perform app.lock_application(p_application, 'applied');
  update public.applications set status = 'interview' where id = p_application;
  perform app.add_event(p_application, 'invited');
  perform app.log_admin('application_invited', 'application', p_application);
end $$;

create function public.request_information(p_application uuid, p_message text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  perform app.lock_application(p_application, 'applied', 'interview', 'quality_check');
  if exists (select 1 from public.information_requests where application_id = p_application and answered_at is null) then
    raise exception 'already_asked' using errcode = 'P0001';
  end if;
  insert into public.information_requests (application_id, message) values (p_application, trim(p_message));
  perform app.add_event(p_application, 'info_requested');
  perform app.log_admin('information_requested', 'application', p_application);
end $$;

create function public.add_application_note(p_application uuid, p_body text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  perform app.lock_application(p_application, 'applied', 'interview', 'quality_check', 'approved', 'rejected');
  insert into public.application_notes (application_id, kind, body, author_id) values (p_application, 'general', trim(p_body), (select auth.uid()));
end $$;

create function public.pass_check(p_application uuid, p_check text, p_checked_on date, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  perform app.require_admin();
  if p_check not in ('interview', 'quality') then raise exception 'bad_check' using errcode = '23514'; end if;
  a := app.lock_application(p_application, case p_check when 'interview' then 'interview' else 'quality_check' end);
  if exists (select 1 from public.information_requests where application_id = a.id and answered_at is null) then raise exception 'waiting_for_supplier' using errcode = 'P0001'; end if;
  -- One day of slack: "today" where the admin sits can be ahead of the server.
  if p_checked_on > current_date + 1 or p_checked_on < a.submitted_at::date - 1 then raise exception 'bad_date' using errcode = 'P0001'; end if;
  insert into public.application_notes (application_id, kind, checked_on, body, author_id) values (a.id, p_check, p_checked_on, trim(p_note), (select auth.uid()));
  if p_check = 'interview' then
    update public.supplier_verifications set interview_passed_on = p_checked_on where supplier_id = a.supplier_id;
    update public.applications set status = 'quality_check' where id = a.id;
    -- An unused future booking gives its time back.
    update public.interview_bookings b set cancelled_at = now() from public.interview_slots s
      where s.id = b.slot_id and b.application_id = a.id and b.cancelled_at is null and s.starts_at > now();
  else
    update public.supplier_verifications set quality_passed_on = p_checked_on where supplier_id = a.supplier_id;
  end if;
  perform app.add_event(a.id, p_check || '_passed');
  perform app.log_admin(p_check || '_passed', 'application', a.id, jsonb_build_object('checked_on', p_checked_on));
end $$;

create function public.approve_application(p_application uuid, p_recheck_on date default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.applications; v public.supplier_verifications;
begin
  perform app.require_admin();
  a := app.lock_application(p_application, 'quality_check');
  select * into v from public.supplier_verifications where supplier_id = a.supplier_id;
  if v.interview_passed_on is null or v.quality_passed_on is null then raise exception 'checks_missing' using errcode = 'P0001'; end if;
  if exists (select 1 from public.information_requests where application_id = a.id and answered_at is null) then raise exception 'waiting_for_supplier' using errcode = 'P0001'; end if;
  if p_recheck_on <= current_date then raise exception 'bad_date' using errcode = 'P0001'; end if;
  update public.applications set status = 'approved', decided_at = now() where id = a.id;
  update public.supplier_state set approved_at = now(), recheck_on = p_recheck_on where supplier_id = a.supplier_id;
  update public.supplier_verifications set last_checked_on = greatest(interview_passed_on, quality_passed_on) where supplier_id = a.supplier_id;
  perform app.add_event(a.id, 'approved');
  perform app.log_admin('application_approved', 'application', a.id, jsonb_build_object('supplier', a.supplier_id));
end $$;

create function public.reject_application(p_application uuid, p_reason text, p_reapply_on date) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  perform app.require_admin();
  a := app.lock_application(p_application, 'applied', 'interview', 'quality_check');
  if coalesce(trim(p_reason), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  if p_reapply_on is null or p_reapply_on < current_date then raise exception 'bad_date' using errcode = 'P0001'; end if;
  update public.applications set status = 'rejected', rejected_from = a.status, rejection_reason = trim(p_reason), reapply_on = p_reapply_on, decided_at = now() where id = a.id;
  update public.information_requests set answered_at = now() where application_id = a.id and answered_at is null;
  update public.interview_bookings set cancelled_at = now() where application_id = a.id and cancelled_at is null;
  perform app.add_event(a.id, 'rejected');
  perform app.log_admin('application_rejected', 'application', a.id, jsonb_build_object('supplier', a.supplier_id, 'reapply_on', p_reapply_on));
end $$;

-- ---------------------------------------------------------------- suppliers
create function public.suspend_supplier(p_supplier uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  if coalesce(trim(p_reason), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  update public.supplier_state set suspended_at = now(), suspended_reason = trim(p_reason) where supplier_id = p_supplier and approved_at is not null and suspended_at is null;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin('supplier_suspended', 'supplier', p_supplier, jsonb_build_object('reason', trim(p_reason)));
end $$;
create function public.restore_supplier(p_supplier uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  update public.supplier_state set suspended_at = null, suspended_reason = null where supplier_id = p_supplier and suspended_at is not null;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  perform app.log_admin('supplier_restored', 'supplier', p_supplier);
end $$;
create function public.record_recheck(p_supplier uuid, p_checked_on date, p_recheck_on date default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_admin();
  if p_checked_on is null or p_checked_on > current_date + 1 or p_recheck_on <= p_checked_on then raise exception 'bad_date' using errcode = 'P0001'; end if;
  update public.supplier_state set recheck_on = p_recheck_on where supplier_id = p_supplier and approved_at is not null;
  if not found then raise exception 'wrong_stage' using errcode = 'P0001'; end if;
  update public.supplier_verifications set last_checked_on = p_checked_on where supplier_id = p_supplier;
  perform app.log_admin('supplier_rechecked', 'supplier', p_supplier, jsonb_strip_nulls(jsonb_build_object('checked_on', p_checked_on, 'next', p_recheck_on)));
end $$;

-- ---------------------------------------------------------------- access
alter table public.units enable row level security;
alter table public.supplier_categories enable row level security;
alter table public.applications enable row level security;
alter table public.supplier_photos enable row level security;
alter table public.application_events enable row level security;
alter table public.application_notes enable row level security;
alter table public.information_requests enable row level security;
alter table public.interview_slots enable row level security;
alter table public.interview_bookings enable row level security;
revoke all on public.units, public.supplier_categories, public.applications, public.supplier_photos, public.application_events, public.application_notes,
  public.information_requests, public.interview_slots, public.interview_bookings from anon, authenticated;
revoke execute on all functions in schema app from public;

grant select on public.units, public.supplier_categories to anon, authenticated;
create policy "read" on public.units for select using (true);
create policy "public or own" on public.supplier_categories for select using (app.is_public_supplier(supplier_id) or app.is_member(supplier_id) or (select app.is_admin()));

grant select on public.applications, public.supplier_photos, public.application_events, public.application_notes,
  public.information_requests, public.interview_slots, public.interview_bookings to authenticated;
create policy "members" on public.applications for select to authenticated using (app.is_member(supplier_id) or (select app.is_admin()));
create policy "members" on public.application_events for select to authenticated using (app.is_member(app.application_supplier(application_id)) or (select app.is_admin()));
create policy "owner" on public.supplier_photos for select to authenticated using (app.is_owner(supplier_id) or (select app.is_admin()));
create policy "owner" on public.information_requests for select to authenticated using (app.is_owner(app.application_supplier(application_id)) or (select app.is_admin()));
create policy "admins" on public.application_notes for select to authenticated using ((select app.is_admin()));
create policy "owner" on public.interview_bookings for select to authenticated using (app.is_owner(app.application_supplier(application_id)) or (select app.is_admin()));
create policy "booked or admin" on public.interview_slots for select to authenticated using ((select app.is_admin())
  or exists (select 1 from public.interview_bookings b where b.slot_id = interview_slots.id and b.cancelled_at is null and app.is_owner(app.application_supplier(b.application_id))));
grant execute on function app.application_supplier(uuid) to authenticated;

create view public.application_stage_counts with (security_invoker = true) as select status, count(*)::int as total from public.applications group by status;
revoke all on public.application_stage_counts from anon, authenticated;
grant select on public.application_stage_counts to authenticated;

grant execute on function
  public.save_application_company(uuid, jsonb, text, text, uuid, text, text, text),
  public.save_application_production(uuid, uuid[], int, int, text, int, int, text, text, int, text, text),
  public.add_supplier_photo(uuid, text, text), public.remove_supplier_file(uuid, text, uuid), public.application_missing(uuid),
  public.submit_application(uuid), public.answer_information_request(uuid, text), public.reapply(uuid),
  public.open_interview_slots(date, time, int, int, text, text, text), public.available_interview_slots(uuid), public.book_interview(uuid, uuid), public.cancel_interview_slot(uuid),
  public.invite_to_interview(uuid), public.request_information(uuid, text), public.add_application_note(uuid, text), public.pass_check(uuid, text, date, text),
  public.approve_application(uuid, date), public.reject_application(uuid, text, date),
  public.suspend_supplier(uuid, text), public.restore_supplier(uuid), public.record_recheck(uuid, date, date) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('supplier-photos', 'supplier-photos', false, 10485760, array['image/webp']);
create policy "supplier photos: owner or admin reads" on storage.objects for select to authenticated using (
  bucket_id = 'supplier-photos' and ((select app.is_admin()) or exists (
    select 1 from public.supplier_members m where m.user_id = (select auth.uid()) and m.role = 'owner'
    and m.supplier_id::text = (storage.foldername(name))[1])));
