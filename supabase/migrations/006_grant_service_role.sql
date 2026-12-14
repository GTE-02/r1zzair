-- Newer Supabase projects do not give the server key (service_role) any table access by default.
-- This grants it to the SERVER role only. The public anon/authenticated keys stay locked out
-- (their access is none: tables use row level security with no public policies).
-- Run after 005_schedule_import_day_of_booking.sql. Safe to run more than once.

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
