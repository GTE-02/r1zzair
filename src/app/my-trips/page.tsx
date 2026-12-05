"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Loader2,
  Plane,
  Ticket as TicketIcon,
  UserCheck,
} from "lucide-react";
import { BoardingPassCard } from "@/components/BoardingPassCard";
import { useRobloxSession } from "@/components/RobloxSessionProvider";
import type { TicketWithFlight } from "@/lib/types";

export default function MyTripsPage() {
  const { session, loading: sessionLoading, openLinkModal } = useRobloxSession();
  const [tickets, setTickets] = useState<TicketWithFlight[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<number | null>(null);

  useEffect(() => {
    if (!session) return;
    let active = true;
    const currentId = session.robloxUserId;

    fetch("/api/tickets", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { tickets?: TicketWithFlight[] }) => {
        if (!active) return;
        setTickets(data.tickets ?? []);
        setLoadedUserId(currentId);
      })
      .catch(() => {
        if (active) setLoadedUserId(currentId);
      });

    return () => {
      active = false;
    };
  }, [session]);

  const loading = Boolean(session && loadedUserId !== session.robloxUserId);

  if (sessionLoading || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
          <UserCheck className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-white">
          Link Your Roblox Account
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Connect your Roblox username to view all your R1zzair boarding passes,
          Robux payment statuses, and check-in history.
        </p>
        <button
          type="button"
          onClick={openLinkModal}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-sky-400"
        >
          Link Roblox Account
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            My R1zzair Trips (@{session.username})
          </h1>
          <p className="text-sm text-slate-400">
            All reservations linked to Roblox User ID {session.robloxUserId}.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
        >
          <Plane className="h-4 w-4" />
          Book Another Flight
        </Link>
      </div>

      {tickets.length === 0 ? (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-12 text-center">
          <TicketIcon className="mx-auto h-10 w-10 text-slate-600" />
          <h2 className="mt-3 text-lg font-semibold text-white">
            No Bookings Yet
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Book your first flight to receive your digital boarding pass.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950"
          >
            Browse Flights <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {tickets.map((ticket) => (
            <div key={ticket.id} className="space-y-3">
              <BoardingPassCard ticket={ticket} />
              <div className="flex justify-end">
                <Link
                  href={`/tickets/${ticket.booking_ref}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-slate-800"
                >
                  {ticket.status === "pending_payment"
                    ? "Complete Robux Confirmation"
                    : "Open Ticket & Check-In Guide"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
