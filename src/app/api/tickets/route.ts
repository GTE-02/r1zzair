import { NextRequest, NextResponse } from "next/server";
import { createTicket, getFlightById, listTicketsByRobloxUser } from "@/lib/db";
import { getLinkedSession } from "@/lib/session";
import type { CabinClass } from "@/lib/types";

const VALID_CABINS: CabinClass[] = ["economy", "business", "first"];

export async function GET() {
  try {
    const session = await getLinkedSession();
    if (!session) {
      return NextResponse.json({ tickets: [], session: null });
    }
    const tickets = await listTicketsByRobloxUser(session.robloxUserId);
    return NextResponse.json({ tickets, session });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load tickets.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getLinkedSession();
    if (!session || !session.verified) {
      return NextResponse.json(
        {
          error:
            "Please link and verify your Roblox account before booking a ticket.",
        },
        { status: 401 }
      );
    }

    const body = (await req.json()) as {
      flightId?: string;
      cabinClass?: CabinClass;
    };

    if (!body.flightId || !body.cabinClass || !VALID_CABINS.includes(body.cabinClass)) {
      return NextResponse.json(
        { error: "Valid flightId and cabinClass are required." },
        { status: 400 }
      );
    }

    const flight = await getFlightById(body.flightId);
    if (!flight) {
      return NextResponse.json({ error: "Flight not found." }, { status: 404 });
    }

    if (flight.status === "cancelled" || flight.status === "departed") {
      return NextResponse.json(
        { error: `Flight ${flight.flight_number} is ${flight.status} and cannot be booked.` },
        { status: 400 }
      );
    }

    const ticket = await createTicket({
      flight,
      roblox_user_id: session.robloxUserId,
      roblox_username: session.username,
      cabin_class: body.cabinClass,
    });

    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create booking.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
