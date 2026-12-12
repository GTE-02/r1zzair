-- R1zz Air v2: daily flight schedule, R1zz Points (miles) engine, vouchers, atomic booking.
-- Run in the Supabase SQL Editor AFTER 001_init.sql / 002_hardening.sql (and the miles tables).
-- Safe to run more than once.

-- 1. Flight numbers repeat every day, so uniqueness is (number, departure time).
alter table public.flights drop constraint if exists flights_flight_number_key;
create unique index if not exists uniq_flights_number_departure on public.flights (flight_number, departure_time);
create index if not exists idx_flights_route_departure on public.flights (origin_code, destination_code, departure_time);

-- 2. Ticket additions (extras, voucher, fare name) + 'voucher' payment method.
alter table public.tickets add column if not exists extras jsonb not null default '{}'::jsonb;
alter table public.tickets add column if not exists voucher_code text;
alter table public.tickets add column if not exists fare_name text not null default 'Standard';
alter table public.tickets drop constraint if exists tickets_payment_method_check;
alter table public.tickets add constraint tickets_payment_method_check
  check (payment_method in ('free','gamepass','devproduct','miles','voucher','sandbox'));

-- 3. Miles ledger: idempotency key + running balance.
alter table public.miles_transactions add column if not exists idem_key text;
alter table public.miles_transactions add column if not exists balance_after integer;
create unique index if not exists uniq_miles_tx_idem on public.miles_transactions (idem_key) where idem_key is not null;
create index if not exists idx_miles_tx_user on public.miles_transactions (roblox_user_id, created_at desc);

-- 4. Vouchers: a single code that fully covers a fare up to a cabin class.
create table if not exists public.vouchers (
  code text primary key,
  max_cabin text not null default 'economy' check (max_cabin in ('economy','business','first')),
  max_uses integer not null default 1,
  used_count integer not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);
alter table public.vouchers enable row level security;

-- 5. Route templates drive an automatic rolling schedule.
create table if not exists public.route_templates (
  id serial primary key,
  flight_number text not null unique,
  origin_code text not null, origin_city text not null,
  destination_code text not null, destination_city text not null,
  dep_time time not null,
  duration_minutes integer not null,
  aircraft text not null, gate text not null, terminal text not null,
  economy_price_robux integer not null default 0,
  business_price_robux integer not null default 250,
  first_price_robux integer not null default 650,
  total_seats integer not null default 180,
  active boolean not null default true
);
alter table public.route_templates enable row level security;

insert into public.route_templates
 (flight_number, origin_code, origin_city, destination_code, destination_city, dep_time, duration_minutes, aircraft, gate, terminal, economy_price_robux, business_price_robux, first_price_robux, total_seats)
values
 ('RZ101','RZX','Rizzonia International','BLX','Bloxburg Skyport','08:00',150,'Airbus A350-900','G04','Terminal 1',0,250,650,180),
 ('RZ102','BLX','Bloxburg Skyport','RZX','Rizzonia International','11:30',150,'Airbus A350-900','G05','Terminal 1',0,250,650,180),
 ('RZ204','RZX','Rizzonia International','KRM','Korblox Metro Hub','13:15',195,'Boeing 787-9 Dreamliner','B12','Terminal 2',0,300,750,160),
 ('RZ205','KRM','Korblox Metro Hub','RZX','Rizzonia International','17:45',195,'Boeing 787-9 Dreamliner','B14','Terminal 2',0,300,750,160),
 ('RZ309','BLX','Bloxburg Skyport','DMN','Dominus Bay Resort','09:40',180,'Airbus A321neo','A02','Terminal 1',0,200,500,140),
 ('RZ310','DMN','Dominus Bay Resort','BLX','Bloxburg Skyport','14:20',180,'Airbus A321neo','A03','Terminal 1',0,200,500,140),
 ('RZ412','KRM','Korblox Metro Hub','DMN','Dominus Bay Resort','06:00',150,'Airbus A321neo','C07','Terminal 2',0,180,450,140),
 ('RZ413','DMN','Dominus Bay Resort','KRM','Korblox Metro Hub','21:00',150,'Airbus A321neo','C08','Terminal 2',0,180,450,140),
 ('RZ777','RZX','Rizzonia International','VKL','Valkyrie Isles','19:00',360,'Boeing 777-300ER','F01','VIP Concourse',0,400,950,220),
 ('RZ778','VKL','Valkyrie Isles','RZX','Rizzonia International','04:30',360,'Boeing 777-300ER','F02','VIP Concourse',0,400,950,220)
on conflict (flight_number) do nothing;

-- Remove the old demo flights (only those nobody has booked) - the schedule replaces them.
delete from public.flights f
 where not exists (select 1 from public.tickets t where t.flight_id = f.id)
   and f.flight_number in ('RZ101','RZ204','RZ309','RZ777')
   and f.created_at < now();

create or replace function public.r1zz_ensure_schedule(p_days integer default 45)
returns integer language plpgsql as $$
declare t record; d date; dep timestamptz; n integer := 0; ins integer;
begin
  for t in select * from public.route_templates where active loop
    for d in select generate_series((now() at time zone 'utc')::date, (now() at time zone 'utc')::date + p_days, interval '1 day')::date loop
      dep := (d::timestamp + t.dep_time) at time zone 'UTC';
      if dep > now() then
        insert into public.flights (flight_number, origin_code, origin_city, destination_code, destination_city,
            departure_time, arrival_time, aircraft, gate, terminal,
            economy_price_robux, business_price_robux, first_price_robux, total_seats, status)
        values (t.flight_number, t.origin_code, t.origin_city, t.destination_code, t.destination_city,
            dep, dep + make_interval(mins => t.duration_minutes), t.aircraft, t.gate, t.terminal,
            t.economy_price_robux, t.business_price_robux, t.first_price_robux, t.total_seats, 'scheduled')
        on conflict (flight_number, departure_time) do nothing;
        get diagnostics ins = row_count;
        n := n + ins;
      end if;
    end loop;
  end loop;
  return n;
end $$;

-- 6. Seat map helpers.
create or replace function public.r1zz_cabin_seats(p_cabin text)
returns table(seat text) language sql immutable as $$
  select r::text || l as seat
  from (select case p_cabin when 'first' then 1 when 'business' then 5 else 14 end as lo,
               case p_cabin when 'first' then 4 when 'business' then 12 else 36 end as hi,
               case p_cabin when 'first' then array['A','K']
                            when 'business' then array['A','C','D','F']
                            else array['A','B','C','D','E','F'] end as letters) x,
       generate_series(x.lo, x.hi) r, unnest(x.letters) l
  order by r, l;
$$;

create or replace function public.r1zz_free_seats(p_flight uuid, p_cabin text)
returns table(seat text) language sql stable as $$
  select s.seat from public.r1zz_cabin_seats(p_cabin) s
  where not exists (select 1 from public.tickets t
                    where t.flight_id = p_flight and t.seat_number = s.seat and t.status <> 'cancelled');
$$;

create or replace function public.r1zz_availability(p_flight_ids uuid[])
returns table(flight_id uuid, cabin text, seats_left integer) language sql stable as $$
  select f.id, c.cabin,
         greatest(0, least(
           (select count(*)::int from public.r1zz_free_seats(f.id, c.cabin)),
           f.total_seats - (select count(*)::int from public.tickets t where t.flight_id = f.id and t.status <> 'cancelled')
         ))
  from public.flights f cross join (values ('first'),('business'),('economy')) as c(cabin)
  where f.id = any(p_flight_ids);
$$;

-- 7. R1zz Points (miles) engine - the single place balances change.
create or replace function public.r1zz_miles_ensure(p_user bigint, p_username text)
returns public.miles_accounts language plpgsql as $$
declare acct public.miles_accounts;
begin
  insert into public.miles_accounts (roblox_user_id, username) values (p_user, coalesce(nullif(p_username,''),'Player'))
  on conflict (roblox_user_id) do nothing;
  select * into acct from public.miles_accounts where roblox_user_id = p_user;
  if not exists (select 1 from public.miles_transactions where idem_key = 'welcome:' || p_user) then
    insert into public.miles_transactions (roblox_user_id, delta, reason, source, idem_key, balance_after)
    values (p_user, 0, 'Welcome to R1zz Points', 'website', 'welcome:' || p_user, acct.balance)
    on conflict do nothing;
  end if;
  return acct;
end $$;

create or replace function public.r1zz_miles_apply(
  p_user bigint, p_username text, p_delta integer, p_reason text,
  p_source text default 'website', p_booking_ref text default null, p_idem text default null)
returns jsonb language plpgsql as $$
declare acct public.miles_accounts; new_balance integer; new_life integer; new_tier text;
begin
  perform public.r1zz_miles_ensure(p_user, p_username);
  select * into acct from public.miles_accounts where roblox_user_id = p_user for update;

  if p_idem is not null and exists (select 1 from public.miles_transactions where idem_key = p_idem) then
    return jsonb_build_object('applied', false, 'balance', acct.balance, 'tier', acct.tier, 'lifetime', acct.lifetime_earned);
  end if;
  if acct.balance + p_delta < 0 then raise exception 'INSUFFICIENT_MILES'; end if;

  new_balance := acct.balance + p_delta;
  new_life := acct.lifetime_earned + greatest(p_delta, 0);
  new_tier := case when new_life >= 10000 then 'Diamond' when new_life >= 5000 then 'Platinum'
                   when new_life >= 2000 then 'Gold' else 'Silver' end;
  update public.miles_accounts
     set balance = new_balance, lifetime_earned = new_life, tier = new_tier, updated_at = now(),
         username = coalesce(nullif(p_username,''), username)
   where id = acct.id;
  insert into public.miles_transactions (roblox_user_id, delta, reason, source, booking_ref, idem_key, balance_after)
  values (p_user, p_delta, p_reason, p_source, p_booking_ref, p_idem, new_balance);
  return jsonb_build_object('applied', true, 'balance', new_balance, 'tier', new_tier, 'lifetime', new_life);
end $$;

-- 8. Atomic booking: seat, payment method, miles spend and voucher use succeed or fail together.
create or replace function public.r1zz_book(
  p_flight_id uuid, p_user bigint, p_username text, p_cabin text,
  p_method text default 'robux', p_seat text default null,
  p_voucher text default null, p_extras jsonb default '{}'::jsonb)
returns jsonb language plpgsql as $$
declare
  f public.flights; v public.vouchers; t public.tickets;
  v_price integer; v_miles integer; v_seat text; v_ref text;
  v_status text; v_pay text; v_miles_used integer := 0; active_total integer; tries integer := 0;
begin
  if p_cabin not in ('economy','business','first') then raise exception 'BAD_CABIN'; end if;
  select * into f from public.flights where id = p_flight_id for update;
  if not found then raise exception 'FLIGHT_NOT_FOUND'; end if;
  if f.status in ('cancelled','departed') or f.departure_time <= now() then raise exception 'FLIGHT_CLOSED'; end if;
  if exists (select 1 from public.tickets where flight_id = f.id and roblox_user_id = p_user and status <> 'cancelled') then
    raise exception 'ALREADY_BOOKED';
  end if;
  select count(*) into active_total from public.tickets where flight_id = f.id and status <> 'cancelled';
  if active_total >= f.total_seats then raise exception 'FLIGHT_FULL'; end if;

  v_price := case p_cabin when 'first' then f.first_price_robux when 'business' then f.business_price_robux else f.economy_price_robux end;
  v_miles := case p_cabin when 'first' then f.first_miles_price when 'business' then f.business_miles_price else f.economy_miles_price end;

  if p_seat is not null then
    if not exists (select 1 from public.r1zz_cabin_seats(p_cabin) s where s.seat = p_seat) then raise exception 'BAD_SEAT'; end if;
    if exists (select 1 from public.tickets where flight_id = f.id and seat_number = p_seat and status <> 'cancelled') then raise exception 'SEAT_TAKEN'; end if;
    v_seat := p_seat;
  else
    select seat into v_seat from public.r1zz_free_seats(f.id, p_cabin) limit 1;
    if v_seat is null then raise exception 'CABIN_FULL'; end if;
  end if;

  if v_price = 0 then
    v_status := 'confirmed'; v_pay := 'free';
  elsif p_method = 'miles' then
    v_status := 'confirmed'; v_pay := 'miles'; v_miles_used := v_miles;
  elsif p_method = 'voucher' then
    select * into v from public.vouchers where code = upper(trim(coalesce(p_voucher,''))) for update;
    if not found or not v.active or (v.expires_at is not null and v.expires_at < now()) or v.used_count >= v.max_uses then
      raise exception 'BAD_VOUCHER';
    end if;
    if (case v.max_cabin when 'first' then 3 when 'business' then 2 else 1 end)
       < (case p_cabin when 'first' then 3 when 'business' then 2 else 1 end) then
      raise exception 'VOUCHER_CABIN';
    end if;
    update public.vouchers set used_count = used_count + 1 where code = v.code;
    v_status := 'confirmed'; v_pay := 'voucher';
  else
    v_status := 'pending_payment'; v_pay := 'gamepass';
  end if;

  loop
    tries := tries + 1;
    v_ref := 'RZZ' || (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random()*32)::int, 1), '') from generate_series(1,4));
    exit when not exists (select 1 from public.tickets where booking_ref = v_ref) or tries > 25;
  end loop;

  insert into public.tickets (booking_ref, flight_id, roblox_user_id, roblox_username, cabin_class, seat_number,
                              status, payment_method, miles_used, voucher_code, extras, fare_name)
  values (v_ref, f.id, p_user, p_username, p_cabin, v_seat, v_status, v_pay, v_miles_used,
          case when v_pay = 'voucher' then v.code else null end, coalesce(p_extras, '{}'::jsonb), 'Standard')
  returning * into t;

  if v_miles_used > 0 then
    perform public.r1zz_miles_apply(p_user, p_username, -v_miles_used,
      'Booked ' || f.flight_number || ' (' || p_cabin || ')', 'website', t.booking_ref, 'book:' || t.id);
  end if;

  return to_jsonb(t);
end $$;

create or replace function public.r1zz_cancel(p_ref text, p_user bigint)
returns jsonb language plpgsql as $$
declare t public.tickets; f public.flights; bal jsonb;
begin
  select * into t from public.tickets where booking_ref = upper(trim(p_ref)) and roblox_user_id = p_user for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if t.status = 'cancelled' then return to_jsonb(t); end if;
  if t.status = 'checked_in' then raise exception 'ALREADY_CHECKED_IN'; end if;
  select * into f from public.flights where id = t.flight_id;
  if f.status = 'departed' or f.departure_time <= now() then raise exception 'FLIGHT_CLOSED'; end if;
  update public.tickets set status = 'cancelled' where id = t.id returning * into t;
  if t.miles_used > 0 then
    bal := public.r1zz_miles_apply(p_user, t.roblox_username, t.miles_used,
      'Refund ' || f.flight_number || ' (cancelled)', 'website', t.booking_ref, 'refund:' || t.id);
  end if;
  return to_jsonb(t);
end $$;

create or replace function public.r1zz_set_seat(p_ref text, p_user bigint, p_seat text)
returns jsonb language plpgsql as $$
declare t public.tickets;
begin
  select * into t from public.tickets where booking_ref = upper(trim(p_ref)) and roblox_user_id = p_user for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if t.status in ('cancelled','checked_in') then raise exception 'NOT_CHANGEABLE'; end if;
  perform 1 from public.flights where id = t.flight_id for update;
  if not exists (select 1 from public.r1zz_cabin_seats(t.cabin_class) s where s.seat = p_seat) then raise exception 'BAD_SEAT'; end if;
  if exists (select 1 from public.tickets where flight_id = t.flight_id and seat_number = p_seat and status <> 'cancelled' and id <> t.id) then
    raise exception 'SEAT_TAKEN';
  end if;
  update public.tickets set seat_number = p_seat where id = t.id returning * into t;
  return to_jsonb(t);
end $$;

-- Check-in from the website or the Roblox game: marks the ticket and awards R1zz Points once.
create or replace function public.r1zz_checkin(p_ticket uuid, p_source text default 'website')
returns jsonb language plpgsql as $$
declare t public.tickets; f public.flights; earn integer; bal jsonb; was boolean;
begin
  select * into t from public.tickets where id = p_ticket for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into f from public.flights where id = t.flight_id;
  was := t.checked_in;
  if not was then
    earn := case t.cabin_class when 'first' then f.miles_earned_first when 'business' then f.miles_earned_business else f.miles_earned_economy end;
    update public.tickets
       set status = 'checked_in', checked_in = true, checked_in_at = now(),
           passport_verified = (p_source = 'roblox_game'), miles_awarded = earn
     where id = t.id returning * into t;
    bal := public.r1zz_miles_apply(t.roblox_user_id, t.roblox_username, earn,
      'Checked in for ' || f.flight_number, p_source, t.booking_ref, 'checkin:' || t.id);
  else
    if p_source = 'roblox_game' and not t.passport_verified then
      update public.tickets set passport_verified = true where id = t.id returning * into t;
    end if;
    select jsonb_build_object('balance', balance, 'tier', tier) into bal from public.miles_accounts where roblox_user_id = t.roblox_user_id;
  end if;
  return jsonb_build_object('already', was, 'miles_awarded', t.miles_awarded, 'account', bal, 'ticket', to_jsonb(t));
end $$;

-- Only the server (service role) may call these - never the public anon key.
do $$
declare fn text;
begin
  for fn in select p.oid::regprocedure::text from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname like 'r1zz\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end $$;

select public.r1zz_ensure_schedule(45);
