--[[
    Script named "R1zzairLounge"  (ServerScriptService)
    Any Part tagged "R1zzLoungeDoor" becomes a lounge door. Players with lounge access
    (Investor, Investor Lite, Permanent First or Business) can open it; others are told how to get in.
    Tag more doors with the Tag Editor (View -> Tag Editor) or CollectionService:AddTag(part, "R1zzLoungeDoor").
]]
local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local TAG = "R1zzLoungeDoor"
local OPEN_SECONDS = 5

local notifyEvent = ReplicatedStorage:FindFirstChild("R1zzairNotify")
if not notifyEvent then
	notifyEvent = Instance.new("RemoteEvent")
	notifyEvent.Name = "R1zzairNotify"
	notifyEvent.Parent = ReplicatedStorage
end

local function setupDoor(door: Instance)
	if not door:IsA("BasePart") or door:FindFirstChild("LoungePrompt") then
		return
	end

	local prompt = Instance.new("ProximityPrompt")
	prompt.Name = "LoungePrompt"
	prompt.ActionText = "Enter lounge"
	prompt.ObjectText = "R1zz Air Lounge"
	prompt.HoldDuration = 0.3
	prompt.MaxActivationDistance = 10
	prompt.RequiresLineOfSight = false
	prompt.Parent = door

	local opening = false
	prompt.Triggered:Connect(function(player: Player)
		if player:GetAttribute("R1zzLounge") ~= true then
			notifyEvent:FireClient(player, "Lounge access", "The lounge is for Investors and Permanent First or Business members. Get a pass in the shop!")
			return
		end
		if opening then
			return
		end
		opening = true
		local solid, transparency = door.CanCollide, door.Transparency
		door.CanCollide = false
		door.Transparency = 0.7
		task.delay(OPEN_SECONDS, function()
			door.CanCollide = solid
			door.Transparency = transparency
			opening = false
		end)
	end)
end

for _, door in CollectionService:GetTagged(TAG) do
	setupDoor(door)
end
CollectionService:GetInstanceAddedSignal(TAG):Connect(setupDoor)
