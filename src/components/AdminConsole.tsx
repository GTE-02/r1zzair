"use client";
import { useCallback, useState } from "react";
import { api } from "@/lib/client";
import { fmtDateShort, fmtTime } from "@/lib/format";
import type { CabinClass, CheckInLog, FlightStatus, FlightView, Pass, TicketWithFlight, Voucher } from "@/lib/types";
import { ScheduleImport } from "./ScheduleImport";
import { Logo } from "./Shell";
import { Alert } from "./ui";

interface Overview {
  flights: FlightView[];
  tickets: TicketWithFlight[];
  logs: CheckInLog[];
  vouchers: Voucher[];
  passes: Pass[];
  accounts: { roblox_user_id: number; username: string; balance: number; lifetime_earned: number; tier: string }[];
}

export function AdminConsole() {
  const [pass, setPass] = useState("");
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"flights" | "import" | "passes" | "bookings" | "points" | "vouchers" | "checkin">("flights");
  const [passEdits, setPassEdits] = useState<Record<string, { id: string; price: string; monthly: string }>>({});
  const [form, setForm] = useState({ code: "", max_cabin: "business" as CabinClass, max_uses: 1 });
  const [grant, setGrant] = useState({ robloxUserId: "", delta: "", reason: "" });
  const [sim, setSim] = useState({ robloxUserId: "", flightNumber: "" });
  const [simOut, setSimOut] = useState("");

  const headers = { "x-admin-passcode": pass };

  const load = useCallback(async () => {
    try {
      setData(await api<Overview>("/api/admin/overview", { headers }));
      setError("");
    } catch (e) {
      setError((e as Error).message);
      setData(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pass]);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setError("");
    setNotice("");
    try {
      await fn();
      setNotice(ok);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!data) {
    return (
      <div className="admin">
        <div className="container" style={{ maxWidth: 440, paddingTop: 80 }}>
          <div className="panel">
            <Logo dark />
            <h2 className="mt-16">Staff portal</h2>
            <label className="label" htmlFor="pw">Staff passcode</label>
            <input id="pw" type="password" className="input" value={pass} onChange={(e) => setPass(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void load(); }} />
            {error && <Alert kind="err">{error}</Alert>}
            <button className="btn btn-primary btn-block mt-16" onClick={load} disabled={!pass}>Sign in</button>
          </div>
        </div>
      </div>
    );
  }

  const setStatus = (f: FlightView, status: FlightStatus) =>
    run(() => api(`/api/admin/flights/${f.id}`, { method: "PATCH", headers, json: { status } }), `${f.flight_number} set to ${status}.`);
  const savePass = (p: Pass) => {
    const e = passEdits[p.key];
    if (!e) return;
    const json: Record<string, unknown> = {};
    if (e.id !== undefined) json.gamepass_id = e.id.trim();
    if (e.price !== "") json.price_robux = Number(e.price);
    if (e.monthly !== "") json.monthly_points = Number(e.monthly);
    void run(() => api(`/api/admin/passes/${p.key}`, { method: "PATCH", headers, json }), `${p.label} saved.`);
  };

  return (
    <div className="admin">
      <div className="hdr"><div className="hdr-inner"><Logo /><span style={{ fontWeight: 700 }}>Staff portal</span>
        <div className="hdr-right"><button className="btn btn-outline btn-sm" onClick={() => { setData(null); setPass(""); }}>Lock</button></div></div></div>
      <div className="container mt-24" style={{ paddingBottom: 60 }}>
        {error && <Alert kind="err">{error}</Alert>}
        {notice && <Alert kind="ok">{notice}</Alert>}
        <div className="tabs">
          {(["flights", "import", "passes", "bookings", "points", "vouchers", "checkin"] as const).map((t) => (
            <button key={t} className={`tab${tab === t ? " sel" : ""}`} onClick={() => setTab(t)}>{t === "checkin" ? "Check-in log" : t === "import" ? "Import schedule" : t[0].toUpperCase() + t.slice(1)}</button>
          ))}
        </div>

        {tab === "flights" && (
          <div className="panel scroll-x">
            <h2>Upcoming flights ({data.flights.length})</h2>
            <table className="table">
              <thead><tr><th>FLIGHT</th><th>ROUTE</th><th>DEPARTS (UTC)</th><th>STATUS</th><th /></tr></thead>
              <tbody>
                {data.flights.map((f) => (
                  <tr key={f.id}>
                    <td><b>{f.flight_number}</b></td>
                    <td>{f.origin_code} → {f.destination_code}</td>
                    <td className="nowrap">{fmtDateShort(f.departure_time)} {fmtTime(f.departure_time)}</td>
                    <td>
                      <select className="input" value={f.status} onChange={(e) => void setStatus(f, e.target.value as FlightStatus)}>
                        {["scheduled", "boarding", "departed", "cancelled"].map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="muted">{f.availability.economy + f.availability.premium_economy + f.availability.business + f.availability.first} seats left</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="fine mt-12">Statuses follow the clock automatically (boarding 45 min before departure). Use this table to force Boarding, Departed or Cancelled. Add flights with the Import schedule tab. Flights can only be booked on the day they operate.</p>
          </div>
        )}

        {tab === "import" && <ScheduleImport passcode={pass} onImported={() => void load()} />}

        {tab === "passes" && (
          <div className="panel scroll-x">
            <h2>Game Passes</h2>
            <p className="fine" style={{ marginBottom: 12 }}>
              Create each pass in Roblox (Creator Dashboard → your game → Monetization → Passes), then paste <b>just the number</b> here.
              In the pass link <code>roblox.com/game-pass/<b>12345678</b>/Name</code> the id is 12345678. A pasted link also works, we pull the number out. Leave empty to turn a pass off.
            </p>
            <table className="table">
              <thead><tr><th>PASS</th><th>GAME PASS ID</th><th>PRICE (R$)</th><th>POINTS / MONTH</th><th>STATUS</th><th /></tr></thead>
              <tbody>
                {data.passes.map((p) => {
                  const e = passEdits[p.key] ?? { id: String(p.gamepass_id ?? ""), price: String(p.price_robux), monthly: String(p.monthly_points) };
                  const set = (patch: Partial<typeof e>) => setPassEdits({ ...passEdits, [p.key]: { ...e, ...patch } });
                  return (
                    <tr key={p.key}>
                      <td><b>{p.label}</b><div className="fine">{p.cabin ? `Unlocks ${p.cabin.replace("_", " ")}` : "Membership"}{p.lounge ? " · lounge" : ""}</div></td>
                      <td><input className="input" style={{ minWidth: 150 }} placeholder="e.g. 12345678" value={e.id} onChange={(ev) => set({ id: ev.target.value })} /></td>
                      <td><input className="input" style={{ width: 90 }} value={e.price} onChange={(ev) => set({ price: ev.target.value })} /></td>
                      <td><input className="input" style={{ width: 100 }} value={e.monthly} onChange={(ev) => set({ monthly: ev.target.value })} disabled={!p.key.startsWith("investor")} /></td>
                      <td>{p.gamepass_id ? <span className="chip green">Live</span> : <span className="chip amber">Needs ID</span>}</td>
                      <td><button className="btn btn-primary btn-sm" onClick={() => savePass(p)}>Save</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tab === "bookings" && (
          <div className="panel scroll-x">
            <h2>Latest bookings</h2>
            <table className="table">
              <thead><tr><th>CODE</th><th>PASSENGER</th><th>FLIGHT</th><th>CABIN</th><th>SEAT</th><th>STATUS</th><th>PAID WITH</th></tr></thead>
              <tbody>
                {data.tickets.map((t) => (
                  <tr key={t.id}>
                    <td><b>{t.booking_ref}</b></td><td>{t.roblox_username}</td><td>{t.flight.flight_number} · {fmtDateShort(t.flight.departure_time)}</td>
                    <td>{t.cabin_class}</td><td>{t.seat_number}</td><td>{t.status}</td><td>{t.payment_method}{t.miles_used ? ` (${t.miles_used} mi)` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "points" && (
          <>
            <div className="panel">
              <h2>Adjust a player&apos;s R1zz Points</h2>
              <div className="grid-3">
                <input className="input" placeholder="Roblox user ID" value={grant.robloxUserId} onChange={(e) => setGrant({ ...grant, robloxUserId: e.target.value })} />
                <input className="input" placeholder="Points (negative to remove)" value={grant.delta} onChange={(e) => setGrant({ ...grant, delta: e.target.value })} />
                <input className="input" placeholder="Reason" value={grant.reason} onChange={(e) => setGrant({ ...grant, reason: e.target.value })} />
              </div>
              <button className="btn btn-primary mt-12" onClick={() => run(() => api("/api/admin/miles", { method: "POST", headers, json: { robloxUserId: Number(grant.robloxUserId), delta: Number(grant.delta), reason: grant.reason } }), "Points updated.")}>Apply</button>
            </div>
            <div className="panel scroll-x">
              <h2>Top members</h2>
              <table className="table">
                <thead><tr><th>PLAYER</th><th>ROBLOX ID</th><th>TIER</th><th>LIFETIME</th><th>BALANCE</th></tr></thead>
                <tbody>{data.accounts.map((a) => <tr key={a.roblox_user_id}><td>{a.username}</td><td>{a.roblox_user_id}</td><td>{a.tier}</td><td>{a.lifetime_earned}</td><td><b>{a.balance}</b></td></tr>)}</tbody>
              </table>
            </div>
          </>
        )}

        {tab === "vouchers" && (
          <>
            <div className="panel">
              <h2>Create a voucher</h2>
              <p className="fine">A voucher fully covers one fare up to the cabin you choose.</p>
              <div className="grid-3 mt-12">
                <input className="input" placeholder="CODE (4-24 chars)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
                <select className="input" value={form.max_cabin} onChange={(e) => setForm({ ...form, max_cabin: e.target.value as CabinClass })}>
                  <option value="economy">up to Economy</option><option value="premium_economy">up to Premium Economy</option><option value="business">up to Business</option><option value="first">up to First</option>
                </select>
                <input className="input" type="number" min={1} value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: Number(e.target.value) })} />
              </div>
              <button className="btn btn-primary mt-12" onClick={() => run(() => api("/api/admin/vouchers", { method: "POST", headers, json: form }), "Voucher created.")}>Create voucher</button>
            </div>
            <div className="panel scroll-x">
              <table className="table">
                <thead><tr><th>CODE</th><th>COVERS</th><th>USED</th><th>ACTIVE</th></tr></thead>
                <tbody>{data.vouchers.map((v) => <tr key={v.code}><td><b>{v.code}</b></td><td>up to {v.max_cabin}</td><td>{v.used_count}/{v.max_uses}</td><td>{v.active ? "yes" : "no"}</td></tr>)}</tbody>
              </table>
            </div>
          </>
        )}

        {tab === "checkin" && (
          <>
            <div className="panel">
              <h2>In-game check-in simulator</h2>
              <p className="fine">Runs the exact request the Ticket Person NPC sends, including awarding R1zz Points.</p>
              <div className="grid-2 mt-12">
                <input className="input" placeholder="Roblox user ID" value={sim.robloxUserId} onChange={(e) => setSim({ ...sim, robloxUserId: e.target.value })} />
                <input className="input" placeholder="Flight number (optional)" value={sim.flightNumber} onChange={(e) => setSim({ ...sim, flightNumber: e.target.value.toUpperCase() })} />
              </div>
              <button className="btn btn-primary mt-12" onClick={async () => {
                try {
                  const r = await api("/api/roblox/checkin", { method: "POST", headers, json: { robloxUserId: Number(sim.robloxUserId), flightNumber: sim.flightNumber || undefined, agentName: "Staff Simulator" } });
                  setSimOut(JSON.stringify(r, null, 2));
                  await load();
                } catch (e) { setSimOut((e as Error).message); }
              }}>Run check-in</button>
              {simOut && <pre style={{ background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: 12, fontSize: 12, overflow: "auto", marginTop: 12 }}>{simOut}</pre>}
            </div>
            <div className="panel scroll-x">
              <h2>Recent check-ins</h2>
              <table className="table">
                <thead><tr><th>TIME (UTC)</th><th>PLAYER</th><th>BOOKING</th><th>AGENT</th><th>RESULT</th><th>NOTES</th></tr></thead>
                <tbody>{data.logs.map((l) => (
                  <tr key={l.id}><td className="nowrap">{fmtDateShort(l.created_at)} {fmtTime(l.created_at)}</td><td>{l.roblox_username ?? l.roblox_user_id}</td><td>{l.booking_ref ?? "-"}</td><td>{l.agent_name}</td><td>{l.result}</td><td>{l.notes}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
