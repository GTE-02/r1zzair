import { NextRequest, NextResponse } from "next/server";
import { isRobloxServerAuthorized } from "@/lib/auth";
import { performRobloxCheckIn } from "@/lib/db";

/**
 * Called by the Roblox Game Server (Ticket Person NPC + Passport Check-In Script)
 * Headers: x-api-key: <ROBLOX_API_SECRET>
 * Body: { robloxUserId: number, username?: string, flightNumber?: string, agentName?: string }
 */
export async function POST(req: NextRequest) {
  if (!isRobloxServerAuthorized(req)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized Roblox server key." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      robloxUserId?: number | string;
      username?: string;
      flightNumber?: string;
      agentName?: string;
    };

    const robloxUserId = Number(body.robloxUserId);
    if (!robloxUserId || Number.isNaN(robloxUserId)) {
      return NextResponse.json(
        { ok: false, error: "Valid robloxUserId is required." },
        { status: 400 }
      );
    }

    const result = await performRobloxCheckIn({
      robloxUserId,
      username: body.username,
      flightNumber: body.flightNumber,
      agentName: body.agentName,
    });

    return NextResponse.json({
      ok: result.ok,
      code: result.code,
      message: result.message,
      ticket: result.ticket
        ? {
            bookingRef: result.ticket.booking_ref,
            flightNumber: result.ticket.flight.flight_number,
            originCode: result.ticket.flight.origin_code,
            originCity: result.ticket.flight.origin_city,
            destinationCode: result.ticket.flight.destination_code,
            destinationCity: result.ticket.flight.destination_city,
            gate: result.ticket.flight.gate,
            terminal: result.ticket.flight.terminal,
            seat: result.ticket.seat_number,
            cabinClass: result.ticket.cabin_class,
            departureTime: result.ticket.flight.departure_time,
            passengerName: result.ticket.roblox_username,
            status: result.ticket.status,
          }
        : null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Check-in server error.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
