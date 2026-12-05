"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { LinkedSession } from "@/lib/types";

interface HealthInfo {
  storageMode: "supabase" | "local_preview";
  allowQuickLink: boolean;
  allowSandboxPayment: boolean;
}

interface RobloxSessionContextValue {
  session: LinkedSession | null;
  loading: boolean;
  health: HealthInfo;
  linkModalOpen: boolean;
  openLinkModal: () => void;
  closeLinkModal: () => void;
  refreshSession: () => Promise<void>;
  setSessionDirect: (session: LinkedSession | null) => void;
  unlinkAccount: () => Promise<void>;
}

const RobloxSessionContext = createContext<RobloxSessionContextValue | null>(
  null
);

export function RobloxSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, setSession] = useState<LinkedSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [health, setHealth] = useState<HealthInfo>({
    storageMode: "local_preview",
    allowQuickLink: true,
    allowSandboxPayment: true,
  });

  const refreshSession = useCallback(async () => {
    try {
      const [sessionRes, healthRes] = await Promise.all([
        fetch("/api/roblox/session", { cache: "no-store" }),
        fetch("/api/health", { cache: "no-store" }),
      ]);
      if (sessionRes.ok) {
        const data = (await sessionRes.json()) as {
          session: LinkedSession | null;
        };
        setSession(data.session ?? null);
      }
      if (healthRes.ok) {
        const h = (await healthRes.json()) as HealthInfo;
        setHealth(h);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const unlinkAccount = useCallback(async () => {
    await fetch("/api/roblox/session", { method: "DELETE" });
    setSession(null);
  }, []);

  return (
    <RobloxSessionContext.Provider
      value={{
        session,
        loading,
        health,
        linkModalOpen,
        openLinkModal: () => setLinkModalOpen(true),
        closeLinkModal: () => setLinkModalOpen(false),
        refreshSession,
        setSessionDirect: setSession,
        unlinkAccount,
      }}
    >
      {children}
    </RobloxSessionContext.Provider>
  );
}

export function useRobloxSession() {
  const ctx = useContext(RobloxSessionContext);
  if (!ctx) {
    throw new Error(
      "useRobloxSession must be used inside RobloxSessionProvider"
    );
  }
  return ctx;
}
