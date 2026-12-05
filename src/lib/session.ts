import crypto from "crypto";
import { cookies } from "next/headers";
import type { LinkedSession } from "./types";

const COOKIE_NAME = "r1zzair_session";

function getSigningSecret(): string {
  return (
    process.env.ROBLOX_API_SECRET ||
    process.env.ADMIN_PASSCODE ||
    "r1zzair-local-dev-secret"
  );
}

function signPayload(encoded: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
}

export function encodeSessionToken(session: LinkedSession): string {
  const encoded = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function decodeSessionToken(token: string): LinkedSession | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = signPayload(encoded);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as LinkedSession;
    if (!parsed || typeof parsed.robloxUserId !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getLinkedSession(): Promise<LinkedSession | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  return decodeSessionToken(raw);
}

export async function setLinkedSession(session: LinkedSession): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, encodeSessionToken(session), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 14, // 14 days
  });
}

export async function clearLinkedSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
