"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import type { CabinClass } from "@/lib/types";
import { Alert, Loader } from "./ui";

const AISLE_AFTER: Record<CabinClass, string> = { first: "A", business: "C", premium_economy: "C", economy: "C" };

export function SeatMap({ flightId, cabin, current, onPick }: {
  flightId: string; cabin: CabinClass; current?: string | null; onPick: (seat: string) => void;
}) {
  const [seats, setSeats] = useState<{ seat: string; taken: boolean }[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ seats: { seat: string; taken: boolean }[] }>(`/api/flights/${flightId}/seats?cabin=${cabin}`)
      .then((r) => setSeats(r.seats))
      .catch((e) => setError((e as Error).message));
  }, [flightId, cabin]);

  if (error) return <Alert kind="err">{error}</Alert>;
  if (!seats) return <Loader inline text="Loading seats..." />;

  const rows = new Map<string, { seat: string; taken: boolean }[]>();
  for (const s of seats) {
    const row = s.seat.slice(0, -1);
    rows.set(row, [...(rows.get(row) ?? []), s]);
  }

  return (
    <>
      <div className="seatmap">
        {[...rows.entries()].map(([row, list]) => (
          <div className="seat-row" key={row}>
            <span className="rn">{row}</span>
            {list.map((s) => {
              const letter = s.seat.slice(-1);
              const isMine = s.seat === current;
              const gapBefore = list.findIndex((x) => x.seat === s.seat) > 0 &&
                list[list.findIndex((x) => x.seat === s.seat) - 1].seat.slice(-1) === AISLE_AFTER[cabin];
              return (
                <button key={s.seat} type="button"
                  className={`seat${s.taken && !isMine ? " taken" : ""}${isMine ? " mine" : ""}${gapBefore ? " aisle" : ""}`}
                  disabled={s.taken && !isMine}
                  aria-label={`Seat ${s.seat}${s.taken && !isMine ? " (taken)" : ""}`}
                  onClick={() => onPick(s.seat)}>
                  {letter}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="legend">
        <span><i /> Available</span>
        <span><i style={{ background: "#e6e3ee", borderColor: "#e6e3ee" }} /> Taken</span>
        <span><i style={{ background: "var(--brand)", borderColor: "var(--brand)" }} /> Your seat</span>
      </div>
    </>
  );
}
