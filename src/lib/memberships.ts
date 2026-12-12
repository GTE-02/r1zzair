import { checkRobloxGamePassOwnership } from "./roblox";
import { applyMiles, confirmPayment, listBookings } from "./repo";
import { sb } from "./supabase";
import type { CabinClass, Pass } from "./types";

let cache: { at: number; passes: Pass[] } | null = null;

export function invalidatePasses(): void {
  cache = null;
}

export async function listPasses(): Promise<Pass[]> {
  if (cache && Date.now() - cache.at < 30_000) return cache.passes;
  const { data, error } = await sb().from("membership_passes").select("*").order("sort", { ascending: true });
  if (error) throw new Error(error.message);
  const passes = ((data ?? []) as Pass[]).map((p) => ({ ...p, gamepass_id: p.gamepass_id ? Number(p.gamepass_id) : null }));
  cache = { at: Date.now(), passes };
  return passes;
}

export async function passForCabin(cabin: CabinClass): Promise<Pass | null> {
  return (await listPasses()).find((p) => p.cabin === cabin && p.active) ?? null;
}

/** Which passes does the player own? Uses Roblox's inventory API (inventory must be public). */
export async function ownedKeysViaInventory(robloxUserId: number): Promise<string[]> {
  const passes = (await listPasses()).filter((p) => p.active && p.gamepass_id);
  const results = await Promise.all(
    passes.map(async (p): Promise<string | Error | null> => {
      try {
        return (await checkRobloxGamePassOwnership(robloxUserId, Number(p.gamepass_id))) ? p.key : null;
      } catch (e) {
        return e as Error;
      }
    })
  );
  const owned = results.filter((r): r is string => typeof r === "string");
  const failure = results.find((r): r is Error => r instanceof Error);
  if (owned.length === 0 && failure) throw failure;
  return owned;
}

export interface SyncResult {
  owned: string[];
  lounge: boolean;
  investor: "investor" | "investor_lite" | null;
  confirmed: string[];
  monthly: { points: number; granted: boolean; period: string } | null;
}

/**
 * Applies what a player owns: confirms their waiting bookings for unlocked cabins,
 * grants the once-a-month Investor points, and reports lounge access.
 */
export async function syncMemberships(p: {
  robloxUserId: number;
  username: string;
  ownedKeys: string[];
  source: "website" | "roblox_game";
}): Promise<SyncResult> {
  const passes = await listPasses();
  const owned = passes.filter((x) => x.active && p.ownedKeys.includes(x.key));
  const unlocked = new Set(owned.map((x) => x.cabin).filter((c): c is CabinClass => Boolean(c)));

  const confirmed: string[] = [];
  if (unlocked.size > 0) {
    const bookings = await listBookings(p.robloxUserId);
    for (const b of bookings) {
      if (
        b.status === "pending_payment" &&
        unlocked.has(b.cabin_class) &&
        b.flight.effective_status !== "cancelled" &&
        b.flight.effective_status !== "departed"
      ) {
        const pass = owned.find((x) => x.cabin === b.cabin_class)!;
        await confirmPayment({ ref: b.booking_ref, robuxPaid: 0, method: "gamepass", reference: `GAMEPASS-${pass.gamepass_id}` });
        confirmed.push(b.booking_ref);
      }
    }
  }

  const period = new Date().toISOString().slice(0, 7);
  const monthlyPass = owned.filter((x) => x.monthly_points > 0).sort((a, b) => b.monthly_points - a.monthly_points)[0];
  let monthly: SyncResult["monthly"] = null;
  if (monthlyPass) {
    const res = await applyMiles({
      robloxUserId: p.robloxUserId,
      username: p.username,
      delta: monthlyPass.monthly_points,
      reason: `${monthlyPass.label} monthly R1zz Points (${period})`,
      source: p.source,
      idem: `monthly:${p.robloxUserId}:${period}`,
    });
    monthly = { points: monthlyPass.monthly_points, granted: res.applied, period };
  }

  return {
    owned: owned.map((x) => x.key),
    lounge: owned.some((x) => x.lounge),
    investor: owned.some((x) => x.key === "investor") ? "investor" : owned.some((x) => x.key === "investor_lite") ? "investor_lite" : null,
    confirmed,
    monthly,
  };
}

/** Accepts a plain number, a pasted link like roblox.com/game-pass/123/Name, or text containing the id. */
export function parseGamePassId(input: unknown): number | null {
  if (input === null || input === undefined || input === "") return null;
  const s = String(input);
  const fromLink = s.match(/game-pass\/(\d+)/i)?.[1] ?? s.match(/passes?\/(\d+)/i)?.[1];
  const digits = fromLink ?? s.replace(/\D/g, "");
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? n : null;
}
