import { NextRequest, NextResponse } from "next/server";
import { getCabinGamePassId, getCabinPriceRobux, getTicketByBookingRef } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ bookingRef: string }> }
) {
  try {
    const { bookingRef } = await context.params;
    const ticket = await getTicketByBookingRef(bookingRef);
    if (!ticket) {
      return NextResponse.json(
        { error: "Booking reference not found." },
        { status: 404 }
      );
    }

    const priceRobux = getCabinPriceRobux(ticket.flight, ticket.cabin_class);
    const gamePassId = getCabinGamePassId(ticket.flight, ticket.cabin_class);

    return NextResponse.json({
      ticket,
      priceRobux,
      gamePassId,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch booking.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
