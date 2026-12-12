-- R1zz Air: Premium Economy cabin + permanent passes / Investor memberships.
-- Run after 003_r1zz_v2.sql. Safe to run more than once.

do $$
declare c record;
begin
  for c in select conname, conrelid::regclass::text as tbl from pg_constraint
           where connamespace = 'public'::regnamespace and contype = 'c'
             and ((conrelid = 'public.tickets'::regclass and pg_get_constraintdef(oid) like '%cabin_class%')
               or (conrelid = 'public.vouchers'::regclass and pg_get_constraintdef(oid) like '%max_cabin%')) loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;
alter table public.tickets add constraint tickets_cabin_class_check check (cabin_class in ('economy','premium_economy','business','first'));
alter table public.vouchers add constraint vouchers_max_cabin_check check (max_cabin in ('economy','premium_economy','business','first'));

alter table public.flights add column if not exists premium_economy_price_robux integer not null default 159;
alter table public.flights add column if not exists premium_economy_miles_price integer not null default 700;
alter table public.flights add column if not exists miles_earned_premium_economy integer not null default 250;
alter table public.route_templates add column if not exists premium_economy_price_robux integer not null default 159;

-- Prices match the in-game shop: Premium Economy 159, Business 229, First 300.
update public.route_templates set premium_economy_price_robux = 159, business_price_robux = 229, first_price_robux = 300;
update public.flights set premium_economy_price_robux = 159, business_price_robux = 229, first_price_robux = 300
 where departure_time > now() and not exists (select 1 from public.tickets t where t.flight_id = flights.id);

create table if not exists public.membership_passes (
  key text primary key check (key in ('premium_economy','business','first','investor','investor_lite')),
  label text not null,
  description text not null,
  price_robux integer not null,
  gamepass_id bigint,
  cabin text check (cabin in ('premium_economy','business','first')),
  monthly_points integer not null default 0,
  lounge boolean not null default false,
  sort integer not null default 0,
  active boolean not null default true
);
alter table public.membership_passes enable row level security;
insert into public.membership_passes (key, label, description, price_robux, cabin, monthly_points, lounge, sort) values
 ('investor','Investor','10,000 R1zz Points per month, lounge access at all airports, 1 private Investor flight per month for you and people you invite, special role on the comms server, early access to development, your username on the Investor livery, faster airline support.',1999,null,10000,true,1),
 ('investor_lite','Investor Lite','2,000 R1zz Points per month, lounge access at all airports, Investor-only flights with other investors, special role on the comms server, early access to development.',799,null,2000,true,2),
 ('first','Permanent First Class','Get First Class for life! Lifetime lounge access too.',300,'first',0,true,3),
 ('business','Permanent Business Class','Get Business Class for life! Lifetime lounge access too.',229,'business',0,true,4),
 ('premium_economy','Permanent Premium Economy','Get Premium Economy for life!',159,'premium_economy',0,false,5)
on conflict (key) do nothing;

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
            economy_price_robux, premium_economy_price_robux, business_price_robux, first_price_robux, total_seats, status)
        values (t.flight_number, t.origin_code, t.origin_city, t.destination_code, t.destination_city,
            dep, dep + make_interval(mins => t.duration_minutes), t.aircraft, t.gate, t.terminal,
            t.economy_price_robux, t.premium_economy_price_robux, t.business_price_robux, t.first_price_robux, t.total_seats, 'scheduled')
        on conflict (flight_number, departure_time) do nothing;
        get diagnostics ins = row_count;
        n := n + ins;
      end if;
    end loop;
  end loop;
  return n;
end $$;

create or replace function public.r1zz_cabin_seats(p_cabin text)
returns table(seat text) language sql immutable as $$
  select r::text || l as seat
  from (select case p_cabin when 'first' then 1 when 'business' then 5 when 'premium_economy' then 13 else 18 end as lo,
               case p_cabin when 'first' then 4 when 'business' then 12 when 'premium_economy' then 17 else 40 end as hi,
               case p_cabin when 'first' then array['A','K']
                            when 'business' then array['A','C','D','F']
                            when 'premium_economy' then array['A','C','D','F']
                            else array['A','B','C','D','E','F'] end as letters) x,
       generate_series(x.lo, x.hi) r, unnest(x.letters) l
  order by r, l;
$$;

create or replace function public.r1zz_availability(p_flight_ids uuid[])
returns table(flight_id uuid, cabin text, seats_left integer) language sql stable as $$
  select f.id, c.cabin,
         greatest(0, least(
           (select count(*)::int from public.r1zz_free_seats(f.id, c.cabin)),
           f.total_seats - (select count(*)::int from public.tickets t where t.flight_id = f.id and t.status <> 'cancelled')
         ))
  from public.flights f cross join (values ('first'),('business'),('premium_economy'),('economy')) as c(cabin)
  where f.id = any(p_flight_ids);
$$;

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

create or replace function public.r1zz_checkin(p_ticket uuid, p_source text default 'website')
returns jsonb language plpgsql as $$
declare t public.tickets; f public.flights; earn integer; bal jsonb; was boolean;
begin
  select * into t from public.tickets where id = p_ticket for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into f from public.flights where id = t.flight_id;
  was := t.checked_in;
  if not was then
    earn := case t.cabin_class when 'first' then f.miles_earned_first when 'business' then f.miles_earned_business
                               when 'premium_economy' then f.miles_earned_premium_economy else f.miles_earned_economy end;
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
