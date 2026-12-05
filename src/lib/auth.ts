import { NextRequest } from "next/server";

export function isAdminAuthorized(req: NextRequest): boolean {
  const expected = process.env.ADMIN_PASSCODE || "r1zzair-staff-2026";
  const provided = req.headers.get("x-admin-passcode") || "";
  return provided.length > 0 && provided === expected;
}

export function isRobloxServerAuthorized(req: NextRequest): boolean {
  const secret = process.env.ROBLOX_API_SECRET;
  const apiKey = req.headers.get("x-api-key") || "";
  if (secret && apiKey === secret) {
    return true;
  }
  // Allow staff simulator on /admin when explicitly using valid admin passcode
  return isAdminAuthorized(req);
}
