"use client";
import type { ReactNode } from "react";
import { IconPlane, IconX } from "./Icons";

export function Loader({ text = "Loading, please wait." }: { text?: string }) {
  return (
    <div className="loader" role="status">
      <IconPlane size={64} />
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
