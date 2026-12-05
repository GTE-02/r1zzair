import crypto from "crypto";
import fs from "fs";
import path from "path";
import { getSupabaseServerClient, isSupabaseConfigured } from "./supabase";
import type {
  CabinClass,
  CheckInLog,
  CheckInResult,
  Flight,
  FlightStatus,
  PaymentMethod,
  RobloxLink,
  Ticket,
  TicketStatus,
  TicketWithFlight,
} from "./types";

interface LocalStoreData {
  roblox_links: RobloxLink[];
  flights: Flight[];
  tickets: Ticket[];
  checkin_logs: CheckInLog[];
}

const LOCAL_DB_PATH = path.join(process.cwd(), ".r1zzair-local-db.json");

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function createSeedFlights(): Flight[] {
  const now = new Date().toISOString();
  const defaultBizPass = Number(
    process.env.NEXT_PUBLIC_DEFAULT_BUSINESS_GAMEPASS_ID || 0
  );
  const defaultFirstPass = Number(
    process.env.NEXT_PUBLIC_DEFAULT_FIRST_GAMEPASS_ID || 0
  );

  return [
    {
      id: "11111111-1111-4111-8111-111111111101",
      flight_number: "RZ101",
      origin_code: "RZX",
      origin_city: "Rizzonia International",
      destination_code: "BLX",
      destination_city: "Bloxburg Skyport",
      departure_time: hoursFromNow(2),
      arrival_time: hoursFromNow(4.5),
      aircraft: "Airbus A350-900",
      gate: "G04",
      terminal: "Terminal 1",
      economy_price_robux: 0,
      business_price_robux: 250,
      first_price_robux: 650,
      business_gamepass_id: defaultBizPass > 0 ? defaultBizPass : null,
      first_gamepass_id: defaultFirstPass > 0 ? defaultFirstPass : null,
      business_devproduct_id: null,
      first_devproduct_id: null,
      status: "boarding",
      total_seats: 180,
      created_at: now,
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      flight_number: "RZ204",
      origin_code: "RZX",
      origin_city: "Rizzonia International",
      destination_code: "KRM",
      destination_city: "Korblox Metro Hub",
      departure_time: hoursFromNow(5),
      arrival_time: hoursFromNow(8.25),
      aircraft: "Boeing 787-9 Dreamliner",
      gate: "B12",
      terminal: "Terminal 2",
      economy_price_robux: 0,
      business_price_robux: 300,
      first_price_robux: 750,
      business_gamepass_id: defaultBizPass > 0 ? defaultBizPass : null,
      first_gamepass_id: defaultFirstPass > 0 ? defaultFirstPass : null,
      business_devproduct_id: null,
      first_devproduct_id: null,
      status: "scheduled",
      total_seats: 160,
      created_at: now,
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      flight_number: "RZ309",
      origin_code: "BLX",
      origin_city: "Bloxburg Skyport",
      destination_code: "DMN",
      destination_city: "Dominus Bay Resort",
      departure_time: hoursFromNow(24),
      arrival_time: hoursFromNow(27),
      aircraft: "Airbus A321neo",
      gate: "A02",
      terminal: "Terminal 1",
      economy_price_robux: 0,
      business_price_robux: 200,
      first_price_robux: 500,
      business_gamepass_id: defaultBizPass > 0 ? defaultBizPass : null,
      first_gamepass_id: defaultFirstPass > 0 ? defaultFirstPass : null,
      business_devproduct_id: null,
      first_devproduct_id: null,
      status: "scheduled",
      total_seats: 140,
      created_at: now,
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      flight_number: "RZ777",
      origin_code: "RZX",
      origin_city: "Rizzonia International",
      destination_code: "VKL",
      destination_city: "Valkyrie Isles",
      departure_time: hoursFromNow(48),
      arrival_time: hoursFromNow(54),
      aircraft: "Boeing 777-300ER",
      gate: "F01",
      terminal: "VIP Concourse",
      economy_price_robux: 0,
      business_price_robux: 400,
      first_price_robux: 950,
      business_gamepass_id: defaultBizPass > 0 ? defaultBizPass : null,
      first_gamepass_id: defaultFirstPass > 0 ? defaultFirstPass : null,
      business_devproduct_id: null,
      first_devproduct_id: null,
      status: "scheduled",
      total_seats: 220,
      created_at: now,
    },
  ];
}

function readLocalStore(): LocalStoreData {
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
      const parsed = JSON.parse(raw) as LocalStoreData;
      if (parsed && Array.isArray(parsed.flights)) {
        return parsed;
      }
    }
  } catch {
    // Re-seed if corrupted
  }
  const initial: LocalStoreData = {
    roblox_links: [],
    flights: createSeedFlights(),
    tickets: [],
    checkin_logs: [],
  };
  writeLocalStore(initial);
  return initial;
}

function writeLocalStore(data: LocalStoreData): void {
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), "utf8");
}

export function generateBookingRef(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  const bytes = crypto.randomBytes(5);
  for (let i = 0; i < 5; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `R1Z-${suffix}`;
}

export function generateSeatNumber(
  cabinClass: CabinClass,
  existingSeats: string[]
): string {
  const rowRange =
    cabinClass === "first"
      ? [1, 4]
      : cabinClass === "business"
        ? [5, 12]
        : [14, 36];
  const letters =
    cabinClass === "first"
      ? ["A", "K"]
      : cabinClass === "business"
        ? ["A", "C", "D", "F"]
        : ["A", "B", "C", "D", "E", "F"];

  const taken = new Set(existingSeats);
  for (let row = rowRange[0]; row <= rowRange[1]; row++) {
    for (const letter of letters) {
      const seat = `${row}${letter}`;
      if (!taken.has(seat)) return seat;
    }
  }
  return `${rowRange[1]}A`;
}

export function getCabinPriceRobux(
  flight: Flight,
  cabinClass: CabinClass
): number {
  if (cabinClass === "first") return flight.first_price_robux;
  if (cabinClass === "business") return flight.business_price_robux;
  return flight.economy_price_robux;
}

export function getCabinGamePassId(
  flight: Flight,
  cabinClass: CabinClass
): number | null {
  if (cabinClass === "first") {
    return (
      flight.first_gamepass_id ||
      (Number(process.env.NEXT_PUBLIC_DEFAULT_FIRST_GAMEPASS_ID || 0) || null)
    );
  }
  if (cabinClass === "business") {
    return (
      flight.business_gamepass_id ||
      (Number(process.env.NEXT_PUBLIC_DEFAULT_BUSINESS_GAMEPASS_ID || 0) ||
        null)
    );
  }
  return null;
}

export async function listFlights(): Promise<Flight[]> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("flights")
      .select("*")
      .order("departure_time", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Flight[];
  }
  const store = readLocalStore();
  return [...store.flights].sort((a, b) =>
    a.departure_time.localeCompare(b.departure_time)
  );
}

export async function getFlightById(flightId: string): Promise<Flight | null> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("flights")
      .select("*")
      .eq("id", flightId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Flight) ?? null;
  }
  const store = readLocalStore();
  return store.flights.find((f) => f.id === flightId) ?? null;
}

export async function createFlight(
  input: Omit<Flight, "id" | "created_at">
): Promise<Flight> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("flights")
      .insert(input)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Flight;
  }
  const store = readLocalStore();
  const created: Flight = {
    ...input,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  store.flights.push(created);
  writeLocalStore(store);
  return created;
}

export async function updateFlightStatus(
  flightId: string,
  status: FlightStatus
): Promise<Flight | null> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("flights")
      .update({ status })
      .eq("id", flightId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as Flight) ?? null;
  }
  const store = readLocalStore();
  const flight = store.flights.find((f) => f.id === flightId);
  if (!flight) return null;
  flight.status = status;
  writeLocalStore(store);
  return flight;
}

export async function upsertRobloxLink(params: {
  roblox_user_id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
  verification_code: string;
  verified?: boolean;
}): Promise<RobloxLink> {
  const now = new Date().toISOString();
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("roblox_links")
      .upsert(
        {
          roblox_user_id: params.roblox_user_id,
          username: params.username,
          display_name: params.display_name,
          avatar_url: params.avatar_url,
          verification_code: params.verification_code,
          verified: params.verified ?? false,
          verified_at: params.verified ? now : null,
          updated_at: now,
        },
        { onConflict: "roblox_user_id" }
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as RobloxLink;
  }

  const store = readLocalStore();
  const existing = store.roblox_links.find(
    (l) => l.roblox_user_id === params.roblox_user_id
  );
  if (existing) {
    existing.username = params.username;
    existing.display_name = params.display_name;
    existing.avatar_url = params.avatar_url;
    existing.verification_code = params.verification_code;
    existing.verified = params.verified ?? existing.verified;
    existing.verified_at = params.verified ? now : existing.verified_at;
    existing.updated_at = now;
    writeLocalStore(store);
    return existing;
  }

  const created: RobloxLink = {
    id: crypto.randomUUID(),
    roblox_user_id: params.roblox_user_id,
    username: params.username,
    display_name: params.display_name,
    avatar_url: params.avatar_url,
    verification_code: params.verification_code,
    verified: params.verified ?? false,
    verified_at: params.verified ? now : null,
    created_at: now,
    updated_at: now,
  };
  store.roblox_links.push(created);
  writeLocalStore(store);
  return created;
}

export async function getRobloxLinkByUserId(
  robloxUserId: number
): Promise<RobloxLink | null> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("roblox_links")
      .select("*")
      .eq("roblox_user_id", robloxUserId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as RobloxLink) ?? null;
  }
  const store = readLocalStore();
  return (
    store.roblox_links.find((l) => l.roblox_user_id === robloxUserId) ?? null
  );
}

export async function markRobloxLinkVerified(
  robloxUserId: number
): Promise<RobloxLink | null> {
  const now = new Date().toISOString();
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("roblox_links")
      .update({ verified: true, verified_at: now, updated_at: now })
      .eq("roblox_user_id", robloxUserId)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as RobloxLink) ?? null;
  }
  const store = readLocalStore();
  const link = store.roblox_links.find(
    (l) => l.roblox_user_id === robloxUserId
  );
  if (!link) return null;
  link.verified = true;
  link.verified_at = now;
  link.updated_at = now;
  writeLocalStore(store);
  return link;
}

export async function createTicket(params: {
  flight: Flight;
  roblox_user_id: number;
  roblox_username: string;
  cabin_class: CabinClass;
}): Promise<TicketWithFlight> {
  const price = getCabinPriceRobux(params.flight, params.cabin_class);
  const isPaidCabin = price > 0;
  const status: TicketStatus = isPaidCabin ? "pending_payment" : "confirmed";
  const payment_method: PaymentMethod = isPaidCabin ? "gamepass" : "free";
  const booking_ref = generateBookingRef();

  const sb = getSupabaseServerClient();
  if (sb) {
    const { data: existingRows } = await sb
      .from("tickets")
      .select("seat_number")
      .eq("flight_id", params.flight.id)
      .neq("status", "cancelled");

    const seat_number = generateSeatNumber(
      params.cabin_class,
      (existingRows ?? []).map((r) => r.seat_number as string)
    );

    const { data, error } = await sb
      .from("tickets")
      .insert({
        booking_ref,
        flight_id: params.flight.id,
        roblox_user_id: params.roblox_user_id,
        roblox_username: params.roblox_username,
        cabin_class: params.cabin_class,
        seat_number,
        status,
        robux_paid: isPaidCabin ? 0 : 0,
        payment_method,
        checked_in: false,
        passport_verified: false,
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return { ...(data as Ticket), flight: params.flight };
  }

  const store = readLocalStore();
  const takenSeats = store.tickets
    .filter((t) => t.flight_id === params.flight.id && t.status !== "cancelled")
    .map((t) => t.seat_number);

  const created: Ticket = {
    id: crypto.randomUUID(),
    booking_ref,
    flight_id: params.flight.id,
    roblox_user_id: params.roblox_user_id,
    roblox_username: params.roblox_username,
    cabin_class: params.cabin_class,
    seat_number: generateSeatNumber(params.cabin_class, takenSeats),
    status,
    robux_paid: 0,
    payment_method,
    payment_reference: null,
    checked_in: false,
    passport_verified: false,
    checked_in_at: null,
    created_at: new Date().toISOString(),
  };
  store.tickets.push(created);
  writeLocalStore(store);
  return { ...created, flight: params.flight };
}

export async function getTicketByBookingRef(
  bookingRef: string
): Promise<TicketWithFlight | null> {
  const cleanRef = bookingRef.trim().toUpperCase();
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("tickets")
      .select("*, flight:flights(*)")
      .eq("booking_ref", cleanRef)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const row = data as Ticket & { flight: Flight };
    return row;
  }

  const store = readLocalStore();
  const ticket = store.tickets.find((t) => t.booking_ref === cleanRef);
  if (!ticket) return null;
  const flight = store.flights.find((f) => f.id === ticket.flight_id);
  if (!flight) return null;
  return { ...ticket, flight };
}

export async function listTicketsByRobloxUser(
  robloxUserId: number
): Promise<TicketWithFlight[]> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("tickets")
      .select("*, flight:flights(*)")
      .eq("roblox_user_id", robloxUserId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as TicketWithFlight[];
  }

  const store = readLocalStore();
  return store.tickets
    .filter((t) => t.roblox_user_id === robloxUserId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((t) => {
      const flight = store.flights.find((f) => f.id === t.flight_id);
      return flight ? { ...t, flight } : null;
    })
    .filter((x): x is TicketWithFlight => x !== null);
}

export async function listAllTickets(): Promise<TicketWithFlight[]> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("tickets")
      .select("*, flight:flights(*)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []) as TicketWithFlight[];
  }

  const store = readLocalStore();
  return [...store.tickets]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((t) => {
      const flight = store.flights.find((f) => f.id === t.flight_id);
      return flight ? { ...t, flight } : null;
    })
    .filter((x): x is TicketWithFlight => x !== null);
}

export async function confirmTicketPayment(params: {
  bookingRef: string;
  robuxPaid: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
}): Promise<TicketWithFlight | null> {
  const cleanRef = params.bookingRef.trim().toUpperCase();
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("tickets")
      .update({
        status: "confirmed",
        robux_paid: params.robuxPaid,
        payment_method: params.paymentMethod,
        payment_reference: params.paymentReference,
      })
      .eq("booking_ref", cleanRef)
      .select("*, flight:flights(*)")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as TicketWithFlight) ?? null;
  }

  const store = readLocalStore();
  const ticket = store.tickets.find((t) => t.booking_ref === cleanRef);
  if (!ticket) return null;
  ticket.status = "confirmed";
  ticket.robux_paid = params.robuxPaid;
  ticket.payment_method = params.paymentMethod;
  ticket.payment_reference = params.paymentReference;
  writeLocalStore(store);

  const flight = store.flights.find((f) => f.id === ticket.flight_id);
  if (!flight) return null;
  return { ...ticket, flight };
}

export async function recordCheckInLog(params: {
  ticket_id: string | null;
  booking_ref: string | null;
  roblox_user_id: number;
  roblox_username: string | null;
  agent_name: string;
  result: CheckInResult;
  notes: string;
}): Promise<CheckInLog> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("checkin_logs")
      .insert(params)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as CheckInLog;
  }

  const store = readLocalStore();
  const log: CheckInLog = {
    id: crypto.randomUUID(),
    ...params,
    created_at: new Date().toISOString(),
  };
  store.checkin_logs.unshift(log);
  store.checkin_logs = store.checkin_logs.slice(0, 100);
  writeLocalStore(store);
  return log;
}

export async function listCheckInLogs(): Promise<CheckInLog[]> {
  const sb = getSupabaseServerClient();
  if (sb) {
    const { data, error } = await sb
      .from("checkin_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return (data ?? []) as CheckInLog[];
  }
  const store = readLocalStore();
  return store.checkin_logs.slice(0, 50);
}

export async function performRobloxCheckIn(params: {
  robloxUserId: number;
  username?: string;
  flightNumber?: string;
  agentName?: string;
}): Promise<{
  ok: boolean;
  code:
    | "CHECKED_IN"
    | "REISSUED"
    | "NO_TICKET"
    | "PAYMENT_REQUIRED"
    | "CANCELLED";
  message: string;
  ticket?: TicketWithFlight;
}> {
  const agentName = params.agentName || "Gate Ticket Person";
  const allUserTickets = await listTicketsByRobloxUser(params.robloxUserId);

  const matching = params.flightNumber
    ? allUserTickets.filter(
        (t) =>
          t.flight.flight_number.toUpperCase() ===
          params.flightNumber!.trim().toUpperCase()
      )
    : allUserTickets;

  const active = matching.find((t) => t.status !== "cancelled");

  if (!active) {
    await recordCheckInLog({
      ticket_id: null,
      booking_ref: null,
      roblox_user_id: params.robloxUserId,
      roblox_username: params.username ?? null,
      agent_name: agentName,
      result: "denied_no_ticket",
      notes: params.flightNumber
        ? `No booking found for flight ${params.flightNumber}`
        : "No R1zzair booking found for Roblox user",
    });
    return {
      ok: false,
      code: "NO_TICKET",
      message:
        "No R1zzair reservation found for your Roblox account. Book a ticket on the R1zzair website first!",
    };
  }

  if (active.status === "pending_payment") {
    await recordCheckInLog({
      ticket_id: active.id,
      booking_ref: active.booking_ref,
      roblox_user_id: params.robloxUserId,
      roblox_username: active.roblox_username,
      agent_name: agentName,
      result: "denied_unpaid",
      notes: `${active.cabin_class.toUpperCase()} ticket awaiting Robux confirmation`,
    });
    return {
      ok: false,
      code: "PAYMENT_REQUIRED",
      message: `Booking ${active.booking_ref} (${active.cabin_class.toUpperCase()}) requires Robux payment confirmation on the R1zzair website.`,
      ticket: active,
    };
  }

  const wasAlreadyCheckedIn = active.checked_in;
  const now = new Date().toISOString();

  const sb = getSupabaseServerClient();
  let updatedTicket: TicketWithFlight = {
    ...active,
    status: "checked_in",
    checked_in: true,
    passport_verified: true,
    checked_in_at: active.checked_in_at || now,
  };

  if (sb) {
    const { data, error } = await sb
      .from("tickets")
      .update({
        status: "checked_in",
        checked_in: true,
        passport_verified: true,
        checked_in_at: active.checked_in_at || now,
      })
      .eq("id", active.id)
      .select("*, flight:flights(*)")
      .single();
    if (error) throw new Error(error.message);
    updatedTicket = data as TicketWithFlight;
  } else {
    const store = readLocalStore();
    const t = store.tickets.find((item) => item.id === active.id);
    if (t) {
      t.status = "checked_in";
      t.checked_in = true;
      t.passport_verified = true;
      t.checked_in_at = t.checked_in_at || now;
      writeLocalStore(store);
    }
  }

  await recordCheckInLog({
    ticket_id: updatedTicket.id,
    booking_ref: updatedTicket.booking_ref,
    roblox_user_id: params.robloxUserId,
    roblox_username: updatedTicket.roblox_username,
    agent_name: agentName,
    result: wasAlreadyCheckedIn ? "already_checked_in" : "granted",
    notes: wasAlreadyCheckedIn
      ? `Re-issued boarding pass (${updatedTicket.cabin_class.toUpperCase()}) for ${updatedTicket.flight.flight_number}`
      : `Passport verified & ${updatedTicket.cabin_class.toUpperCase()} ticket granted for ${updatedTicket.flight.flight_number}`,
  });

  return {
    ok: true,
    code: wasAlreadyCheckedIn ? "REISSUED" : "CHECKED_IN",
    message: wasAlreadyCheckedIn
      ? `Welcome back ${updatedTicket.roblox_username}! Your ${updatedTicket.cabin_class.toUpperCase()} ticket (${updatedTicket.booking_ref}) has been placed in your inventory.`
      : `Passport verified! Welcome aboard ${updatedTicket.flight.flight_number}. Your ${updatedTicket.cabin_class.toUpperCase()} ticket is now in your inventory.`,
    ticket: updatedTicket,
  };
}

export function getStorageMode(): "supabase" | "local_preview" {
  return isSupabaseConfigured() ? "supabase" : "local_preview";
}
