import { NextRequest } from "next/server";
import { ApiError, fail, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/guard";
import { extractPdfText } from "@/lib/pdf";
import { isAllowedZone, parseSchedule, resolveTimes } from "@/lib/schedule-import";
import { sb } from "@/lib/supabase";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Staff only. Reads a schedule PDF (or pasted text) and returns the flights it found for review.
 * Nothing is saved here. Only date, flight number, route, times and aircraft are read.
 * multipart: file (PDF), text (optional), tz  |  json: { text, tz }
 */
export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);
    let text = "";
    let tz = "UTC";

    if ((req.headers.get("content-type") || "").includes("multipart/form-data")) {
      const form = await req.formData();
      tz = String(form.get("tz") || "UTC");
      const file = form.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_BYTES) throw new ApiError("That PDF is too large (5 MB maximum).", 413);
        text = await extractPdfText(new Uint8Array(await file.arrayBuffer()));
      }
      const pasted = form.get("text");
      if (!text && typeof pasted === "string") text = pasted;
    } else {
      const body = (await req.json()) as { text?: string; tz?: string };
      tz = body.tz || "UTC";
      text = body.text || "";
    }

    if (!isAllowedZone(tz)) throw new ApiError("Choose the time zone the schedule is written in.");
    if (!text.trim()) throw new ApiError("Choose a PDF file, or paste the schedule text.");

    const { rows, warnings } = parseSchedule(text, { defaultYear: new Date().getUTCFullYear() });

    // flag flights that are already in the database
    const numbers = [...new Set(rows.map((r) => r.flight_number))];
    if (numbers.length > 0) {
      const { data, error } = await sb().from("flights").select("flight_number, departure_time").in("flight_number", numbers);
      if (error) throw new Error(error.message);
      const have = new Set((data ?? []).map((f) => `${f.flight_number}|${new Date(f.departure_time as string).toISOString()}`));
      for (const r of rows) {
        if (r.date && r.dep) {
          r.exists = have.has(`${r.flight_number}|${resolveTimes(r, tz).departure.toISOString()}`);
        }
      }
    }
    return ok({ rows, warnings, tz, textLength: text.length });
  } catch (e) {
    return fail(e);
  }
}
