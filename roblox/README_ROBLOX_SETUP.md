# R1zzair — Roblox Studio Setup Guide

This folder contains everything you need to connect your Roblox airport game to the **R1zzair** website & **Supabase** database.

## 1. Enable HTTP Requests in Roblox Studio
1. Open your place in **Roblox Studio**.
2. Go to **Home → Game Settings → Security**.
3. Turn ON **Allow HTTP Requests** and click **Save**.

## 2. Create the `Passport` Tool
1. In **StarterPack**, insert a **Tool** named `Passport`.
2. Add a `Part` named `Handle` inside `Passport` (or use your own passport model).
3. Players will hold this `Passport` tool when walking up to the Ticket Person desk!

## 3. Create the `TicketPerson` NPC & Check-In Desk
1. Place an NPC Rig or Desk Model in **Workspace** and name it **`TicketPerson`**.
2. Inside the NPC's `HumanoidRootPart` (or desk part), add a **`ProximityPrompt`**:
   - **ActionText**: `Give Passport & Check In`
   - **ObjectText**: `R1zzair Check-In Desk`
   - **HoldDuration**: `0.5`

## 4. Install the Luau Scripts
1. Copy `ServerScriptService/R1zzairCheckIn.server.lua` into **`ServerScriptService/R1zzairCheckIn`**.
   - Update `API_BASE_URL` to your deployed website URL (e.g. `https://r1zzair.vercel.app`).
   - Update `ROBLOX_API_SECRET` to match your website `.env` / Vercel `ROBLOX_API_SECRET`.
2. Copy `StarterPlayer/StarterPlayerScripts/R1zzairCheckInClient.client.lua` into **`StarterPlayer/StarterPlayerScripts/R1zzairCheckInClient`**.
3. *(Optional)* Customize a `Tool` named `R1zzairTicket` in `ServerStorage` with a `Handle` and `SurfaceGui > TextLabel` named `TicketText` — or let the script auto-generate a styled Boarding Pass tool in the player's inventory (`Backpack`)!

## 5. How the Flow Works In-Game
1. Player books a ticket on the **R1zzair** website (Economy = instant; Business/First = Robux Game Pass verified).
2. Player joins your Roblox game, equips their **Passport**, and interacts with **TicketPerson**.
3. `R1zzairCheckIn` calls `POST /api/roblox/checkin` with `player.UserId` and your `x-api-key`.
4. Your website checks **Supabase** (`tickets` + `flights`):
   - If a confirmed ticket exists → marks `checked_in = true`, logs to `checkin_logs`, and **places the `R1zzairTicket` boarding pass tool directly into `player.Backpack`!**
   - If unpaid (`pending_payment`) → notifies player to confirm Robux payment on the website.
   - If no booking → notifies player to book on the website.
