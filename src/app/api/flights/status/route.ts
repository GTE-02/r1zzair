import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { flightStatusLookup } from "@/lib/repo";

export async function GET(req: NextRequest) {
  try {
    const number = (req.nextUrl.searchParams.get("number") || "").trim().toUpperCase();
    const date = req.nextUrl.searchParams.get("date") || undefined;
    if (!/^[A-Z]{2}\d{2,4}$/.test(number)) throw new ApiError("Enter a flight number like RZ101.");
    return ok({ flights: await flightStatusLookup(number, date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined) });
  } catch (e) {
    return fail(e);
  }
}
