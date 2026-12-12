-- R1zzair hardening migration. Run in the Supabase SQL Editor AFTER 001_init.sql.
--
-- If a statement fails with "could not create unique index", you already have
-- duplicate rows (for example two active tickets with the same seat). Cancel or
-- fix the duplicates in public.tickets, then run this file again.

-- 1. A seat can only be held by one active (non-cancelled) ticket per flight.
--    Stops two simultaneous bookings from receiving the same seat.
create unique index if not exists uniq_tickets_flight_seat_active
  on public.tickets (flight_id, seat_number)
  where status <> 'cancelled';

-- 2. A player can only hold one active booking per flight.
create unique index if not exists uniq_tickets_flight_user_active
  on public.tickets (flight_id, roblox_user_id)
  where status <> 'cancelled';

-- 3. A Roblox Developer Product receipt can only be applied to one ticket,
--    so a retried or replayed receipt can never confirm a second booking.
create unique index if not exists uniq_tickets_devproduct_receipt
  on public.tickets (payment_reference)
  where payment_method = 'devproduct' and payment_reference is not null;
