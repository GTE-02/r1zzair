-- R1zz Points (miles) baseline. Idempotent: safe on a database that already has these objects.
-- Run after 001_init.sql and 002_hardening.sql, before 003_r1zz_v2.sql.

create table if not exists public.miles_accounts (
  id uuid primary key default gen_random_uuid(),
  roblox_user_id bigint not null unique,
  username text not null,
  balance integer not null default 250 check (balance >= 0),
  lifetime_earned integer not null default 250,
  tier text not null default 'Silver',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.miles_accounts enable row level security;

create table if not exists public.miles_transactions (
  id uuid primary key default gen_random_uuid(),
  roblox_user_id bigint not null,
  delta integer not null,
  reason text not null,
  source text not null check (source in ('website','roblox_game','admin')),
  booking_ref text,
  created_at timestamptz not null default now()
);
alter table public.miles_transactions enable row level security;

alter table public.flights add column if not exists economy_miles_price integer not null default 400;
alter table public.flights add column if not exists business_miles_price integer not null default 1200;
alter table public.flights add column if not exists first_miles_price integer not null default 2800;
alter table public.flights add column if not exists miles_earned_economy integer not null default 150;
alter table public.flights add column if not exists miles_earned_business integer not null default 400;
alter table public.flights add column if not exists miles_earned_first integer not null default 900;

alter table public.tickets add column if not exists miles_used integer not null default 0;
alter table public.tickets add column if not exists miles_awarded integer not null default 0;
