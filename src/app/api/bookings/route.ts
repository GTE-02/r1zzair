import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { requireSession } from "@/lib/guard";
import { passForCabin } from "@/lib/memberships";
import { confirmPayment, createBooking, ensureAccount, getFlightView, listBookings } from "@/lib/repo";
import { checkRobloxGamePassOwnership } from "@/lib/roblox";
import type { CabinClass } from "@/lib/types";

export async function GET() {
  try {
    const session = await requireSession();
    return ok({ bookings: await listBookings(session.robloxUserId) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = (await req.json()) as {
      flightId?: string;
      cabin?: CabinClass;
      method?: "robux" | "miles" | "voucher";
      seat?: string;
      voucher?: string;
      extras?: Record<string, boolean>;
    };
    if (!body.flightId || !body.cabin || !["economy", "premium_economy", "business", "first"].includes(body.cabin)) {
      throw new ApiError("Choose a flight and cabin class.");
    }
    const method = body.method && ["robux", "miles", "voucher"].includes(body.method) ? body.method : "robux";
    const flight = await getFlightView(body.flightId);
    if (!flight) throw new ApiError("Flight not found.", 404);
    if (flight.effective_status === "cancelled" || flight.effective_status === "departed") {
      throw new ApiError(`Flight ${flight.flight_number} is ${flight.effective_status} and can't be booked.`, 409);
    }
    if (!flight.bookable) {
      throw new ApiError(`Booking for ${flight.flight_number} opens on the day of the flight.`, 409, "BOOKING_NOT_OPEN");
    }
    if (flight.availability[body.cabin] <= 0) {
      throw new ApiError("That cabin is sold out or isn't offered on this flight.", 409);
    }
    await ensureAccount(session);
    const extras: Record<string, boolean> = {};
    for (const k of ["priority", "bag", "protection", "carbon"]) if (body.extras?.[k]) extras[k] = true;
    const booking = await createBooking({
      session,
      flightId: body.flightId,
      cabin: body.cabin,
      method,
      seat: body.seat,
      voucher: body.voucher,
      extras,
    });
    // Permanent passes: if the player already owns the matching Game Pass, confirm instantly.
    if (booking.status === "pending_payment" && method === "robux") {
      try {
        const pass = await passForCabin(booking.cabin_class);
        if (pass?.gamepass_id && (await checkRobloxGamePassOwnership(session.robloxUserId, pass.gamepass_id))) {
          const confirmed = await confirmPayment({
            ref: booking.booking_ref, robuxPaid: 0, method: "gamepass", reference: `GAMEPASS-${pass.gamepass_id}`,
          });
          if (confirmed) return ok({ booking: confirmed, autoConfirmed: true }, 201);
        }
      } catch {
        /* inventory private or Roblox unreachable: the booking stays pending and can be verified later */
      }
    }
    return ok({ booking }, 201);
  } catch (e) {
    return fail(e);
  }
}
