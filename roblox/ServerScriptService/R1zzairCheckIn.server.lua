--[[
    Script named "R1zzairCheckIn"  (ServerScriptService)

    Player holds the Passport and uses the TicketPerson's prompt:
      1. Calls your website  POST /api/roblox/checkin
      2. If they have a paid, confirmed booking: marks them checked in, awards R1zz Points
         (once per booking), and puts a boarding pass Tool in their Backpack.
]]
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")

local Api = require(script.Parent:WaitForChild("R1zzairApi"))
local Config = require(script.Parent:WaitForChild("R1zzairConfig"))

-- Tells the player's screen to show a message (the client script below listens)
local notifyEvent = ReplicatedStorage:FindFirstChild("R1zzairNotify")
if not notifyEvent then
	notifyEvent = Instance.new("RemoteEvent")
	notifyEvent.Name = "R1zzairNotify"
	notifyEvent.Parent = ReplicatedStorage
end

local CABIN_COLORS = {
	economy = Color3.fromRGB(137, 77, 244),
	business = Color3.fromRGB(46, 10, 115),
	first = Color3.fromRGB(212, 175, 55),
}

local busy: { [number]: boolean } = {}

local function notify(player: Player, title: string, text: string)
	notifyEvent:FireClient(player, title, text)
end

local function giveBoardingPass(player: Player, ticket)
	-- Remove any old boarding pass so they only carry the current one
	for _, container in { player:FindFirstChild("Backpack"), player.Character } do
		if container then
			for _, child in container:GetChildren() do
				if child:IsA("Tool") and child:GetAttribute("R1zzBoardingPass") then
					child:Destroy()
				end
			end
		end
	end

	local tool = Instance.new("Tool")
	tool.Name = "R1zzairTicket"
	tool.ToolTip = string.format("%s  %s to %s  Seat %s", ticket.flightNumber, ticket.origin, ticket.destination, ticket.seatNumber)
	tool.CanBeDropped = false
	tool.RequiresHandle = true
	tool:SetAttribute("R1zzBoardingPass", true)
	tool:SetAttribute("BookingRef", ticket.bookingRef)
	tool:SetAttribute("FlightNumber", ticket.flightNumber)
	tool:SetAttribute("Origin", ticket.origin)
	tool:SetAttribute("Destination", ticket.destination)
	tool:SetAttribute("Seat", ticket.seatNumber)
	tool:SetAttribute("Cabin", ticket.cabinClass)
	tool:SetAttribute("Gate", ticket.gate)
	tool:SetAttribute("Passenger", ticket.passenger)

	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Size = Vector3.new(1.1, 0.1, 2.2)
	handle.Color = CABIN_COLORS[ticket.cabinClass] or CABIN_COLORS.economy
	handle.Material = Enum.Material.SmoothPlastic
	handle.CanCollide = false
	handle.Parent = tool

	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Top
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 50
	gui.Parent = handle

	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.TextColor3 = Color3.new(1, 1, 1)
	label.TextScaled = true
	label.Font = Enum.Font.GothamBold
	label.Text = string.format("R1ZZ AIR\n%s\n%s > %s\nSEAT %s\nGATE %s", ticket.flightNumber, ticket.origin, ticket.destination, ticket.seatNumber, ticket.gate)
	label.Parent = gui

	tool.Parent = player:WaitForChild("Backpack")
end

local function hasPassport(player: Player): boolean
	local character = player.Character
	return character ~= nil and character:FindFirstChild("Passport") ~= nil
end

local function onTriggered(player: Player)
	if busy[player.UserId] then
		return
	end
	busy[player.UserId] = true

	if Config.REQUIRE_PASSPORT and not hasPassport(player) then
		notify(player, "Passport needed", "Hold your Passport in your hand, then talk to me again.")
		busy[player.UserId] = nil
		return
	end

	local result = Api.request("POST", "/api/roblox/checkin", {
		robloxUserId = player.UserId,
		username = player.Name,
		agentName = "Gate Ticket Person",
	})

	if not result.success or not result.data then
		warn("[R1zz Air] Check-in request failed: " .. tostring(result.error))
		notify(player, "Check-in unavailable", "We couldn't reach R1zz Air right now. Please try again in a moment.")
		busy[player.UserId] = nil
		return
	end

	local data = result.data
	if data.ok and data.ticket then
		giveBoardingPass(player, data.ticket)
		if data.miles and typeof(data.miles.balance) == "number" then
			player:SetAttribute("R1zzPoints", data.miles.balance)
		end
		local text = data.message
		if data.milesAwarded and data.milesAwarded > 0 then
			text = text .. string.format(" (+%d R1zz Points)", data.milesAwarded)
		end
		notify(player, "Checked in", text)
	else
		notify(player, "Can't check in", tostring(data.message or "No booking found."))
	end

	task.delay(3, function()
		busy[player.UserId] = nil
	end)
end

local function setupPrompt(model: Instance)
	local part: BasePart? = nil
	if model:IsA("BasePart") then
		part = model
	elseif model:IsA("Model") then
		part = model.PrimaryPart or model:FindFirstChild("HumanoidRootPart") or model:FindFirstChildWhichIsA("BasePart", true)
	end
	if not part then
		warn("[R1zz Air] TicketPerson has no part to attach a prompt to.")
		return
	end

	local prompt = part:FindFirstChildOfClass("ProximityPrompt")
	if not prompt then
		prompt = Instance.new("ProximityPrompt")
		prompt.ActionText = "Check in"
		prompt.ObjectText = "R1zz Air Ticket Person"
		prompt.HoldDuration = 0.4
		prompt.MaxActivationDistance = 10
		prompt.RequiresLineOfSight = false
		prompt.Parent = part
	end
	prompt.Triggered:Connect(onTriggered)
end

local function findTicketPerson()
	return Workspace:FindFirstChild(Config.TICKET_PERSON_NAME, true)
end

local existing = findTicketPerson()
if existing then
	setupPrompt(existing)
else
	local connection
	connection = Workspace.DescendantAdded:Connect(function(descendant)
		if descendant.Name == Config.TICKET_PERSON_NAME then
			connection:Disconnect()
			task.wait(0.5)
			setupPrompt(descendant)
		end
	end)
	warn("[R1zz Air] Waiting for a model named '" .. Config.TICKET_PERSON_NAME .. "' in Workspace.")
end

Players.PlayerRemoving:Connect(function(player)
	busy[player.UserId] = nil
end)
