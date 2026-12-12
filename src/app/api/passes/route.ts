import { fail, ok } from "@/lib/api";
import { listPasses } from "@/lib/memberships";

/** Public: the shop list (labels, prices, perks and Game Pass ids are not secrets). */
export async function GET() {
  try {
    return ok({ passes: (await listPasses()).filter((p) => p.active) });
  } catch (e) {
    return fail(e);
  }
}
