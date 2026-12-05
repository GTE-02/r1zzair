"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Coins,
  ExternalLink,
  Gamepad2,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { TicketWithFlight } from "@/lib/types";
import { BoardingPassCard } from "./BoardingPassCard";
import { useRobloxSession } from "./RobloxSessionProvider";

export function TicketConfirmationView({
  initialTicket,
  priceRobux,
  gamePassId,
}: {
  initialTicket: TicketWithFlight;
  priceRobux: number;
  gamePassId: number | null;
}) {
  const { health, session, openLinkModal } = useRobloxSession();
  const [ticket, setTicket] = useState<TicketWithFlight>(initialTicket);
  const [loadingMode, setLoadingMode] = useState<"gamepass" | "sandbox" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleConfirmPayment(mode: "gamepass" | "sandbox") {
    setError(null);
    setSuccessMsg(null);
    setLoadingMode(mode);
    try {
      const res = await fetch(
        `/api/tickets/${ticket.booking_ref}/confirm-robux`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
        }
      );
      const data = (await res.json()) as {
        ticket?: TicketWithFlight;
        error?: string;
      };
      if (!res.ok || !data.ticket) {
        setError(data.error || "Could not verify Robux payment.");
        return;
      }
      setTicket(data.ticket);
      setSuccessMsg(
        "Robux payment confirmed! Your R1zzair boarding pass is now active for in-game check-in."
      );
    } catch {
      setError("Network error while verifying Robux payment.");
    } finally {
      setLoadingMode(null);
    }
  }

  const needsPayment = ticket.status === "pending_payment";
  const isOwnerLinked =
    session && session.robloxUserId === ticket.roblox_user_id;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Flights
        </Link>
        <Link
          href="/my-trips"
          className="text-sm font-medium text-sky-400 hover:underline"
        >
          View All My Trips →
        </Link>
      </div>

      {/* Status Header */}
      {needsPayment ? (
        <div className="mb-6 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <Coins className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">
                  Robux Confirmation Required ({ticket.cabin_class.toUpperCase()}{" "}
                  Class)
                </h1>
                <p className="mt-1 text-sm text-amber-100/80">
                  Booking{" "}
                  <span className="font-mono font-bold text-white">
                    {ticket.booking_ref}
                  </span>{" "}
                  is reserved for{" "}
                  <span className="font-semibold text-white">
                    @{ticket.roblox_username}
                  </span>
                  . Complete the{" "}
                  <span className="font-mono font-bold text-amber-300">
                    {priceRobux} R$
                  </span>{" "}
                  purchase on Roblox and verify below to confirm your ticket.
                </p>
              </div>
            </div>
          </div>

          {!isOwnerLinked && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-xs text-slate-300">
              <span>
                Link @{ticket.roblox_username} in your browser session to verify
                this payment.
              </span>
              <button
                type="button"
                onClick={openLinkModal}
                className="rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
              >
                Link @{ticket.roblox_username}
              </button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {gamePassId ? (
              <a
                href={`https://www.roblox.com/game-pass/${gamePassId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
              >
                <ExternalLink className="h-4 w-4" />
                Buy {ticket.cabin_class.toUpperCase()} Game Pass ({priceRobux}{" "}
                R$)
              </a>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-slate-950/70 px-3.5 py-2 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                No Game Pass ID set for this flight yet — configure in Staff
                Portal or use Sandbox Confirm below.
              </span>
            )}

            <button
              type="button"
              disabled={loadingMode !== null || !isOwnerLinked}
              onClick={() => void handleConfirmPayment("gamepass")}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loadingMode === "gamepass" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              Verify Robux Purchase &amp; Confirm
            </button>

            {health.allowSandboxPayment && (
              <button
                type="button"
                disabled={loadingMode !== null || !isOwnerLinked}
                onClick={() => void handleConfirmPayment("sandbox")}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
              >
                {loadingMode === "sandbox" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-amber-400" />
                )}
                Sandbox Test Confirm ({priceRobux} R$)
              </button>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}
        </div>
      ) : (
        <div className="mb-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">
                Ticket Confirmed — Ready for In-Game Check-In
              </h1>
              <p className="mt-1 text-sm text-emerald-100/80">
                {successMsg ||
                  `Your ${ticket.cabin_class.toUpperCase()} Class ticket (${ticket.booking_ref}) is saved in our database for @${ticket.roblox_username}.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Boarding Pass Visual */}
      <BoardingPassCard ticket={ticket} />

      {/* Next Step: In-Game Ticket Person Instructions */}
      <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">
              How to Claim Your Ticket Inside the Roblox Game
            </h2>
            <ol className="mt-2 list-inside list-decimal space-y-1.5 text-sm text-slate-300">
              <li>
                Join the <strong className="text-white">R1zzair Airport</strong>{" "}
                Roblox experience on{" "}
                <span className="font-mono text-sky-300">
                  @{ticket.roblox_username}
                </span>
                .
              </li>
              <li>
                Equip your <strong className="text-white">Passport</strong> tool
                and walk up to the{" "}
                <strong className="text-white">Ticket Person</strong> check-in
                desk.
              </li>
              <li>
                Interact with the Ticket Person to hand over your Passport — the
                server verifies this booking in{" "}
                <strong className="text-white">Supabase</strong> and places your{" "}
                <strong className="text-white">R1zzairTicket</strong> straight
                into your inventory!
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
