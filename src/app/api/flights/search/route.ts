import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { isoDate } from "@/lib/format";
import { searchFlights } from "@/lib/repo";

export async function GET(req: NextRequest) {
  try {
    const p = req.nextUrl.searchParams;
    const from = (p.get("from") || "").toUpperCase();
    const to = (p.get("to") || "").toUpperCase();
    let date = p.get("date") || isoDate(new Date());
    if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) throw new ApiError("Choose where you're flying from and to.");
    if (from === to) throw new ApiError("Departure and arrival airports must be different.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = isoDate(new Date());
    return ok(await searchFlights({ from, to, date }));
  } catch (e) {
    return fail(e);
  }
}
