import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { requireSession } from "@/lib/guard";
import { cancelBooking, getAccount } from "@/lib/repo";

export async function POST(_req: NextRequest, context: { params: Promise<{ ref: string }> }) {
  try {
    const session = await requireSession();
    const { ref } = await context.params;
    const booking = await cancelBooking(ref, session.robloxUserId);
    return ok({ booking, account: await getAccount(session.robloxUserId) });
  } catch (e) {
    return fail(e);
  }
}
