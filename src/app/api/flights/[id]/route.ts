import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthorized } from "@/lib/auth";
import { updateFlightStatus } from "@/lib/db";
import type { FlightStatus } from "@/lib/types";

const VALID_STATUSES: FlightStatus[] = [
  "scheduled",
  "boarding",
  "departed",
  "cancelled",
];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await req.json()) as { status?: FlightStatus };

    if (!body.status || !VALID_STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: "Invalid flight status." },
        { status: 400 }
      );
    }

    const updated = await updateFlightStatus(id, body.status);
    if (!updated) {
      return NextResponse.json({ error: "Flight not found." }, { status: 404 });
    }

    return NextResponse.json({ flight: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update flight.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
