import crypto from "crypto";
import { cookies } from "next/headers";
import type { LinkedSession } from "./types";

export const SESSION_COOKIE = "r1zz_session";
const COOKIE_NAME = SESSION_COOKIE;
const DEFAULT_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days
const REMEMBER_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days ("Remember me")

interface SessionPayload {
  s: LinkedSession;
  exp: number;
}

/**
 * Use a dedicated SESSION_SECRET. There is no hardcoded secret in production:
 * a missing secret is an error, never a forgeable cookie.
 */
function getSigningSecret(): string {
  const secret = process.env.SESSION_SECRET || process.env.ROBLOX_API_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is not configured on the server.");
  }
  return "r1zz-local-dev-secret";
}

function sign(encoded: string): string {
  return crypto.createHmac("sha256", getSigningSecret()).update(encoded).digest("base64url");
}

export function encodeSessionToken(session: LinkedSession, ttlMs = DEFAULT_TTL_MS): string {
  const payload: SessionPayload = { s: session, exp: Date.now() + ttlMs };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function decodeSessionToken(token: string): LinkedSession | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = sign(encoded);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed || typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    const s = parsed.s;
    if (!s || typeof s.robloxUserId !== "number") return null;
    return s;
  } catch {
    return null;
  }
}

/** Signed, expiring blob for short-lived cookies (used by the Roblox sign-in handshake). */
export function sealJson(data: unknown, ttlMs: number): string {
  const encoded = Buffer.from(JSON.stringify({ d: data, exp: Date.now() + ttlMs }), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function openJson<T>(token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = sign(encoded);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as { d: T; exp: number };
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return parsed.d;
  } catch {
    return null;
  }
}

/** The session cookie as name/value/options, so a redirect response can carry it. */
export function buildSessionCookie(session: LinkedSession, remember = false) {
  const ttl = remember ? REMEMBER_TTL_MS : DEFAULT_TTL_MS;
  return {
    name: COOKIE_NAME,
    value: encodeSessionToken(session, ttl),
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ttl / 1000,
    },
  };
}

export async function getLinkedSession(): Promise<LinkedSession | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  return decodeSessionToken(raw);
}

export async function setLinkedSession(session: LinkedSession, remember = false): Promise<void> {
  const ttl = remember ? REMEMBER_TTL_MS : DEFAULT_TTL_MS;
  const store = await cookies();
  store.set(COOKIE_NAME, encodeSessionToken(session, ttl), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ttl / 1000,
  });
}

export async function clearLinkedSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
