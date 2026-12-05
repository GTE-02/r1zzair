# R1zzair — Roblox Airlines Booking & In-Game Check-In System

Full-stack Roblox airline website (**Next.js + TypeScript + Tailwind CSS + Supabase**) paired with **Roblox Studio Luau scripts** for passport verification and automatic in-game boarding pass inventory delivery.

## Core Features

1. **Roblox Account Linking (`/api/roblox/lookup`, `/api/roblox/verify`)**
   - Looks up any real Roblox username via the official Roblox Users & Thumbnails APIs.
   - Generates a one-time `R1ZZ-XXXX` verification code to verify ownership via the player's Roblox profile About/Bio (plus a configurable Quick Link mode for local development).
2. **Flight Booking & Cabin Classes (`/`, `/api/tickets`)**
   - **Economy Class (0 R$)**: Instant confirmation and boarding pass generation.
   - **Business Class & First Class (Robux)**: Creates a `pending_payment` reservation and verifies ownership of your Roblox **Game Pass** via the Roblox Inventory API (`/api/tickets/[bookingRef]/confirm-robux`) — or receives a `MarketplaceService.ProcessReceipt` webhook from your game server (`/api/roblox/confirm-payment`).
3. **In-Game Ticket Person + Passport Check-In (`roblox/` & `/api/roblox/checkin`)**
   - Player equips their `Passport` tool in-game and interacts with the `TicketPerson` NPC (`ProximityPrompt`).
   - `ServerScriptService/R1zzairCheckIn.server.lua` sends an authenticated `HttpService` request to `/api/roblox/checkin`.
   - If the player has a confirmed ticket in **Supabase**, the server marks them `checked_in = true`, logs the check-in in `checkin_logs`, and drops a customized `R1zzairTicket` boarding pass tool directly into `player.Backpack` (their inventory).
4. **Staff Portal & In-Game Simulator (`/admin`)**
   - Passcode-protected operations console (default `r1zzair-staff-2026`, set via `ADMIN_PASSCODE`).
   - Create flights, update boarding statuses, configure Business/First Game Pass IDs, view all Supabase bookings/audit logs, and test the exact `/api/roblox/checkin` flow interactively.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Supabase & Environment Variables
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Run the SQL schema in [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql) inside your **Supabase SQL Editor**, then fill in:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ROBLOX_API_SECRET`
- `ADMIN_PASSCODE`

*(Note: When Supabase env vars are not yet configured, the app automatically runs in `Local Preview` mode using `.r1zzair-local-db.json` so you can test every feature immediately.)*

### 3. Run Locally
```bash
npm run dev
```

### 4. Connect Roblox Studio
Follow [`roblox/README_ROBLOX_SETUP.md`](./roblox/README_ROBLOX_SETUP.md) to install the `Passport` tool, `TicketPerson` NPC, and Luau scripts inside your Roblox game.
