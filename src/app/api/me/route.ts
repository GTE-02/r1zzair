import { fail, ok } from "@/lib/api";
import { flags } from "@/lib/flags";
import { getAccount } from "@/lib/repo";
import { getLinkedSession } from "@/lib/session";

export async function GET() {
  try {
    const session = await getLinkedSession();
    const account = session ? await getAccount(session.robloxUserId) : null;
    return ok({ session, account, flags: flags() });
  } catch (e) {
    return fail(e);
  }
}
