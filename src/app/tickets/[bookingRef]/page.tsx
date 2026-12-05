import Link from "next/link";
import { TicketConfirmationView } from "@/components/TicketConfirmationView";
import {
  getCabinGamePassId,
  getCabinPriceRobux,
  getTicketByBookingRef,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ bookingRef: string }>;
}) {
  const { bookingRef } = await params;
  const ticket = await getTicketByBookingRef(bookingRef);

  if (!ticket) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-white">Booking Not Found</h1>
        <p className="mt-2 text-sm text-slate-400">
          We couldn&apos;t find an R1zzair ticket with reference{" "}
          <span className="font-mono text-white">{bookingRef}</span>.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950"
        >
          Book a New Flight
        </Link>
      </div>
    );
  }

  return (
    <TicketConfirmationView
      initialTicket={ticket}
      priceRobux={getCabinPriceRobux(ticket.flight, ticket.cabin_class)}
      gamePassId={getCabinGamePassId(ticket.flight, ticket.cabin_class)}
    />
  );
}
