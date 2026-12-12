import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { requireSession } from "@/lib/guard";
import { changeSeat } from "@/lib/repo";

export async function POST(req: NextRequest, context: { params: Promise<{ ref: string }> }) {
  try {
    const session = await requireSession();
    const { ref } = await context.params;
    const { seat } = (await req.json()) as { seat?: string };
    if (!seat || !/^\d{1,2}[A-K]$/.test(seat)) throw new ApiError("Choose a seat.");
    return ok({ booking: await changeSeat(ref, session.robloxUserId, seat) });
  } catch (e) {
    return fail(e);
  }
}
