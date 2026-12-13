import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/guard";
import { isAllowedZone, resolveTimes } from "@/lib/schedule-import";
import type { ImportRow } from "@/lib/schedule-import";
import { sb } from "@/lib/supabase";
import type { CabinClass } from "@/lib/types";

const CABINS: CabinClass[] = ["first", "business", "premium_economy", "economy"];

/**
 * Staff only. Saves the reviewed flights. Already-existing flights (same number and time) are skipped.
 * Body: { tz, rows: ImportRow[] }
 */
export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);
    const body = (await req.json()) as { tz?: string; rows?: Partial<ImportRow>[] };
    const tz = body.tz || "UTC";
    if (!isAllowedZone(tz)) throw new ApiError("Choose the time zone the schedule is written in.");
    const input = Array.isArray(body.rows) ? body.rows : [];
    if (input.length === 0) throw new ApiError("There are no flights to import.");
    if (input.length > 200) throw new ApiError("Import up to 200 flights at a time.");

    const records: Record<string, unknown>[] = [];
    const problems: string[] = [];
    let skippedPast = 0;

    input.forEach((r, i) => {
      const label = `Row ${i + 1} (${r.flight_number ?? "?"})`;
      const num = String(r.flight_number ?? "").toUpperCase().replace(/\s/g, "");
      const oc = String(r.origin_code ?? "").toUpperCase();
      const dc = String(r.destination_code ?? "").toUpperCase();
      if (!/^RZ\d{2,4}$/.test(num)) return problems.push(`${label}: flight number must look like RZ101`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.date))) return problems.push(`${label}: date is missing`);
      if (!/^\d{2}:\d{2}$/.test(String(r.dep)) || !/^\d{2}:\d{2}$/.test(String(r.arr))) return problems.push(`${label}: times are missing`);
      if (!/^[A-Z]{3}$/.test(oc) || !/^[A-Z]{3}$/.test(dc)) return problems.push(`${label}: airport codes must be 3 letters`);
      if (oc === dc) return problems.push(`${label}: origin and destination are the same`);
      const oName = String(r.origin_name ?? "").trim().slice(0, 60);
      const dName = String(r.destination_name ?? "").trim().slice(0, 60);
      const aircraft = String(r.aircraft ?? "").trim().slice(0, 60);
      if (!oName || !dName || !aircraft) return problems.push(`${label}: origin, destination and aircraft are required`);

      const t = resolveTimes({ date: r.date as string, dep: r.dep as string, arr: r.arr as string }, tz);
      if (Number.isNaN(t.departure.getTime())) return problems.push(`${label}: invalid date or time`);
      if (t.arrival.getTime() <= Date.now()) {
        skippedPast += 1;
        return;
      }
      const seats = Math.min(1000, Math.max(1, Math.round(Number(r.total_seats) || 180)));
      const cabins = (Array.isArray(r.cabins_offered) ? r.cabins_offered : CABINS).filter((c): c is CabinClass => CABINS.includes(c as CabinClass));

      records.push({
        flight_number: num,
        origin_code: oc,
        origin_city: oName,
        destination_code: dc,
        destination_city: dName,
        departure_time: t.departure.toISOString(),
        arrival_time: t.arrival.toISOString(),
        booking_opens_at: t.bookingOpens.toISOString(),
        aircraft,
        total_seats: seats,
        cabins_offered: cabins.length > 0 ? cabins : ["economy"],
        status: "scheduled",
        source: "import",
        economy_price_robux: 0,
        premium_economy_price_robux: 159,
        business_price_robux: 229,
        first_price_robux: 300,
      });
    });

    if (problems.length > 0) throw new ApiError(problems.slice(0, 5).join(" · "));

    let inserted = 0;
    if (records.length > 0) {
      const { data, error } = await sb()
        .from("flights")
        .upsert(records, { onConflict: "flight_number,departure_time", ignoreDuplicates: true })
        .select("id");
      if (error) throw new Error(error.message);
      inserted = (data ?? []).length;
    }
    return ok({ inserted, alreadyThere: records.length - inserted, skippedPast });
  } catch (e) {
    return fail(e);
  }
}
