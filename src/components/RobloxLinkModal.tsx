"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { useRobloxSession } from "./RobloxSessionProvider";

interface LookupCandidate {
  robloxUserId: number;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  verificationCode: string;
  verified: boolean;
}

export function RobloxLinkModal() {
  const {
    linkModalOpen,
    closeLinkModal,
    setSessionDirect,
    health,
    session,
    unlinkAccount,
  } = useRobloxSession();

  const [username, setUsername] = useState("");
  const [candidate, setCandidate] = useState<LookupCandidate | null>(null);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [loadingVerify, setLoadingVerify] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!linkModalOpen) return null;

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoadingLookup(true);
    try {
      const res = await fetch("/api/roblox/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = (await res.json()) as {
        user?: LookupCandidate;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error || "Could not find Roblox user.");
        return;
      }
      setCandidate(data.user);
    } catch {
      setError("Network error looking up Roblox account.");
    } finally {
      setLoadingLookup(false);
    }
  }

  async function handleVerify(mode: "bio" | "quick") {
    if (!candidate) return;
    setError(null);
    setLoadingVerify(true);
    try {
      const res = await fetch("/api/roblox/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          robloxUserId: candidate.robloxUserId,
          mode,
        }),
      });
      const data = (await res.json()) as {
        session?: {
          robloxUserId: number;
          username: string;
          displayName: string;
          avatarUrl: string | null;
          verified: boolean;
        };
        error?: string;
      };
      if (!res.ok || !data.session) {
        setError(data.error || "Verification failed.");
        return;
      }
      setSessionDirect(data.session);
      setCandidate(null);
      setUsername("");
      closeLinkModal();
    } catch {
      setError("Network error verifying Roblox account.");
    } finally {
      setLoadingVerify(false);
    }
  }

  function handleCopyCode() {
    if (!candidate) return;
    void navigator.clipboard.writeText(candidate.verificationCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <button
          type="button"
          onClick={closeLinkModal}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">
              Link Roblox Account
            </h2>
            <p className="text-sm text-slate-400">
              Required so the in-game Ticket Person can verify your passport.
            </p>
          </div>
        </div>

        {session && !candidate && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
            <div className="flex items-center gap-3">
              {session.avatarUrl ? (
                <Image
                  src={session.avatarUrl}
                  alt={session.username}
                  width={44}
                  height={44}
                  unoptimized
                  className="h-11 w-11 rounded-full border border-emerald-400/50 bg-slate-800 object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-800 text-sm font-bold text-white">
                  {session.username.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  {session.displayName}
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="font-mono text-xs text-emerald-300">
                  @{session.username} · ID {session.robloxUserId}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void unlinkAccount()}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Switch Account
            </button>
          </div>
        )}

        {!candidate ? (
          <form onSubmit={handleLookup} className="space-y-4">
            <div>
              <label
                htmlFor="roblox-username"
                className="mb-1.5 block text-sm font-medium text-slate-300"
              >
                Roblox Username
              </label>
              <input
                id="roblox-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. Builderman"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                required
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loadingLookup}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
            >
              {loadingLookup && <Loader2 className="h-4 w-4 animate-spin" />}
              Find Roblox Account
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3.5">
              <div className="flex items-center gap-3">
                {candidate.avatarUrl ? (
                  <Image
                    src={candidate.avatarUrl}
                    alt={candidate.username}
                    width={48}
                    height={48}
                    unoptimized
                    className="h-12 w-12 rounded-full border border-slate-700 bg-slate-800 object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 font-bold text-white">
                    {candidate.username.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="font-semibold text-white">
                    {candidate.displayName}
                  </div>
                  <div className="font-mono text-xs text-slate-400">
                    @{candidate.username} · ID {candidate.robloxUserId}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCandidate(null);
                  setError(null);
                }}
                className="text-xs font-medium text-sky-400 hover:underline"
              >
                Change
              </button>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Bio Verification Code
                </span>
                <a
                  href={`https://www.roblox.com/users/${candidate.robloxUserId}/profile`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline"
                >
                  Open Roblox Profile <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2.5">
                <code className="font-mono text-base font-bold tracking-widest text-sky-300">
                  {candidate.verificationCode}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                Paste this code anywhere in your Roblox profile{" "}
                <strong className="text-slate-200">About / Bio</strong>, save it,
                and click Verify below. You can remove it right after linking.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
                {error}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={loadingVerify}
                onClick={() => void handleVerify("bio")}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-60"
              >
                {loadingVerify ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldCheck className="h-4 w-4" />
                )}
                Verify via Roblox Bio
              </button>

              {health.allowQuickLink && (
                <button
                  type="button"
                  disabled={loadingVerify}
                  onClick={() => void handleVerify("quick")}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  Quick Link without Bio Edit (Dev / Preview Mode)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
