import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/guard";
import { adminCreateVoucher } from "@/lib/repo";
import type { CabinClass } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);
    const b = (await req.json()) as { code?: string; max_cabin?: CabinClass; max_uses?: number; note?: string };
    if (!b.code || !/^[A-Za-z0-9-]{4,24}$/.test(b.code)) throw new ApiError("Voucher codes are 4-24 letters, numbers or dashes.");
    if (!b.max_cabin || !["economy", "premium_economy", "business", "first"].includes(b.max_cabin)) throw new ApiError("Choose the highest cabin the voucher covers.");
    return ok({ voucher: await adminCreateVoucher({ code: b.code, max_cabin: b.max_cabin, max_uses: Math.max(1, Number(b.max_uses) || 1), note: b.note }) }, 201);
  } catch (e) {
    return fail(e);
  }
}
