import crypto from "crypto";
import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { getClientIp, rateLimitHit } from "@/lib/rate-limit";
import { upsertRobloxLink } from "@/lib/repo";
import { lookupRobloxUserByUsername } from "@/lib/roblox";

export async function POST(req: NextRequest) {
  try {
    if (rateLimitHit(`lookup:${getClientIp(req)}`, 20, 10 * 60 * 1000)) {
      throw new ApiError("Too many lookups. Please wait a few minutes and try again.", 429);
    }
    const body = (await req.json()) as { username?: string };
    const username = body.username?.trim();
    if (!username || username.length < 3 || username.length > 20) {
      throw new ApiError("Please enter a valid Roblox username (3-20 characters).");
    }
    const user = await lookupRobloxUserByUsername(username);
    if (!user) throw new ApiError(`We couldn't find a Roblox user called "${username}".`, 404);

    const link = await upsertRobloxLink({
      roblox_user_id: user.userId,
      username: user.username,
      display_name: user.displayName,
      avatar_url: user.avatarUrl,
      verification_code: `R1ZZ-${crypto.randomInt(100000, 999999)}`,
    });
    return ok({
      user: {
        robloxUserId: link.roblox_user_id,
        username: link.username,
        displayName: link.display_name,
        avatarUrl: link.avatar_url,
        verificationCode: link.verification_code,
      },
    });
  } catch (e) {
    return fail(e);
  }
}
