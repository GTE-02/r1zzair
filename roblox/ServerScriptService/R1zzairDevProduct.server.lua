--[[
    Script named "R1zzairDevProduct"  (ServerScriptService)  -  OPTIONAL

    Pay-PER-TICKET Business / First Class with a Developer Product (a Game Pass is owned
    forever, so one purchase would unlock every future booking).

    Player flow:
      1. Book Business/First on the website (this creates a booking waiting for payment).
      2. Buy the matching Developer Product in your game.
      3. This script confirms THAT cabin's waiting booking.

    If they buy before booking, the website replies with an error, we return NotProcessedYet,
    and Roblox retries (for example when they rejoin) until a matching booking exists.

    A game can only have ONE ProcessReceipt callback. If you sell other products, merge this in.
]]
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")

local Api = require(script.Parent:WaitForChild("R1zzairApi"))
local Config = require(script.Parent:WaitForChild("R1zzairConfig"))

MarketplaceService.ProcessReceipt = function(receiptInfo)
	local product = Config.PRODUCTS[receiptInfo.ProductId]
	if not product then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end

	local player = Players:GetPlayerByUserId(receiptInfo.PlayerId)
	if not player then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end

	local result = Api.request("POST", "/api/roblox/confirm-payment", {
		robloxUserId = receiptInfo.PlayerId,
		receiptId = tostring(receiptInfo.PurchaseId),
		cabinClass = product.cabinClass,
		robuxPaid = product.robux,
	})

	if result.success then
		local notifyEvent = game:GetService("ReplicatedStorage"):FindFirstChild("R1zzairNotify")
		if notifyEvent then
			notifyEvent:FireClient(player, "Payment received", "Your " .. product.cabinClass .. " booking is confirmed. Check in at the Ticket Person.")
		end
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end

	warn(string.format("[R1zz Air] confirm-payment not accepted (%s): %s", tostring(result.status), tostring(result.error)))
	return Enum.ProductPurchaseDecision.NotProcessedYet
end
