import crypto from "crypto";
import { NextRequest } from "next/server";
import { getClientIp, rateLimitFail, rateLimitPeek } from "./rate-limit";

const DEV_ADMIN_PASSCODE = "r1zzair-staff-2026";
const ADMIN_FAIL_LIMIT = 10;
const ADMIN_FAIL_WINDOW_MS = 15 * 60 * 1000;

/** Constant-time string comparison (hashes first so lengths never leak). */
function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * In production ADMIN_PASSCODE MUST be set. The well-known default only works
 * in local development so a missing env var can never expose /admin.
 */
function getExpectedAdminPasscode(): string | null {
  const configured = process.env.ADMIN_PASSCODE;
  if (configured) return configured;
  return process.env.NODE_ENV === "production" ? null : DEV_ADMIN_PASSCODE;
}

export function isAdminAuthorized(req: NextRequest): boolean {
  const expected = getExpectedAdminPasscode();
  if (!expected) return false;

  const provided = req.headers.get("x-admin-passcode") || "";
  if (!provided) return false;

  const failKey = `admin-fail:${getClientIp(req)}`;
  if (rateLimitPeek(failKey, ADMIN_FAIL_LIMIT)) return false;

  if (safeEqual(provided, expected)) return true;

  rateLimitFail(failKey, ADMIN_FAIL_WINDOW_MS);
  return false;
}

export function isRobloxServerAuthorized(req: NextRequest): boolean {
  const secret = process.env.ROBLOX_API_SECRET;
  const apiKey = req.headers.get("x-api-key") || "";
  if (secret && apiKey && safeEqual(apiKey, secret)) {
    return true;
  }
  // Allow staff simulator on /admin when explicitly using valid admin passcode
  return isAdminAuthorized(req);
}
