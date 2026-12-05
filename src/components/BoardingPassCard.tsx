import React from "react";
import {
  CheckCircle2,
  Clock,
  Crown,
  Plane,
  ShieldCheck,
  Sparkles,
  Ticket as TicketIcon,
} from "lucide-react";
import type { TicketWithFlight } from "@/lib/types";

function formatDateTime(iso: string) {
  const date = new Date(iso);
  return {
    time: date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    day: date.toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
  };
}

export function BoardingPassCard({ ticket }: { ticket: TicketWithFlight }) {
  const dep = formatDateTime(ticket.flight.departure_time);
  const arr = formatDateTime(ticket.flight.arrival_time);

  const cabinTheme =
    ticket.cabin_class === "first"
      ? {
          badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
          accent: "from-amber-400 via-amber-500 to-yellow-600",
          label: "First Class Suite",
          icon: Crown,
        }
      : ticket.cabin_class === "business"
        ? {
            badge: "bg-indigo-500/15 text-indigo-300 border-indigo-500/40",
            accent: "from-indigo-400 via-indigo-500 to-violet-600",
            label: "Business Class",
            icon: Sparkles,
          }
        : {
            badge: "bg-sky-500/15 text-sky-300 border-sky-500/40",
            accent: "from-sky-400 via-cyan-500 to-blue-600",
            label: "Economy Class",
            icon: TicketIcon,
          };

  const CabinIcon = cabinTheme.icon;

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/95 shadow-2xl">
      <div className={`h-2 w-full bg-gradient-to-r ${cabinTheme.accent}`} />

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Main Pass */}
        <div className="p-6 sm:p-8 lg:col-span-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-sky-400">
                <Plane className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                  R1zzair Boarding Pass
                </div>
                <div className="font-mono text-base font-bold text-white">
                  {ticket.flight.flight_number} · {ticket.flight.aircraft}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${cabinTheme.badge}`}
              >
                <CabinIcon className="h-3.5 w-3.5" />
                {cabinTheme.label}
              </span>

              {ticket.status === "checked_in" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Checked In (In Inventory)
                </span>
              ) : ticket.status === "confirmed" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirmed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
                  <Clock className="h-3.5 w-3.5" />
                  Awaiting Robux Payment
                </span>
              )}
            </div>
          </div>

          {/* Route Row */}
          <div className="mb-6 grid grid-cols-3 items-center gap-4 rounded-2xl border border-slate-800/80 bg-slate-950/70 p-5">
            <div>
              <div className="font-mono text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {ticket.flight.origin_code}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {ticket.flight.origin_city}
              </div>
              <div className="mt-2 font-mono text-sm font-semibold text-sky-300">
                {dep.time} · {dep.day}
              </div>
            </div>

            <div className="flex flex-col items-center justify-center">
              <div className="mb-1 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                Direct
              </div>
              <div className="flex w-full items-center gap-2">
                <div className="h-[1px] flex-1 bg-slate-700" />
                <Plane className="h-4 w-4 text-sky-400" />
                <div className="h-[1px] flex-1 bg-slate-700" />
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {ticket.flight.terminal}
              </div>
            </div>

            <div className="text-right">
              <div className="font-mono text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {ticket.flight.destination_code}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {ticket.flight.destination_city}
              </div>
              <div className="mt-2 font-mono text-sm font-semibold text-slate-300">
                {arr.time} · {arr.day}
              </div>
            </div>
          </div>

          {/* Passenger & Flight Metadata */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500">
                Passenger (Roblox)
              </div>
              <div className="mt-1 font-semibold text-white">
                @{ticket.roblox_username}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500">
                Seat
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-white">
                {ticket.seat_number}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500">
                Gate
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-sky-400">
                {ticket.flight.gate}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-500">
                Booking Ref
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-300">
                {ticket.booking_ref}
              </div>
            </div>
          </div>
        </div>

        {/* Right Stub */}
        <div className="flex flex-col justify-between border-t border-dashed border-slate-700 bg-slate-950/80 p-6 sm:p-8 lg:col-span-4 lg:border-l lg:border-t-0">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              In-Game Check-In Stub
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tracking-wider text-white">
              {ticket.booking_ref}
            </div>
            <div className="mt-1 font-mono text-xs text-slate-400">
              Roblox User ID: {ticket.roblox_user_id}
            </div>
          </div>

          {/* Decorative Boarding Barcode */}
          <div className="my-6 rounded-xl border border-slate-800 bg-slate-900 p-3">
            <div className="flex h-12 items-stretch justify-between gap-[3px]">
              {Array.from({ length: 28 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-slate-200/85"
                  style={{
                    width: idx % 4 === 0 ? "4px" : idx % 2 === 0 ? "2px" : "1px",
                    opacity: idx % 5 === 0 ? 0.45 : 0.9,
                  }}
                />
              ))}
            </div>
            <div className="mt-2 text-center font-mono text-[10px] tracking-[0.25em] text-slate-400">
              {ticket.booking_ref}·{ticket.flight.flight_number}·{ticket.seat_number}
            </div>
          </div>

          <div className="space-y-1.5 text-xs text-slate-400">
            <div className="flex justify-between">
              <span>Passport Verified:</span>
              <span
                className={
                  ticket.passport_verified
                    ? "font-semibold text-emerald-400"
                    : "text-slate-300"
                }
              >
                {ticket.passport_verified ? "Yes (Ticket Issued)" : "Pending In-Game"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Robux Paid:</span>
              <span className="font-mono text-slate-200">
                {ticket.robux_paid} R$
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
