--[[
    Optional: R1zzair In-Game Developer Product Payment Webhook
    Place in: ServerScriptService/R1zzairDevProduct

    Use this ONLY if you prefer players to pay for Business / First Class
    via an in-game Developer Product instead of a Website Game Pass.
]]

local HttpService = game:GetService("HttpService")
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")

local API_BASE_URL = "https://your-r1zzair-domain.vercel.app"
local ROBLOX_API_SECRET = "change-me-to-a-strong-random-secret"

-- Map your Developer Product IDs to Robux prices
local PRODUCT_PRICES = {
	[123456789] = 250, -- Business Class Dev Product ID
	[987654321] = 650, -- First Class Dev Product ID
}

MarketplaceService.ProcessReceipt = function(receiptInfo)
	local robuxPaid = PRODUCT_PRICES[receiptInfo.ProductId]
	if not robuxPaid then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end

	local player = Players:GetPlayerByUserId(receiptInfo.PlayerId)
	if not player then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end

	local ok, response = pcall(function()
		return HttpService:RequestAsync({
			Url = API_BASE_URL .. "/api/roblox/confirm-payment",
			Method = "POST",
			Headers = {
				["Content-Type"] = "application/json",
				["x-api-key"] = ROBLOX_API_SECRET,
			},
			Body = HttpService:JSONEncode({
				robloxUserId = receiptInfo.PlayerId,
				receiptId = receiptInfo.PurchaseId,
				robuxPaid = robuxPaid,
			}),
		})
	end)

	if ok and response and response.Success then
		return Enum.ProductPurchaseDecision.PurchaseGranted
	end

	return Enum.ProductPurchaseDecision.NotProcessedYet
end
