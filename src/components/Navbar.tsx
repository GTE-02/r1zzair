"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  Database,
  Plane,
  Shield,
  Ticket,
  UserPlus,
  Wrench,
} from "lucide-react";
import { useRobloxSession } from "./RobloxSessionProvider";

export function Navbar() {
  const pathname = usePathname();
  const { session, loading, openLinkModal, health } = useRobloxSession();

  const navItems = [
    { href: "/", label: "Book Flights", icon: Plane },
    { href: "/my-trips", label: "My Trips", icon: Ticket },
    { href: "/roblox-setup", label: "Roblox Setup", icon: Wrench },
    { href: "/admin", label: "Staff Portal", icon: Shield },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-slate-950 shadow-lg shadow-sky-500/20">
              <Plane className="h-5 w-5 -rotate-12" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">
                R1zz<span className="text-sky-400">air</span>
              </span>
              <span className="ml-2 hidden rounded-md border border-slate-800 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-400 sm:inline-block">
                Roblox Aviation
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-slate-800 text-white"
                      : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            title={
              health.storageMode === "supabase"
                ? "Connected to Supabase PostgreSQL"
                : "Running with local preview DB — add Supabase env vars for production"
            }
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] lg:inline-flex ${
              health.storageMode === "supabase"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-amber-500/30 bg-amber-500/10 text-amber-300"
            }`}
          >
            <Database className="h-3 w-3" />
            {health.storageMode === "supabase" ? "Supabase" : "Local Preview"}
          </span>

          {loading ? (
            <div className="h-9 w-36 animate-pulse rounded-xl bg-slate-800" />
          ) : session ? (
            <button
              type="button"
              onClick={openLinkModal}
              className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-slate-900 px-3 py-1.5 text-left transition hover:border-emerald-400/60"
            >
              {session.avatarUrl ? (
                <Image
                  src={session.avatarUrl}
                  alt={session.username}
                  width={24}
                  height={24}
                  unoptimized
                  className="h-6 w-6 rounded-full bg-slate-800 object-cover"
                />
              ) : (
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
                  {session.username.slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="text-xs font-semibold text-white">
                @{session.username}
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            </button>
          ) : (
            <button
              type="button"
              onClick={openLinkModal}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400"
            >
              <UserPlus className="h-4 w-4" />
              Link Roblox
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-900 px-4 py-2 md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                active
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
