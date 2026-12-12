--[[
    ModuleScript named "R1zzairApi"  (ServerScriptService)
    One place that talks to the R1zz Air website.
]]
local HttpService = game:GetService("HttpService")
local Config = require(script.Parent:WaitForChild("R1zzairConfig"))

local Api = {}

function Api.isConfigured(): boolean
	return not string.find(Config.API_BASE_URL, "YOUR-SITE", 1, true)
		and not string.find(Config.API_SECRET, "PASTE-YOUR", 1, true)
end

-- Returns { success = bool, status = number, data = table|nil, error = string|nil }
function Api.request(method: string, path: string, body: any?)
	if not Api.isConfigured() then
		return { success = false, status = 0, error = "R1zzairConfig is not filled in yet (website address and secret)." }
	end

	local ok, response = pcall(function()
		return HttpService:RequestAsync({
			Url = Config.API_BASE_URL .. path,
			Method = method,
			Headers = {
				["Content-Type"] = "application/json",
				["x-api-key"] = Config.API_SECRET,
			},
			Body = body ~= nil and HttpService:JSONEncode(body) or nil,
		})
	end)

	if not ok then
		return { success = false, status = 0, error = tostring(response) }
	end

	local decodedOk, data = pcall(function()
		return HttpService:JSONDecode(response.Body)
	end)

	return {
		success = response.Success,
		status = response.StatusCode,
		data = decodedOk and data or nil,
		error = (not response.Success) and ((decodedOk and type(data) == "table" and data.error) or response.StatusMessage) or nil,
	}
end

return Api
