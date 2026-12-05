"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Crown,
  Loader2,
  MapPin,
  Plane,
  Search,
  Sparkles,
  Ticket,
  UserCheck,
} from "lucide-react";
import type { CabinClass, Flight } from "@/lib/types";
import { useRobloxSession } from "./RobloxSessionProvider";

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function BookingExperience({
  initialFlights,
}: {
  initialFlights: Flight[];
}) {
  const router = useRouter();
  const { session, openLinkModal } = useRobloxSession();

  const [flights] = useState<Flight[]>(initialFlights);
  const [query, setQuery] = useState("");
  const [selectedCabinByFlight, setSelectedCabinByFlight] = useState<
    Record<string, CabinClass>
  >({});
  const [bookingFlightId, setBookingFlightId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredFlights = useMemo(() => {
    const q = query.trim().toLowerCase();
    return flights.filter((f) => {
      if (!q) return true;
      return (
        f.flight_number.toLowerCase().includes(q) ||
        f.origin_code.toLowerCase().includes(q) ||
        f.origin_city.toLowerCase().includes(q) ||
        f.destination_code.toLowerCase().includes(q) ||
        f.destination_city.toLowerCase().includes(q)
      );
    });
  }, [flights, query]);

  function getCabin(flightId: string): CabinClass {
    return selectedCabinByFlight[flightId] || "economy";
  }

  function setCabin(flightId: string, cabin: CabinClass) {
    setSelectedCabinByFlight((prev) => ({ ...prev, [flightId]: cabin }));
  }

  async function handleBook(flight: Flight) {
    setError(null);
    if (!session || !session.verified) {
      openLinkModal();
      return;
    }

    const cabinClass = getCabin(flight.id);
    setBookingFlightId(flight.id);

    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flightId: flight.id,
          cabinClass,
        }),
      });

      const data = (await res.json()) as {
        ticket?: { booking_ref: string };
        error?: string;
      };

      if (!res.ok || !data.ticket) {
        setError(data.error || "Unable to complete booking.");
        return;
      }

      router.push(`/tickets/${data.ticket.booking_ref}`);
    } catch {
      setError("Network error while booking ticket.");
    } finally {
      setBookingFlightId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-7 sm:p-10">
        <div className="relative z-10 max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1 text-xs font-semibold text-sky-300">
            <Plane className="h-3.5 w-3.5" />
            R1zzair Virtual Aviation Network
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Book your flight. Link Roblox.{" "}
            <span className="bg-gradient-to-r from-sky-400 to-amber-300 bg-clip-text text-transparent">
              Check in with your Passport.
            </span>
          </h1>

          <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
            Reserve Economy for free or upgrade to Business &amp; First Class
            with Robux. When you join our Roblox airport, hand your Passport to
            the Ticket Person — your boarding pass drops straight into your
            inventory.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {session ? (
              <div className="inline-flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Linked as{" "}
                <span className="font-bold text-white">@{session.username}</span>
                <button
                  type="button"
                  onClick={openLinkModal}
                  className="ml-2 text-xs text-sky-300 underline hover:text-sky-200"
                >
                  Change
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openLinkModal}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/25 transition hover:bg-sky-400"
              >
                <UserCheck className="h-4 w-4" />
                Step 1: Link Your Roblox Account
              </button>
            )}

            <a
              href="#flights"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
            >
              Browse Departures
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>

        {/* 4-Step Flow Strip */}
        <div className="mt-8 grid grid-cols-1 gap-3 border-t border-slate-800/80 pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "01",
              title: "Link Roblox",
              desc: "Verify your Roblox username so tickets bind to your User ID.",
            },
            {
              step: "02",
              title: "Pick Your Class",
              desc: "Economy (Free), Business (Robux), or First Class Suite (Robux).",
            },
            {
              step: "03",
              title: "Confirm & Receive Pass",
              desc: "Paid classes verify your Robux Game Pass before confirmation.",
            },
            {
              step: "04",
              title: "Present Passport In-Game",
              desc: "Ticket Person verifies Supabase & puts the ticket in your Backpack.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4"
            >
              <div className="font-mono text-xs font-bold text-sky-400">
                STEP {item.step}
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                {item.title}
              </div>
              <div className="mt-1 text-xs leading-relaxed text-slate-400">
                {item.desc}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Flight Search & Listings */}
      <section id="flights" className="mt-10">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-white">
              Available R1zzair Flights
            </h2>
            <p className="text-sm text-slate-400">
              Select your cabin class and book directly to your linked Roblox
              account.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search route, airport, or RZ101..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        <div className="space-y-5">
          {filteredFlights.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-10 text-center text-slate-400">
              No flights match your search.
            </div>
          ) : (
            filteredFlights.map((flight) => {
              const selectedCabin = getCabin(flight.id);
              const isUnavailable =
                flight.status === "cancelled" || flight.status === "departed";
              const isBookingThis = bookingFlightId === flight.id;

              const cabinOptions: Array<{
                key: CabinClass;
                label: string;
                price: number;
                perk: string;
                icon: React.ComponentType<{ className?: string }>;
                activeClass: string;
              }> = [
                {
                  key: "economy",
                  label: "Economy",
                  price: flight.economy_price_robux,
                  perk: "Standard seat · Instant ticket",
                  icon: Ticket,
                  activeClass:
                    "border-sky-400 bg-sky-500/15 text-white ring-1 ring-sky-400/50",
                },
                {
                  key: "business",
                  label: "Business",
                  price: flight.business_price_robux,
                  perk: "Priority lane · Robux pass",
                  icon: Sparkles,
                  activeClass:
                    "border-indigo-400 bg-indigo-500/15 text-white ring-1 ring-indigo-400/50",
                },
                {
                  key: "first",
                  label: "First Class",
                  price: flight.first_price_robux,
                  perk: "VIP Gold pass · Robux pass",
                  icon: Crown,
                  activeClass:
                    "border-amber-400 bg-amber-500/15 text-white ring-1 ring-amber-400/50",
                },
              ];

              const chosenOption = cabinOptions.find(
                (o) => o.key === selectedCabin
              )!;

              return (
                <div
                  key={flight.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/85 p-5 shadow-lg transition hover:border-slate-700 sm:p-6"
                >
                  <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    {/* Route Info */}
                    <div className="flex-1">
                      <div className="mb-3 flex flex-wrap items-center gap-2.5">
                        <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-mono text-xs font-bold text-sky-300">
                          {flight.flight_number}
                        </span>
                        <span className="text-xs text-slate-400">
                          {flight.aircraft}
                        </span>
                        <span className="text-xs text-slate-600">•</span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <MapPin className="h-3.5 w-3.5 text-slate-500" />
                          {flight.terminal} · Gate {flight.gate}
                        </span>
                        <span
                          className={`ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide sm:ml-2 ${
                            flight.status === "boarding"
                              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                              : flight.status === "scheduled"
                                ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                                : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                          }`}
                        >
                          {flight.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 items-center gap-3">
                        <div>
                          <div className="font-mono text-2xl font-bold text-white sm:text-3xl">
                            {flight.origin_code}
                          </div>
                          <div className="text-xs text-slate-400">
                            {flight.origin_city}
                          </div>
                          <div className="mt-1 font-mono text-xs text-sky-300">
                            {formatTime(flight.departure_time)} ·{" "}
                            {formatDate(flight.departure_time)}
                          </div>
                        </div>

                        <div className="flex flex-col items-center">
                          <div className="flex w-full items-center gap-2">
                            <div className="h-[1px] flex-1 bg-slate-700" />
                            <Plane className="h-4 w-4 text-sky-400" />
                            <div className="h-[1px] flex-1 bg-slate-700" />
                          </div>
                          <span className="mt-1 font-mono text-[11px] text-slate-500">
                            Non-stop
                          </span>
                        </div>

                        <div className="text-right">
                          <div className="font-mono text-2xl font-bold text-white sm:text-3xl">
                            {flight.destination_code}
                          </div>
                          <div className="text-xs text-slate-400">
                            {flight.destination_city}
                          </div>
                          <div className="mt-1 font-mono text-xs text-slate-300">
                            {formatTime(flight.arrival_time)} ·{" "}
                            {formatDate(flight.arrival_time)}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Cabin Picker + Book CTA */}
                    <div className="flex flex-col gap-3 lg:w-[460px]">
                      <div className="grid grid-cols-3 gap-2">
                        {cabinOptions.map((opt) => {
                          const Icon = opt.icon;
                          const isSelected = selectedCabin === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setCabin(flight.id, opt.key)}
                              className={`rounded-xl border p-2.5 text-left transition ${
                                isSelected
                                  ? opt.activeClass
                                  : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <Icon className="h-3.5 w-3.5" />
                                <span className="font-mono text-xs font-bold">
                                  {opt.price === 0 ? "FREE" : `${opt.price} R$`}
                                </span>
                              </div>
                              <div className="mt-1.5 text-xs font-semibold">
                                {opt.label}
                              </div>
                              <div className="mt-0.5 text-[10px] leading-tight text-slate-400">
                                {opt.perk}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={isUnavailable || isBookingThis}
                        onClick={() => void handleBook(flight)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isBookingThis ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Issuing Booking...
                          </>
                        ) : !session ? (
                          <>
                            <UserCheck className="h-4 w-4" />
                            Link Roblox to Book {chosenOption.label}
                          </>
                        ) : chosenOption.price > 0 ? (
                          <>
                            <Coins className="h-4 w-4" />
                            Book {chosenOption.label} ({chosenOption.price} R$)
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4" />
                            Confirm Free Economy Ticket
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
