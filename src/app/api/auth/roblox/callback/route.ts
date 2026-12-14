import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { OAUTH_COOKIE, completeSignIn, oauthConfig, safeReturnTo } from "@/lib/oauth";
import { ensureAccount, upsertVerifiedRobloxLink } from "@/lib/repo";
import { fetchAvatarUrl } from "@/lib/roblox";
import { buildSessionCookie, openJson } from "@/lib/session";

interface Handshake { state: string; verifier: string; returnTo: string }

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Step 2: Roblox sends the player back here with a one-time code. */
export async function GET(req: NextRequest) {
  const fail = (reason: string) => {
    const res = NextResponse.redirect(new URL(`/?auth_error=${reason}`, req.url));
    res.cookies.set(OAUTH_COOKIE, "", { path: "/api/auth/roblox", maxAge: 0 });
    return res;
  };

  try {
    const q = req.nextUrl.searchParams;
    if (q.get("error")) return fail(q.get("error") === "access_denied" ? "denied" : "roblox");

    const code = q.get("code");
    const state = q.get("state");
    const handshake = openJson<Handshake>(req.cookies.get(OAUTH_COOKIE)?.value);
    if (!code || !state || !handshake || !safeEqual(state, handshake.state)) return fail("state");

    const cfg = oauthConfig(req);
    if (!cfg) return fail("not_configured");

    const who = await completeSignIn(cfg, code, handshake.verifier);
    const avatar = who.picture ?? (await fetchAvatarUrl(who.userId));
    const link = await upsertVerifiedRobloxLink({
      roblox_user_id: who.userId,
      username: who.username,
      display_name: who.displayName,
      avatar_url: avatar,
    });

    const session = {
      robloxUserId: link.roblox_user_id,
      username: link.username,
      displayName: link.display_name,
      avatarUrl: link.avatar_url,
      verified: true,
    };
    await ensureAccount(session);

    const res = NextResponse.redirect(new URL(safeReturnTo(handshake.returnTo), req.url), 303);
    const cookie = buildSessionCookie(session, true);
    res.cookies.set(cookie.name, cookie.value, cookie.options);
    res.cookies.set(OAUTH_COOKIE, "", { path: "/api/auth/roblox", maxAge: 0 });
    return res;
  } catch (e) {
    console.error("[r1zz] sign-in callback failed:", e instanceof Error ? e.message : e);
    return fail("token");
  }
}
