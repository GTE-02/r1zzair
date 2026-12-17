"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, readDraft, writeDraft } from "@/lib/client";
import { addDays, fmtDayChip, isoDate } from "@/lib/format";
import type { Airport } from "@/lib/types";
import {
  IconArrowRight, IconCalendar, IconCard, IconChevronDown, IconChevronLeft, IconChevronRight, IconGrid,
  IconLanding, IconPlane, IconPlus, IconSearch, IconSwap, IconTakeoff, IconUser,
} from "./Icons";
import { Alert, PageLoader } from "./ui";

function Airports({ list, value, onPick, placeholder, label, icon, exclude }: {
  list: Airport[]; value: string; onPick: (code: string) => void; placeholder: string; label: string;
  icon: React.ReactNode; exclude?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const current = list.find((a) => a.code === value);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const shown = list.filter(
    (a) => a.code !== exclude && (a.city.toLowerCase().includes(q.toLowerCase()) || a.code.toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <div className="sf" ref={ref}>
      <span className="icon-circle">{icon}</span>
      <div className="sf-body">
        <span className="sf-label">{label}</span>
        <input
          className="sf-input"
          placeholder={placeholder}
          value={open ? q : current ? `${current.city} (${current.code})` : ""}
          onFocus={() => { setOpen(true); setQ(""); }}
          onChange={(e) => setQ(e.target.value)}
          aria-label={label}
        />
      </div>
      {open && (
        <ul className="suggest">
          {shown.length === 0 && <li style={{ padding: 14 }} className="muted">No airports found</li>}
          {shown.map((a) => (
            <li key={a.code}>
              <button type="button" onClick={() => { onPick(a.code); setOpen(false); }}>
                <span><span className="city">{a.city}</span><small>R1zz Air airport</small></span>
                <span className="code">{a.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function monthGrid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) cells.push(isoDate(new Date(Date.UTC(year, month, d))));
  return cells;
}

function DatePicker({ value, onPick, min, max }: { value: string; onPick: (d: string) => void; min: string; max: string }) {
  const [open, setOpen] = useState(false);
  const base = value || min;
  const [view, setView] = useState({ y: Number(base.slice(0, 4)), m: Number(base.slice(5, 7)) - 1 });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const second = view.m === 11 ? { y: view.y + 1, m: 0 } : { y: view.y, m: view.m + 1 };
  const step = (n: number) => setView((v) => { const d = new Date(Date.UTC(v.y, v.m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const title = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  const month = (y: number, m: number, left: boolean) => (
    <div className="cal-month">
      <div className="cal-head">
        {left ? <button type="button" className="icon-btn" style={{ color: "var(--brand)" }} onClick={() => step(-1)} aria-label="Previous month"><IconChevronLeft size={18} /></button> : <span />}
        <span>{title(y, m)}</span>
        {!left ? <button type="button" className="icon-btn" style={{ color: "var(--brand)" }} onClick={() => step(1)} aria-label="Next month"><IconChevronRight size={18} /></button> : <span />}
      </div>
      <div className="cal-grid">
        {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((d) => <div key={d} className="dow">{d}</div>)}
        {monthGrid(y, m).map((d, i) =>
          d ? (
            <button key={d} type="button" className={`cal-day${d === value ? " sel" : ""}`} disabled={d < min || d > max}
              onClick={() => { onPick(d); setOpen(false); }}>{Number(d.slice(8))}</button>
          ) : <span key={`b${i}`} />
        )}
      </div>
    </div>
  );

  return (
    <div className="sf" ref={ref}>
      <span className="icon-circle"><IconCalendar size={20} /></span>
      <div className="sf-body">
        <span className="sf-label">Departure</span>
        <button type="button" className={`sf-btn${value ? "" : " is-empty"}`} onClick={() => setOpen((o) => !o)}>
          {value ? `${fmtDayChip(value)} · One way` : "Enter flight date"}
        </button>
      </div>
      {open && <div className="calendar">{month(view.y, view.m, true)}{month(second.y, second.m, false)}</div>}
    </div>
  );
}

export function Home() {
  const router = useRouter();
  const [airports, setAirports] = useState<Airport[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState("");
  const [miles, setMiles] = useState(false);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);
  const today = useMemo(() => isoDate(new Date()), []);

  useEffect(() => {
    api<{ airports: Airport[] }>("/api/airports").then((r) => setAirports(r.airports)).catch(() => setError("We couldn't load airports. Please refresh."));
    const d = readDraft();
    if (d.from) setFrom(d.from);
    if (d.to) setTo(d.to);
    if (d.date && d.date >= today) setDate(d.date);
    if (d.miles) setMiles(true);
  }, [today]);

  function search() {
    setError("");
    if (!from || !to) return setError("Choose where you're flying from and to.");
    if (from === to) return setError("Departure and arrival airports must be different.");
    if (!date) return setError("Pick a departure date.");
    writeDraft({ from, to, date, miles });
    setSearching(true);
    router.push(`/flights?from=${from}&to=${to}&date=${date}${miles ? "&miles=1" : ""}`);
  }

  return (
    <>
      <PageLoader active={searching} />
      <section className="hero">
        <div className="container">
          <h1>Where do you want to fly?</h1>
        </div>
        <div style={{ background: "linear-gradient(var(--brand) 0 50%, #fff 50%)" }}>
          <div className="container search-wrap">
            <div className="search-card">
              <div className="search-opts">
                <span className="opt"><IconArrowRight size={18} /> One Way <IconChevronDown size={16} className="muted-chev" /></span>
                <span className="opt"><IconUser size={18} /> 1 Adult <IconChevronDown size={16} className="muted-chev" /></span>
                <label className="opt-check">
                  <input type="checkbox" checked={miles} onChange={(e) => setMiles(e.target.checked)} /> Book with miles
                </label>
                <Link href="/points" className="opt" style={{ fontSize: 14 }}>Advanced search <IconChevronRight size={16} /></Link>
                <span className="spacer" />
                <span className="opt"><IconPlane size={18} /> Stopover <IconChevronRight size={16} /></span>
              </div>
              <div className="search-fields">
                <Airports list={airports} value={from} onPick={setFrom} placeholder="From" label="Departure airport" icon={<IconTakeoff size={20} />} exclude={to} />
                <Airports list={airports} value={to} onPick={setTo} placeholder="To" label="Arrival airport" icon={<IconLanding size={20} />} exclude={from} />
                <DatePicker value={date} onPick={setDate} min={today} max={addDays(today, 150)} />
                <button className="btn-search" onClick={search}><IconSearch size={20} /> Search Flights</button>
              </div>
              {error && <div style={{ padding: "0 28px 18px" }}><Alert kind="err">{error}</Alert></div>}
            </div>
          </div>
        </div>
      </section>

      <div className="container">
        <div className="quick">
          <Link href="/trips"><span className="icon-circle"><IconGrid size={20} /></span> Select seats</Link>
          <Link href="/trips"><span className="icon-circle"><IconPlus size={20} /></span> Request an upgrade</Link>
          <Link href="/trips"><span className="icon-circle"><IconSwap size={20} /></span> Modify itinerary</Link>
          <Link href="/points"><span className="icon-circle"><IconCard size={20} /></span> R1zz Points card</Link>
        </div>

        <div className="promo-wide">
          <div className="promo-box">
            <h2>Fly On our NEW A350</h2>
            <p>Enjoy this beauty on your next flight, with lie-flat First Class seats.</p>
            <Link href="/status" className="btn-ghost-light">Learn more <IconChevronRight size={16} /></Link>
          </div>
        </div>

        <div className="promo-cards">
          <div className="promo-card a">
            <div className="photo" style={{ backgroundImage: "url(/promos/a380.jpg)" }} role="img" aria-label="R1zz Air Airbus A380 in the purple livery" />
            <div className="promo-text">
            <h3>Fly On our KING OF THE SKIES!</h3>
            <p>Cross the sea in comfort on our Boeing 777-300ER to Valkyrie Isles, with a lie-flat First Class cabin.</p>
            <div><Link href="/" className="btn-ghost-light">Book here <IconChevronRight size={16} /></Link></div>
            </div>
          </div>
          <div className="promo-card b">
            <div className="photo" style={{ backgroundImage: "url(/promos/cabin.jpg)" }} role="img" aria-label="R1zz Air First Class cabin with purple mood lighting" />
            <div className="promo-text">
            <h3>BEST new AIRLINE on ROBLOX!</h3>
            <p>Earn R1zz Points every time you fly, in the game and on the website.</p>
            <div><Link href="/points" className="btn-ghost-light">Learn more <IconChevronRight size={16} /></Link></div>
            </div>
          </div>
        </div>

        <div className="offers">
          <div className="offer"><h3>Get the latest offers</h3><p>Sign in to R1zz Points to unlock member fares and bonus miles.</p></div>
          <div className="offer"><h3>Complement your trip</h3><p>Add priority boarding, extra bags and trip protection at checkout.</p></div>
        </div>
      </div>
    </>
  );
}
