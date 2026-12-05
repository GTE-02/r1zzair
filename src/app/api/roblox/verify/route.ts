import { NextRequest, NextResponse } from "next/server";
import { getRobloxLinkByUserId, markRobloxLinkVerified } from "@/lib/db";
import { fetchRobloxUserProfile } from "@/lib/roblox";
import { setLinkedSession } from "@/lib/session";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      robloxUserId?: number;
      mode?: "bio" | "quick";
    };

    const robloxUserId = Number(body.robloxUserId);
    if (!robloxUserId || Number.isNaN(robloxUserId)) {
      return NextResponse.json(
        { error: "Valid robloxUserId is required." },
        { status: 400 }
      );
    }

    const link = await getRobloxLinkByUserId(robloxUserId);
    if (!link) {
      return NextResponse.json(
        { error: "Please look up your Roblox username first." },
        { status: 404 }
      );
    }

    const mode = body.mode || "bio";
    const isProd = process.env.NODE_ENV === "production";
    const allowQuickLink =
      process.env.NEXT_PUBLIC_ALLOW_QUICK_LINK === "true" || !isProd;

    if (mode === "quick") {
      if (!allowQuickLink) {
        return NextResponse.json(
          {
            error:
              "Quick link is disabled in production. Please verify using your Roblox profile bio.",
          },
          { status: 403 }
        );
      }
    } else {
      const profile = await fetchRobloxUserProfile(robloxUserId);
      if (!profile) {
        return NextResponse.json(
          { error: "Unable to fetch Roblox profile right now." },
          { status: 502 }
        );
      }

      if (!profile.description.includes(link.verification_code)) {
        return NextResponse.json(
          {
            error: `Verification code "${link.verification_code}" was not found in your Roblox profile About/Bio yet. Save your Roblox bio and try again.`,
          },
          { status: 400 }
        );
      }
    }

    const updated = await markRobloxLinkVerified(robloxUserId);
    if (!updated) {
      return NextResponse.json(
        { error: "Could not mark Roblox account verified." },
        { status: 500 }
      );
    }

    const session = {
      robloxUserId: updated.roblox_user_id,
      username: updated.username,
      displayName: updated.display_name,
      avatarUrl: updated.avatar_url,
      verified: true,
    };

    await setLinkedSession(session);

    return NextResponse.json({ session });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to verify Roblox account.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
