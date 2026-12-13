/**
 * Reads a flight schedule (text pulled out of a PDF) into flights.
 * It keeps ONLY: date, flight number, route, departure/arrival time and aircraft.
 * Crew numbers, hosts and "conducting person" names are never read or stored.
 *
 * Pure functions (no server-only imports) so the staff page can use the zone list too.
 */
import type { CabinClass } from "./types";

export interface ImportRow {
  key: string;
  flight_number: string;
  date: string; // YYYY-MM-DD, in the schedule's own time zone
  dep: string; // HH:MM, 24h, schedule time zone
  arr: string; // HH:MM, 24h, schedule time zone
  origin_name: string;
  origin_code: string;
  destination_name: string;
  destination_code: string;
  aircraft: string;
  total_seats: number;
  cabins_offered: CabinClass[];
  issues: string[];
  exists?: boolean;
}

export const SCHEDULE_ZONES: { id: string; label: string }[] = [
  { id: "UTC", label: "UTC (GMT)" },
  { id: "Europe/London", label: "London (GMT/BST)" },
  { id: "Europe/Paris", label: "Central Europe (Paris, Madrid, Amsterdam)" },
  { id: "Asia/Dubai", label: "Dubai (GST, UTC+4)" },
  { id: "America/New_York", label: "US Eastern (New York)" },
  { id: "America/Chicago", label: "US Central (Chicago)" },
  { id: "America/Denver", label: "US Mountain (Denver)" },
  { id: "America/Phoenix", label: "US Arizona (Phoenix)" },
  { id: "America/Los_Angeles", label: "US Pacific (Los Angeles)" },
  { id: "Australia/Sydney", label: "Sydney" },
];

export function isAllowedZone(tz: string): boolean {
  return SCHEDULE_ZONES.some((z) => z.id === tz);
}

/* ------------------------------ airports ------------------------------ */

interface AirportInfo { code: string; city: string; aliases: string[] }

const AIRPORTS: AirportInfo[] = [
  { code: "LAX", city: "Los Angeles", aliases: ["los angeles", "lax", "la"] },
  { code: "PHX", city: "Phoenix", aliases: ["phoenix", "phx"] },
  { code: "SIN", city: "Singapore", aliases: ["singapore", "sin", "changi"] },
  { code: "LED", city: "Petersburg", aliases: ["petersburg", "st petersburg", "saint petersburg", "led"] },
  { code: "AJA", city: "Ajaccio", aliases: ["ajaccio", "aja"] },
  { code: "DUB", city: "Dublin", aliases: ["dublin", "dub"] },
  { code: "AMS", city: "Amsterdam", aliases: ["amsterdam", "ams", "schiphol"] },
  { code: "GDN", city: "Gdansk", aliases: ["gdansk", "gdańsk", "gdn"] },
  { code: "LHR", city: "London Heathrow", aliases: ["heathrow", "london heathrow", "london", "lhr"] },
  { code: "CPT", city: "Cape Town", aliases: ["cape town", "capetown", "cpt"] },
  { code: "LEU", city: "Andorra", aliases: ["andorra", "andorra la seu", "la seu d urgell", "leu"] },
  { code: "IBZ", city: "Ibiza", aliases: ["ibiza", "ibz"] },
  { code: "ORD", city: "Chicago", aliases: ["chicago", "chicago ohare", "ohare", "ord"] },
  { code: "COK", city: "Cochin", aliases: ["cochin", "kochi", "cok"] },
  { code: "LGW", city: "London Gatwick", aliases: ["gatwick", "london gatwick", "lgw"] },
  { code: "JFK", city: "New York", aliases: ["new york", "new york jfk", "jfk"] },
  { code: "MIA", city: "Miami", aliases: ["miami", "mia"] },
  { code: "DFW", city: "Dallas", aliases: ["dallas", "dallas fort worth", "dfw"] },
  { code: "ATL", city: "Atlanta", aliases: ["atlanta", "atl"] },
  { code: "SFO", city: "San Francisco", aliases: ["san francisco", "sfo"] },
  { code: "LAS", city: "Las Vegas", aliases: ["las vegas", "las"] },
  { code: "SEA", city: "Seattle", aliases: ["seattle", "sea"] },
  { code: "DEN", city: "Denver", aliases: ["denver", "den"] },
  { code: "BOS", city: "Boston", aliases: ["boston", "bos"] },
  { code: "MCO", city: "Orlando", aliases: ["orlando", "mco"] },
  { code: "YYZ", city: "Toronto", aliases: ["toronto", "yyz"] },
  { code: "CDG", city: "Paris", aliases: ["paris", "paris cdg", "charles de gaulle", "cdg"] },
  { code: "FRA", city: "Frankfurt", aliases: ["frankfurt", "fra"] },
  { code: "MAD", city: "Madrid", aliases: ["madrid", "mad"] },
  { code: "BCN", city: "Barcelona", aliases: ["barcelona", "bcn"] },
  { code: "FCO", city: "Rome", aliases: ["rome", "fco"] },
  { code: "MUC", city: "Munich", aliases: ["munich", "muc"] },
  { code: "ZRH", city: "Zurich", aliases: ["zurich", "zrh"] },
  { code: "VIE", city: "Vienna", aliases: ["vienna", "vie"] },
  { code: "IST", city: "Istanbul", aliases: ["istanbul", "ist"] },
  { code: "DXB", city: "Dubai", aliases: ["dubai", "dxb"] },
  { code: "DOH", city: "Doha", aliases: ["doha", "doh"] },
  { code: "BOM", city: "Mumbai", aliases: ["mumbai", "bombay", "bom"] },
  { code: "DEL", city: "Delhi", aliases: ["delhi", "new delhi", "del"] },
  { code: "BKK", city: "Bangkok", aliases: ["bangkok", "bkk"] },
  { code: "HND", city: "Tokyo", aliases: ["tokyo", "tokyo haneda", "hnd"] },
  { code: "HKG", city: "Hong Kong", aliases: ["hong kong", "hkg"] },
  { code: "SYD", city: "Sydney", aliases: ["sydney", "syd"] },
  { code: "JNB", city: "Johannesburg", aliases: ["johannesburg", "jnb"] },
  { code: "WAW", city: "Warsaw", aliases: ["warsaw", "waw"] },
  { code: "MAN", city: "Manchester", aliases: ["manchester", "man"] },
  { code: "EDI", city: "Edinburgh", aliases: ["edinburgh", "edi"] },
  { code: "LIS", city: "Lisbon", aliases: ["lisbon", "lis"] },
  { code: "ATH", city: "Athens", aliases: ["athens", "ath"] },
];

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function lookupAirport(raw: string): { code: string; city: string; known: boolean } {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  const norm = cleaned
    .toLowerCase()
    .replace(/[.,'’()]/g, "")
    .replace(/\b(international|intl|airport)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const hit = AIRPORTS.find((a) => a.aliases.includes(norm)) ?? AIRPORTS.find((a) => a.aliases.some((al) => al.length > 3 && norm.includes(al)));
  if (hit) return { code: hit.code, city: hit.city, known: true };
  const guess = norm.replace(/[^a-z]/g, "").slice(0, 3).toUpperCase();
  return { code: guess, city: titleCase(cleaned), known: false };
}

/* ------------------------------ aircraft ------------------------------ */

const AIRCRAFT_RE =
  /(?:airbus\s*)?a3[2-8]\d(?:\s*-?\s*\d{3})?(?:\s*-?\s*neo)?|(?:boeing\s*)?b?7[3-8]7(?:\s*-?\s*\d{3})?(?:\s*-?\s*(?:er|max))?|(?:bombardier\s*)?(?:dash\s*-?\s*8(?:\s*-?\s*q?400)?|q\s*-?\s*400)|embraer\s*e?\d{3}|atr\s*-?\s*\d{2}/i;

export function normalizeAircraft(raw: string): string {
  const s = raw.replace(/\s+/g, " ").trim();
  const neo = /neo/i.test(s) ? "neo" : "";
  if (/q\s*-?\s*400|dash\s*-?\s*8/i.test(s)) return "Bombardier Dash 8-Q400";
  let m = s.match(/a3(8\d)/i);
  if (m) return `Airbus A3${m[1]}`;
  m = s.match(/a350\s*-?\s*(\d{3})?/i);
  if (m) return `Airbus A350-${m[1] ?? "900"}`;
  m = s.match(/a330\s*-?\s*(\d{3})?/i);
  if (m) return `Airbus A330-${m[1] ?? "900"}${neo || (m[1] === "900" ? "neo" : "")}`;
  m = s.match(/a(3[12]\d)\s*-?\s*(\d{3})?/i);
  if (m) return `Airbus A${m[1]}${neo}`;
  m = s.match(/7([3-8])7\s*-?\s*(\d{3})?/i);
  if (m) return `Boeing 7${m[1]}7${m[2] ? "-" + m[2] : ""}`;
  return s ? titleCase(s) : "";
}

export function aircraftProfile(name: string): { total_seats: number; cabins: CabinClass[] } {
  const all: CabinClass[] = ["first", "business", "premium_economy", "economy"];
  if (/q400/i.test(name)) return { total_seats: 78, cabins: ["economy"] };
  if (/a380/i.test(name)) return { total_seats: 500, cabins: all };
  if (/a350/i.test(name)) return { total_seats: 300, cabins: all };
  if (/a330/i.test(name)) return { total_seats: 260, cabins: all };
  if (/a321/i.test(name)) return { total_seats: 200, cabins: all };
  if (/a320/i.test(name)) return { total_seats: 180, cabins: all };
  if (/737-800/i.test(name)) return { total_seats: 175, cabins: all };
  if (/737/i.test(name)) return { total_seats: 160, cabins: all };
  return { total_seats: 180, cabins: all };
}

/* ------------------------------ parsing ------------------------------ */

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const DATE_RE = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})\s*(?:st|nd|rd|th)?\b(?:\s*,?\s*(20\d{2}))?/gi;
const FLIGHT_RE = /\bRZ\s*(\d{2,4})\s*\(\s*([^()]*?)\s*(?:->|→|—>|–>|-->|>)\s*([^()]*?)\s*\)/gi;
const TIME_RE = /(\d{1,2})\s*:\s*(\d{2})\s*(AM|PM)\s*(?:->|→|—>|–>|-->|-|–|—|to)\s*(\d{1,2})\s*:\s*(\d{2})\s*(AM|PM)/i;

function to24(h: string, m: string, ap: string): string {
  let hh = Number(h) % 12;
  if (/pm/i.test(ap)) hh += 12;
  return `${String(hh).padStart(2, "0")}:${m}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function parseSchedule(
  text: string,
  opts: { defaultYear: number }
): { rows: ImportRow[]; warnings: string[] } {
  const src = text.replace(/[\u00a0\u2007\u202f]/g, " ").replace(/\r/g, "");
  const warnings: string[] = [];

  // 1. every date heading, with its year worked out in order
  const dates: { idx: number; ymd: string }[] = [];
  let curYear = opts.defaultYear;
  let lastMonth = -1;
  for (const m of src.matchAll(DATE_RE)) {
    const month = MONTHS.indexOf(m[1].toLowerCase());
    const day = Number(m[2]);
    if (m[3]) {
      curYear = Number(m[3]);
    } else if (lastMonth >= 0 && month < lastMonth) {
      curYear += 1; // January after December => next year
    }
    lastMonth = month;
    dates.push({ idx: m.index ?? 0, ymd: `${curYear}-${pad(month + 1)}-${pad(day)}` });
  }

  // 2. every flight, with the text that follows it up to the next flight / date
  const flights = [...src.matchAll(FLIGHT_RE)];
  const rows: ImportRow[] = [];
  flights.forEach((f, i) => {
    const start = f.index ?? 0;
    const end = start + f[0].length;
    const nextFlight = flights[i + 1]?.index ?? src.length;
    const nextDate = dates.find((d) => d.idx > end)?.idx ?? src.length;
    const seg = src.slice(end, Math.min(nextFlight, nextDate));

    const issues: string[] = [];
    const dateHit = [...dates].reverse().find((d) => d.idx < start);
    if (!dateHit) issues.push("No date found before this flight");

    const timeMatch = TIME_RE.exec(seg);
    if (!timeMatch) issues.push("Departure/arrival times not found");

    let aircraftRaw = "";
    if (timeMatch) {
      const rest = seg.slice((timeMatch.index ?? 0) + timeMatch[0].length);
      const cut = rest.search(/\d+\s*CC\b/i);
      const chunk = cut >= 0 ? rest.slice(0, cut) : rest.slice(0, 120);
      const hit = AIRCRAFT_RE.exec(chunk);
      aircraftRaw = hit ? hit[0] : (chunk.split("\n").map((l) => l.trim()).find(Boolean) ?? "");
    }
    const aircraft = normalizeAircraft(aircraftRaw);
    if (!aircraft) issues.push("Aircraft type not found");

    const o = lookupAirport(f[2]);
    const d = lookupAirport(f[3]);
    if (!o.known) issues.push(`Check the airport code for "${f[2].trim()}"`);
    if (!d.known) issues.push(`Check the airport code for "${f[3].trim()}"`);
    if (/petersburg/i.test(f[2] + f[3])) issues.push("Confirm Petersburg airport (LED = St. Petersburg)");

    const flight_number = `RZ${f[1]}`;
    const profile = aircraftProfile(aircraft);
    rows.push({
      key: `${flight_number}-${dateHit?.ymd ?? "nodate"}-${i}`,
      flight_number,
      date: dateHit?.ymd ?? "",
      dep: timeMatch ? to24(timeMatch[1], timeMatch[2], timeMatch[3]) : "",
      arr: timeMatch ? to24(timeMatch[4], timeMatch[5], timeMatch[6]) : "",
      origin_name: o.city,
      origin_code: o.code,
      destination_name: d.city,
      destination_code: d.code,
      aircraft,
      total_seats: profile.total_seats,
      cabins_offered: profile.cabins,
      issues,
    });
  });

  if (rows.length === 0) {
    warnings.push("No flights were found. Flights should look like: RZ101 (City -> City). Check that this is the right file.");
  }
  return { rows, warnings };
}

/* --------------------------- time zone helpers --------------------------- */

function tzOffsetMinutes(at: Date, tz: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p: Record<string, string> = {};
  for (const part of dtf.formatToParts(at)) p[part.type] = part.value;
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** Wall-clock time in `tz` -> the real UTC instant. */
export function zonedTimeToUtc(date: string, time: string, tz: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = tzOffsetMinutes(new Date(guess), tz);
  let utc = guess - first * 60000;
  const second = tzOffsetMinutes(new Date(utc), tz);
  if (second !== first) utc = guess - second * 60000;
  return new Date(utc);
}

export interface ResolvedTimes { departure: Date; arrival: Date; bookingOpens: Date }

/** Departure, arrival (next day if it lands "earlier"), and when booking opens (00:00 on the flight's day). */
export function resolveTimes(row: Pick<ImportRow, "date" | "dep" | "arr">, tz: string): ResolvedTimes {
  const departure = zonedTimeToUtc(row.date, row.dep, tz);
  let arrival = zonedTimeToUtc(row.date, row.arr, tz);
  if (arrival.getTime() <= departure.getTime()) arrival = new Date(arrival.getTime() + 24 * 3600 * 1000);
  const bookingOpens = zonedTimeToUtc(row.date, "00:00", tz);
  return { departure, arrival, bookingOpens };
}
