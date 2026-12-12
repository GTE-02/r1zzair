import { NextRequest } from "next/server";
import { isAdminAuthorized } from "./auth";
import { ApiError } from "./api";
import { getLinkedSession } from "./session";
import type { LinkedSession } from "./types";

export async function requireSession(): Promise<LinkedSession> {
  const s = await getLinkedSession();
  if (!s || !s.verified) throw new ApiError("Please sign in with your Roblox account first.", 401, "AUTH");
  return s;
}

export function requireAdmin(req: NextRequest): void {
  if (!isAdminAuthorized(req)) throw new ApiError("Invalid staff passcode.", 401, "ADMIN");
}
