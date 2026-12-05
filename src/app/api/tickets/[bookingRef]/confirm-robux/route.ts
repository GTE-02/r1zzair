import { NextRequest, NextResponse } from "next/server";
import {
  confirmTicketPayment,
  getCabinGamePassId,
  getCabinPriceRobux,
  getTicketByBookingRef,
} from "@/lib/db";
import { checkRobloxGamePassOwnership } from "@/lib/roblox";
import { getLinkedSession } from "@/lib/session";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ bookingRef: string }> }
) {
  try {
    const { bookingRef } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      mode?: "gamepass" | "sandbox";
    };

    const ticket = await getTicketByBookingRef(bookingRef);
    if (!ticket) {
      return NextResponse.json(
        { error: "Booking reference not found." },
        { status: 404 }
      );
    }

    if (ticket.status === "confirmed" || ticket.status === "checked_in") {
      return NextResponse.json({ ticket, alreadyConfirmed: true });
    }

    const session = await getLinkedSession();
    if (!session || session.robloxUserId !== ticket.roblox_user_id) {
      return NextResponse.json(
        { error: "Please link the Roblox account that owns this booking." },
        { status: 403 }
      );
    }

    const priceRobux = getCabinPriceRobux(ticket.flight, ticket.cabin_class);
    const mode = body.mode || "gamepass";

    if (mode === "sandbox") {
      const isProd = process.env.NODE_ENV === "production";
      const allowSandbox =
        process.env.NEXT_PUBLIC_ALLOW_SANDBOX_PAYMENT === "true" || !isProd;
      if (!allowSandbox) {
        return NextResponse.json(
          {
            error:
              "Sandbox Robux confirmation is disabled in production. Please purchase the Roblox Game Pass.",
          },
          { status: 403 }
        );
      }

      const confirmed = await confirmTicketPayment({
        bookingRef: ticket.booking_ref,
        robuxPaid: priceRobux,
        paymentMethod: "sandbox",
        paymentReference: `SANDBOX-${Date.now()}`,
      });
      return NextResponse.json({ ticket: confirmed });
    }

    const gamePassId = getCabinGamePassId(ticket.flight, ticket.cabin_class);
    if (!gamePassId) {
      return NextResponse.json(
        {
          error:
            "No Roblox Game Pass ID is configured for this flight class yet. Configure it in the Staff Portal (/admin) or use Sandbox Confirmation for testing.",
        },
        { status: 400 }
      );
    }

    const ownsPass = await checkRobloxGamePassOwnership(
      ticket.roblox_user_id,
      gamePassId
    );

    if (!ownsPass) {
      return NextResponse.json(
        {
          error: `Roblox account ${ticket.roblox_username} does not own Game Pass #${gamePassId} yet. Complete the Robux purchase on Roblox first, then click Verify again.`,
          gamePassId,
        },
        { status: 402 }
      );
    }

    const confirmed = await confirmTicketPayment({
      bookingRef: ticket.booking_ref,
      robuxPaid: priceRobux,
      paymentMethod: "gamepass",
      paymentReference: `GAMEPASS-${gamePassId}`,
    });

    return NextResponse.json({ ticket: confirmed });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to verify Robux payment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
