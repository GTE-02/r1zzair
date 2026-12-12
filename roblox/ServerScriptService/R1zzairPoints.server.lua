--[[
    Script named "R1zzairPoints"  (ServerScriptService)
    Shows each player's R1zz Points (the same balance as the website) on the leaderboard.
    Players who haven't joined R1zz Points on the website yet show 0.
]]
local Players = game:GetService("Players")
local Api = require(script.Parent:WaitForChild("R1zzairApi"))
local Config = require(script.Parent:WaitForChild("R1zzairConfig"))

local function getStat(player: Player): IntValue?
	local folder = player:FindFirstChild("leaderstats")
	return folder and folder:FindFirstChild("R1zz Points") :: IntValue?
end

local function refresh(player: Player)
	local result = Api.request("GET", "/api/roblox/miles?robloxUserId=" .. player.UserId)
	if result.success and result.data and result.data.account then
		player:SetAttribute("R1zzPoints", result.data.account.balance)
		player:SetAttribute("R1zzTier", result.data.account.tier)
	elseif not result.success then
		warn("[R1zz Air] Could not load points for " .. player.Name .. ": " .. tostring(result.error))
	end
end

local function onPlayerAdded(player: Player)
	local folder = Instance.new("Folder")
	folder.Name = "leaderstats"
	folder.Parent = player

	local points = Instance.new("IntValue")
	points.Name = "R1zz Points"
	points.Value = 0
	points.Parent = folder

	-- Any script can update the board by setting this attribute (the check-in script does)
	player:GetAttributeChangedSignal("R1zzPoints"):Connect(function()
		local value = player:GetAttribute("R1zzPoints")
		local stat = getStat(player)
		if stat and typeof(value) == "number" then
			stat.Value = value
		end
	end)

	task.spawn(function()
		while player.Parent do
			refresh(player)
			task.wait(Config.POINTS_REFRESH_SECONDS)
		end
	end)
end

Players.PlayerAdded:Connect(onPlayerAdded)
for _, player in Players:GetPlayers() do
	task.spawn(onPlayerAdded, player)
end
