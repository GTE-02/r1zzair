import { fail, ok } from "@/lib/api";
import { listAirports } from "@/lib/repo";

export async function GET() {
  try {
    return ok({ airports: await listAirports() });
  } catch (e) {
    return fail(e);
  }
}
