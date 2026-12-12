import { clearLinkedSession } from "@/lib/session";
import { ok } from "@/lib/api";

export async function POST() {
  await clearLinkedSession();
  return ok({ ok: true });
}
