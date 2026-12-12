--[[
    LocalScript named "R1zzairShop"  (StarterPlayer > StarterPlayerScripts)
    The in-game SHOP: a button on screen that opens the list of R1zz Air passes.
    Prices, descriptions and Game Pass ids come from the server (which gets them from the website).
]]
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local player = Players.LocalPlayer
local getShop = ReplicatedStorage:WaitForChild("R1zzairGetShop")

local PURPLE_DARK = Color3.fromRGB(31, 0, 83)
local PURPLE = Color3.fromRGB(137, 77, 244)
local FONT = Enum.Font.GothamBold

local gui = Instance.new("ScreenGui")
gui.Name = "R1zzShop"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = player:WaitForChild("PlayerGui")

local function corner(parent: Instance, radius: number)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, radius)
	c.Parent = parent
end

local function label(parent: Instance, text: string, size: number, color: Color3?): TextLabel
	local l = Instance.new("TextLabel")
	l.BackgroundTransparency = 1
	l.Font = FONT
	l.Text = text
	l.TextSize = size
	l.TextColor3 = color or Color3.new(1, 1, 1)
	l.TextWrapped = true
	l.TextXAlignment = Enum.TextXAlignment.Left
	l.TextYAlignment = Enum.TextYAlignment.Top
	l.Parent = parent
	return l
end

-- Open button
local openButton = Instance.new("TextButton")
openButton.Name = "OpenShop"
openButton.AnchorPoint = Vector2.new(0, 0)
openButton.Position = UDim2.new(0, 12, 0.5, -22)
openButton.Size = UDim2.fromOffset(110, 44)
openButton.BackgroundColor3 = PURPLE_DARK
openButton.Font = FONT
openButton.Text = "SHOP"
openButton.TextSize = 20
openButton.TextColor3 = Color3.new(1, 1, 1)
openButton.AutoButtonColor = true
openButton.Parent = gui
corner(openButton, 12)
local stroke = Instance.new("UIStroke")
stroke.Color = PURPLE
stroke.Thickness = 2
stroke.Parent = openButton

-- Panel
local panel = Instance.new("Frame")
panel.Name = "Panel"
panel.AnchorPoint = Vector2.new(0.5, 0.5)
panel.Position = UDim2.fromScale(0.5, 0.5)
panel.Size = UDim2.new(0.9, 0, 0.85, 0)
panel.BackgroundColor3 = Color3.fromRGB(26, 0, 67)
panel.Visible = false
panel.Parent = gui
corner(panel, 22)
local limit = Instance.new("UISizeConstraint")
limit.MaxSize = Vector2.new(760, 620)
limit.Parent = panel
local panelStroke = Instance.new("UIStroke")
panelStroke.Color = PURPLE
panelStroke.Thickness = 3
panelStroke.Parent = panel

local title = label(panel, "SHOP", 40, Color3.new(1, 1, 1))
title.Size = UDim2.new(1, -80, 0, 56)
title.Position = UDim2.fromOffset(24, 10)
title.TextYAlignment = Enum.TextYAlignment.Center

local closeButton = Instance.new("TextButton")
closeButton.Size = UDim2.fromOffset(40, 40)
closeButton.Position = UDim2.new(1, -52, 0, 16)
closeButton.BackgroundColor3 = PURPLE
closeButton.Font = FONT
closeButton.Text = "X"
closeButton.TextSize = 20
closeButton.TextColor3 = Color3.new(1, 1, 1)
closeButton.Parent = panel
corner(closeButton, 20)

local list = Instance.new("ScrollingFrame")
list.Position = UDim2.fromOffset(16, 76)
list.Size = UDim2.new(1, -32, 1, -92)
list.BackgroundTransparency = 1
list.BorderSizePixel = 0
list.ScrollBarThickness = 6
list.CanvasSize = UDim2.new()
list.AutomaticCanvasSize = Enum.AutomaticSize.Y
list.Parent = panel
local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 12)
layout.SortOrder = Enum.SortOrder.LayoutOrder
layout.Parent = list

local statusLabel = label(list, "Loading shop...", 18)
statusLabel.Size = UDim2.new(1, 0, 0, 40)
statusLabel.TextXAlignment = Enum.TextXAlignment.Center

local function thousands(n: number): string
	local s = tostring(math.floor(n))
	return (s:reverse():gsub("(%d%d%d)", "%1,"):reverse():gsub("^,", ""))
end

local function addCard(order: number, item)
	local card = Instance.new("Frame")
	card.LayoutOrder = order
	card.Size = UDim2.new(1, -6, 0, 150)
	card.BackgroundColor3 = Color3.fromRGB(60, 8, 120)
	card.Parent = list
	corner(card, 16)
	local gradient = Instance.new("UIGradient")
	gradient.Color = ColorSequence.new(Color3.fromRGB(34, 0, 78), Color3.fromRGB(86, 12, 150))
	gradient.Parent = card

	local name = label(card, string.upper(item.label), 24)
	name.Position = UDim2.fromOffset(16, 10)
	name.Size = UDim2.new(1, -190, 0, 30)

	local desc = label(card, item.description, 13, Color3.fromRGB(235, 228, 255))
	desc.Font = Enum.Font.GothamMedium
	desc.Position = UDim2.fromOffset(16, 44)
	desc.Size = UDim2.new(1, -190, 1, -54)
	desc.ClipsDescendants = true

	local price = label(card, thousands(item.price) .. " R$", 24)
	price.TextXAlignment = Enum.TextXAlignment.Center
	price.Position = UDim2.new(1, -165, 0, 14)
	price.Size = UDim2.fromOffset(150, 30)

	local button = Instance.new("TextButton")
	button.Position = UDim2.new(1, -165, 0, 56)
	button.Size = UDim2.fromOffset(150, 44)
	button.Font = FONT
	button.TextSize = 18
	button.TextColor3 = Color3.new(1, 1, 1)
	button.Parent = card
	corner(button, 12)

	if item.owned then
		button.Text = "OWNED"
		button.BackgroundColor3 = Color3.fromRGB(28, 154, 88)
		button.AutoButtonColor = false
	elseif not item.gamePassId or item.gamePassId <= 0 then
		button.Text = "COMING SOON"
		button.BackgroundColor3 = Color3.fromRGB(90, 80, 120)
		button.AutoButtonColor = false
	else
		button.Text = "PURCHASE"
		button.BackgroundColor3 = Color3.fromRGB(137, 77, 244)
		button.Activated:Connect(function()
			MarketplaceService:PromptGamePassPurchase(player, item.gamePassId)
		end)
	end
end

local loading = false
local function refresh()
	if loading then
		return
	end
	loading = true
	local ok, items = pcall(function()
		return getShop:InvokeServer()
	end)
	loading = false

	for _, child in list:GetChildren() do
		if child:IsA("Frame") then
			child:Destroy()
		end
	end

	if not ok or type(items) ~= "table" then
		statusLabel.Text = "The shop couldn't load. Please try again in a moment."
		statusLabel.Visible = true
		return
	end
	statusLabel.Visible = false
	for index, item in items do
		addCard(index, item)
	end
end

openButton.Activated:Connect(function()
	panel.Visible = not panel.Visible
	if panel.Visible then
		statusLabel.Visible = true
		statusLabel.Text = "Loading shop..."
		refresh()
	end
end)
closeButton.Activated:Connect(function()
	panel.Visible = false
end)

-- Refresh after a purchase so the card flips to OWNED
MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(_, _, wasPurchased)
	if wasPurchased and panel.Visible then
		task.wait(2)
		refresh()
	end
end)
