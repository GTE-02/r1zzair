import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { allowQuickLink } from "@/lib/flags";
import { getClientIp, rateLimitHit } from "@/lib/rate-limit";
import { ensureAccount, getRobloxLink, markRobloxLinkVerified } from "@/lib/repo";
import { setLinkedSession } from "@/lib/session";

export async function POST(req: NextRequest) {
  try {
    if (rateLimitHit(`verify:${getClientIp(req)}`, 30, 10 * 60 * 1000)) {
      throw new ApiError("Too many attempts. Please wait a few minutes and try again.", 429);
    }
    const body = (await req.json()) as { robloxUserId?: number; mode?: "bio" | "quick"; remember?: boolean };
    const robloxUserId = Number(body.robloxUserId);
    if (!robloxUserId || Number.isNaN(robloxUserId)) throw new ApiError("Please look up your Roblox username first.");

    const link = await getRobloxLink(robloxUserId);
    if (!link) throw new ApiError("Please look up your Roblox username first.", 404);

    // The bio-code check is gone: real sign-in is "Continue with Roblox" (OAuth).
    // This shortcut only exists for local testing (or when ALLOW_QUICK_LINK=true).
    if (body.mode !== "quick" || !allowQuickLink()) {
      throw new ApiError("Please use Continue with Roblox to sign in.", 403);
    }

    const updated = await markRobloxLinkVerified(robloxUserId);
    if (!updated) throw new ApiError("Could not finish signing you in. Please try again.", 500);

    const session = {
      robloxUserId: updated.roblox_user_id,
      username: updated.username,
      displayName: updated.display_name,
      avatarUrl: updated.avatar_url,
      verified: true,
    };
    const account = await ensureAccount(session);
    await setLinkedSession(session, Boolean(body.remember));
    return ok({ session, account });
  } catch (e) {
    return fail(e);
  }
}
