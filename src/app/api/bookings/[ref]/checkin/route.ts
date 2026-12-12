import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { requireSession } from "@/lib/guard";
import { checkInBooking, getBooking } from "@/lib/repo";

/** Online check-in from the website (awards R1zz Points once, same as the in-game desk). */
export async function POST(_req: NextRequest, context: { params: Promise<{ ref: string }> }) {
  try {
    const session = await requireSession();
    const { ref } = await context.params;
    const booking = await getBooking(ref);
    if (!booking || booking.roblox_user_id !== session.robloxUserId) throw new ApiError("Booking not found.", 404);
    const outcome = await checkInBooking(booking, "website", "Website Check-in");
    if (!outcome.ok) return ok({ ...outcome }, 409);
    return ok(outcome);
  } catch (e) {
    return fail(e);
  }
}
