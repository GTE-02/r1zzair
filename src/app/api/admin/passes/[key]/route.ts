import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { invalidatePasses, parseGamePassId } from "@/lib/memberships";
import { requireAdmin } from "@/lib/guard";
import { sb } from "@/lib/supabase";

/** Body: { gamepass_id?: number | "12345678" | "https://www.roblox.com/game-pass/12345678/Name" | "" , price_robux?, monthly_points?, active? } */
export async function PATCH(req: NextRequest, context: { params: Promise<{ key: string }> }) {
  try {
    requireAdmin(req);
    const { key } = await context.params;
    const b = (await req.json()) as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    if ("gamepass_id" in b) {
      const raw = b.gamepass_id;
      const id = parseGamePassId(raw);
      if (raw !== "" && raw !== null && id === null) throw new ApiError("That doesn't look like a Game Pass id. Paste just the number, e.g. 12345678.");
      patch.gamepass_id = id;
    }
    if (typeof b.price_robux === "number" && b.price_robux >= 0) patch.price_robux = Math.round(b.price_robux);
    if (typeof b.monthly_points === "number" && b.monthly_points >= 0) patch.monthly_points = Math.round(b.monthly_points);
    if (typeof b.active === "boolean") patch.active = b.active;
    if (Object.keys(patch).length === 0) throw new ApiError("Nothing to update.");
    const { data, error } = await sb().from("membership_passes").update(patch).eq("key", key).select("*").single();
    if (error) throw new Error(error.message);
    invalidatePasses();
    return ok({ pass: data });
  } catch (e) {
    return fail(e);
  }
}
