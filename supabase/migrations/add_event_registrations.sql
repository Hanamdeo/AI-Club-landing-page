-- ============================================================================
-- Dynamic Event Registration & QR Code Management System
-- Non-destructive migration: adds registration columns to `events` and creates
-- shared relational tables (`event_forms`, `event_form_fields`, `event_registrations`)
-- with atomic capacity/duplicate enforcement and strict Row-Level Security (RLS).
--
-- Run in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Extend existing `events` table non-destructively
alter table public.events
  add column if not exists registration_enabled boolean not null default false,
  add column if not exists registration_limit integer check (registration_limit is null or registration_limit >= 0),
  add column if not exists registration_start timestamptz,
  add column if not exists registration_end timestamptz;

-- 2. event_forms (one active versioned form per event, immutable snapshot on publish)
create table if not exists public.event_forms (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.events(id) on delete cascade,
  title text not null default 'Event Registration',
  description text not null default '',
  is_published boolean not null default false,
  version integer not null default 1,
  fields_snapshot jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id)
);

create index if not exists idx_event_forms_event_id on public.event_forms (event_id);
create index if not exists idx_event_forms_published on public.event_forms (is_published);

-- 3. event_form_fields (dynamic customizable fields per form)
create table if not exists public.event_form_fields (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.event_forms(id) on delete cascade,
  label text not null,
  field_key text not null,
  field_type text not null check (field_type in (
    'text', 'textarea', 'email', 'phone', 'number',
    'select', 'radio', 'checkbox', 'date', 'url', 'file'
  )),
  placeholder text not null default '',
  is_required boolean not null default false,
  options jsonb not null default '[]'::jsonb,
  position integer not null default 0,
  validation_rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (form_id, field_key)
);

create index if not exists idx_event_form_fields_form_pos on public.event_form_fields (form_id, position);

-- 4. event_registrations (shared table across ALL events, keyed by event_id)
create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.events(id) on delete cascade,
  form_id uuid not null references public.event_forms(id) on delete restrict,
  form_version integer not null default 1,
  form_snapshot jsonb not null default '[]'::jsonb,
  registration_number text not null unique,
  full_name text not null,
  email text not null,
  phone text not null default '',
  answers jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'verified', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_event_registrations_event_id on public.event_registrations (event_id);
create index if not exists idx_event_registrations_status on public.event_registrations (event_id, status);
create index if not exists idx_event_registrations_created_at on public.event_registrations (event_id, created_at desc);

-- Prevent duplicate active registrations (same email for the same event, ignoring cancelled)
create unique index if not exists idx_event_registrations_unique_active_email
  on public.event_registrations (event_id, lower(email))
  where status <> 'cancelled';

-- 5. updated_at triggers
drop trigger if exists trg_event_forms_updated_at on public.event_forms;
create trigger trg_event_forms_updated_at
  before update on public.event_forms
  for each row execute function public.set_updated_at();

drop trigger if exists trg_event_registrations_updated_at on public.event_registrations;
create trigger trg_event_registrations_updated_at
  before update on public.event_registrations
  for each row execute function public.set_updated_at();

-- 6. Row-Level Security (RLS)
alter table public.event_forms enable row level security;
alter table public.event_form_fields enable row level security;
alter table public.event_registrations enable row level security;

-- event_forms: public can read ONLY published forms for enabled events
drop policy if exists "Public read published event_forms" on public.event_forms;
create policy "Public read published event_forms"
  on public.event_forms for select
  to anon, authenticated
  using (
    is_published = true
    and exists (
      select 1 from public.events e
      where e.id = event_forms.event_id and e.registration_enabled = true
    )
  );

drop policy if exists "Admin manage event_forms" on public.event_forms;
create policy "Admin manage event_forms"
  on public.event_forms for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- event_form_fields: public can read ONLY fields of published forms
drop policy if exists "Public read published event_form_fields" on public.event_form_fields;
create policy "Public read published event_form_fields"
  on public.event_form_fields for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.event_forms f
      join public.events e on e.id = f.event_id
      where f.id = event_form_fields.form_id
        and f.is_published = true
        and e.registration_enabled = true
    )
  );

drop policy if exists "Admin manage event_form_fields" on public.event_form_fields;
create policy "Admin manage event_form_fields"
  on public.event_form_fields for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- event_registrations: NO public SELECT/UPDATE/DELETE! Admins only!
drop policy if exists "Admin read event_registrations" on public.event_registrations;
create policy "Admin read event_registrations"
  on public.event_registrations for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admin write event_registrations" on public.event_registrations;
create policy "Admin write event_registrations"
  on public.event_registrations for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 7. Atomic transaction-safe registration submission RPC
--    Locks the event row FOR UPDATE so concurrent submissions cannot exceed capacity.
create or replace function public.submit_event_registration(
  p_event_id text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event record;
  v_form record;
  v_active_count integer;
  v_reg_number text;
  v_created record;
  v_clean_email text;
begin
  v_clean_email := lower(trim(coalesce(p_email, '')));

  -- Lock event row to serialize capacity checks
  select id, slug, title, registration_enabled, registration_limit, registration_start, registration_end
    into v_event
    from public.events
   where id = p_event_id
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'EVENT_NOT_FOUND', 'error', 'Event not found.');
  end if;

  if not coalesce(v_event.registration_enabled, false) then
    return jsonb_build_object('ok', false, 'code', 'REGISTRATION_DISABLED', 'error', 'Registration is currently closed for this event.');
  end if;

  if v_event.registration_start is not null and now() < v_event.registration_start then
    return jsonb_build_object('ok', false, 'code', 'REGISTRATION_NOT_STARTED', 'error', 'Registration has not opened yet.');
  end if;

  if v_event.registration_end is not null and now() > v_event.registration_end then
    return jsonb_build_object('ok', false, 'code', 'REGISTRATION_ENDED', 'error', 'Registration deadline has passed.');
  end if;

  select id, version, is_published, fields_snapshot
    into v_form
    from public.event_forms
   where event_id = v_event.id and is_published = true
   limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'FORM_NOT_PUBLISHED', 'error', 'Registration form is not published yet.');
  end if;

  -- Check duplicate active email
  if exists (
    select 1 from public.event_registrations
     where event_id = v_event.id
       and lower(email) = v_clean_email
       and status <> 'cancelled'
  ) then
    return jsonb_build_object('ok', false, 'code', 'DUPLICATE_REGISTRATION', 'error', 'This email is already registered for this event.');
  end if;

  -- Enforce capacity atomically
  if v_event.registration_limit is not null and v_event.registration_limit > 0 then
    select count(*) into v_active_count
      from public.event_registrations
     where event_id = v_event.id
       and status <> 'cancelled';

    if v_active_count >= v_event.registration_limit then
      return jsonb_build_object('ok', false, 'code', 'CAPACITY_REACHED', 'error', 'All seats for this event have been filled.');
    end if;
  end if;

  -- Generate unique readable registration ID (e.g. AIC-2026-4F9A1C)
  v_reg_number := 'AIC-' || to_char(now(), 'YYYY') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));

  insert into public.event_registrations (
    event_id,
    form_id,
    form_version,
    form_snapshot,
    registration_number,
    full_name,
    email,
    phone,
    answers,
    status
  ) values (
    v_event.id,
    v_form.id,
    v_form.version,
    v_form.fields_snapshot,
    v_reg_number,
    trim(p_full_name),
    v_clean_email,
    coalesce(trim(p_phone), ''),
    coalesce(p_answers, '{}'::jsonb),
    'pending'
  )
  returning id, registration_number, full_name, email, phone, status, created_at
    into v_created;

  return jsonb_build_object(
    'ok', true,
    'registration', jsonb_build_object(
      'id', v_created.id,
      'registrationNumber', v_created.registration_number,
      'fullName', v_created.full_name,
      'email', v_created.email,
      'phone', v_created.phone,
      'status', v_created.status,
      'createdAt', v_created.created_at,
      'eventTitle', v_event.title,
      'eventSlug', v_event.slug
    )
  );
end;
$$;
