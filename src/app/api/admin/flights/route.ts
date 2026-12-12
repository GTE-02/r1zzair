import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/guard";
import { adminCreateFlight } from "@/lib/repo";

export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);
    const b = (await req.json()) as Record<string, string | number>;
    const need = ["flight_number", "origin_code", "origin_city", "destination_code", "destination_city", "departure_time", "arrival_time"];
    for (const k of need) if (!b[k]) throw new ApiError(`${k} is required.`);
    const dep = new Date(String(b.departure_time));
    const arr = new Date(String(b.arrival_time));
    if (Number.isNaN(dep.getTime()) || Number.isNaN(arr.getTime()) || arr <= dep) {
      throw new ApiError("Departure and arrival must be valid times, arrival after departure.");
    }
    const flight = await adminCreateFlight({
      flight_number: String(b.flight_number).toUpperCase(),
      origin_code: String(b.origin_code).toUpperCase(),
      origin_city: String(b.origin_city),
      destination_code: String(b.destination_code).toUpperCase(),
      destination_city: String(b.destination_city),
      departure_time: dep.toISOString(),
      arrival_time: arr.toISOString(),
      aircraft: String(b.aircraft || "Airbus A350-900"),
      gate: String(b.gate || "A1"),
      terminal: String(b.terminal || "Terminal 1"),
      economy_price_robux: Number(b.economy_price_robux ?? 0),
      business_price_robux: Number(b.business_price_robux ?? 250),
      first_price_robux: Number(b.first_price_robux ?? 650),
      total_seats: Number(b.total_seats ?? 180),
    });
    return ok({ flight }, 201);
  } catch (e) {
    return fail(e);
  }
}
