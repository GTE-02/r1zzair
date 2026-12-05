import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import { createFlight, listFlights } from "@/lib/db";

export async function GET() {
  try {
    const flights = await listFlights();
    return NextResponse.json({ flights });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load flights.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      flight_number?: string;
      origin_code?: string;
      origin_city?: string;
      destination_code?: string;
      destination_city?: string;
      departure_time?: string;
      arrival_time?: string;
      aircraft?: string;
      gate?: string;
      terminal?: string;
      economy_price_robux?: number;
      business_price_robux?: number;
      first_price_robux?: number;
      business_gamepass_id?: number | null;
      first_gamepass_id?: number | null;
      total_seats?: number;
    };

    if (
      !body.flight_number ||
      !body.origin_code ||
      !body.origin_city ||
      !body.destination_code ||
      !body.destination_city ||
      !body.departure_time ||
      !body.arrival_time
    ) {
      return NextResponse.json(
        { error: "Missing required flight fields." },
        { status: 400 }
      );
    }

    const flight = await createFlight({
      flight_number: body.flight_number.trim().toUpperCase(),
      origin_code: body.origin_code.trim().toUpperCase(),
      origin_city: body.origin_city.trim(),
      destination_code: body.destination_code.trim().toUpperCase(),
      destination_city: body.destination_city.trim(),
      departure_time: new Date(body.departure_time).toISOString(),
      arrival_time: new Date(body.arrival_time).toISOString(),
      aircraft: body.aircraft?.trim() || "Airbus A350-900",
      gate: body.gate?.trim().toUpperCase() || "A1",
      terminal: body.terminal?.trim() || "Terminal 1",
      economy_price_robux: Number(body.economy_price_robux ?? 0),
      business_price_robux: Number(body.business_price_robux ?? 250),
      first_price_robux: Number(body.first_price_robux ?? 600),
      business_gamepass_id: body.business_gamepass_id
        ? Number(body.business_gamepass_id)
        : null,
      first_gamepass_id: body.first_gamepass_id
        ? Number(body.first_gamepass_id)
        : null,
      business_devproduct_id: null,
      first_devproduct_id: null,
      status: "scheduled",
      total_seats: Number(body.total_seats ?? 160),
    });

    return NextResponse.json({ flight }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create flight.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
