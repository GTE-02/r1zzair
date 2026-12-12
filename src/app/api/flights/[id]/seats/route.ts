import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { seatMap } from "@/lib/repo";
import type { CabinClass } from "@/lib/types";

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const cabin = req.nextUrl.searchParams.get("cabin") as CabinClass;
    if (!["economy", "premium_economy", "business", "first"].includes(cabin)) throw new ApiError("Unknown cabin class.");
    return ok({ seats: await seatMap(id, cabin) });
  } catch (e) {
    return fail(e);
  }
}
