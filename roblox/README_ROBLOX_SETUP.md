# R1zz Air - Roblox game setup

These scripts connect your game to the R1zz Air website: gate check-in, boarding passes,
R1zz Points (the same balance as the website), and optional pay-per-ticket purchases.

## 1. Allow the game to talk to your website
Roblox Studio -> **Home -> Game Settings -> Security -> Allow HTTP Requests = ON**. Publish the game.

## 2. Add the scripts
| File in this folder | Roblox object type | Where to put it |
|---|---|---|
| `ServerScriptService/R1zzairConfig.lua` | **ModuleScript** named `R1zzairConfig` | ServerScriptService |
| `ServerScriptService/R1zzairApi.lua` | **ModuleScript** named `R1zzairApi` | ServerScriptService |
| `ServerScriptService/R1zzairCheckIn.server.lua` | **Script** named `R1zzairCheckIn` | ServerScriptService |
| `ServerScriptService/R1zzairPoints.server.lua` | **Script** named `R1zzairPoints` | ServerScriptService |
| `ServerScriptService/R1zzairPasses.server.lua` | **Script** named `R1zzairPasses` | ServerScriptService |
| `ServerScriptService/R1zzairShop.server.lua` | **Script** named `R1zzairShop` | ServerScriptService |
| `ServerScriptService/R1zzairLounge.server.lua` | **Script** named `R1zzairLounge` | ServerScriptService |
| `StarterPlayer/StarterPlayerScripts/R1zzairShop.client.lua` | **LocalScript** named `R1zzairShop` | StarterPlayer > StarterPlayerScripts |
| `ServerScriptService/R1zzairPassport.server.lua` | **Script** named `R1zzairPassport` | ServerScriptService |
| `ServerScriptService/R1zzairDevProduct.server.lua` | **Script** named `R1zzairDevProduct` (optional) | ServerScriptService |
| `StarterPlayer/StarterPlayerScripts/R1zzairNotify.client.lua` | **LocalScript** named `R1zzairNotify` | StarterPlayer > StarterPlayerScripts |

Names must match exactly. Paste the file contents into each object.

## 3. Fill in `R1zzairConfig`
- `API_BASE_URL`: your live website address (HTTPS, no trailing slash).
- `API_SECRET`: the same value as `ROBLOX_API_SECRET` on your website host. Keep it only in ServerScriptService, and don't publish your game as uncopylocked.
- `PRODUCTS`: your Developer Product IDs (only if you use pay-per-ticket).

## 4. Build the Ticket Person
(If you built your place with the Studio assistant, a check-in counter, the `TicketPerson` NPC and a lounge with a locked door already exist in `Workspace > R1zzAirTerminal`.)

Put an NPC or model named **`TicketPerson`** in Workspace. The script adds a "Check in" prompt automatically. For a lounge, tag any Part with `R1zzLoungeDoor` (CollectionService tag) and `R1zzairLounge` turns it into a door that only opens for lounge members.

## 5. Test it
1. On the website, sign in with your Roblox username and book an Economy flight that departs within 24 hours (or ask staff to set a flight to Boarding in `/admin`).
2. Join the game, hold the **Passport**, and use the prompt on the Ticket Person.
3. You receive a boarding pass tool, a notification, and your **R1zz Points** on the leaderboard go up.
4. The check-in also shows in `/admin` -> Check-in log.

## How points work
- Check-in on the website **or** in the game awards points once per booking (Economy 150, Business 400, First 900 by default; staff can change this per flight).
- Players earn only after they have signed in on the website once (that creates their R1zz Points account).
- The leaderboard refreshes every 2 minutes and immediately after a check-in.
- To award points for other in-game activity, call `POST /api/roblox/miles` with `{ robloxUserId, delta, reason, idem }` (the `idem` value must be unique per award, so retries never double-pay).

## Your Game Passes (shop)
Create these five passes in Roblox (Creator Dashboard -> your game -> Monetization -> Passes), then enter **only the number** of each pass in the website's `/admin` -> Passes tab (the number in `roblox.com/game-pass/12345678/Name` is `12345678`; a pasted link also works):

| Pass | Price | What it does |
|---|---|---|
| Investor | 1,999 R$ | 10,000 R1zz Points per month, lounge access |
| Investor Lite | 799 R$ | 2,000 R1zz Points per month, lounge access |
| Permanent First Class | 300 R$ | Book First Class on any flight for life, lounge access |
| Permanent Business Class | 229 R$ | Book Business Class on any flight for life, lounge access |
| Permanent Premium Economy | 159 R$ | Book Premium Economy on any flight for life |

How it works: a player books a paid cabin on the website. If they already own the matching pass the booking confirms instantly. If not, they buy it (in your game shop or on Roblox), then either press **Verify** on the website or rejoin the game: `R1zzairPasses` confirms their booking automatically.

Monthly Investor points are added once per calendar month (UTC) when the player joins the game or presses **Check my passes** on the R1zz Points page.

**Lounge access**: `R1zzairPasses` sets the player attribute `R1zzLounge` to true for Investor, Investor Lite, Permanent First and Permanent Business owners. Check it in your lounge door script:
```lua
if player:GetAttribute("R1zzLounge") then
	-- let them in
end
```
Private Investor flights are run by your staff: look for players with `player:GetAttribute("R1zzInvestor") ~= ""`.

## Optional: pay-per-ticket instead of passes
`R1zzairDevProduct` confirms a booking when a Developer Product is bought (a single ticket rather than a pass for life). You don't need it if you only sell the passes above.

Everything here is Luau code I could not run inside Roblox Studio from my side, so test each step once in Studio (Test -> Start) and read the Output window if a step doesn't work.
