"use client";

/** fetch wrapper: returns parsed JSON, or throws an Error carrying the server's friendly message. */
export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, {
    ...rest,
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    cache: "no-store",
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const d = data as { error?: string; code?: string } | null;
    const err = new Error(d?.error || "Something went wrong. Please try again.") as Error & { code?: string; status?: number };
    err.code = d?.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export interface BookingDraft {
  from?: string;
  to?: string;
  date?: string;
  miles?: boolean;
  flightId?: string;
  cabin?: "economy" | "premium_economy" | "business" | "first";
  seat?: string | null;
  extras?: { priority?: boolean; bag?: boolean; protection?: boolean; carbon?: boolean };
  voucher?: string;
}

const KEY = "r1zz_draft";

export function readDraft(): BookingDraft {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "{}") as BookingDraft;
  } catch {
    return {};
  }
}

export function writeDraft(patch: BookingDraft | null): void {
  try {
    if (patch === null) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify({ ...readDraft(), ...patch }));
  } catch {
    /* private mode: the flow still works within a page load */
  }
}
