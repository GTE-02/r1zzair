"use client";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { IconPlane, IconX } from "./Icons";

/* ---------------- Loading animation: outlined plane, speed lines, drifting clouds ---------------- */

const CLOUDS: { top: string; w: string; dur: string; delay: string; x: string; light?: boolean }[] = [
  { top: "-3%", w: "22vw", dur: "26s", delay: "-9s", x: "55vw" },
  { top: "63%", w: "15vw", dur: "20s", delay: "-4s", x: "18vw" },
  { top: "84%", w: "9vw", dur: "17s", delay: "-12s", x: "78vw", light: true },
  { top: "50%", w: "6vw", dur: "14s", delay: "-6s", x: "56vw", light: true },
  { top: "22%", w: "8vw", dur: "23s", delay: "-15s", x: "12vw", light: true },
];

function CloudShape({ id, light }: { id: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 130 74" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={light ? "#d9d3f3" : "#a99be0"} stopOpacity={light ? 0.55 : 0.95} />
          <stop offset="1" stopColor={light ? "#efecf9" : "#d4ccf1"} stopOpacity={light ? 0.35 : 0.7} />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id})`}
        d="M30 70 H98 a22 22 0 0 0 4-43.6 A32 32 0 0 0 44 20 A25 25 0 0 0 30 70 Z"
      />
    </svg>
  );
}

/** Full-screen "Loading, please wait" animation. */
export function FlightLoader({ leaving }: { leaving?: boolean }) {
  return (
    <div className={`flyload${leaving ? " leaving" : ""}`} role="status" aria-live="polite">
      <span className="sr-only">Loading, please wait.</span>
      {CLOUDS.map((c, i) => (
        <div
          key={i}
          className="flyload-cloud"
          style={{ top: c.top, width: c.w, animationDuration: c.dur, animationDelay: c.delay, ["--x" as string]: c.x }}
        >
          <CloudShape id={`flc${i}`} light={c.light} />
        </div>
      ))}
      <svg className="flyload-plane" viewBox="240 140 550 500" aria-hidden="true">
        <g fill="none" stroke="#8a82d0" strokeWidth="30" strokeLinecap="round">
          <line className="flyload-line l1" x1="-130" y1="330" x2="205" y2="330" />
          <line className="flyload-line l2" x1="40" y1="480" x2="205" y2="480" />
          <line className="flyload-dot" x1="225" y1="612" x2="226" y2="612" />
        </g>
        <path
          fill="none"
          stroke="#190046"
          strokeWidth="48"
          strokeLinejoin="round"
          strokeLinecap="round"
          d="M765 410 C765 380 730 362 690 362 L548 362 L470 218 Q455 190 425 196 Q405 205 410 235 L430 350 L345 365 L300 325 L262 318 L262 380 L300 398 L262 420 L262 490 L300 480 L345 428 L425 440 L402 590 Q395 625 425 620 Q445 612 470 580 L548 460 L690 460 C730 460 765 440 765 410 Z"
        />
      </svg>
    </div>
  );
}

/** Mounts the full-screen animation while `active`, and fades it out afterwards. */
export function PageLoader({ active }: { active: boolean }) {
  const [mounted, setMounted] = useState(active);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (active) {
      setMounted(true);
      setLeaving(false);
      return;
    }
    setLeaving(true);
    const t = setTimeout(() => {
      setMounted(false);
      setLeaving(false);
    }, 380);
    return () => clearTimeout(t);
  }, [active]);
  return mounted ? <FlightLoader leaving={leaving} /> : null;
}

/** Default loading state: the full-screen animation. `inline` is a small version for inside windows. */
export function Loader({ text = "Loading, please wait.", inline }: { text?: string; inline?: boolean }) {
  if (!inline) return <FlightLoader />;
  return (
    <div className="loader" role="status">
      <IconPlane size={48} />
      <span>{text}</span>
    </div>
  );
}

export function Modal({ children, onClose, wide }: { children: ReactNode; onClose?: () => void; wide?: boolean }) {
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={`modal${wide ? " wide" : ""}`} role="dialog" aria-modal="true">
        {onClose && (
          <button className="x" onClick={onClose} aria-label="Close"><IconX size={16} /></button>
        )}
        {children}
      </div>
    </div>
  );
}

export function Alert({ kind = "info", children }: { kind?: "err" | "ok" | "info"; children: ReactNode }) {
  return <div className={`alert ${kind}`}>{children}</div>;
}

export function StatusChip({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    scheduled: ["On time", "green"],
    boarding: ["Boarding", "amber"],
    departed: ["Departed", ""],
    cancelled: ["Cancelled", "red"],
    confirmed: ["Confirmed", "green"],
    checked_in: ["Checked in", "dark"],
    pending_payment: ["Awaiting payment", "amber"],
  };
  const [label, cls] = map[status] ?? [status, ""];
  return <span className={`chip ${cls}`}>{label}</span>;
}
