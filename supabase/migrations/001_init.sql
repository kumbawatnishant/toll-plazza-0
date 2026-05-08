-- 001_init.sql
-- Core schema for Toll POS

create extension if not exists pgcrypto;

-- sequence for ticket numbers
create sequence if not exists public.toll_ticket_seq start 1000000;

-- plazas
create table if not exists public.plazas (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  created_at timestamptz not null default now()
);

-- booths
create table if not exists public.booths (
  id uuid primary key default gen_random_uuid(),
  plaza_id uuid not null references public.plazas(id),
  code text not null,
  name text,
  created_at timestamptz not null default now()
);

-- vehicle classes
create table if not exists public.vehicle_classes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null
);

-- fare rules
create table if not exists public.fare_rules (
  id uuid primary key default gen_random_uuid(),
  plaza_id uuid not null references public.plazas(id),
  vehicle_class_id uuid not null references public.vehicle_classes(id),
  journey_type text not null,
  base_fare numeric(10,2) not null,
  overload_threshold_kg numeric(10,2) default 0,
  overload_rate numeric(10,2) default 0,
  effective_from date not null,
  effective_to date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- shift sessions
create table if not exists public.shift_sessions (
  id uuid primary key default gen_random_uuid(),
  operator_user_id uuid not null,
  booth_id uuid not null references public.booths(id),
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

-- transactions
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  ticket_number bigint not null default nextval('public.toll_ticket_seq'),
  transaction_code text not null unique default gen_random_uuid()::text,
  plaza_id uuid not null references public.plazas(id),
  booth_id uuid not null references public.booths(id),
  operator_user_id uuid not null,
  shift_session_id uuid references public.shift_sessions(id),
  vehicle_no varchar(20) not null,
  vehicle_class_id uuid not null references public.vehicle_classes(id),
  journey_type text not null,
  payment_mode text not null check (payment_mode in ('Cash','Online','FASTag')),
  base_fare numeric(10,2) not null check (base_fare >= 0),
  overload_fee numeric(10,2) not null default 0 check (overload_fee >= 0),
  penalty_fee numeric(10,2) not null default 0 check (penalty_fee >= 0),
  total_amount numeric(10,2) not null check (total_amount >= 0),
  standard_weight numeric(10,2) default 0,
  actual_weight numeric(10,2) default 0,
  is_overloaded boolean not null default false,
  receipt_json jsonb not null,
  escpos_payload_base64 text,
  print_status text not null default 'pending' check (print_status in ('pending','printed','failed','reprint_pending','reprinted')),
  printed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- audit events
create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  event_type text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- simple view: daily collection
create or replace view public.vw_daily_collection as
select
  (created_at at time zone 'UTC')::date as report_date,
  booth_id,
  payment_mode,
  count(*) as txn_count,
  sum(base_fare) as fare_total,
  sum(overload_fee) as overload_total,
  sum(total_amount) as grand_total
from public.transactions
group by 1,2,3;

-- RLS example: enable on transactions
alter table public.transactions enable row level security;

-- allow authenticated users to insert their own transactions (operator_user_id must equal auth.uid())
create policy if not exists operators_insert on public.transactions
  for insert
  to authenticated
  with check (operator_user_id = auth.uid());

-- roles and user_roles
create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text
);

create table if not exists public.user_roles (
  user_id uuid not null,
  role_id uuid not null references public.roles(id),
  primary key (user_id, role_id)
);

-- devices (booth machines)
create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  booth_id uuid references public.booths(id),
  name text,
  device_code text unique,
  paired boolean default false,
  pairing_secret text,
  created_at timestamptz not null default now()
);

-- printers
create table if not exists public.printers (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references public.devices(id),
  booth_id uuid references public.booths(id),
  name text,
  type text not null check (type in ('network','usb')),
  endpoint text,
  created_at timestamptz not null default now()
);

-- reprint logs
create table if not exists public.reprint_logs (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid references public.transactions(id),
  actor_user_id uuid,
  reason text,
  created_at timestamptz not null default now()
);

-- void logs
create table if not exists public.void_logs (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid references public.transactions(id),
  actor_user_id uuid,
  reason text,
  created_at timestamptz not null default now()
);

-- seed data: plazas, booths, vehicle_classes, roles
insert into public.plazas (id, name, code) values
  (gen_random_uuid(), 'Demo Plaza', 'DEMO')
on conflict do nothing;

insert into public.vehicle_classes (id, code, label) values
  (gen_random_uuid(), 'CAR', 'Car/Jeep'),
  (gen_random_uuid(), 'LCV', 'Light Commercial Vehicle'),
  (gen_random_uuid(), 'TRUCK', 'Truck/Bus')
on conflict do nothing;

insert into public.roles (id, name, description) values
  (gen_random_uuid(), 'admin', 'Administrator with full access'),
  (gen_random_uuid(), 'operator', 'Booth operator')
on conflict do nothing;

