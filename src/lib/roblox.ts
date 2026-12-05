export interface RobloxUserSummary {
  userId: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  description: string;
}

/**
 * Looks up a Roblox user by username using the official Roblox Users + Thumbnails APIs.
 */
export async function lookupRobloxUserByUsername(
  username: string
): Promise<RobloxUserSummary | null> {
  const clean = username.trim();
  if (!clean) return null;

  const lookupRes = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      usernames: [clean],
      excludeBannedUsers: false,
    }),
    cache: "no-store",
  });

  if (!lookupRes.ok) {
    throw new Error(`Roblox username lookup failed (${lookupRes.status})`);
  }

  const lookupJson = (await lookupRes.json()) as {
    data?: Array<{
      id: number;
      name: string;
      displayName: string;
    }>;
  };

  const match = lookupJson.data?.[0];
  if (!match) return null;

  const [profile, avatarUrl] = await Promise.all([
    fetchRobloxUserProfile(match.id),
    fetchRobloxAvatarUrl(match.id),
  ]);

  return {
    userId: match.id,
    username: match.name,
    displayName: match.displayName,
    avatarUrl,
    description: profile?.description ?? "",
  };
}

export async function fetchRobloxUserProfile(userId: number): Promise<{
  id: number;
  name: string;
  displayName: string;
  description: string;
} | null> {
  const res = await fetch(`https://users.roblox.com/v1/users/${userId}`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as {
    id: number;
    name: string;
    displayName: string;
    description: string;
  };
}

export async function fetchRobloxAvatarUrl(
  userId: number
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=150x150&format=Png&isCircular=false`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: Array<{ state: string; imageUrl?: string }>;
    };
    const item = json.data?.[0];
    return item?.imageUrl ?? null;
  } catch {
    return null;
  }
}

/**
 * Checks whether a Roblox user owns a specific Game Pass using Roblox's public Inventory API.
 */
export async function checkRobloxGamePassOwnership(
  userId: number,
  gamePassId: number
): Promise<boolean> {
  if (!gamePassId || gamePassId <= 0) return false;

  const res = await fetch(
    `https://inventory.roblox.com/v1/users/${userId}/items/GamePass/${gamePassId}/is-owned`,
    { cache: "no-store" }
  );

  if (!res.ok) {
    throw new Error(`Roblox GamePass check failed (${res.status})`);
  }

  const text = (await res.text()).trim().toLowerCase();
  return text === "true";
}
