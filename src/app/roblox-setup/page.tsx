import React from "react";
import {
  CheckCircle2,
  Code2,
  Database,
  FileCode,
  Gamepad2,
  KeyRound,
  ShieldCheck,
} from "lucide-react";

export default function RobloxSetupPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
          <Gamepad2 className="h-3.5 w-3.5" />
          Roblox Studio &amp; Supabase Integration
        </div>
        <h1 className="text-3xl font-extrabold text-white">
          Connect Your Roblox Game to R1zzair
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Ready-to-use Luau scripts are included in the{" "}
          <code className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-sky-300">
            roblox/
          </code>{" "}
          folder of this repository. Follow these steps to enable in-game
          Passport verification &amp; automatic ticket inventory delivery.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
          <div className="mb-3 flex items-center gap-2.5 text-white">
            <Database className="h-5 w-5 text-emerald-400" />
            <h2 className="font-semibold">1. Supabase Database Setup</h2>
          </div>
          <ol className="list-inside list-decimal space-y-2 text-sm text-slate-300">
            <li>Create a new project in Supabase.</li>
            <li>
              Run{" "}
              <code className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-xs text-sky-300">
                supabase/migrations/001_init.sql
              </code>{" "}
              in the Supabase SQL Editor.
            </li>
            <li>
              Copy your{" "}
              <code className="font-mono text-xs text-slate-200">
                NEXT_PUBLIC_SUPABASE_URL
              </code>
              ,{" "}
              <code className="font-mono text-xs text-slate-200">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </code>
              , and{" "}
              <code className="font-mono text-xs text-slate-200">
                SUPABASE_SERVICE_ROLE_KEY
              </code>{" "}
              into{" "}
              <code className="font-mono text-xs text-slate-200">.env.local</code>{" "}
              (or Vercel env vars).
            </li>
          </ol>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
          <div className="mb-3 flex items-center gap-2.5 text-white">
            <ShieldCheck className="h-5 w-5 text-sky-400" />
            <h2 className="font-semibold">2. Roblox Studio Objects</h2>
          </div>
          <ul className="space-y-2 text-sm text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Enable <strong>Allow HTTP Requests</strong> in Game Settings →
                Security.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Place a Tool named{" "}
                <code className="font-mono text-sky-300">Passport</code> inside{" "}
                <code className="font-mono text-slate-200">StarterPack</code>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Place your check-in NPC/Desk named{" "}
                <code className="font-mono text-sky-300">TicketPerson</code> in{" "}
                <code className="font-mono text-slate-200">Workspace</code> with
                a{" "}
                <code className="font-mono text-slate-200">ProximityPrompt</code>.
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <div className="mb-4 flex items-center gap-2.5 text-white">
          <FileCode className="h-5 w-5 text-amber-400" />
          <h2 className="font-semibold">
            3. Included Luau Scripts &amp; HTTP Check-In Endpoint
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="font-mono text-xs font-bold text-sky-400">
              ServerScriptService
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              R1zzairCheckIn.server.lua
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Checks player&apos;s Passport tool, queries{" "}
              <code className="text-slate-200">/api/roblox/checkin</code>, and
              drops the styled{" "}
              <code className="text-slate-200">R1zzairTicket</code> into{" "}
              <code className="text-slate-200">player.Backpack</code>.
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="font-mono text-xs font-bold text-indigo-400">
              StarterPlayerScripts
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              R1zzairCheckInClient.client.lua
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Shows clean in-game check-in status banners when talking to the
              Ticket Person.
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <div className="font-mono text-xs font-bold text-amber-400">
              ServerScriptService (Optional)
            </div>
            <div className="mt-1 text-sm font-semibold text-white">
              R1zzairDevProduct.server.lua
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Confirms Business/First Robux payments via{" "}
              <code className="text-slate-200">
                MarketplaceService.ProcessReceipt
              </code>
              .
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Code2 className="h-4 w-4 text-sky-400" />
            Check-In API Request Format
          </div>
          <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-slate-300">
{`POST /api/roblox/checkin
Headers:
  Content-Type: application/json
  x-api-key: <ROBLOX_API_SECRET>

Body:
{
  "robloxUserId": 12345678,
  "username": "PlayerUsername",
  "agentName": "TicketPerson"
}`}
          </pre>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
          <KeyRound className="h-4 w-4 text-amber-400" />
          Set{" "}
          <code className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-slate-200">
            ROBLOX_API_SECRET
          </code>{" "}
          in both your website environment and{" "}
          <code className="rounded bg-slate-950 px-1.5 py-0.5 font-mono text-slate-200">
            R1zzairCheckIn.server.lua
          </code>
          .
        </div>
      </div>
    </div>
  );
}
