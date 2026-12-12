--[[
    Script named "R1zzairPassport"  (ServerScriptService)
    Creates the Passport tool in StarterPack if you haven't made your own.
    Already have a tool called "Passport" in StarterPack? This script leaves it alone.
]]
local StarterPack = game:GetService("StarterPack")

if StarterPack:FindFirstChild("Passport") then
	return
end

local tool = Instance.new("Tool")
tool.Name = "Passport"
tool.ToolTip = "Hold this and talk to the Ticket Person to check in"
tool.CanBeDropped = false
tool.RequiresHandle = true
tool.GripPos = Vector3.new(0, 0, 0)

local handle = Instance.new("Part")
handle.Name = "Handle"
handle.Size = Vector3.new(0.9, 0.12, 1.3)
handle.Color = Color3.fromRGB(31, 0, 83)
handle.Material = Enum.Material.SmoothPlastic
handle.CanCollide = false
handle.Parent = tool

local gui = Instance.new("SurfaceGui")
gui.Face = Enum.NormalId.Top
gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
gui.PixelsPerStud = 60
gui.Parent = handle

local label = Instance.new("TextLabel")
label.Size = UDim2.fromScale(1, 1)
label.BackgroundTransparency = 1
label.Text = "R1ZZ AIR\nPASSPORT"
label.TextColor3 = Color3.fromRGB(185, 140, 255)
label.TextScaled = true
label.Font = Enum.Font.GothamBlack
label.Parent = gui

tool.Parent = StarterPack
