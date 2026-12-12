import { ApiError, fail, ok } from "@/lib/api";
import { getFlightView } from "@/lib/repo";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new ApiError("Flight not found.", 404);
    const flight = await getFlightView(id);
    if (!flight) throw new ApiError("Flight not found.", 404);
    return ok({ flight });
  } catch (e) {
    return fail(e);
  }
}
