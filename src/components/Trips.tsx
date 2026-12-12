"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { checkInOpensAt, fmtDateLong, fmtDateShort, fmtDuration, fmtTime } from "@/lib/format";
import { CABIN_LABEL } from "@/lib/types";
import type { TicketWithFlight } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { IconCheckCircle, IconClock, IconLoader, IconPlane, IconSeat, IconTicket } from "./Icons";
import { SeatMap } from "./SeatMap";
import { Alert, Loader, Modal, StatusChip } from "./ui";

function windowOpen(t: TicketWithFlight): boolean {
  return t.flight.effective_status === "boarding" || Date.now() >= checkInOpensAt(t.flight.departure_time).getTime();
}

export function Trips({ mode }: { mode: "trips" | "checkin" }) {
  const { session, ready, openSignIn, refresh } = useAuth();
  const [list, setList] = useState<TicketWithFlight[] | null>(null);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [seatFor, setSeatFor] = useState<TicketWithFlight | null>(null);
  const [passFor, setPassFor] = useState<TicketWithFlight | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ bookings: TicketWithFlight[] }>("/api/bookings");
      setList(r.bookings);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => { if (ready && session) void load(); else if (ready) setList([]); }, [ready, session, load]);

  async function act(t: TicketWithFlight, action: "checkin" | "cancel") {
    setBusy(`${action}:${t.booking_ref}`);
    setError("");
    setNotice("");
    try {
      if (action === "checkin") {
        const r = await api<{ message: string }>(`/api/bookings/${t.booking_ref}/checkin`, { method: "POST" });
        setNotice(r.message);
      } else {
        await api(`/api/bookings/${t.booking_ref}/cancel`, { method: "POST" });
        setNotice(`Booking ${t.booking_ref} was cancelled.`);
      }
      await Promise.all([load(), refresh()]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function pickSeat(seat: string) {
    if (!seatFor) return;
    try {
      await api(`/api/bookings/${seatFor.booking_ref}/seat`, { method: "POST", json: { seat } });
      setSeatFor(null);
      setNotice(`Seat ${seat} saved.`);
      await load();
    } catch (e) {
      setSeatFor(null);
      setError((e as Error).message);
      await load();
    }
  }

  const title = mode === "trips" ? "My Trips" : "Check-In";
  const subtitle = mode === "trips"
    ? "Manage your bookings, choose seats and see your boarding passes."
    : "Check in online 24 hours before departure, or at the Ticket Person in the R1zz Air game. You earn R1zz Points either way.";

  if (!ready || (session && !list && !error)) return <Loader />;

  if (!session) {
    return (
      <div className="container">
        <div className="empty mt-32">
          <IconTicket size={48} />
          <h3>Sign in to see your trips</h3>
          <p>Use your Roblox username to find your bookings.</p>
          <button className="btn btn-primary mt-16" onClick={() => openSignIn()}>Sign in</button>
        </div>
      </div>
    );
  }

  const all = list ?? [];
  const isPast = (t: TicketWithFlight) => t.status === "cancelled" || t.flight.effective_status === "departed";
  let shown = all.filter((t) => (tab === "past" ? isPast(t) : !isPast(t)));
  if (mode === "checkin") shown = all.filter((t) => !isPast(t) && t.status !== "pending_payment");

  return (
    <div className="container">
      <div className="steps-title"><h1>{title}</h1><p>{subtitle}</p></div>
      {mode === "trips" && (
        <div className="tabs">
          <button className={`tab${tab === "upcoming" ? " sel" : ""}`} onClick={() => setTab("upcoming")}>Upcoming</button>
          <button className={`tab${tab === "past" ? " sel" : ""}`} onClick={() => setTab("past")}>Past & cancelled</button>
        </div>
      )}
      {error && <Alert kind="err">{error}</Alert>}
      {notice && <Alert kind="ok"><IconCheckCircle size={18} /> {notice}</Alert>}

      {shown.length === 0 && (
        <div className="empty">
          <IconPlane size={48} />
          <h3>{mode === "checkin" ? "Nothing to check in yet" : "No trips here yet"}</h3>
          <p>{mode === "checkin" ? "Confirmed, upcoming bookings appear here." : "Book your first R1zz Air flight."}</p>
          <Link className="btn btn-primary mt-16" href="/">Book a flight</Link>
        </div>
      )}

      {shown.map((t) => {
        const f = t.flight;
        const open = windowOpen(t);
        const canCheckIn = t.status === "confirmed" && open && !isPast(t);
        return (
          <article className="trip" key={t.id}>
            <div className="trip-head">
              <div className="row gap-12"><span className="icon-circle sm"><IconPlane size={16} /></span><strong>{f.origin_city} → {f.destination_city}</strong></div>
              <div className="row gap-8"><StatusChip status={t.status} /><span className="chip">{CABIN_LABEL[t.cabin_class]}</span></div>
            </div>
            <div className="trip-body">
              <div>
                <div className="row between" style={{ fontWeight: 800, fontSize: 18 }}>
                  <span>{fmtTime(f.departure_time)} {f.origin_code}</span><span className="muted" style={{ fontSize: 12 }}>{fmtDuration(f.duration_minutes)}</span><span>{fmtTime(f.arrival_time)} {f.destination_code}</span>
                </div>
                <div className="muted mt-8" style={{ fontSize: 12 }}>{fmtDateLong(f.departure_time)} · {f.flight_number} · {f.aircraft} · UTC</div>
                {t.status === "confirmed" && !open && (
                  <div className="fine mt-8"><IconClock size={12} /> Check-in opens {fmtDateShort(checkInOpensAt(f.departure_time).toISOString())} {fmtTime(checkInOpensAt(f.departure_time).toISOString())} UTC</div>
                )}
              </div>
              <div>
                <div className="kv"><span>Booking code</span><b>{t.booking_ref}</b></div>
                <div className="kv"><span>Seat</span><b>{t.seat_number}</b></div>
                <div className="kv"><span>Gate</span><b>{f.gate} · {f.terminal}</b></div>
                {t.miles_awarded > 0 && <div className="kv"><span>Points earned</span><b className="plus">+{t.miles_awarded}</b></div>}
              </div>
            </div>
            <div className="trip-actions">
              {t.status === "pending_payment" && <Link className="btn btn-primary btn-sm" href={`/confirmation/${t.booking_ref}`}>Complete payment</Link>}
              {canCheckIn && (
                <button className="btn btn-primary btn-sm" disabled={busy === `checkin:${t.booking_ref}`} onClick={() => act(t, "checkin")}>
                  {busy === `checkin:${t.booking_ref}` ? <IconLoader size={14} /> : <IconCheckCircle size={16} />} Check in online
                </button>
              )}
              {(t.status === "confirmed" || t.status === "checked_in") && <button className="btn btn-outline btn-sm" onClick={() => setPassFor(t)}><IconTicket size={16} /> Boarding pass</button>}
              {(t.status === "confirmed" || t.status === "pending_payment") && !isPast(t) && mode === "trips" && (
                <button className="btn btn-outline btn-sm" onClick={() => setSeatFor(t)}><IconSeat size={16} /> Change seat</button>
              )}
              {(t.status === "confirmed" || t.status === "pending_payment") && !isPast(t) && mode === "trips" && (
                <button className="btn btn-danger btn-sm" disabled={busy === `cancel:${t.booking_ref}`}
                  onClick={() => { if (confirm(`Cancel booking ${t.booking_ref}?${t.miles_used ? " Your R1zz Points will be refunded." : ""}`)) void act(t, "cancel"); }}>Cancel booking</button>
              )}
            </div>
          </article>
        );
      })}

      {seatFor && (
        <Modal wide onClose={() => setSeatFor(null)}>
          <h2>Choose your seat</h2>
          <p className="center muted" style={{ fontSize: 13, margin: "6px 0 10px" }}>{CABIN_LABEL[seatFor.cabin_class]} · {seatFor.flight.flight_number}</p>
          <SeatMap flightId={seatFor.flight_id} cabin={seatFor.cabin_class} current={seatFor.seat_number} onPick={pickSeat} />
        </Modal>
      )}

      {passFor && (
        <Modal wide onClose={() => setPassFor(null)}>
          <div className="pass">
            <div className="pass-top"><strong style={{ fontSize: 18 }}>R1ZZ AIR</strong><span>BOARDING PASS</span></div>
            <div className="pass-main">
              <div><small>PASSENGER</small><b>{passFor.roblox_username}</b></div>
              <div><small>FLIGHT</small><b>{passFor.flight.flight_number}</b></div>
              <div><small>FROM</small><b>{passFor.flight.origin_code}</b> <span className="muted">{fmtTime(passFor.flight.departure_time)} UTC</span></div>
              <div><small>TO</small><b>{passFor.flight.destination_code}</b> <span className="muted">{fmtTime(passFor.flight.arrival_time)} UTC</span></div>
              <div><small>SEAT</small><b>{passFor.seat_number}</b></div>
              <div><small>CLASS</small><b>{CABIN_LABEL[passFor.cabin_class]}</b></div>
              <div><small>GATE</small><b>{passFor.flight.gate}</b></div>
              <div><small>STATUS</small><b>{passFor.status === "checked_in" ? "Checked in" : "Not checked in"}</b></div>
            </div>
            <div className="barcode" aria-label={`Booking ${passFor.booking_ref}`} />
            <p className="center muted" style={{ fontSize: 12, paddingBottom: 16 }}>{passFor.booking_ref} · Show this at the Ticket Person in the R1zz Air game</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
