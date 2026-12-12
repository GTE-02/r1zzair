import type { FlightStatus } from "./types";

// Every time on R1zz Air is shown in UTC so the website, the game and the
// flight schedule always agree (flights are scheduled in UTC).
const TZ = "UTC";

export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TZ,
  });
}

export function fmtTime12(iso: string): string {
  return new Date(iso)
    .toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: TZ })
    .toLowerCase();
}

export function fmtDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: TZ,
  });
}

export function fmtDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: TZ,
  });
}

export function fmtDayChip(date: string): string {
  return new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: TZ,
  });
}

export function fmtDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return isoDate(d);
}

export function utcDateOf(iso: string): string {
  return iso.slice(0, 10);
}

/** Admin-forced statuses win; otherwise status follows the clock. */
export function effectiveStatus(f: { status: FlightStatus; departure_time: string }): FlightStatus {
  if (f.status === "cancelled" || f.status === "departed" || f.status === "boarding") return f.status;
  const dep = new Date(f.departure_time).getTime();
  const now = Date.now();
  if (now >= dep) return "departed";
  if (dep - now <= 45 * 60 * 1000) return "boarding";
  return "scheduled";
}

export const CHECKIN_WINDOW_HOURS = 24;

export function checkInOpensAt(departure: string): Date {
  return new Date(new Date(departure).getTime() - CHECKIN_WINDOW_HOURS * 3600 * 1000);
}

export function robux(n: number): string {
  return `${n.toLocaleString("en-US")} Robux`;
}

export function miles(n: number): string {
  return `${n.toLocaleString("en-US")} miles`;
}
