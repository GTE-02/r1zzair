import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { upsertRobloxLink } from "@/lib/db";
import { lookupRobloxUserByUsername } from "@/lib/roblox";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { username?: string };
    const username = body.username?.trim();

    if (!username || username.length < 3 || username.length > 20) {
      return NextResponse.json(
        { error: "Please enter a valid Roblox username (3-20 characters)." },
        { status: 400 }
      );
    }

    const user = await lookupRobloxUserByUsername(username);
    if (!user) {
      return NextResponse.json(
        { error: `Roblox user "${username}" was not found.` },
        { status: 404 }
      );
    }

    const codeNum = crypto.randomInt(1000, 9999);
    const verificationCode = `R1ZZ-${codeNum}`;

    const link = await upsertRobloxLink({
      roblox_user_id: user.userId,
      username: user.username,
      display_name: user.displayName,
      avatar_url: user.avatarUrl,
      verification_code: verificationCode,
      verified: false,
    });

    return NextResponse.json({
      user: {
        robloxUserId: link.roblox_user_id,
        username: link.username,
        displayName: link.display_name,
        avatarUrl: link.avatar_url,
        verificationCode: link.verification_code,
        verified: link.verified,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to look up Roblox user.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
