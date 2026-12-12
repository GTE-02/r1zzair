import { NextRequest } from "next/server";
import crypto from "crypto";
import { ApiError, fail, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/guard";
import { applyMiles, getAccount } from "@/lib/repo";

export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);
    const b = (await req.json()) as { robloxUserId?: number; delta?: number; reason?: string };
    const id = Number(b.robloxUserId);
    const delta = Math.trunc(Number(b.delta));
    if (!id || !delta || Math.abs(delta) > 100000) throw new ApiError("Enter a Roblox user id and a non-zero points amount.");
    if (!(await getAccount(id))) throw new ApiError("That player hasn't joined R1zz Points yet.", 404);
    const res = await applyMiles({
      robloxUserId: id,
      delta,
      reason: (b.reason || "Staff adjustment").slice(0, 80),
      source: "admin",
      idem: `admin:${crypto.randomUUID()}`,
    });
    return ok(res);
  } catch (e) {
    return fail(e);
  }
}
