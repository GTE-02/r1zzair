import { NextRequest, NextResponse } from "next/server";
import { OAUTH_COOKIE, buildAuthorizeUrl, oauthConfig, randomToken, safeReturnTo } from "@/lib/oauth";
import { getClientIp, rateLimitHit } from "@/lib/rate-limit";
import { sealJson } from "@/lib/session";

/** Step 1: send the player to Roblox to approve "Sign in with Roblox". */
export async function GET(req: NextRequest) {
  const home = (reason: string) => NextResponse.redirect(new URL(`/?auth_error=${reason}`, req.url));
  try {
    if (rateLimitHit(`oauth-start:${getClientIp(req)}`, 30, 10 * 60 * 1000)) return home("rate");
    const cfg = oauthConfig(req);
    if (!cfg) return home("not_configured");

    const state = randomToken(24);
    const nonce = randomToken(16);
    const verifier = randomToken(48);
    const returnTo = safeReturnTo(req.nextUrl.searchParams.get("returnTo"));

    const res = NextResponse.redirect(buildAuthorizeUrl(cfg, { state, nonce, verifier }));
    res.cookies.set(OAUTH_COOKIE, sealJson({ state, verifier, returnTo }, 10 * 60 * 1000), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/auth/roblox",
      maxAge: 600,
    });
    return res;
  } catch (e) {
    console.error("[r1zz] sign-in start failed:", e instanceof Error ? e.message : e);
    return home("setup");
  }
}
