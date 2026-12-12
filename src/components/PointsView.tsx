"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { fmtDateShort, fmtTime } from "@/lib/format";
import { TIER_THRESHOLDS } from "@/lib/types";
import type { Account, MilesTx, Pass } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { IconCheckCircle, IconCoin, IconCrown, IconLoader, IconPlane, IconStar } from "./Icons";
import { Alert, Loader } from "./ui";

export function PointsView() {
  const { session, ready, openSignIn } = useAuth();
  const [data, setData] = useState<{ account: Account; transactions: MilesTx[] } | null>(null);
  const [error, setError] = useState("");
  const [passes, setPasses] = useState<Pass[]>([]);
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState<{ kind: "ok" | "err" | "info"; text: string } | null>(null);

  useEffect(() => {
    api<{ passes: Pass[] }>("/api/passes").then((r) => setPasses(r.passes)).catch(() => undefined);
  }, []);

  async function claim() {
    setClaiming(true);
    setClaimMsg(null);
    try {
      const r = await api<{
        owned: string[]; lounge: boolean; confirmed: string[];
        monthly: { points: number; granted: boolean; period: string } | null; account: Account | null;
      }>("/api/points/claim", { method: "POST" });
      const parts: string[] = [];
      if (r.monthly) parts.push(r.monthly.granted ? `+${r.monthly.points.toLocaleString("en-US")} monthly points added.` : "You've already claimed this month's points.");
      if (r.confirmed.length) parts.push(`Confirmed booking${r.confirmed.length > 1 ? "s" : ""} ${r.confirmed.join(", ")}.`);
      if (r.owned.length === 0) parts.push("We didn't find any R1zz Air passes on your account yet.");
      else parts.push(`Passes found: ${r.owned.length}.${r.lounge ? " Lounge access is on." : ""}`);
      setClaimMsg({ kind: r.monthly?.granted || r.confirmed.length ? "ok" : "info", text: parts.join(" ") });
      const fresh = await api<{ account: Account; transactions: MilesTx[] }>("/api/points");
      setData(fresh);
    } catch (e) {
      setClaimMsg({ kind: "err", text: (e as Error).message });
    } finally {
      setClaiming(false);
    }
  }

  useEffect(() => {
    if (!ready || !session) return;
    api<{ account: Account; transactions: MilesTx[] }>("/api/points").then(setData).catch((e) => setError((e as Error).message));
  }, [ready, session]);

  if (!ready) return <Loader />;

  const earn = (
    <div className="earn-grid">
      <div className="panel"><span className="icon-circle"><IconPlane size={20} /></span><h3 className="mt-12">Earn when you fly</h3><p className="muted" style={{ fontSize: 13 }}>Check in online or at the Ticket Person in the game: points on every flight (by default 150 on Economy, 400 on Business and 900 on First).</p></div>
      <div className="panel"><span className="icon-circle"><IconCoin size={20} /></span><h3 className="mt-12">Book with miles</h3><p className="muted" style={{ fontSize: 13 }}>Tick &ldquo;Book with miles&rdquo; when you search and pay for Premium Economy, Business or First with points instead of a pass.</p></div>
      <div className="panel"><span className="icon-circle"><IconStar size={20} /></span><h3 className="mt-12">Climb the tiers</h3><p className="muted" style={{ fontSize: 13 }}>Silver, Gold (2,000), Platinum (5,000) and Diamond (10,000) lifetime points.</p></div>
    </div>
  );

  const shop = passes.length > 0 && (
    <>
      <h2 className="section-title">R1zz Air passes</h2>
      <p className="muted" style={{ fontSize: 13, marginBottom: 14 }}>Buy once on Roblox. Your passes work on the website and in the game.</p>
      <div className="pass-grid">
        {passes.map((p) => (
          <div className="pass-card" key={p.key}>
            <div className="row between" style={{ gap: 10 }}>
              <h3>{p.label}</h3>
              <span className="chip dark">{p.price_robux.toLocaleString("en-US")} R$</span>
            </div>
            <p>{p.description}</p>
            <div className="row gap-8" style={{ flexWrap: "wrap" }}>
              {p.monthly_points > 0 && <span className="chip"><IconStar size={12} /> {p.monthly_points.toLocaleString("en-US")} pts / month</span>}
              {p.lounge && <span className="chip"><IconCrown size={12} /> Lounge access</span>}
              {p.cabin && <span className="chip"><IconPlane size={12} /> Cabin for life</span>}
            </div>
            {p.gamepass_id ? (
              <a className="btn btn-primary btn-sm mt-12" href={`https://www.roblox.com/game-pass/${p.gamepass_id}`} target="_blank" rel="noreferrer">Buy on Roblox</a>
            ) : (
              <span className="fine mt-12" style={{ display: "block" }}>Coming soon</span>
            )}
          </div>
        ))}
      </div>
    </>
  );

  if (!session) {
    return (
      <div className="container">
        <div className="steps-title"><h1>R1zz Points</h1><p>The R1zz Air loyalty program. Your points work on the website and inside the Roblox game.</p></div>
        <div className="points-hero">
          <div><div style={{ fontWeight: 800, fontSize: 22 }}>Join in seconds</div><p style={{ opacity: 0.85, marginTop: 6 }}>Sign in with your Roblox username and start with 250 welcome points.</p></div>
          <div><button className="btn btn-outline btn-block" onClick={() => openSignIn()}>Sign in / Join now</button></div>
        </div>
        {earn}
        {shop}
      </div>
    );
  }

  if (error) return <div className="container mt-24"><Alert kind="err">{error}</Alert></div>;
  if (!data) return <Loader />;

  const { account, transactions } = data;
  const idx = TIER_THRESHOLDS.findIndex((t) => t.tier === account.tier);
  const next = TIER_THRESHOLDS[idx + 1];
  const pct = next ? Math.min(100, Math.round(((account.lifetime_earned - TIER_THRESHOLDS[idx].from) / (next.from - TIER_THRESHOLDS[idx].from)) * 100)) : 100;

  return (
    <div className="container">
      <div className="steps-title"><h1>R1zz Points</h1><p>Welcome back, {session.displayName}.</p></div>
      <div className="points-hero">
        <div>
          <div style={{ fontWeight: 700, opacity: 0.85 }}>Your balance</div>
          <div className="bal">{account.balance.toLocaleString("en-US")}<small>miles</small></div>
          <span className="chip" style={{ marginTop: 12, background: "rgba(255,255,255,0.18)", color: "#fff" }}><IconStar size={14} /> {account.tier} member</span>
        </div>
        <div>
          <div className="row between" style={{ fontWeight: 700, fontSize: 13 }}>
            <span>{account.tier}</span><span>{next ? `${next.tier} at ${next.from.toLocaleString("en-US")}` : "Top tier reached"}</span>
          </div>
          <div className="tier-bar"><i style={{ width: `${pct}%` }} /></div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>{account.lifetime_earned.toLocaleString("en-US")} lifetime points earned</div>
          <div className="row gap-8 mt-12" style={{ fontSize: 12, opacity: 0.9 }}><IconCheckCircle size={16} /> Linked to your Roblox account: points also show up in the game.</div>
        </div>
      </div>
      {earn}
      {shop}
      <div className="panel mt-24">
        <div className="row between" style={{ gap: 14, flexWrap: "wrap" }}>
          <div>
            <h3 style={{ marginBottom: 2 }}>Already bought a pass?</h3>
            <p className="muted" style={{ fontSize: 13 }}>Check your passes to confirm waiting bookings and claim your monthly Investor points (once a month). Your Roblox inventory must be public.</p>
          </div>
          <button className="btn btn-primary" disabled={claiming} onClick={claim}>{claiming ? <IconLoader size={18} /> : <IconCheckCircle size={18} />} Check my passes</button>
        </div>
        {claimMsg && <Alert kind={claimMsg.kind}>{claimMsg.text}</Alert>}
      </div>
      <h2 className="section-title">Activity</h2>
      <div className="panel scroll-x">
        <table className="table">
          <thead><tr><th>DATE</th><th>ACTIVITY</th><th>WHERE</th><th className="right">POINTS</th><th className="right">BALANCE</th></tr></thead>
          <tbody>
            {transactions.map((t) => (
              <tr key={t.id}>
                <td className="nowrap">{fmtDateShort(t.created_at)} {fmtTime(t.created_at)}</td>
                <td>{t.reason}{t.booking_ref ? <span className="muted"> · {t.booking_ref}</span> : null}</td>
                <td>{t.source === "roblox_game" ? "In the game" : t.source === "admin" ? "R1zz Air staff" : "Website"}</td>
                <td className={`right ${t.delta >= 0 ? "plus" : "minus"}`}>{t.delta > 0 ? "+" : ""}{t.delta}</td>
                <td className="right">{t.balance_after ?? ""}</td>
              </tr>
            ))}
            {transactions.length === 0 && <tr><td colSpan={5} className="center muted">No activity yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
