-- R1zz Air: real flight schedule (PDF import) + "bookable only on the day of the flight".
-- Run after 004_passes_premium_economy.sql. Safe to run more than once.

alter table public.flights add column if not exists source text not null default 'manual';
alter table public.flights add column if not exists booking_opens_at timestamptz;
alter table public.flights add column if not exists cabins_offered text[] not null default array['first','business','premium_economy','economy'];

-- New flights default to the shop prices (Business 229, First 300, Premium Economy 159).
alter table public.flights alter column business_price_robux set default 229;
alter table public.flights alter column first_price_robux set default 300;

-- The old auto-generated demo routes are replaced by the real schedule (imported from your PDF).
update public.flights set source = 'auto'
 where source = 'manual' and flight_number in (select flight_number from public.route_templates);
update public.route_templates set active = false;
delete from public.flights f
 where f.source = 'auto' and not exists (select 1 from public.tickets t where t.flight_id = f.id);

-- Cabins a flight does not offer (e.g. the Dash 8-Q400 is economy only) report 0 seats.
create or replace function public.r1zz_availability(p_flight_ids uuid[])
returns table(flight_id uuid, cabin text, seats_left integer) language sql stable as $$
  select f.id, c.cabin,
         case when not (c.cabin = any(f.cabins_offered)) then 0 else greatest(0, least(
           (select count(*)::int from public.r1zz_free_seats(f.id, c.cabin)),
           f.total_seats - (select count(*)::int from public.tickets t where t.flight_id = f.id and t.status <> 'cancelled')
         )) end
  from public.flights f cross join (values ('first'),('business'),('premium_economy'),('economy')) as c(cabin)
  where f.id = any(p_flight_ids);
$$;

-- Booking: only on the day of the flight (from booking_opens_at, or 00:00 UTC that day) until departure.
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
  if p_cabin not in ('economy','premium_economy','business','first') then raise exception 'BAD_CABIN'; end if;
  select * into f from public.flights where id = p_flight_id for update;
  if not found then raise exception 'FLIGHT_NOT_FOUND'; end if;
  if f.status in ('cancelled','departed') or f.departure_time <= now() then raise exception 'FLIGHT_CLOSED'; end if;
  if now() < coalesce(f.booking_opens_at, (date_trunc('day', f.departure_time at time zone 'utc')) at time zone 'utc') then
    raise exception 'BOOKING_NOT_OPEN';
  end if;
  if not (p_cabin = any(f.cabins_offered)) then raise exception 'CABIN_UNAVAILABLE'; end if;
  if exists (select 1 from public.tickets where flight_id = f.id and roblox_user_id = p_user and status <> 'cancelled') then
    raise exception 'ALREADY_BOOKED';
  end if;
  select count(*) into active_total from public.tickets where flight_id = f.id and status <> 'cancelled';
  if active_total >= f.total_seats then raise exception 'FLIGHT_FULL'; end if;

  v_price := case p_cabin when 'first' then f.first_price_robux when 'business' then f.business_price_robux
                          when 'premium_economy' then f.premium_economy_price_robux else f.economy_price_robux end;
  v_miles := case p_cabin when 'first' then f.first_miles_price when 'business' then f.business_miles_price
                          when 'premium_economy' then f.premium_economy_miles_price else f.economy_miles_price end;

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
    if (case v.max_cabin when 'first' then 4 when 'business' then 3 when 'premium_economy' then 2 else 1 end)
       < (case p_cabin when 'first' then 4 when 'business' then 3 when 'premium_economy' then 2 else 1 end) then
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

do $$
declare fn text;
begin
  for fn in select p.oid::regprocedure::text from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname like 'r1zz\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end $$;
