--[[
    LocalScript named "R1zzairNotify"  (StarterPlayer > StarterPlayerScripts)
    Shows R1zz Air messages (check-in result, points, payment) as Roblox notifications.
]]
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterGui = game:GetService("StarterGui")

local event = ReplicatedStorage:WaitForChild("R1zzairNotify")

event.OnClientEvent:Connect(function(title: string, text: string)
	pcall(function()
		StarterGui:SetCore("SendNotification", {
			Title = title,
			Text = text,
			Duration = 8,
		})
	end)
end)
