import { fail, ok } from "@/lib/api";
import { requireSession } from "@/lib/guard";
import { ensureAccount, listMilesTransactions } from "@/lib/repo";

export async function GET() {
  try {
    const session = await requireSession();
    const account = await ensureAccount(session);
    return ok({ account, transactions: await listMilesTransactions(session.robloxUserId, 40) });
  } catch (e) {
    return fail(e);
  }
}
