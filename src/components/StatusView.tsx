"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { fmtDateLong, fmtDuration, fmtTime, isoDate } from "@/lib/format";
import type { FlightView } from "@/lib/types";
import { IconLoader, IconPlane, IconSearch } from "./Icons";
import { Alert, StatusChip } from "./ui";

export function StatusView() {
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
  const [flights, setFlights] = useState<FlightView[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function search() {
    setBusy(true);
    setError("");
    try {
      const q = new URLSearchParams({ number: number.trim().toUpperCase() });
      if (date) q.set("date", date);
      const r = await api<{ flights: FlightView[] }>(`/api/flights/status?${q}`);
      setFlights(r.flights);
    } catch (e) {
      setError((e as Error).message);
      setFlights(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container">
      <div className="steps-title"><h1>Flight Status</h1><p>Check whether your R1zz Air flight is on time, boarding or departed.</p></div>
      <div className="panel mt-24">
        <div className="form-grid" style={{ marginTop: 0, gridTemplateColumns: "1fr 1fr auto", alignItems: "end" }}>
          <div>
            <label className="label" htmlFor="fn">Flight number</label>
            <input id="fn" className="input" placeholder="e.g. RZ101" value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === "Enter") void search(); }} />
          </div>
          <div>
            <label className="label" htmlFor="fd">Date (optional)</label>
            <input id="fd" type="date" className="input" min={isoDate(new Date())} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <button className="btn btn-primary" disabled={busy || number.trim().length < 4} onClick={search}>
            {busy ? <IconLoader size={18} /> : <IconSearch size={18} />} Search
          </button>
        </div>
      </div>
      {error && <Alert kind="err">{error}</Alert>}
      {flights && flights.length === 0 && <div className="empty"><IconPlane size={44} /><h3>No flights found</h3><p>Check the flight number and try again.</p></div>}
      <div className="mt-24">
        {(flights ?? []).map((f) => (
          <article className="flight" key={f.id}>
            <div className="flight-main" style={{ cursor: "default" }}>
              <div className="times">
                <div><div className="t">{fmtTime(f.departure_time)}</div><div className="ap">{f.origin_city} ({f.origin_code})</div></div>
                <div className="mid"><hr />{fmtDuration(f.duration_minutes)}</div>
                <div><div className="t">{fmtTime(f.arrival_time)}</div><div className="ap">{f.destination_city} ({f.destination_code})</div></div>
              </div>
              <div><StatusChip status={f.effective_status} /></div>
              <div className="price-col"><div className="from">{f.flight_number}</div><div className="from">{fmtDateLong(f.departure_time)}</div></div>
            </div>
            <div className="flight-meta"><span>{f.aircraft}</span><span>Gate {f.gate} · {f.terminal}</span><span>All times UTC</span></div>
          </article>
        ))}
      </div>
    </div>
  );
}
