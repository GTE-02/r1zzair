import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { isAdminAuthorized } from "@/lib/auth";
import { getBooking } from "@/lib/repo";
import { getLinkedSession } from "@/lib/session";

export async function GET(req: NextRequest, context: { params: Promise<{ ref: string }> }) {
  try {
    const { ref } = await context.params;
    const booking = await getBooking(ref);
    if (!booking) throw new ApiError("Booking not found.", 404);
    const session = await getLinkedSession();
    if (!(session && session.robloxUserId === booking.roblox_user_id) && !isAdminAuthorized(req)) {
      throw new ApiError("Please sign in with the Roblox account that owns this booking.", 403, "AUTH");
    }
    return ok({ booking });
  } catch (e) {
    return fail(e);
  }
}
