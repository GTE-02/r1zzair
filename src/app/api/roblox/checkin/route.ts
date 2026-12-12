import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { isRobloxServerAuthorized } from "@/lib/auth";
import { checkInFromGame } from "@/lib/repo";

/**
 * Called by the Roblox game (ProximityPrompt on the TicketPerson NPC).
 * Headers: x-api-key: <ROBLOX_API_SECRET>
 * Body: { robloxUserId, username?, flightNumber?, agentName? }
 */
export async function POST(req: NextRequest) {
  try {
    if (!isRobloxServerAuthorized(req)) throw new ApiError("Unauthorized Roblox server key.", 401);
    const body = (await req.json()) as { robloxUserId?: number | string; username?: string; flightNumber?: string; agentName?: string };
    const robloxUserId = Number(body.robloxUserId);
    if (!robloxUserId || Number.isNaN(robloxUserId)) throw new ApiError("robloxUserId is required.");

    const out = await checkInFromGame({
      robloxUserId,
      username: body.username,
      flightNumber: body.flightNumber,
      agent: body.agentName,
    });
    const t = out.ticket;
    return ok({
      ok: out.ok,
      code: out.code,
      message: out.message,
      milesAwarded: out.milesAwarded ?? 0,
      miles: out.account ?? null,
      ticket: t
        ? {
            bookingRef: t.booking_ref,
            flightNumber: t.flight.flight_number,
            origin: t.flight.origin_code,
            originCity: t.flight.origin_city,
            destination: t.flight.destination_code,
            destinationCity: t.flight.destination_city,
            departureTime: t.flight.departure_time,
            gate: t.flight.gate,
            terminal: t.flight.terminal,
            cabinClass: t.cabin_class,
            seatNumber: t.seat_number,
            passenger: t.roblox_username,
            status: t.status,
          }
        : null,
    });
  } catch (e) {
    return fail(e);
  }
}
