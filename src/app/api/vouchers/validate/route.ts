import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { getClientIp, rateLimitHit } from "@/lib/rate-limit";
import { validateVoucher } from "@/lib/repo";
import type { CabinClass } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    if (rateLimitHit(`voucher:${getClientIp(req)}`, 15, 10 * 60 * 1000)) {
      throw new ApiError("Too many attempts. Please wait a few minutes and try again.", 429);
    }
    const { code, cabin } = (await req.json()) as { code?: string; cabin?: CabinClass };
    if (!code || !cabin || !["economy", "premium_economy", "business", "first"].includes(cabin)) throw new ApiError("Enter a voucher code.");
    return ok(await validateVoucher(code, cabin));
  } catch (e) {
    return fail(e);
  }
}
