--[[
    ModuleScript named "R1zzairConfig"  (ServerScriptService)
    Server-only: players can never read ServerScriptService, so the secret stays safe.
    Never copy these values into a LocalScript or ReplicatedStorage.
]]
return {
	-- Your deployed website, HTTPS, no trailing slash
	API_BASE_URL = "https://YOUR-SITE.onrender.com",

	-- Must exactly match ROBLOX_API_SECRET in your website's environment variables
	API_SECRET = "PASTE-YOUR-ROBLOX_API_SECRET-HERE",

	-- Name of the NPC / model players walk up to in Workspace
	TICKET_PERSON_NAME = "TicketPerson",

	-- Players must hold the Passport tool in their hand to check in
	REQUIRE_PASSPORT = true,

	-- How often (seconds) the in-game R1zz Points board refreshes from the website
	POINTS_REFRESH_SECONDS = 120,

	-- The shop reads the real pass list from the website. This list is only a safety net used
	-- when the website can't be reached; gamePassId = 0 shows "Coming soon".
	SHOP_FALLBACK = {
		{ key = "investor", label = "Investor", price = 1999, gamePassId = 0, monthlyPoints = 10000, lounge = true,
			description = "10,000 R1zz Points per month, lounge access at all airports, 1 private Investor flight per month, special role on the comms server, early access to development, your username on the Investor livery, faster airline support." },
		{ key = "investor_lite", label = "Investor Lite", price = 799, gamePassId = 0, monthlyPoints = 2000, lounge = true,
			description = "2,000 R1zz Points per month, lounge access at all airports, Investor-only flights with other investors, special role on the comms server, early access to development." },
		{ key = "first", label = "Permanent First Class", price = 300, gamePassId = 0, monthlyPoints = 0, lounge = true,
			description = "Get First Class for life! Lifetime lounge access too." },
		{ key = "business", label = "Permanent Business Class", price = 229, gamePassId = 0, monthlyPoints = 0, lounge = true,
			description = "Get Business Class for life! Lifetime lounge access too." },
		{ key = "premium_economy", label = "Permanent Premium Economy", price = 159, gamePassId = 0, monthlyPoints = 0, lounge = false,
			description = "Get Premium Economy for life!" },
	},

	-- Optional: Developer Products for pay-per-ticket (only used by R1zzairDevProduct)
	PRODUCTS = {
		[123456789] = { cabinClass = "business", robux = 229 },
		[987654321] = { cabinClass = "first", robux = 300 },
	},
}
