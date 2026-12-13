"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { fmtDateShort, fmtTime } from "@/lib/format";
import { SCHEDULE_ZONES, resolveTimes } from "@/lib/schedule-import";
import type { ImportRow } from "@/lib/schedule-import";
import { IconCheckCircle, IconLoader, IconPlane } from "./Icons";
import { Alert } from "./ui";

interface ParseResult { rows: ImportRow[]; warnings: string[]; tz: string }

export function ScheduleImport({ passcode, onImported }: { passcode: string; onImported: () => void }) {
  const [tz, setTz] = useState("UTC");
  const [file, setFile] = useState<File | null>(null);
  const [pasted, setPasted] = useState("");
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [include, setInclude] = useState<Record<string, boolean>>({});
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const headers = { "x-admin-passcode": passcode };

  async function read() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.set("tz", tz);
      if (file) form.set("file", file);
      if (pasted.trim()) form.set("text", pasted);
      const res = await api<ParseResult>("/api/admin/schedule/parse", { method: "POST", headers, body: form });
      setRows(res.rows);
      setWarnings(res.warnings);
      const inc: Record<string, boolean> = {};
      for (const r of res.rows) inc[r.key] = !r.exists && Boolean(r.date) && Boolean(r.dep);
      setInclude(inc);
    } catch (e) {
      setError((e as Error).message);
      setRows(null);
    } finally {
      setBusy(false);
    }
  }

  function edit(key: string, patch: Partial<ImportRow>) {
    setRows((list) => (list ? list.map((r) => (r.key === key ? { ...r, ...patch } : r)) : list));
  }

  const chosen = (rows ?? []).filter((r) => include[r.key]);

  async function save() {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ inserted: number; alreadyThere: number; skippedPast: number }>("/api/admin/schedule/commit", {
        method: "POST", headers, json: { tz, rows: chosen },
      });
      setNotice(
        `Imported ${res.inserted} flight${res.inserted === 1 ? "" : "s"}.` +
        (res.alreadyThere ? ` ${res.alreadyThere} already existed.` : "") +
        (res.skippedPast ? ` ${res.skippedPast} were in the past and skipped.` : "")
      );
      setRows(null);
      setFile(null);
      setPasted("");
      onImported();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function utcPreview(r: ImportRow): string {
    try {
      if (!r.date || !r.dep || !r.arr) return "-";
      const t = resolveTimes(r, tz);
      return `${fmtDateShort(t.departure.toISOString())} ${fmtTime(t.departure.toISOString())} UTC`;
    } catch {
      return "-";
    }
  }

  return (
    <>
      <div className="panel">
        <h2>Import a flight schedule</h2>
        <p className="fine" style={{ marginBottom: 12 }}>
          Upload your schedule PDF. We read only the <b>date, flight number, route, times and aircraft</b> and ignore crew numbers and hosts.
          You review everything before it is saved. Flights can then only be booked on the day they operate.
        </p>
        <div className="grid-2">
          <div>
            <label className="label" htmlFor="sch-file">Schedule PDF</label>
            <input id="sch-file" className="input" type="file" accept="application/pdf,.pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <div>
            <label className="label" htmlFor="sch-tz">The times in the PDF are in</label>
            <select id="sch-tz" className="input" value={tz} onChange={(e) => setTz(e.target.value)}>
              {SCHEDULE_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
            </select>
          </div>
        </div>
        <details className="mt-12">
          <summary className="fine" style={{ cursor: "pointer", fontWeight: 700 }}>Or paste the schedule text instead</summary>
          <textarea className="input mt-8" rows={6} placeholder={"December 12TH 2026\nRZ791 (Los Angeles -> Phoenix)\n5:00PM -> 6:00PM\nAirbus A321NEO"} value={pasted} onChange={(e) => setPasted(e.target.value)} />
        </details>
        {error && <Alert kind="err">{error}</Alert>}
        {notice && <Alert kind="ok"><IconCheckCircle size={18} /> {notice}</Alert>}
        <button className="btn btn-primary mt-12" disabled={busy || (!file && !pasted.trim())} onClick={read}>
          {busy && !rows ? <IconLoader size={18} /> : <IconPlane size={18} />} Read schedule
        </button>
      </div>

      {rows && (
        <div className="panel scroll-x">
          <h2>{rows.length} flight{rows.length === 1 ? "" : "s"} found</h2>
          {warnings.map((w) => <Alert key={w} kind="info">{w}</Alert>)}
          <p className="fine" style={{ marginBottom: 10 }}>
            Check each row and fix anything marked in amber. Times below are exactly as written in the PDF ({SCHEDULE_ZONES.find((z) => z.id === tz)?.label}); the last column shows when the flight departs in UTC, which is what the website shows.
          </p>
          <table className="table">
            <thead>
              <tr><th /><th>DATE</th><th>FLIGHT</th><th>FROM</th><th>TO</th><th>DEP</th><th>ARR</th><th>AIRCRAFT</th><th>DEPARTS (UTC)</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} style={r.exists ? { opacity: 0.55 } : undefined}>
                  <td><input type="checkbox" checked={Boolean(include[r.key])} onChange={(e) => setInclude({ ...include, [r.key]: e.target.checked })} aria-label={`Import ${r.flight_number}`} /></td>
                  <td><input className="input" style={{ width: 132 }} type="date" value={r.date} onChange={(e) => edit(r.key, { date: e.target.value })} /></td>
                  <td style={{ minWidth: 100 }}>
                    <input className="input" style={{ width: 88 }} value={r.flight_number} onChange={(e) => edit(r.key, { flight_number: e.target.value.toUpperCase() })} />
                    {r.exists && <div className="chip" style={{ marginTop: 4 }}>Already added</div>}
                    {r.cabins_offered.length === 1 && <div className="chip" style={{ marginTop: 4 }}>Economy only</div>}
                    {r.issues.map((i) => <div key={i} className="chip amber" style={{ marginTop: 4, textTransform: "none", letterSpacing: 0, maxWidth: 230, whiteSpace: "normal" }}>{i}</div>)}
                  </td>
                  <td>
                    <div className="row gap-8">
                      <input className="input" style={{ width: 54 }} maxLength={3} value={r.origin_code} onChange={(e) => edit(r.key, { origin_code: e.target.value.toUpperCase() })} />
                      <input className="input" style={{ width: 112 }} value={r.origin_name} onChange={(e) => edit(r.key, { origin_name: e.target.value })} />
                    </div>
                  </td>
                  <td>
                    <div className="row gap-8">
                      <input className="input" style={{ width: 54 }} maxLength={3} value={r.destination_code} onChange={(e) => edit(r.key, { destination_code: e.target.value.toUpperCase() })} />
                      <input className="input" style={{ width: 112 }} value={r.destination_name} onChange={(e) => edit(r.key, { destination_name: e.target.value })} />
                    </div>
                  </td>
                  <td><input className="input" style={{ width: 90 }} type="time" value={r.dep} onChange={(e) => edit(r.key, { dep: e.target.value })} /></td>
                  <td><input className="input" style={{ width: 90 }} type="time" value={r.arr} onChange={(e) => edit(r.key, { arr: e.target.value })} /></td>
                  <td><input className="input" style={{ width: 150 }} value={r.aircraft} onChange={(e) => edit(r.key, { aircraft: e.target.value })} /></td>
                  <td className="nowrap">{utcPreview(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row between mt-16" style={{ flexWrap: "wrap", gap: 12 }}>
            <span className="fine">{chosen.length} selected. Flights that already exist or have already landed are skipped.</span>
            <button className="btn btn-primary" disabled={busy || chosen.length === 0} onClick={save}>
              {busy ? <IconLoader size={18} /> : <IconCheckCircle size={18} />} Import {chosen.length} flight{chosen.length === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
