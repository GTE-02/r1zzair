--[[
    Script named "R1zzairShop"  (ServerScriptService)
    Gives the shop window its pass list. It reads the real passes (names, prices, Game Pass ids)
    from your website, so you only ever set the ids in /admin -> Passes, and also tells the
    window which passes the player already owns.
]]
local MarketplaceService = game:GetService("MarketplaceService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Api = require(script.Parent:WaitForChild("R1zzairApi"))
local Config = require(script.Parent:WaitForChild("R1zzairConfig"))

local remote = ReplicatedStorage:FindFirstChild("R1zzairGetShop")
if not remote then
	remote = Instance.new("RemoteFunction")
	remote.Name = "R1zzairGetShop"
	remote.Parent = ReplicatedStorage
end

local cache: { items: { any }, at: number }? = nil

local function loadItems(): { any }
	if cache and os.clock() - cache.at < 60 then
		return cache.items
	end

	local items = {}
	local result = Api.request("GET", "/api/passes")
	if result.success and result.data and result.data.passes then
		for _, p in result.data.passes do
			table.insert(items, {
				key = p.key,
				label = p.label,
				description = p.description,
				price = p.price_robux,
				gamePassId = p.gamepass_id or 0,
				monthlyPoints = p.monthly_points or 0,
				lounge = p.lounge == true,
			})
		end
	end
	if #items == 0 then
		for _, p in Config.SHOP_FALLBACK do
			table.insert(items, table.clone(p))
		end
	end

	cache = { items = items, at = os.clock() }
	return items
end

local lastCall: { [Player]: number } = {}

remote.OnServerInvoke = function(player: Player)
	-- one call every 2 seconds per player is plenty
	local now = os.clock()
	if lastCall[player] and now - lastCall[player] < 2 then
		return nil
	end
	lastCall[player] = now

	local out = {}
	for _, item in loadItems() do
		local entry = table.clone(item)
		entry.owned = false
		if entry.gamePassId and entry.gamePassId > 0 then
			local ok, owns = pcall(function()
				return MarketplaceService:UserOwnsGamePassAsync(player.UserId, entry.gamePassId)
			end)
			entry.owned = ok and owns == true
		end
		table.insert(out, entry)
	end
	return out
end

game:GetService("Players").PlayerRemoving:Connect(function(player)
	lastCall[player] = nil
end)
