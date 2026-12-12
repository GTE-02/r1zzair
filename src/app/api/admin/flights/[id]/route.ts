import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/guard";
import { adminUpdateFlight } from "@/lib/repo";

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    requireAdmin(req);
    const { id } = await context.params;
    return ok({ flight: await adminUpdateFlight(id, await req.json()) });
  } catch (e) {
    return fail(e);
  }
}
