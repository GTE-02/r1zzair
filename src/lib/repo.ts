import { ApiError } from "./api";
import {
  CHECKIN_WINDOW_HOURS,
  addDays,
  checkInOpensAt,
  effectiveStatus,
  fmtDateShort,
  fmtTime,
} from "./format";
import { sb } from "./supabase";
import type {
  Account,
  Airport,
  CabinClass,
  CheckInLog,
  DaySummary,
  Flight,
  FlightView,
  LinkedSession,
  MilesTx,
  Ticket,
  TicketWithFlight,
  Voucher,
} from "./types";

/* ------------------------------------------------------------------ */
/* Flights                                                             */
/* ------------------------------------------------------------------ */

let lastScheduleCheck = 0;
/** Keeps ~45 days of flights ahead of today. Cheap: at most once an hour per server. */
export async function ensureSchedule(): Promise<void> {
  if (Date.now() - lastScheduleCheck < 60 * 60 * 1000) return;
  lastScheduleCheck = Date.now();
  const { error } = await sb().rpc("r1zz_ensure_schedule", { p_days: 45 });
  if (error) {
    lastScheduleCheck = 0;
    throw new Error(error.message);
  }
}

export function priceRobux(f: Flight, cabin: CabinClass): number {
  return cabin === "first" ? f.first_price_robux : cabin === "business" ? f.business_price_robux : cabin === "premium_economy" ? f.premium_economy_price_robux : f.economy_price_robux;
}

export function priceMiles(f: Flight, cabin: CabinClass): number {
  return cabin === "first" ? f.first_miles_price : cabin === "business" ? f.business_miles_price : cabin === "premium_economy" ? f.premium_economy_miles_price : f.economy_miles_price;
}

export function milesEarned(f: Flight, cabin: CabinClass): number {
  return cabin === "first" ? f.miles_earned_first : cabin === "business" ? f.miles_earned_business : cabin === "premium_economy" ? f.miles_earned_premium_economy : f.miles_earned_economy;
}

async function availabilityFor(ids: string[]): Promise<Map<string, Record<CabinClass, number>>> {
  const map = new Map<string, Record<CabinClass, number>>();
  if (ids.length === 0) return map;
  const { data, error } = await sb().rpc("r1zz_availability", { p_flight_ids: ids });
  if (error) throw new Error(error.message);
  for (const row of (data ?? []) as { flight_id: string; cabin: CabinClass; seats_left: number }[]) {
    const entry = map.get(row.flight_id) ?? { first: 0, business: 0, premium_economy: 0, economy: 0 };
    entry[row.cabin] = row.seats_left;
    map.set(row.flight_id, entry);
  }
  return map;
}

export function toView(f: Flight, availability?: Record<CabinClass, number>): FlightView {
  const status = effectiveStatus(f);
  const depMs = new Date(f.departure_time).getTime();
  // Booking opens on the day of the flight (00:00 in the schedule's zone, stored per flight),
  // or 00:00 UTC of the departure day when no opening time is stored.
  const opens = f.booking_opens_at
    ? new Date(f.booking_opens_at)
    : new Date(`${new Date(f.departure_time).toISOString().slice(0, 10)}T00:00:00.000Z`);
  return {
    ...f,
    effective_status: status,
    bookable: Date.now() >= opens.getTime() && depMs > Date.now() && status !== "cancelled" && status !== "departed",
    opens_at: opens.toISOString(),
    duration_minutes: Math.round((new Date(f.arrival_time).getTime() - new Date(f.departure_time).getTime()) / 60000),
    availability: availability ?? { first: 0, business: 0, premium_economy: 0, economy: 0 },
  };
}

export async function listAirports(): Promise<Airport[]> {
  const { data, error } = await sb()
    .from("flights")
    .select("origin_code, origin_city, destination_code, destination_city")
    .gte("departure_time", new Date(Date.now() - 12 * 3600 * 1000).toISOString())
    .neq("status", "cancelled")
    .limit(2000);
  if (error) throw new Error(error.message);
  const seen = new Map<string, string>();
  for (const r of data ?? []) {
    seen.set(r.origin_code, r.origin_city);
    seen.set(r.destination_code, r.destination_city);
  }
  return [...seen.entries()].map(([code, city]) => ({ code, city })).sort((a, b) => a.city.localeCompare(b.city));
}

export async function searchFlights(params: {
  from: string;
  to: string;
  date: string;
}): Promise<{ flights: FlightView[]; days: DaySummary[] }> {
  await ensureSchedule();
  const startDay = addDays(params.date, -3);
  const endDay = addDays(params.date, 4);
  const { data, error } = await sb()
    .from("flights")
    .select("*")
    .eq("origin_code", params.from)
    .eq("destination_code", params.to)
    .gte("departure_time", `${startDay}T00:00:00Z`)
    .lt("departure_time", `${endDay}T00:00:00Z`)
    .neq("status", "cancelled")
    .order("departure_time", { ascending: true });
  if (error) throw new Error(error.message);

  const now = Date.now();
  const rows = ((data ?? []) as Flight[]).filter((f) => new Date(f.departure_time).getTime() > now);
  const avail = await availabilityFor(rows.map((f) => f.id));
  const views = rows.map((f) => toView(f, avail.get(f.id)));

  const days: DaySummary[] = [];
  for (let i = -3; i <= 3; i++) {
    const date = addDays(params.date, i);
    const dayFlights = views.filter((v) => v.departure_time.slice(0, 10) === date);
    const open = dayFlights.filter((v) => v.effective_status !== "departed");
    let fromRobux: number | null = null;
    for (const v of open) {
      for (const cabin of ["economy", "premium_economy", "business", "first"] as CabinClass[]) {
        if (v.availability[cabin] > 0) {
          const p = priceRobux(v, cabin);
          if (fromRobux === null || p < fromRobux) fromRobux = p;
        }
      }
    }
    days.push({
      date,
      hasFlights: open.length > 0,
      soldOut: open.length > 0 && fromRobux === null,
      notOpen: open.length > 0 && open.every((v) => !v.bookable),
      fromRobux,
    });
  }

  return { flights: views.filter((v) => v.departure_time.slice(0, 10) === params.date), days };
}

export async function getFlightView(id: string): Promise<FlightView | null> {
  const { data, error } = await sb().from("flights").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const avail = await availabilityFor([id]);
  return toView(data as Flight, avail.get(id));
}

export async function flightStatusLookup(number: string, date?: string): Promise<FlightView[]> {
  await ensureSchedule();
  let q = sb().from("flights").select("*").ilike("flight_number", number.trim());
  if (date) {
    q = q.gte("departure_time", `${date}T00:00:00Z`).lt("departure_time", `${addDays(date, 1)}T00:00:00Z`);
  } else {
    q = q.gte("departure_time", new Date(Date.now() - 12 * 3600 * 1000).toISOString());
  }
  const { data, error } = await q.order("departure_time", { ascending: true }).limit(date ? 5 : 3);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Flight[]).map((f) => toView(f));
}

export async function seatMap(flightId: string, cabin: CabinClass): Promise<{ seat: string; taken: boolean }[]> {
  const [all, free] = await Promise.all([
    sb().rpc("r1zz_cabin_seats", { p_cabin: cabin }),
    sb().rpc("r1zz_free_seats", { p_flight: flightId, p_cabin: cabin }),
  ]);
  if (all.error) throw new Error(all.error.message);
  if (free.error) throw new Error(free.error.message);
  const freeSet = new Set(((free.data ?? []) as { seat: string }[]).map((r) => r.seat));
  return ((all.data ?? []) as { seat: string }[]).map((r) => ({ seat: r.seat, taken: !freeSet.has(r.seat) }));
}

/* ------------------------------------------------------------------ */
/* Bookings                                                            */
/* ------------------------------------------------------------------ */

type TicketRow = Ticket & { flight: Flight };

function withFlight(row: TicketRow): TicketWithFlight {
  return { ...row, flight: toView(row.flight) };
}

export async function getBooking(ref: string): Promise<TicketWithFlight | null> {
  const { data, error } = await sb()
    .from("tickets")
    .select("*, flight:flights(*)")
    .eq("booking_ref", ref.trim().toUpperCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? withFlight(data as TicketRow) : null;
}

export async function listBookings(robloxUserId: number): Promise<TicketWithFlight[]> {
  const { data, error } = await sb()
    .from("tickets")
    .select("*, flight:flights(*)")
    .eq("roblox_user_id", robloxUserId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as TicketRow[]).map(withFlight);
}

export async function createBooking(params: {
  session: LinkedSession;
  flightId: string;
  cabin: CabinClass;
  method: "robux" | "miles" | "voucher";
  seat?: string | null;
  voucher?: string | null;
  extras?: Record<string, boolean>;
}): Promise<TicketWithFlight> {
  const { data, error } = await sb().rpc("r1zz_book", {
    p_flight_id: params.flightId,
    p_user: params.session.robloxUserId,
    p_username: params.session.username,
    p_cabin: params.cabin,
    p_method: params.method,
    p_seat: params.seat || null,
    p_voucher: params.voucher || null,
    p_extras: params.extras ?? {},
  });
  if (error) throw new Error(error.message);
  const ref = (data as { booking_ref: string }).booking_ref;
  const booking = await getBooking(ref);
  if (!booking) throw new Error("Booking was created but could not be loaded.");
  return booking;
}

export async function cancelBooking(ref: string, robloxUserId: number): Promise<TicketWithFlight> {
  const { error } = await sb().rpc("r1zz_cancel", { p_ref: ref, p_user: robloxUserId });
  if (error) throw new Error(error.message);
  const booking = await getBooking(ref);
  if (!booking) throw new ApiError("Booking not found.", 404);
  return booking;
}

export async function changeSeat(ref: string, robloxUserId: number, seat: string): Promise<TicketWithFlight> {
  const { error } = await sb().rpc("r1zz_set_seat", { p_ref: ref, p_user: robloxUserId, p_seat: seat });
  if (error) throw new Error(error.message);
  const booking = await getBooking(ref);
  if (!booking) throw new ApiError("Booking not found.", 404);
  return booking;
}

/** Marks a PENDING booking as paid. Bookings that are no longer pending are returned unchanged. */
export async function confirmPayment(params: {
  ref: string;
  robuxPaid: number;
  method: "gamepass" | "devproduct" | "sandbox";
  reference: string;
}): Promise<TicketWithFlight | null> {
  const { error } = await sb()
    .from("tickets")
    .update({
      status: "confirmed",
      robux_paid: params.robuxPaid,
      payment_method: params.method,
      payment_reference: params.reference,
    })
    .eq("booking_ref", params.ref.trim().toUpperCase())
    .eq("status", "pending_payment");
  if (error) throw new Error(error.message);
  return getBooking(params.ref);
}

export async function findPendingBooking(params: {
  robloxUserId: number;
  cabin?: CabinClass;
  flightNumber?: string;
}): Promise<TicketWithFlight | null> {
  const wanted = params.flightNumber?.trim().toUpperCase();
  const all = await listBookings(params.robloxUserId);
  return (
    all
      .filter(
        (t) =>
          t.status === "pending_payment" &&
          t.flight.effective_status !== "cancelled" &&
          t.flight.effective_status !== "departed" &&
          (!params.cabin || t.cabin_class === params.cabin) &&
          (!wanted || t.flight.flight_number.toUpperCase() === wanted)
      )
      .sort((a, b) => a.created_at.localeCompare(b.created_at))[0] ?? null
  );
}

export async function findBookingByReceipt(receipt: string): Promise<TicketWithFlight | null> {
  const { data, error } = await sb()
    .from("tickets")
    .select("*, flight:flights(*)")
    .eq("payment_reference", receipt)
    .eq("payment_method", "devproduct")
    .limit(1);
  if (error) throw new Error(error.message);
  const row = (data ?? [])[0] as TicketRow | undefined;
  return row ? withFlight(row) : null;
}

/* ------------------------------------------------------------------ */
/* R1zz Points (miles)                                                 */
/* ------------------------------------------------------------------ */

export async function ensureAccount(session: { robloxUserId: number; username: string }): Promise<Account> {
  const { data, error } = await sb().rpc("r1zz_miles_ensure", {
    p_user: session.robloxUserId,
    p_username: session.username,
  });
  if (error) throw new Error(error.message);
  const a = data as Account;
  return { balance: a.balance, lifetime_earned: a.lifetime_earned, tier: a.tier };
}

export async function getAccount(robloxUserId: number): Promise<Account | null> {
  const { data, error } = await sb()
    .from("miles_accounts")
    .select("balance, lifetime_earned, tier")
    .eq("roblox_user_id", robloxUserId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Account) ?? null;
}

export async function listMilesTransactions(robloxUserId: number, limit = 30): Promise<MilesTx[]> {
  const { data, error } = await sb()
    .from("miles_transactions")
    .select("id, delta, reason, source, booking_ref, balance_after, created_at")
    .eq("roblox_user_id", robloxUserId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as MilesTx[];
}

export async function applyMiles(params: {
  robloxUserId: number;
  username?: string;
  delta: number;
  reason: string;
  source: "website" | "roblox_game" | "admin";
  bookingRef?: string | null;
  idem?: string | null;
}): Promise<{ applied: boolean; balance: number; tier: string; lifetime: number }> {
  const { data, error } = await sb().rpc("r1zz_miles_apply", {
    p_user: params.robloxUserId,
    p_username: params.username ?? "",
    p_delta: params.delta,
    p_reason: params.reason,
    p_source: params.source,
    p_booking_ref: params.bookingRef ?? null,
    p_idem: params.idem ?? null,
  });
  if (error) throw new Error(error.message);
  return data as { applied: boolean; balance: number; tier: string; lifetime: number };
}

/* ------------------------------------------------------------------ */
/* Vouchers                                                            */
/* ------------------------------------------------------------------ */

export async function validateVoucher(code: string, cabin: CabinClass): Promise<{ valid: boolean; message: string }> {
  const { data, error } = await sb()
    .from("vouchers")
    .select("*")
    .eq("code", code.trim().toUpperCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  const v = data as Voucher | null;
  if (!v || !v.active || (v.expires_at && new Date(v.expires_at) < new Date()) || v.used_count >= v.max_uses) {
    return { valid: false, message: "That voucher code isn't valid, has expired, or has been fully used." };
  }
  const rank = { economy: 1, premium_economy: 2, business: 3, first: 4 } as const;
  if (rank[v.max_cabin] < rank[cabin]) {
    return { valid: false, message: `This voucher only covers up to ${v.max_cabin} class.` };
  }
  return { valid: true, message: "Voucher applied - your fare is covered." };
}

/* ------------------------------------------------------------------ */
/* Check-in (website + Roblox game)                                    */
/* ------------------------------------------------------------------ */

export type CheckInCode =
  | "CHECKED_IN"
  | "REISSUED"
  | "NO_TICKET"
  | "PAYMENT_REQUIRED"
  | "CANCELLED"
  | "TOO_EARLY";

export interface CheckInOutcome {
  ok: boolean;
  code: CheckInCode;
  message: string;
  ticket?: TicketWithFlight;
  milesAwarded?: number;
  account?: { balance: number; tier: string } | null;
}

async function logCheckIn(p: {
  ticket: TicketWithFlight | null;
  robloxUserId: number;
  username: string | null;
  agent: string;
  result: "granted" | "denied_no_ticket" | "denied_unpaid" | "already_checked_in";
  notes: string;
}) {
  const { error } = await sb().from("checkin_logs").insert({
    ticket_id: p.ticket?.id ?? null,
    booking_ref: p.ticket?.booking_ref ?? null,
    roblox_user_id: p.robloxUserId,
    roblox_username: p.username,
    agent_name: p.agent,
    result: p.result,
    notes: p.notes,
  });
  if (error) console.error("[r1zz] could not write check-in log:", error.message);
}

export function checkInWindowOpen(f: FlightView): boolean {
  if (f.effective_status === "boarding") return true;
  return Date.now() >= checkInOpensAt(f.departure_time).getTime();
}

export async function checkInBooking(
  ticket: TicketWithFlight,
  source: "website" | "roblox_game",
  agent: string
): Promise<CheckInOutcome> {
  const who = { robloxUserId: ticket.roblox_user_id, username: ticket.roblox_username, agent, ticket };
  const f = ticket.flight;

  if (ticket.status === "cancelled") {
    await logCheckIn({ ...who, result: "denied_no_ticket", notes: "Booking is cancelled" });
    return { ok: false, code: "NO_TICKET", message: "That booking was cancelled." };
  }
  if (ticket.status === "pending_payment") {
    await logCheckIn({ ...who, result: "denied_unpaid", notes: `${ticket.cabin_class} booking awaiting Robux payment` });
    return {
      ok: false,
      code: "PAYMENT_REQUIRED",
      message: `Booking ${ticket.booking_ref} is waiting for your Robux payment. Finish it on the R1zz Air website first.`,
      ticket,
    };
  }
  if (f.effective_status === "cancelled" || f.effective_status === "departed") {
    await logCheckIn({ ...who, result: "denied_no_ticket", notes: `Flight ${f.flight_number} is ${f.effective_status}` });
    return {
      ok: false,
      code: "CANCELLED",
      message: `Flight ${f.flight_number} has ${f.effective_status === "departed" ? "already departed" : "been cancelled"}.`,
      ticket,
    };
  }
  if (!ticket.checked_in && !checkInWindowOpen(f)) {
    const opens = checkInOpensAt(f.departure_time).toISOString();
    await logCheckIn({ ...who, result: "denied_no_ticket", notes: `Check-in opens ${opens}` });
    return {
      ok: false,
      code: "TOO_EARLY",
      message: `Check-in for ${f.flight_number} opens ${CHECKIN_WINDOW_HOURS} hours before departure (${fmtDateShort(opens)} ${fmtTime(opens)} UTC).`,
      ticket,
    };
  }

  const { data, error } = await sb().rpc("r1zz_checkin", { p_ticket: ticket.id, p_source: source });
  if (error) throw new Error(error.message);
  const result = data as {
    already: boolean;
    miles_awarded: number;
    account: { balance: number; tier: string } | null;
  };
  const updated = (await getBooking(ticket.booking_ref)) ?? ticket;
  await logCheckIn({
    ...who,
    ticket: updated,
    result: result.already ? "already_checked_in" : "granted",
    notes: result.already
      ? `Boarding pass re-issued for ${f.flight_number}`
      : `Checked in for ${f.flight_number} (+${result.miles_awarded} miles) via ${source}`,
  });
  return {
    ok: true,
    code: result.already ? "REISSUED" : "CHECKED_IN",
    message: result.already
      ? `Welcome back ${updated.roblox_username}! Your boarding pass for ${f.flight_number} is ready.`
      : `You're checked in for ${f.flight_number}! You earned ${result.miles_awarded} R1zz Points.`,
    ticket: updated,
    milesAwarded: result.already ? 0 : result.miles_awarded,
    account: result.account,
  };
}

/** Roblox in-game check-in: picks the player's most relevant booking, then checks it in. */
export async function checkInFromGame(params: {
  robloxUserId: number;
  username?: string;
  flightNumber?: string;
  agent?: string;
}): Promise<CheckInOutcome> {
  const agent = params.agent || "Gate Ticket Person";
  const all = await listBookings(params.robloxUserId);
  const wanted = params.flightNumber?.trim().toUpperCase();
  const mine = all.filter(
    (t) => t.status !== "cancelled" && (!wanted || t.flight.flight_number.toUpperCase() === wanted)
  );
  const open = mine.filter((t) => t.flight.effective_status !== "cancelled" && t.flight.effective_status !== "departed");
  const byDeparture = (a: TicketWithFlight, b: TicketWithFlight) =>
    a.flight.departure_time.localeCompare(b.flight.departure_time);

  const ready = open.filter((t) => t.status === "confirmed" || t.status === "checked_in").sort(byDeparture);
  const readyNow = ready.filter((t) => checkInWindowOpen(t.flight));
  const pick = readyNow[0] ?? ready[0] ?? open.filter((t) => t.status === "pending_payment").sort(byDeparture)[0];

  if (!pick) {
    const closed = mine.length > 0;
    await logCheckIn({
      ticket: null,
      robloxUserId: params.robloxUserId,
      username: params.username ?? null,
      agent,
      result: "denied_no_ticket",
      notes: closed ? "Booking exists but its flight is cancelled or departed" : "No booking found",
    });
    return closed
      ? { ok: false, code: "CANCELLED", message: "Your flight has been cancelled or has already departed. Check My Trips on the website." }
      : { ok: false, code: "NO_TICKET", message: "No R1zz Air booking found for your Roblox account. Book a flight on the website first!" };
  }
  return checkInBooking(pick, "roblox_game", agent);
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export async function adminOverview() {
  const s = sb();
  const [flights, tickets, logs, vouchers, accounts] = await Promise.all([
    s.from("flights").select("*").gte("departure_time", new Date(Date.now() - 6 * 3600 * 1000).toISOString())
      .order("departure_time", { ascending: true }).limit(60),
    s.from("tickets").select("*, flight:flights(*)").order("created_at", { ascending: false }).limit(80),
    s.from("checkin_logs").select("*").order("created_at", { ascending: false }).limit(50),
    s.from("vouchers").select("*").order("created_at", { ascending: false }).limit(50),
    s.from("miles_accounts").select("*").order("lifetime_earned", { ascending: false }).limit(25),
  ]);
  for (const r of [flights, tickets, logs, vouchers, accounts]) if (r.error) throw new Error(r.error.message);
  return {
    flights: ((flights.data ?? []) as Flight[]).map((f) => toView(f)),
    tickets: ((tickets.data ?? []) as TicketRow[]).map(withFlight),
    logs: (logs.data ?? []) as CheckInLog[],
    vouchers: (vouchers.data ?? []) as Voucher[],
    accounts: (accounts.data ?? []) as { roblox_user_id: number; username: string; balance: number; lifetime_earned: number; tier: string }[],
  };
}

export async function adminUpdateFlight(id: string, patch: Partial<Flight>): Promise<Flight> {
  const allowed = [
    "status", "gate", "terminal", "business_gamepass_id", "first_gamepass_id", "business_devproduct_id",
    "first_devproduct_id", "economy_price_robux", "premium_economy_price_robux", "business_price_robux", "first_price_robux",
    "economy_miles_price", "premium_economy_miles_price", "business_miles_price", "first_miles_price",
    "miles_earned_economy", "miles_earned_premium_economy", "miles_earned_business", "miles_earned_first",
  ] as const;
  const clean: Record<string, unknown> = {};
  for (const k of allowed) if (k in patch) clean[k] = (patch as Record<string, unknown>)[k];
  const { data, error } = await sb().from("flights").update(clean).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);
  return data as Flight;
}

export async function adminCreateFlight(input: Partial<Flight>): Promise<Flight> {
  const { data, error } = await sb().from("flights").insert(input).select("*").single();
  if (error) throw new Error(error.message);
  return data as Flight;
}

export async function adminCreateVoucher(v: { code: string; max_cabin: CabinClass; max_uses: number; note?: string }) {
  const { data, error } = await sb()
    .from("vouchers")
    .insert({ code: v.code.trim().toUpperCase(), max_cabin: v.max_cabin, max_uses: v.max_uses, note: v.note ?? null })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as Voucher;
}

/* ------------------------------------------------------------------ */
/* Roblox account links (sign-in)                                      */
/* ------------------------------------------------------------------ */

import type { RobloxLink } from "./types";

export async function upsertRobloxLink(p: {
  roblox_user_id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
  verification_code: string;
}): Promise<RobloxLink> {
  const now = new Date().toISOString();
  const { data, error } = await sb()
    .from("roblox_links")
    .upsert({ ...p, verified: false, verified_at: null, updated_at: now }, { onConflict: "roblox_user_id" })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as RobloxLink;
}

export async function getRobloxLink(robloxUserId: number): Promise<RobloxLink | null> {
  const { data, error } = await sb().from("roblox_links").select("*").eq("roblox_user_id", robloxUserId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data as RobloxLink) ?? null;
}

export async function markRobloxLinkVerified(robloxUserId: number): Promise<RobloxLink | null> {
  const now = new Date().toISOString();
  const { data, error } = await sb()
    .from("roblox_links")
    .update({ verified: true, verified_at: now, updated_at: now })
    .eq("roblox_user_id", robloxUserId)
    .select("*")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as RobloxLink) ?? null;
}

/** Sign-in with Roblox (OAuth): Roblox itself proved who this is, so the link is verified. */
export async function upsertVerifiedRobloxLink(p: {
  roblox_user_id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
}): Promise<RobloxLink> {
  const now = new Date().toISOString();
  const { data, error } = await sb()
    .from("roblox_links")
    .upsert(
      { ...p, verification_code: "OAUTH", verified: true, verified_at: now, updated_at: now },
      { onConflict: "roblox_user_id" }
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as RobloxLink;
}
