--[[
    Script named "R1zzairPasses"  (ServerScriptService)

    Connects your Game Passes to the website. When a player joins, or buys a pass in the game:
      - Permanent First / Business / Premium Economy: their waiting bookings in that cabin are confirmed.
      - Investor / Investor Lite: this month's R1zz Points are added (once a month).
      - Lounge access: sets the attribute  R1zzLounge  on the player (true / false).

    Use it in your lounge door script, for example:
        if player:GetAttribute("R1zzLounge") then  -- let them in  end
    Other attributes you can read:  R1zzInvestor ("investor", "investor_lite" or ""),
    R1zzPass_first, R1zzPass_business, R1zzPass_premium_economy, R1zzPass_investor, R1zzPass_investor_lite.

    The Game Pass ids come from the website (set in /admin -> Passes), so nothing to edit here.
]]
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Api = require(script.Parent:WaitForChild("R1zzairApi"))

local ALL_KEYS = { "premium_economy", "business", "first", "investor", "investor_lite" }

local notifyEvent = ReplicatedStorage:FindFirstChild("R1zzairNotify")
if not notifyEvent then
	notifyEvent = Instance.new("RemoteEvent")
	notifyEvent.Name = "R1zzairNotify"
	notifyEvent.Parent = ReplicatedStorage
end

local passList = {}
local passListLoadedAt = 0

local function loadPassList(force: boolean?)
	if not force and #passList > 0 and os.clock() - passListLoadedAt < 300 then
		return
	end
	local result = Api.request("GET", "/api/roblox/passes")
	if result.success and result.data and result.data.passes then
		passList = result.data.passes
		passListLoadedAt = os.clock()
	else
		warn("[R1zz Air] Could not load the pass list: " .. tostring(result.error))
	end
end

local function syncPlayer(player: Player, justBoughtId: number?)
	loadPassList()

	local owned = {}
	for _, pass in passList do
		local has = (justBoughtId ~= nil and pass.gamePassId == justBoughtId)
		if not has then
			local ok, result = pcall(function()
				return MarketplaceService:UserOwnsGamePassAsync(player.UserId, pass.gamePassId)
			end)
			has = ok and result == true
		end
		if has then
			table.insert(owned, pass.key)
		end
	end

	local result = Api.request("POST", "/api/roblox/passes/sync", {
		robloxUserId = player.UserId,
		username = player.Name,
		ownedPasses = owned,
	})
	if not result.success or not result.data then
		warn("[R1zz Air] Pass sync failed for " .. player.Name .. ": " .. tostring(result.error))
		return
	end

	local data = result.data
	for _, key in ALL_KEYS do
		player:SetAttribute("R1zzPass_" .. key, table.find(owned, key) ~= nil)
	end
	player:SetAttribute("R1zzLounge", data.lounge == true)
	player:SetAttribute("R1zzInvestor", data.investor or "")
	if data.account and typeof(data.account.balance) == "number" then
		player:SetAttribute("R1zzPoints", data.account.balance)
	end

	if data.monthly and data.monthly.granted then
		notifyEvent:FireClient(player, "Monthly R1zz Points", string.format("+%d points added for this month. Thank you for investing in R1zz Air!", data.monthly.points))
	end
	if data.confirmed and #data.confirmed > 0 then
		notifyEvent:FireClient(player, "Booking confirmed", "Your permanent pass confirmed your booking. Check in at the Ticket Person.")
	end
end

Players.PlayerAdded:Connect(function(player)
	task.spawn(syncPlayer, player)
end)
for _, player in Players:GetPlayers() do
	task.spawn(syncPlayer, player)
end

MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player, gamePassId, wasPurchased)
	if wasPurchased then
		loadPassList(true)
		task.spawn(syncPlayer, player, gamePassId)
	end
end)
