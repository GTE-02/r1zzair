/**
 * Tiny in-memory rate limiter.
 *
 * Best effort only: state lives in one server instance, so on serverless hosts
 * (Vercel) each instance has its own counters. It still blocks casual abuse and
 * passcode guessing. For stronger protection add Vercel WAF / Upstash Ratelimit.
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip") || "unknown";
}

function sweep(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  if (buckets.size >= MAX_BUCKETS) buckets.clear();
}

function bump(key: string, windowMs: number): Bucket {
  const now = Date.now();
  sweep(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const fresh: Bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, fresh);
    return fresh;
  }
  existing.count += 1;
  return existing;
}

/** Counts one hit. Returns true when the caller is OVER the limit. */
export function rateLimitHit(
  key: string,
  limit: number,
  windowMs: number
): boolean {
  return bump(key, windowMs).count > limit;
}

/** Counts one failure without checking the limit. */
export function rateLimitFail(key: string, windowMs: number): void {
  bump(key, windowMs);
}

/** Returns true when the key has already reached the limit (does not count). */
export function rateLimitPeek(key: string, limit: number): boolean {
  const bucket = buckets.get(key);
  if (!bucket) return false;
  if (bucket.resetAt <= Date.now()) {
    buckets.delete(key);
    return false;
  }
  return bucket.count >= limit;
}
