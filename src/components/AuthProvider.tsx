"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api } from "@/lib/client";
import type { Account, LinkedSession } from "@/lib/types";
import { IconCheckCircle, IconCopy, IconLoader, IconStar, IconUser } from "./Icons";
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
  const [modal, setModal] = useState<{ open: boolean; onDone?: () => void }>({ open: false });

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

interface Looked { robloxUserId: number; username: string; displayName: string; avatarUrl: string | null; verificationCode: string }

function SignInModal({ quickLink, onClose, onSuccess }: { quickLink: boolean; onClose: () => void; onSuccess: () => void }) {
  const [username, setUsername] = useState("");
  const [user, setUser] = useState<Looked | null>(null);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function lookup() {
    setError("");
    setBusy(true);
    try {
      const res = await api<{ user: Looked }>("/api/roblox/lookup", { method: "POST", json: { username } });
      setUser(res.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(mode: "bio" | "quick") {
    if (!user) return;
    setError("");
    setBusy(true);
    try {
      await api("/api/roblox/verify", { method: "POST", json: { robloxUserId: user.robloxUserId, mode, remember } });
      onSuccess();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function copy() {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.verificationCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable */ }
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

      {!user ? (
        <>
          <label className="label" htmlFor="rb-user">Roblox username</label>
          <div className="row gap-8">
            <span className="icon-circle sm"><IconUser size={16} /></span>
            <input id="rb-user" className="input" placeholder="Your Roblox username" value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && username.trim().length >= 3) void lookup(); }} />
          </div>
          <p className="hint">We never ask for your Roblox password. You&apos;ll prove it&apos;s you with a one-time code in your profile.</p>
          {error && <Alert kind="err">{error}</Alert>}
          <label className="check-row" style={{ marginTop: 14 }}>
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            Remember me on this device
          </label>
          <button className="btn btn-primary btn-block mt-16" disabled={busy || username.trim().length < 3} onClick={lookup}>
            {busy ? <IconLoader size={18} /> : null} Continue
          </button>
          <p className="center hint mt-12">New to R1zz Points? Just enter your username, you&apos;ll join automatically.</p>
        </>
      ) : (
        <>
          <div className="row gap-12">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatarUrl} alt="" width={48} height={48} style={{ borderRadius: "50%" }} />
            ) : (
              <span className="icon-circle"><IconUser /></span>
            )}
            <div>
              <strong>{user.displayName}</strong>
              <div className="muted" style={{ fontSize: 12 }}>@{user.username}</div>
            </div>
            <button className="btn-link" style={{ marginLeft: "auto", fontSize: 12 }} onClick={() => { setUser(null); setError(""); }}>Not you?</button>
          </div>
          <ol className="steps-list">
            <li>Copy your one-time code:</li>
          </ol>
          <div className="code-box">{user.verificationCode}</div>
          <button className="btn btn-outline btn-sm btn-block" onClick={copy}>
            {copied ? <IconCheckCircle size={16} /> : <IconCopy size={16} />} {copied ? "Copied" : "Copy code"}
          </button>
          <ol className="steps-list" start={2}>
            <li>Open your Roblox profile → <b>Edit</b> → paste the code anywhere in <b>About</b> → Save.</li>
            <li>Come back here and press Verify.</li>
          </ol>
          {error && <Alert kind="err">{error}</Alert>}
          <button className="btn btn-primary btn-block" disabled={busy} onClick={() => verify("bio")}>
            {busy ? <IconLoader size={18} /> : null} Verify and sign in
          </button>
          {quickLink && (
            <button className="btn btn-outline btn-block mt-8" disabled={busy} onClick={() => verify("quick")}>
              Skip verification (test mode)
            </button>
          )}
        </>
      )}
    </Modal>
  );
}
