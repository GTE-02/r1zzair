import { NextRequest, NextResponse } from "next/server";
import { isRobloxServerAuthorized } from "@/lib/auth";
import {
  confirmTicketPayment,
  getCabinPriceRobux,
  getTicketByBookingRef,
  listTicketsByRobloxUser,
} from "@/lib/db";

/**
 * Called by Roblox MarketplaceService.ProcessReceipt when a player buys a
 * Business or First Class Developer Product inside the Roblox game.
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
      robloxUserId?: number;
      bookingRef?: string;
      receiptId?: string;
      robuxPaid?: number;
    };

    let targetBookingRef = body.bookingRef?.trim().toUpperCase();

    if (!targetBookingRef && body.robloxUserId) {
      const userTickets = await listTicketsByRobloxUser(Number(body.robloxUserId));
      const pending = userTickets.find((t) => t.status === "pending_payment");
      targetBookingRef = pending?.booking_ref;
    }

    if (!targetBookingRef) {
      return NextResponse.json(
        { ok: false, error: "No pending_payment booking found." },
        { status: 404 }
      );
    }

    const ticket = await getTicketByBookingRef(targetBookingRef);
    if (!ticket) {
      return NextResponse.json(
        { ok: false, error: "Booking not found." },
        { status: 404 }
      );
    }

    const price =
      body.robuxPaid ?? getCabinPriceRobux(ticket.flight, ticket.cabin_class);

    const confirmed = await confirmTicketPayment({
      bookingRef: ticket.booking_ref,
      robuxPaid: Number(price),
      paymentMethod: "devproduct",
      paymentReference: body.receiptId || `DEVPRODUCT-${Date.now()}`,
    });

    return NextResponse.json({ ok: true, ticket: confirmed });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Payment confirmation error.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
