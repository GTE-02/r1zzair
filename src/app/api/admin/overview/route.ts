import { NextRequest } from "next/server";
import { fail, ok } from "@/lib/api";
import { requireAdmin } from "@/lib/guard";
import { listPasses } from "@/lib/memberships";
import { adminOverview } from "@/lib/repo";

export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const [overview, passes] = await Promise.all([adminOverview(), listPasses()]);
    return ok({ ...overview, passes });
  } catch (e) {
    return fail(e);
  }
}
