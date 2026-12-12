import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { isRobloxServerAuthorized } from "@/lib/auth";
import { confirmPayment, findBookingByReceipt, findPendingBooking, getBooking, priceRobux } from "@/lib/repo";
import type { CabinClass } from "@/lib/types";

/**
 * Called by MarketplaceService.ProcessReceipt when a player buys a Business or
 * First Developer Product in the game. 200 = recorded (or already recorded for
 * this receipt); any other status = Roblox should retry (e.g. the player has not
 * booked on the website yet).
 *
 * Headers: x-api-key: <ROBLOX_API_SECRET>
 * Body: { robloxUserId, cabinClass, receiptId, robuxPaid?, bookingRef?, flightNumber? }
 */
export async function POST(req: NextRequest) {
  try {
    if (!isRobloxServerAuthorized(req)) throw new ApiError("Unauthorized Roblox server key.", 401);
    const body = (await req.json()) as {
      robloxUserId?: number | string;
      bookingRef?: string;
      receiptId?: string | number;
      robuxPaid?: number;
      cabinClass?: CabinClass;
      flightNumber?: string;
    };
    const receipt = body.receiptId !== undefined && body.receiptId !== null ? String(body.receiptId).trim() : "";

    if (receipt) {
      const already = await findBookingByReceipt(receipt);
      if (already) return ok({ ok: true, alreadyProcessed: true, booking: already });
    }

    const robloxUserId = body.robloxUserId !== undefined ? Number(body.robloxUserId) : undefined;
    if (body.robloxUserId !== undefined && (!robloxUserId || Number.isNaN(robloxUserId))) {
      throw new ApiError("robloxUserId must be a valid number.");
    }
    const cabin = body.cabinClass;
    if (cabin !== undefined && !["economy", "premium_economy", "business", "first"].includes(cabin)) {
      throw new ApiError("cabinClass must be economy, business or first.");
    }

    let booking;
    if (body.bookingRef) {
      booking = await getBooking(body.bookingRef);
      if (!booking) throw new ApiError("Booking not found.", 404);
      if (robloxUserId && booking.roblox_user_id !== robloxUserId) throw new ApiError("This booking belongs to a different player.", 403);
    } else {
      if (!robloxUserId || !cabin) throw new ApiError("robloxUserId and cabinClass are required without a bookingRef.");
      booking = await findPendingBooking({ robloxUserId, cabin, flightNumber: body.flightNumber });
      if (!booking) {
        throw new ApiError(
          `No ${cabin} booking is waiting for payment. Book on the R1zz Air website first; Roblox will retry this purchase.`,
          404,
          "NO_PENDING_BOOKING"
        );
      }
    }
    if (booking.status !== "pending_payment") {
      throw new ApiError(`Booking ${booking.booking_ref} is ${booking.status} and isn't waiting for payment.`, 409, "NOT_PENDING");
    }
    if (cabin && booking.cabin_class !== cabin) {
      throw new ApiError(`Booking ${booking.booking_ref} is ${booking.cabin_class}, but a ${cabin} product was bought.`, 409, "CABIN_MISMATCH");
    }

    const reported = Number(body.robuxPaid);
    const price = Number.isFinite(reported) && reported >= 0 ? reported : priceRobux(booking.flight, booking.cabin_class);
    const confirmed = await confirmPayment({
      ref: booking.booking_ref,
      robuxPaid: price,
      method: "devproduct",
      reference: receipt || `DEVPRODUCT-${Date.now()}`,
    });
    return ok({ ok: true, booking: confirmed });
  } catch (e) {
    return fail(e);
  }
}
