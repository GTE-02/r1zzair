--[[
    R1zzair Check-In Client Notification Banner
    Place in: StarterPlayer/StarterPlayerScripts/R1zzairCheckInClient
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local notifyEvent = ReplicatedStorage:WaitForChild("R1zzairCheckInNotify") :: RemoteEvent

local screenGui = Instance.new("ScreenGui")
screenGui.Name = "R1zzairCheckInGui"
screenGui.ResetOnSpawn = false
screenGui.Parent = playerGui

local card = Instance.new("Frame")
card.Size = UDim2.fromOffset(420, 120)
card.Position = UDim2.new(0.5, -210, 0, -150)
card.BackgroundColor3 = Color3.fromRGB(11, 17, 32)
card.BorderSizePixel = 0
card.Parent = screenGui

local corner = Instance.new("UICorner")
corner.CornerRadius = UDim.new(0, 12)
corner.Parent = card

local stroke = Instance.new("UIStroke")
stroke.Thickness = 2
stroke.Color = Color3.fromRGB(56, 189, 248)
stroke.Parent = card

local titleLabel = Instance.new("TextLabel")
titleLabel.Size = UDim2.new(1, -24, 0, 28)
titleLabel.Position = UDim2.fromOffset(12, 12)
titleLabel.BackgroundTransparency = 1
titleLabel.Font = Enum.Font.GothamBold
titleLabel.TextSize = 18
titleLabel.TextXAlignment = Enum.TextXAlignment.Left
titleLabel.TextColor3 = Color3.fromRGB(248, 250, 252)
titleLabel.Text = "R1zzair Check-In"
titleLabel.Parent = card

local bodyLabel = Instance.new("TextLabel")
bodyLabel.Size = UDim2.new(1, -24, 0, 68)
bodyLabel.Position = UDim2.fromOffset(12, 42)
bodyLabel.BackgroundTransparency = 1
bodyLabel.Font = Enum.Font.Gotham
bodyLabel.TextSize = 14
bodyLabel.TextWrapped = true
bodyLabel.TextXAlignment = Enum.TextXAlignment.Left
bodyLabel.TextYAlignment = Enum.TextYAlignment.Top
bodyLabel.TextColor3 = Color3.fromRGB(148, 163, 184)
bodyLabel.Text = ""
bodyLabel.Parent = card

local hideToken = 0

notifyEvent.OnClientEvent:Connect(function(payload)
	hideToken += 1
	local currentToken = hideToken

	titleLabel.Text = payload.title or "R1zzair Desk"
	bodyLabel.Text = payload.message or ""

	if payload.pending then
		stroke.Color = Color3.fromRGB(56, 189, 248)
	elseif payload.ok then
		stroke.Color = Color3.fromRGB(16, 185, 129)
	else
		stroke.Color = Color3.fromRGB(244, 63, 94)
	end

	TweenService:Create(
		card,
		TweenInfo.new(0.3, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
		{ Position = UDim2.new(0.5, -210, 0, 24) }
	):Play()

	if not payload.pending then
		task.delay(6, function()
			if hideToken ~= currentToken then return end
			TweenService:Create(
				card,
				TweenInfo.new(0.3, Enum.EasingStyle.Quad, Enum.EasingDirection.In),
				{ Position = UDim2.new(0.5, -210, 0, -150) }
			):Play()
		end)
	end
end)
