import { fail, ok } from "@/lib/api";
import { requireSession } from "@/lib/guard";
import { ownedKeysViaInventory, syncMemberships } from "@/lib/memberships";
import { ensureAccount, getAccount } from "@/lib/repo";

/** Website button: check the player's passes, confirm waiting bookings, grant this month's Investor points. */
export async function POST() {
  try {
    const session = await requireSession();
    await ensureAccount(session);
    const ownedKeys = await ownedKeysViaInventory(session.robloxUserId);
    const result = await syncMemberships({ robloxUserId: session.robloxUserId, username: session.username, ownedKeys, source: "website" });
    return ok({ ...result, account: await getAccount(session.robloxUserId) });
  } catch (e) {
    return fail(e);
  }
}
