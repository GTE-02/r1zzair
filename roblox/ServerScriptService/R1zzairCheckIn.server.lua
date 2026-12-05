--[[
    R1zzair In-Game Check-In & Passport Verification Script
    Place in: ServerScriptService/R1zzairCheckIn

    Requirements in Roblox Studio:
    1. Game Settings -> Security -> Enable "Allow HTTP Requests"
    2. ReplicatedStorage -> RemoteEvent named "R1zzairCheckInNotify" (auto-created if missing)
    3. ServerStorage -> Tool named "R1zzairTicket" (or auto-generated fallback Tool if missing)
    4. StarterPack -> Tool named "Passport"
    5. Workspace -> Model/NPC named "TicketPerson" containing a ProximityPrompt
]]

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")

-- ==========================================
-- CONFIGURATION (UPDATE THESE TWO VALUES)
-- ==========================================
local API_BASE_URL = "https://your-r1zzair-domain.vercel.app" -- e.g. https://r1zzair.vercel.app
local ROBLOX_API_SECRET = "change-me-to-a-strong-random-secret" -- Must match ROBLOX_API_SECRET on your website
local FLIGHT_FILTER = "" -- Optional: set to e.g. "RZ101" for a specific gate, or "" to check any active booking
local REQUIRE_PASSPORT_EQUIPPED = true -- Player must be holding Passport tool (or set false to allow in Backpack)
-- ==========================================

-- Ensure RemoteEvent exists
local notifyEvent = ReplicatedStorage:FindFirstChild("R1zzairCheckInNotify")
if not notifyEvent then
	notifyEvent = Instance.new("RemoteEvent")
	notifyEvent.Name = "R1zzairCheckInNotify"
	notifyEvent.Parent = ReplicatedStorage
end

local CABIN_COLORS = {
	economy = Color3.fromRGB(56, 189, 248),  -- Sky Blue
	business = Color3.fromRGB(99, 102, 241), -- Indigo
	first = Color3.fromRGB(245, 158, 11),    -- Champagne Gold
}

local function playerHasPassport(player: Player): boolean
	local character = player.Character
	if character then
		local equipped = character:FindFirstChild("Passport")
		if equipped and equipped:IsA("Tool") then
			return true
		end
	end

	if not REQUIRE_PASSPORT_EQUIPPED then
		local backpack = player:FindFirstChildOfClass("Backpack")
		if backpack and backpack:FindFirstChild("Passport") then
			return true
		end
	end

	return false
end

local function createFallbackTicketTool(): Tool
	local tool = Instance.new("Tool")
	tool.Name = "R1zzairTicket"
	tool.RequiresHandle = true
	tool.CanBeDropped = false

	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Size = Vector3.new(0.8, 0.08, 1.4)
	handle.Material = Enum.Material.SmoothPlastic
	handle.Color = Color3.fromRGB(56, 189, 248)
	handle.Parent = tool

	local gui = Instance.new("SurfaceGui")
	gui.Name = "BoardingPassGui"
	gui.Face = Enum.NormalId.Top
	gui.Parent = handle

	local label = Instance.new("TextLabel")
	label.Name = "TicketText"
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.TextScaled = true
	label.Font = Enum.Font.GothamBold
	label.TextColor3 = Color3.new(1, 1, 1)
	label.Text = "R1ZZAIR"
	label.Parent = gui

	return tool
end

local function giveTicketToInventory(player: Player, ticketData)
	local backpack = player:FindFirstChildOfClass("Backpack")
	if not backpack then return end

	-- Avoid duplicate tickets for the same booking reference
	for _, item in ipairs(backpack:GetChildren()) do
		if item:IsA("Tool") and item:GetAttribute("BookingRef") == ticketData.bookingRef then
			return
		end
	end
	if player.Character then
		for _, item in ipairs(player.Character:GetChildren()) do
			if item:IsA("Tool") and item:GetAttribute("BookingRef") == ticketData.bookingRef then
				return
			end
		end
	end

	local template = ServerStorage:FindFirstChild("R1zzairTicket")
	local ticketTool: Tool
	if template and template:IsA("Tool") then
		ticketTool = template:Clone()
	else
		ticketTool = createFallbackTicketTool()
	end

	local cabinUpper = string.upper(tostring(ticketData.cabinClass or "economy"))
	ticketTool.Name = string.format("[%s] %s (%s)", cabinUpper, ticketData.flightNumber, ticketData.seat)
	ticketTool.ToolTip = string.format(
		"R1zzair %s | %s -> %s | Seat %s | Gate %s | Ref: %s",
		cabinUpper,
		ticketData.originCode,
		ticketData.destinationCode,
		ticketData.seat,
		ticketData.gate,
		ticketData.bookingRef
	)

	-- Stamp attributes so gate scanners / cabin crew scripts can verify seat & class
	ticketTool:SetAttribute("BookingRef", ticketData.bookingRef)
	ticketTool:SetAttribute("FlightNumber", ticketData.flightNumber)
	ticketTool:SetAttribute("CabinClass", ticketData.cabinClass)
	ticketTool:SetAttribute("Seat", ticketData.seat)
	ticketTool:SetAttribute("Gate", ticketData.gate)
	ticketTool:SetAttribute("Route", ticketData.originCode .. " -> " .. ticketData.destinationCode)
	ticketTool:SetAttribute("Passenger", ticketData.passengerName)

	local handle = ticketTool:FindFirstChild("Handle")
	if handle and handle:IsA("BasePart") then
		handle.Color = CABIN_COLORS[ticketData.cabinClass] or CABIN_COLORS.economy
		local surfaceGui = handle:FindFirstChild("BoardingPassGui")
		if surfaceGui then
			local label = surfaceGui:FindFirstChild("TicketText")
			if label and label:IsA("TextLabel") then
				label.Text = string.format(
					"R1ZZAIR\n%s\n%s -> %s\nSEAT %s\n%s",
					cabinUpper,
					ticketData.originCode,
					ticketData.destinationCode,
					ticketData.seat,
					ticketData.bookingRef
				)
			end
		end
	end

	ticketTool.Parent = backpack
end

local debounceMap: { [number]: boolean } = {}

local function handleCheckIn(player: Player, agentName: string)
	if debounceMap[player.UserId] then return end
	debounceMap[player.UserId] = true

	task.delay(3, function()
		debounceMap[player.UserId] = nil
	end)

	-- Step 1: Check Passport
	if not playerHasPassport(player) then
		notifyEvent:FireClient(player, {
			ok = false,
			title = "Passport Required",
			message = "Please hold your Passport tool in your hand before speaking to the Ticket Person.",
		})
		return
	end

	notifyEvent:FireClient(player, {
		ok = true,
		pending = true,
		title = "Checking R1zzair System...",
		message = "Inspecting your Passport and verifying your R1zzair reservation...",
	})

	-- Step 2: Query R1zzair Website + Supabase Backend
	local payload = HttpService:JSONEncode({
		robloxUserId = player.UserId,
		username = player.Name,
		flightNumber = FLIGHT_FILTER ~= "" and FLIGHT_FILTER or nil,
		agentName = agentName,
	})

	local ok, response = pcall(function()
		return HttpService:RequestAsync({
			Url = API_BASE_URL .. "/api/roblox/checkin",
			Method = "POST",
			Headers = {
				["Content-Type"] = "application/json",
				["x-api-key"] = ROBLOX_API_SECRET,
			},
			Body = payload,
		})
	end)

	if not ok or not response then
		notifyEvent:FireClient(player, {
			ok = false,
			title = "Check-In Offline",
			message = "Could not reach R1zzair reservation servers. Please try again shortly.",
		})
		return
	end

	local decodedOk, data = pcall(function()
		return HttpService:JSONDecode(response.Body)
	end)

	if not decodedOk or type(data) ~= "table" then
		notifyEvent:FireClient(player, {
			ok = false,
			title = "Check-In Error",
			message = "Unexpected response from R1zzair servers.",
		})
		return
	end

	if data.ok and data.ticket then
		-- Step 3: Put Ticket into Player Inventory!
		giveTicketToInventory(player, data.ticket)
		notifyEvent:FireClient(player, {
			ok = true,
			title = "Ticket Confirmed & Issued!",
			message = data.message,
			ticket = data.ticket,
		})
	else
		notifyEvent:FireClient(player, {
			ok = false,
			title = data.code == "PAYMENT_REQUIRED" and "Robux Payment Required" or "No Confirmed Ticket",
			message = data.message or data.error or "Unable to check in.",
		})
	end
end

-- Attach to any TicketPerson NPCs in Workspace
local function hookTicketPerson(model: Instance)
	local prompt = model:FindFirstChildWhichIsA("ProximityPrompt", true)
	if not prompt then return end
	prompt.Triggered:Connect(function(player)
		handleCheckIn(player, model.Name)
	end)
end

for _, obj in ipairs(workspace:GetDescendants()) do
	if obj.Name == "TicketPerson" then
		hookTicketPerson(obj)
	end
end

workspace.DescendantAdded:Connect(function(obj)
	if obj.Name == "TicketPerson" then
		task.wait(0.1)
		hookTicketPerson(obj)
	end
end)
