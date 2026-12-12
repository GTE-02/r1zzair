import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { isRobloxServerAuthorized } from "@/lib/auth";
import { listPasses, syncMemberships } from "@/lib/memberships";
import { getAccount } from "@/lib/repo";

/**
 * The game tells us which passes the player owns (verified in game with
 * MarketplaceService:UserOwnsGamePassAsync, which works even for private inventories).
 * We confirm their waiting bookings, grant monthly Investor points once a month,
 * and return lounge / investor status for the game to use.
 * Body: { robloxUserId, username?, ownedPasses: string[] }
 */
export async function POST(req: NextRequest) {
  try {
    if (!isRobloxServerAuthorized(req)) throw new ApiError("Unauthorized Roblox server key.", 401);
    const b = (await req.json()) as { robloxUserId?: number | string; username?: string; ownedPasses?: string[] };
    const id = Number(b.robloxUserId);
    if (!id || Number.isNaN(id)) throw new ApiError("robloxUserId is required.");
    const known = new Set((await listPasses()).map((p) => p.key as string));
    const ownedKeys = (Array.isArray(b.ownedPasses) ? b.ownedPasses : []).filter((k) => known.has(k));
    const result = await syncMemberships({ robloxUserId: id, username: b.username || "Player", ownedKeys, source: "roblox_game" });
    return ok({ ok: true, ...result, account: await getAccount(id) });
  } catch (e) {
    return fail(e);
  }
}
