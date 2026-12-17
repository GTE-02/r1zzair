"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, writeDraft } from "@/lib/client";
import { fmtDateLong, fmtDateShort, fmtDayChip, fmtDuration, fmtTime12, miles as milesText, robux as robuxText } from "@/lib/format";
import { CABINS, CABIN_LABEL } from "@/lib/types";
import type { CabinClass, DaySummary, FlightView } from "@/lib/types";
import {
  IconArrowRight, IconChevronDown, IconChevronUp, IconInfo, IconPlane, IconSeat, IconShield,
} from "./Icons";
import { TripStrip } from "./Shell";
import { Alert, PageLoader, StatusChip } from "./ui";

const price = (f: FlightView, c: CabinClass) => (c === "first" ? f.first_price_robux : c === "business" ? f.business_price_robux : c === "premium_economy" ? f.premium_economy_price_robux : f.economy_price_robux);
const milesPrice = (f: FlightView, c: CabinClass) => (c === "first" ? f.first_miles_price : c === "business" ? f.business_miles_price : c === "premium_economy" ? f.premium_economy_miles_price : f.economy_miles_price);

export function FlightsView() {
  const params = useSearchParams();
  const router = useRouter();
  const from = (params.get("from") || "").toUpperCase();
  const to = (params.get("to") || "").toUpperCase();
  const date = params.get("date") || "";
  const withMiles = params.get("miles") === "1";

  const [data, setData] = useState<{ flights: FlightView[]; days: DaySummary[] } | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [cabinFor, setCabinFor] = useState<Record<string, CabinClass>>({});
  const [showCabin, setShowCabin] = useState<CabinClass>("economy");
  const [sort, setSort] = useState<"time" | "price">("time");
  const [minShown, setMinShown] = useState(false);

  useEffect(() => {
    setMinShown(false);
    const t = setTimeout(() => setMinShown(true), 1200);
    return () => clearTimeout(t);
  }, [from, to, date]);

  useEffect(() => {
    if (!from || !to || !date) { router.replace("/"); return; }
    setData(null);
    setError("");
    api<{ flights: FlightView[]; days: DaySummary[] }>(`/api/flights/search?from=${from}&to=${to}&date=${date}`)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, [from, to, date, router]);

  const flights = useMemo(() => {
    const list = [...(data?.flights ?? [])];
    if (sort === "price") list.sort((a, b) => price(a, showCabin) - price(b, showCabin));
    return list;
  }, [data, sort, showCabin]);

  function pickDay(d: string) {
    router.replace(`/flights?from=${from}&to=${to}&date=${d}${withMiles ? "&miles=1" : ""}`);
  }

  function select(f: FlightView, cabin: CabinClass) {
    writeDraft({ from, to, date, miles: withMiles, flightId: f.id, cabin, seat: null, voucher: "", extras: {} });
    router.push("/book");
  }

  const sample = data?.flights[0];

  return (
    <>
      <PageLoader active={(!data && !error) || !minShown} />
      <TripStrip>
        <span className="arrow">{from} <IconArrowRight size={16} /> {to}</span>
        <span>{date ? fmtDayChip(date) : ""} · One way</span>
        <span>1 Passenger</span>
      </TripStrip>
      <div className="container">
        <div className="page-head">
          <div className="row gap-16">
            <span className="avatar-city"><IconPlane size={26} /></span>
            <div>
              <h1>Select outbound flight</h1>
              <p>{date ? fmtDateLong(`${date}T12:00:00Z`) : ""}{sample ? ` · To ${sample.destination_city}` : ""}</p>
            </div>
          </div>
        </div>

        {data && (
          <div className="date-strip" role="tablist" aria-label="Choose a day">
            {data.days.map((d) => (
              <button key={d.date} role="tab" aria-selected={d.date === date}
                className={`day${d.date === date ? " sel" : ""}${!d.hasFlights || d.soldOut ? " dim" : ""}`}
                disabled={d.date < new Date().toISOString().slice(0, 10)} onClick={() => pickDay(d.date)}>
                <small>{fmtDayChip(d.date)}</small>
                <strong>{!d.hasFlights ? "No flights" : d.soldOut ? "Sold out" : d.notOpen ? "Opens that day" : `from ${d.fromRobux} Robux`}</strong>
              </button>
            ))}
          </div>
        )}

        {withMiles && (
          <div className="notice"><IconInfo size={18} /> You&apos;re searching with R1zz Points. Miles prices are shown on every fare.</div>
        )}
        <div className="notice"><IconInfo size={18} /> Flights can only be booked on the day they operate. Future flights are shown so you can plan, and open at 00:00 UTC on the day.</div>

        <div className="toolbar">
          <button className="select" onClick={() => setSort((s) => (s === "time" ? "price" : "time"))}>
            Sort: {sort === "time" ? "Departure time" : "Lowest price"}
          </button>
          <span className="spacer" />
          <label className="select">
            Prices for
            <select value={showCabin} onChange={(e) => setShowCabin(e.target.value as CabinClass)} aria-label="Prices for">
              {CABINS.map((c) => <option key={c} value={c}>{CABIN_LABEL[c]}</option>)}
            </select>
          </label>
        </div>

        {error && <Alert kind="err">{error}</Alert>}
        {data && flights.length === 0 && (
          <div className="empty">
            <IconPlane size={48} />
            <h3>No flights on this day</h3>
            <p>Try another day in the strip above, or change your route.</p>
          </div>
        )}

        {flights.map((f) => {
          const selected = cabinFor[f.id] ?? showCabin;
          const left = f.availability[showCabin];
          const isOpen = open === f.id;
          const closed = f.effective_status === "cancelled" || f.effective_status === "departed";
          return (
            <article className="flight" key={f.id}>
              <div className="flight-main" onClick={() => !closed && setOpen(isOpen ? null : f.id)}>
                <div className="times">
                  <div><div className="t">{fmtTime12(f.departure_time)}</div><div className="ap">{f.origin_city} ({f.origin_code})</div></div>
                  <div className="mid"><hr />Nonstop · {fmtDuration(f.duration_minutes)}</div>
                  <div><div className="t">{fmtTime12(f.arrival_time)}</div><div className="ap">{f.destination_city} ({f.destination_code})</div></div>
                </div>
                <div className="row gap-8"><StatusChip status={f.effective_status} /></div>
                <div className="price-col">
                  {closed || left === 0 ? (
                    <span className="sold-out">{closed ? "Closed" : "Sold out"}</span>
                  ) : (
                    <>
                      <div className="from">{CABIN_LABEL[showCabin]} from</div>
                      <div className="amt">{robuxText(price(f, showCabin))}</div>
                      {price(f, showCabin) > 0 && <div className="from">or {milesText(milesPrice(f, showCabin))}</div>}
                    </>
                  )}
                  <div style={{ marginTop: 6 }}>{isOpen ? <IconChevronUp size={20} /> : <IconChevronDown size={20} />}</div>
                </div>
              </div>
              <div className="flight-meta">
                <span>{f.flight_number}</span>
                <span>Operated by R1zz Air</span>
                <span>{f.aircraft}</span>
                <span>Gate {f.gate} · {f.terminal}</span>
              </div>

              {isOpen && (
                <div className="fare-panel">
                  <div className="cabin-tabs" role="tablist">
                    {CABINS.map((c) => {
                      const soldOut = f.availability[c] === 0;
                      return (
                        <button key={c} role="tab" aria-selected={selected === c}
                          className={`cabin-tab${selected === c ? " sel" : ""}${soldOut ? " off" : ""}`}
                          onClick={() => setCabinFor((m) => ({ ...m, [f.id]: c }))}>
                          <strong>{CABIN_LABEL[c]}</strong>
                          <span>{soldOut ? "Sold out" : `from ${robuxText(price(f, c))}`}</span>
                        </button>
                      );
                    })}
                  </div>
                  {!f.bookable && !closed && (
                    <div className="alert info" style={{ marginTop: 0 }}>
                      <IconInfo size={18} /> Booking for {f.flight_number} opens on {fmtDateShort(f.opens_at)} (00:00 UTC) and closes at departure.
                    </div>
                  )}
                  <div className={`fare-card${f.availability[selected] === 0 ? " sold" : ""}`}>
                    <div className="fh">
                      <IconSeat size={20} />
                      <div>Standard<small>{f.availability[selected] === 0 ? "Sold out" : `${f.availability[selected]} seats left`}</small></div>
                    </div>
                    <div className="fb">
                      <div className="big">{robuxText(price(f, selected))}</div>
                      <div className="sub">{price(f, selected) > 0 ? `or ${milesText(milesPrice(f, selected))}` : "One way · Per adult"}</div>
                      <ul className="fare-list">
                        <li><IconShield size={14} /> Seat selection in My Trips</li>
                        <li><IconPlane size={14} /> Earn R1zz Points at check-in</li>
                        {price(f, selected) > 0 && <li><IconShield size={14} /> One-time permanent pass: fly this cabin for life</li>}
                      </ul>
                      <button className="btn btn-primary btn-block mt-16" disabled={f.availability[selected] === 0 || !f.bookable}
                        onClick={() => select(f, selected)}>
                        {f.availability[selected] === 0 ? (f.cabins_offered.includes(selected) ? "Sold out" : "Not offered") : !f.bookable ? "Opens on flight day" : "Select Standard"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}
