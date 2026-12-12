import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { isRobloxServerAuthorized } from "@/lib/auth";
import { listPasses } from "@/lib/memberships";

/** The game asks which Game Pass ids to check with UserOwnsGamePassAsync. */
export async function GET(req: NextRequest) {
  try {
    if (!isRobloxServerAuthorized(req)) throw new ApiError("Unauthorized Roblox server key.", 401);
    const passes = (await listPasses()).filter((p) => p.active && p.gamepass_id);
    return ok({
      passes: passes.map((p) => ({
        key: p.key, gamePassId: p.gamepass_id, cabin: p.cabin, lounge: p.lounge, monthlyPoints: p.monthly_points, label: p.label,
      })),
    });
  } catch (e) {
    return fail(e);
  }
}
