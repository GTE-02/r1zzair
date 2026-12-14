import crypto from "crypto";

/** "Sign in with Roblox": OAuth 2.0 authorization code flow with PKCE (apis.roblox.com/oauth). */

export const OAUTH_COOKIE = "r1zz_oauth";
const AUTHORIZE_URL = "https://apis.roblox.com/oauth/v1/authorize";
const TOKEN_URL = "https://apis.roblox.com/oauth/v1/token";
const USERINFO_URL = "https://apis.roblox.com/oauth/v1/userinfo";

export interface OAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/** Public address of this site, as registered in the Roblox OAuth app. */
export function siteUrl(req: { headers: Headers; nextUrl?: { origin: string } }): string {
  const fromEnv = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
  if (host) return `${proto}://${host}`;
  return req.nextUrl?.origin ?? "http://localhost:3000";
}

export function oauthConfig(req: { headers: Headers; nextUrl?: { origin: string } }): OAuthConfig | null {
  const clientId = process.env.ROBLOX_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.ROBLOX_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri: `${siteUrl(req)}/api/auth/roblox/callback` };
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/** PKCE S256: base64url(sha256(verifier)). */
export function codeChallenge(verifier: string): string {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

/** Only same-site paths are allowed as a post-login destination. */
export function safeReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("\n")) return "/";
  if (value.startsWith("/api/")) return "/";
  return value.slice(0, 300);
}

export function buildAuthorizeUrl(cfg: OAuthConfig, p: { state: string; nonce: string; verifier: string }): string {
  const q = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    scope: "openid profile",
    response_type: "code",
    state: p.state,
    nonce: p.nonce,
    code_challenge: codeChallenge(p.verifier),
    code_challenge_method: "S256",
  });
  return `${AUTHORIZE_URL}?${q.toString()}`;
}

export interface RobloxIdentity {
  userId: number;
  username: string;
  displayName: string;
  picture: string | null;
}

/** Trades the one-time code for a token, then asks Roblox who the user is. */
export async function completeSignIn(cfg: OAuthConfig, code: string, verifier: string): Promise<RobloxIdentity> {
  const tokenRes = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
    }).toString(),
    cache: "no-store",
  });
  if (!tokenRes.ok) {
    throw new Error(`Roblox token request failed (${tokenRes.status})`);
  }
  const token = (await tokenRes.json()) as { access_token?: string };
  if (!token.access_token) throw new Error("Roblox did not return an access token");

  const infoRes = await fetch(USERINFO_URL, {
    headers: { Authorization: `Bearer ${token.access_token}` },
    cache: "no-store",
  });
  if (!infoRes.ok) throw new Error(`Roblox userinfo request failed (${infoRes.status})`);
  const info = (await infoRes.json()) as {
    sub?: string; name?: string; nickname?: string; preferred_username?: string; picture?: string;
  };

  const userId = Number(info.sub);
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error("Roblox did not return a valid user id");
  const username = info.preferred_username || info.name || `user${userId}`;
  return { userId, username, displayName: info.nickname || info.name || username, picture: info.picture ?? null };
}
