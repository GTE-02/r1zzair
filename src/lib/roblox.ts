const JSON_HEADERS = { "Content-Type": "application/json", Accept: "application/json" };

export interface RobloxUser {
  userId: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

async function robloxJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  if (!res.ok) throw new Error(`Roblox returned ${res.status}`);
  return (await res.json()) as T;
}

export async function lookupRobloxUserByUsername(username: string): Promise<RobloxUser | null> {
  let data: { data?: { id: number; name: string; displayName: string }[] };
  try {
    data = await robloxJson("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
    });
  } catch {
    throw new Error("Roblox is not responding right now. Please try again in a moment.");
  }
  const user = data.data?.[0];
  if (!user) return null;

  let avatarUrl: string | null = null;
  try {
    const thumbs = await robloxJson<{ data?: { imageUrl?: string }[] }>(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${user.id}&size=150x150&format=Png&isCircular=false`
    );
    avatarUrl = thumbs.data?.[0]?.imageUrl ?? null;
  } catch {
    avatarUrl = null;
  }
  return { userId: user.id, username: user.name, displayName: user.displayName, avatarUrl };
}

export async function fetchRobloxProfileDescription(userId: number): Promise<string | null> {
  try {
    const profile = await robloxJson<{ description?: string }>(`https://users.roblox.com/v1/users/${userId}`);
    return profile.description ?? "";
  } catch {
    return null;
  }
}

/** True when the player owns the Game Pass. Throws a friendly error if Roblox refuses. */
export async function checkRobloxGamePassOwnership(userId: number, gamePassId: number): Promise<boolean> {
  const res = await fetch(
    `https://inventory.roblox.com/v1/users/${userId}/items/GamePass/${gamePassId}/is-owned`,
    { cache: "no-store" }
  );
  if (res.status === 403) {
    throw new Error("Your Roblox inventory is private. Set it to public (Roblox Settings → Privacy) and try again.");
  }
  if (!res.ok) throw new Error("Roblox could not confirm the Game Pass right now. Please try again.");
  const text = (await res.text()).trim().toLowerCase();
  return text === "true";
}

export async function fetchAvatarUrl(userId: number): Promise<string | null> {
  try {
    const thumbs = await robloxJson<{ data?: { imageUrl?: string }[] }>(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`
    );
    return thumbs.data?.[0]?.imageUrl ?? null;
  } catch {
    return null;
  }
}
