import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { isRobloxServerAuthorized } from "@/lib/auth";
import { applyMiles, getAccount } from "@/lib/repo";

/** GET ?robloxUserId=123 -> the player's R1zz Points (for the in-game board / leaderstats). */
export async function GET(req: NextRequest) {
  try {
    if (!isRobloxServerAuthorized(req)) throw new ApiError("Unauthorized Roblox server key.", 401);
    const id = Number(req.nextUrl.searchParams.get("robloxUserId"));
    if (!id || Number.isNaN(id)) throw new ApiError("robloxUserId is required.");
    const account = await getAccount(id);
    return ok({ linked: Boolean(account), account });
  } catch (e) {
    return fail(e);
  }
}

/**
 * POST { robloxUserId, delta, reason, idem } -> award in-game R1zz Points.
 * `idem` is required so a retry can never double-award. Only players who already
 * joined R1zz Points on the website can earn.
 */
export async function POST(req: NextRequest) {
  try {
    if (!isRobloxServerAuthorized(req)) throw new ApiError("Unauthorized Roblox server key.", 401);
    const b = (await req.json()) as { robloxUserId?: number; delta?: number; reason?: string; idem?: string };
    const id = Number(b.robloxUserId);
    const delta = Math.trunc(Number(b.delta));
    if (!id || Number.isNaN(id)) throw new ApiError("robloxUserId is required.");
    if (!delta || delta < 1 || delta > 2000) throw new ApiError("delta must be between 1 and 2000.");
    if (!b.idem || b.idem.length < 6) throw new ApiError("idem (a unique id for this award) is required.");
    if (!(await getAccount(id))) {
      throw new ApiError("This player hasn't joined R1zz Points yet. Sign in on the website first.", 404, "NOT_LINKED");
    }
    const res = await applyMiles({
      robloxUserId: id,
      delta,
      reason: (b.reason || "In-game reward").slice(0, 80),
      source: "roblox_game",
      idem: `game:${b.idem}`,
    });
    return ok({ ok: true, ...res });
  } catch (e) {
    return fail(e);
  }
}
