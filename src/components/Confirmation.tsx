"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { fmtDateLong, fmtDateShort, fmtTime, miles as milesText, robux as robuxText } from "@/lib/format";
import { CABIN_LABEL } from "@/lib/types";
import type { Pass, TicketWithFlight } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { IconCheck, IconClock, IconCoin, IconCopy, IconLoader, IconMail, IconSeat } from "./Icons";
import { Alert, Loader } from "./ui";

export function Confirmation({ bookingRef }: { bookingRef: string }) {
  const { session, ready, openSignIn, sandboxPayment, refresh } = useAuth();
  const [b, setB] = useState<TicketWithFlight | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [passes, setPasses] = useState<Pass[]>([]);

  useEffect(() => {
    api<{ passes: Pass[] }>("/api/passes").then((r) => setPasses(r.passes)).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await api<{ booking: TicketWithFlight }>(`/api/bookings/${bookingRef}`);
      setB(r.booking);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [bookingRef]);

  useEffect(() => { if (ready) void load(); }, [ready, session, load]);

  async function verify(mode: "gamepass" | "sandbox") {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ booking: TicketWithFlight }>(`/api/bookings/${bookingRef}/confirm-robux`, { method: "POST", json: { mode } });
      setB(r.booking);
      void refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(bookingRef); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* ignore */ }
  }

  if (!ready || (!b && !error)) return <Loader />;
  if (!b) {
    return (
      <div className="container mt-32">
        <Alert kind="err">{error}</Alert>
        {!session && <button className="btn btn-primary mt-16" onClick={() => openSignIn()}>Sign in</button>}
      </div>
    );
  }

  const f = b.flight;
  const pending = b.status === "pending_payment";
  const pass = passes.find((p) => p.cabin === b.cabin_class) ?? null;
  const passId = pass?.gamepass_id ?? null;
  const price = pass?.price_robux ?? (b.cabin_class === "first" ? f.first_price_robux : b.cabin_class === "business" ? f.business_price_robux : b.cabin_class === "premium_economy" ? f.premium_economy_price_robux : f.economy_price_robux);
  const payLabel = b.payment_method === "miles" ? "R1zz Points" : b.payment_method === "voucher" ? "Voucher" : b.payment_method === "free" ? "Free fare" : "Permanent pass";
  const paid = b.payment_method === "miles" ? milesText(b.miles_used) : b.payment_method === "voucher" || b.payment_method === "free" ? "0 Robux" : robuxText(b.robux_paid || price);

  return (
    <div className="container">
      <div className="confirm-hero">
        <span className="big-check" style={pending ? { background: "var(--amber-soft)", color: "var(--amber)" } : undefined}>
          {pending ? <IconClock size={38} /> : <IconCheck size={38} />}
        </span>
        <h1>{pending ? "Almost there - complete your payment" : "Your flight is confirmed!"}</h1>
        <p className="muted mt-8">
          {pending
            ? <>Thank you, <b>{b.roblox_username}</b>. Your {CABIN_LABEL[b.cabin_class]} seat is reserved until you pay.</>
            : <>Thank you, <b>{b.roblox_username}</b>. Your booking is complete and your boarding pass is ready.</>}
        </p>
        <div><span className="ref-box"><small>Booking code</small><strong>{b.booking_ref}</strong>
          <button className="icon-btn" style={{ color: "var(--brand)" }} onClick={copy} aria-label="Copy booking code">{copied ? <IconCheck size={18} /> : <IconCopy size={18} />}</button></span></div>
      </div>

      {pending && (
        <div className="pay-now">
          <h3 style={{ fontSize: 18, fontWeight: 800 }}>Get the {pass?.label ?? `${CABIN_LABEL[b.cabin_class]} pass`} ({robuxText(price)}, one time)</h3>
          <ol>
            <li>{passId
              ? <>Buy <b>{pass?.label}</b> on Roblox: <a className="btn-link" href={`https://www.roblox.com/game-pass/${passId}`} target="_blank" rel="noreferrer">open the Game Pass page</a>. It&apos;s yours for life, so every future {CABIN_LABEL[b.cabin_class]} booking confirms instantly.</>
              : <>The {CABIN_LABEL[b.cabin_class]} pass isn&apos;t set up yet. Ask R1zz Air staff to add it.</>}</li>
            <li>Come back here and press <b>Verify my purchase</b>. Your Roblox inventory must be public for this check.</li>
            <li>Prefer the game? Buy the pass in the R1zz Air shop and join the game: your waiting booking confirms automatically.</li>
          </ol>
          {error && <Alert kind="err">{error}</Alert>}
          <div className="row gap-12" style={{ flexWrap: "wrap" }}>
            <button className="btn btn-primary" disabled={busy || !passId} onClick={() => verify("gamepass")}>{busy ? <IconLoader size={18} /> : <IconCoin size={18} />} Verify my purchase</button>
            {sandboxPayment && <button className="btn btn-outline" disabled={busy} onClick={() => verify("sandbox")}>Test payment (dev only)</button>}
            <button className="btn btn-outline" onClick={() => void load()}>Refresh status</button>
          </div>
        </div>
      )}

      <div className="two-col">
        <div className="panel">
          <h3>Trip summary</h3>
          <div className="kv"><span>Outbound · {fmtDateLong(f.departure_time)} · {f.flight_number}</span><span className="chip">{CABIN_LABEL[b.cabin_class]}</span></div>
          <div className="row between mt-12" style={{ fontWeight: 800 }}>
            <span>{f.origin_code} · {fmtTime(f.departure_time)}</span><span className="muted">→</span><span>{f.destination_code} · {fmtTime(f.arrival_time)}</span>
          </div>
          <hr className="divider" style={{ margin: "16px 0" }} />
          <div className="kv"><span>Passenger</span><span><b>{b.roblox_username}</b> · Adult · ID {b.roblox_user_id}</span></div>
          <div className="kv"><span>Seat</span><span><b>{b.seat_number}</b></span></div>
          <div className="kv"><span>Gate / Terminal</span><span>{f.gate} · {f.terminal}</span></div>
          <div className="fine mt-8">All times UTC.</div>
        </div>
        <div className="panel">
          <h3>Payment</h3>
          <div className="row gap-12"><span className="icon-circle sm"><IconCoin size={16} /></span><div><b>{pending ? "Awaiting Robux payment" : payLabel}</b><div className="fine">{fmtDateShort(b.created_at)} · {fmtTime(b.created_at)} UTC</div></div></div>
          <hr className="divider" style={{ margin: "16px 0" }} />
          <div className="kv"><span>Airfare</span><span>{pending ? robuxText(price) : paid}</span></div>
          <div className="kv"><span>Taxes and fees</span><span>Included</span></div>
          <div className="cost-total" style={{ fontSize: 18 }}><span>{pending ? "Total due" : "Total paid"}</span><span>{pending ? robuxText(price) : paid}</span></div>
        </div>
      </div>

      <div className="next-wrap">
        <h2 className="section-title" style={{ margin: 0 }}>What&apos;s next?</h2>
        <div className="next-grid">
          <div className="next-card"><span className="icon-circle"><IconClock size={20} /></span><div><strong>Check in online</strong><span>Check in at any R1zz Air desk, or online 24 hours before departure.</span></div></div>
          <div className="next-card"><span className="icon-circle"><IconSeat size={20} /></span><div><strong>Choose your seat</strong><span>Select or change your seat any time in My Trips.</span></div></div>
          <div className="next-card"><span className="icon-circle"><IconMail size={20} /></span><div><strong>Boarding pass</strong><span>Collect it from the Ticket Person in the game after you check in.</span></div></div>
        </div>
        <div className="row gap-12 mt-24" style={{ justifyContent: "center" }}>
          <Link className="btn btn-outline" style={{ minWidth: 190 }} href="/trips">View my trips</Link>
          <Link className="btn btn-primary" style={{ minWidth: 190 }} href="/">Close</Link>
        </div>
      </div>
    </div>
  );
}
