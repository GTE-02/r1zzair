import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import {
  getStorageMode,
  listAllTickets,
  listCheckInLogs,
  listFlights,
} from "@/lib/db";

export async function GET(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Invalid staff passcode." }, { status: 401 });
  }

  try {
    const [flights, tickets, logs] = await Promise.all([
      listFlights(),
      listAllTickets(),
      listCheckInLogs(),
    ]);

    return NextResponse.json({
      storageMode: getStorageMode(),
      flights,
      tickets,
      logs,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load admin overview.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
