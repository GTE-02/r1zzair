"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api } from "@/lib/client";
import type { Account, LinkedSession } from "@/lib/types";
import { IconLoader, IconStar, IconUser } from "./Icons";
import { Alert, Modal } from "./ui";

interface Ctx {
  session: LinkedSession | null;
  account: Account | null;
  ready: boolean;
  quickLink: boolean;
  sandboxPayment: boolean;
  openSignIn: (onDone?: () => void) => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setAccount: (a: Account | null) => void;
}

const AuthContext = createContext<Ctx | null>(null);

export function useAuth(): Ctx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

interface MeResponse {
  session: LinkedSession | null;
  account: Account | null;
  flags: { quickLink: boolean; sandboxPayment: boolean };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<LinkedSession | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);
  const [flags, setFlags] = useState({ quickLink: false, sandboxPayment: false });
  const [modal, setModal] = useState<{ open: boolean; onDone?: () => void; error?: string }>({ open: false });

  const refresh = useCallback(async () => {
    try {
      const me = await api<MeResponse>("/api/me");
      setSession(me.session);
      setAccount(me.account);
      setFlags(me.flags);
    } catch {
      setSession(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  // Back from Roblox with a problem: show it in the sign-in window
  useEffect(() => {
    const url = new URL(window.location.href);
    const reason = url.searchParams.get("auth_error");
    if (!reason) return;
    url.searchParams.delete("auth_error");
    window.history.replaceState({}, "", url.pathname + (url.search ? url.search : "") + url.hash);
    setModal({ open: true, error: AUTH_ERRORS[reason] ?? "Sign in didn't finish. Please try again." });
  }, []);

  const signOut = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    setSession(null);
    setAccount(null);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      session, account, ready,
      quickLink: flags.quickLink, sandboxPayment: flags.sandboxPayment,
      openSignIn: (onDone) => setModal({ open: true, onDone }),
      signOut, refresh, setAccount,
    }),
    [session, account, ready, flags, signOut, refresh]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {modal.open && (
        <SignInModal
          quickLink={flags.quickLink}
          initialError={modal.error ?? ""}
          onClose={() => setModal({ open: false })}
          onSuccess={async () => {
            await refresh();
            const cb = modal.onDone;
            setModal({ open: false });
            cb?.();
          }}
        />
      )}
    </AuthContext.Provider>
  );
}

const AUTH_ERRORS: Record<string, string> = {
  not_configured: "Sign in with Roblox isn't set up on this site yet. Please tell R1zz Air staff.",
  setup: "Sign in isn't available right now. Please try again in a moment.",
  denied: "You cancelled the Roblox sign-in. You can try again whenever you like.",
  state: "That sign-in link expired. Please try again.",
  token: "Roblox didn't accept the sign-in. Please try again.",
  roblox: "Roblox reported a problem. Please try again.",
  rate: "Too many attempts. Please wait a few minutes and try again.",
};

function SignInModal({ quickLink, initialError, onClose, onSuccess }: {
  quickLink: boolean; initialError: string; onClose: () => void; onSuccess: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [devOpen, setDevOpen] = useState(false);
  const [username, setUsername] = useState("");

  function goToRoblox() {
    setBusy(true);
    const here = window.location.pathname + window.location.search;
    window.location.href = `/api/auth/roblox/start?returnTo=${encodeURIComponent(here)}`;
  }

  // Local testing only (hidden on the live site): skips Roblox entirely.
  async function devSignIn() {
    setError("");
    setBusy(true);
    try {
      const res = await api<{ user: { robloxUserId: number } }>("/api/roblox/lookup", { method: "POST", json: { username } });
      await api("/api/roblox/verify", { method: "POST", json: { robloxUserId: res.user.robloxUserId, mode: "quick", remember: true } });
      onSuccess();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose}>
      <h2>Welcome</h2>
      <div className="lead">
        <span className="icon-circle sm"><IconStar size={18} /></span>
        <div>
          <strong>You&apos;re signing in to R1zz Points</strong>
          Earn points on every flight you take, on the website and in the game.
        </div>
      </div>

      {error && <Alert kind="err">{error}</Alert>}

      <button className="btn btn-primary btn-block" style={{ padding: 16 }} disabled={busy} onClick={goToRoblox}>
        {busy ? <IconLoader size={18} /> : <IconUser size={18} />} Continue with Roblox
      </button>
      <p className="center hint mt-12">
        You&apos;ll sign in on roblox.com and approve sharing your username and avatar. We never see your password.
      </p>
      <p className="center hint">New here? Signing in creates your R1zz Points account automatically.</p>
      <p className="center hint"><a className="btn-link" href="/privacy">Privacy</a> · <a className="btn-link" href="/terms">Terms</a></p>

      {quickLink && (
        <div className="mt-16">
          <button className="btn-link" style={{ fontSize: 12 }} onClick={() => setDevOpen((v) => !v)}>
            {devOpen ? "Hide" : "Show"} developer test sign-in
          </button>
          {devOpen && (
            <div className="row gap-8 mt-8">
              <input className="input" placeholder="Any Roblox username" value={username} onChange={(e) => setUsername(e.target.value)} />
              <button className="btn btn-outline" disabled={busy || username.trim().length < 3} onClick={devSignIn}>Go</button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
