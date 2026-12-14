# R1zz Air

The R1zz Air website and in-game system for Roblox: flight search and booking, a Wizz-style checkout, **R1zz Points** (miles) shared between the website and the game, Business/First Class payments with Game Passes or Developer Products, and gate check-in with a Ticket Person NPC.

**Stack:** Next.js (App Router) + TypeScript + Supabase (Postgres) + Roblox Luau.

## What it does
- **Flight schedule:** staff upload the schedule PDF in `/admin` -> Import schedule. The importer reads only date, flight number, route, times and aircraft (never crew or hosts), lets you review and fix each row, then saves the flights. All times on the site are UTC.
- **Day-of booking:** a flight can only be booked on the day it operates (from 00:00 on that day in the schedule's time zone until departure). Future flights are visible but show "Opens that day".
- **Sign in with Roblox** (official OAuth, PKCE): players approve on roblox.com, we receive only their user ID, username, display name and avatar. No passwords. Needs a Roblox OAuth app (see below).
- **Cabins:** Economy (free), Premium Economy, Business and First. Paid cabins are **permanent Game Passes** (buy once, fly that cabin for life), or pay with R1zz Points, or a staff voucher.
- **Investor / Investor Lite** memberships: monthly R1zz Points (claimed once a month) and lounge access in the game.
- **R1zz Points**: 250 welcome points, earned on every check-in (website *or* game), spent on Business/First, with Silver/Gold/Platinum/Diamond tiers. The same balance shows on the game leaderboard.
- **My Trips / Check-In / Flight Status**: seat map, cancel (miles refunded), online check-in, boarding pass.
- **In game**: hold the Passport, use the Ticket Person prompt, receive a boarding pass tool and points.
- **/admin**: flights and Game Pass IDs, bookings, points adjustments, vouchers, and an in-game check-in simulator.

## Set up
1. `npm install`
2. Supabase SQL Editor: run, in order, `supabase/migrations/001_init.sql`, `002_hardening.sql`, `002b_miles_baseline.sql`, `003_r1zz_v2.sql`, `004_passes_premium_economy.sql`, `005_schedule_import_day_of_booking.sql`, `006_grant_service_role.sql`.
3. `cp .env.example .env.local` and fill it in.
4. `npm run dev` then open http://localhost:3000
5. Roblox: follow [`roblox/README_ROBLOX_SETUP.md`](./roblox/README_ROBLOX_SETUP.md).

In development the sign-in modal offers a *Skip verification* button and unpaid bookings can be confirmed with a test button. Both are disabled in production.

## Sign in with Roblox (OAuth) setup
1. Open https://create.roblox.com/dashboard/credentials?activeTab=OAuthTab -> **Create App**, tick the scopes **openid** and **profile**.
2. Add redirect URLs: `https://YOUR-SITE/api/auth/roblox/callback` and (for testing) `http://localhost:3000/api/auth/roblox/callback`.
3. Copy the **Client ID** and **Client Secret** (shown once) into `ROBLOX_OAUTH_CLIENT_ID` / `ROBLOX_OAUTH_CLIENT_SECRET`, and set `SITE_URL` to your site address.
4. A new OAuth app starts in **private mode: only 10 different Roblox accounts can sign in**. To open it to everyone, press *Edit and Publish* on the app and submit it for Roblox review (needs the site's /privacy and /terms pages, a short demo video and a justification).

## Deploy
The app needs a Node host (Render, Vercel, Railway...). **GitHub Pages can't run it.** Set these environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ROBLOX_API_SECRET`, `SESSION_SECRET`, `ADMIN_PASSCODE`, Game Pass ids are entered in `/admin` -> Passes. Leave `ALLOW_QUICK_LINK` and `ALLOW_SANDBOX_PAYMENT` unset.

## Security notes
- Database functions that change balances and bookings are callable only by the server (`service_role`), never by the public anon key.
- Rate limiting is in memory per server instance: good against casual abuse; add your host's WAF for more.
- Roblox Game Pass checks need the player's inventory to be public.
