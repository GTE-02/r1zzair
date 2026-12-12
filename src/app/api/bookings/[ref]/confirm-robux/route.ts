import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { allowSandboxPayment } from "@/lib/flags";
import { requireSession } from "@/lib/guard";
import { getClientIp, rateLimitHit } from "@/lib/rate-limit";
import { passForCabin } from "@/lib/memberships";
import { confirmPayment, getBooking, priceRobux } from "@/lib/repo";
import { checkRobloxGamePassOwnership } from "@/lib/roblox";

/**
 * Confirms a paid-cabin booking by checking the player owns that cabin's permanent
 * Game Pass (Premium Economy / Business / First). One purchase covers every booking.
 */
export async function POST(req: NextRequest, context: { params: Promise<{ ref: string }> }) {
  try {
    if (rateLimitHit(`confirm:${getClientIp(req)}`, 30, 10 * 60 * 1000)) {
      throw new ApiError("Too many attempts. Please wait a few minutes and try again.", 429);
    }
    const session = await requireSession();
    const { ref } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { mode?: "gamepass" | "sandbox" };
    const booking = await getBooking(ref);
    if (!booking || booking.roblox_user_id !== session.robloxUserId) throw new ApiError("Booking not found.", 404);
    if (booking.status === "confirmed" || booking.status === "checked_in") return ok({ booking, already: true });
    if (booking.status === "cancelled") throw new ApiError("This booking was cancelled.", 409);

    const price = priceRobux(booking.flight, booking.cabin_class);

    if (body.mode === "sandbox") {
      if (!allowSandboxPayment()) {
        throw new ApiError("Test payments are disabled. Please buy the Game Pass on Roblox.", 403);
      }
      const confirmed = await confirmPayment({ ref, robuxPaid: price, method: "sandbox", reference: `SANDBOX-${Date.now()}` });
      return ok({ booking: confirmed });
    }

    if (booking.cabin_class === "economy") throw new ApiError("Economy fares don't need a payment.");
    const pass = await passForCabin(booking.cabin_class);
    const passId = pass?.gamepass_id;
    if (!passId) {
      throw new ApiError("The Game Pass for this cabin isn't set up yet. Ask R1zz Air staff to add it in the staff portal.", 400);
    }
    const owns = await checkRobloxGamePassOwnership(booking.roblox_user_id, passId);
    if (!owns) {
      throw new ApiError(
        `We can't see the ${pass?.label ?? "Game Pass"} on ${booking.roblox_username} yet. Buy it on Roblox, then press Verify again.`,
        402,
        "NOT_OWNED"
      );
    }
    const confirmed = await confirmPayment({ ref, robuxPaid: price, method: "gamepass", reference: `GAMEPASS-${passId}` });
    return ok({ booking: confirmed });
  } catch (e) {
    return fail(e);
  }
}
