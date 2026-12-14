import { NextResponse } from "next/server";

const KNOWN: Record<string, [number, string]> = {
  ALREADY_BOOKED: [409, "You already have a booking on this flight. Check My Trips."],
  FLIGHT_CLOSED: [409, "This flight is no longer open for changes."],
  FLIGHT_FULL: [409, "This flight is fully booked."],
  CABIN_FULL: [409, "That cabin is sold out on this flight."],
  SEAT_TAKEN: [409, "That seat was just taken. Please pick another one."],
  BAD_SEAT: [400, "That seat is not in your cabin."],
  BAD_VOUCHER: [400, "That voucher code isn't valid, has expired, or has been fully used."],
  VOUCHER_CABIN: [400, "This voucher doesn't cover that cabin class."],
  INSUFFICIENT_MILES: [402, "You don't have enough R1zz Points for this fare."],
  NOT_FOUND: [404, "Booking not found."],
  FLIGHT_NOT_FOUND: [404, "Flight not found."],
  ALREADY_CHECKED_IN: [409, "You've already checked in, so this booking can't be cancelled."],
  NOT_CHANGEABLE: [409, "This booking can't be changed any more."],
  BAD_CABIN: [400, "Unknown cabin class."],
  BOOKING_NOT_OPEN: [409, "Booking for this flight opens on the day of the flight."],
  CABIN_UNAVAILABLE: [409, "That cabin isn't offered on this flight."],
};

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function ok(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : typeof err === "object" && err && "message" in err ? String((err as { message: unknown }).message) : String(err);
  for (const [key, [status, text]] of Object.entries(KNOWN)) {
    if (message.includes(key)) return NextResponse.json({ error: text, code: key }, { status });
  }
  if (/is not configured|is missing/i.test(message)) {
    console.error("[r1zz] server configuration problem:", message);
    return NextResponse.json({ error: `Server setup problem: ${message}`, code: "CONFIG" }, { status: 503 });
  }
  console.error("[r1zz] unexpected error:", message);
  return NextResponse.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
}
