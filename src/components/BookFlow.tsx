"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, readDraft, writeDraft } from "@/lib/client";
import type { BookingDraft } from "@/lib/client";
import { fmtDateLong, fmtDuration, fmtTime, miles as milesText, robux as robuxText } from "@/lib/format";
import { CABIN_LABEL } from "@/lib/types";
import type { FlightView, TicketWithFlight } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import {
  IconArrowRight, IconBag, IconChevronLeft, IconCoin, IconCrown, IconLeaf, IconLoader, IconPlane, IconShield,
  IconStar, IconTicket,
} from "./Icons";
import { SeatMap } from "./SeatMap";
import { TripStrip } from "./Shell";
import { Alert, Loader, Modal } from "./ui";

type Step = "passenger" | "extras" | "payment";
type Method = "robux" | "miles" | "voucher";

export function BookFlow() {
  const router = useRouter();
  const { session, account, ready, openSignIn, setAccount } = useAuth();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [flight, setFlight] = useState<FlightView | null>(null);
  const [step, setStep] = useState<Step>("passenger");
  const [promo, setPromo] = useState(true);
  const [extras, setExtras] = useState({ priority: false, bag: false, protection: false, carbon: false });
  const [seat, setSeat] = useState<string | null>(null);
  const [seatOpen, setSeatOpen] = useState(false);
  const [method, setMethod] = useState<Method>("robux");
  const [voucher, setVoucher] = useState("");
  const [voucherOk, setVoucherOk] = useState<null | boolean>(null);
  const [voucherMsg, setVoucherMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<null | "confirmed" | "reserving">(null);
  const [savedPay, setSavedPay] = useState("");

  useEffect(() => { window.scrollTo({ top: 0 }); }, [step]);

  useEffect(() => {
    const d = readDraft();
    if (!d.flightId || !d.cabin) { router.replace("/"); return; }
    setDraft(d);
    if (d.extras) setExtras({ priority: false, bag: false, protection: false, carbon: false, ...d.extras });
    if (d.seat) setSeat(d.seat);
    api<{ flight: FlightView }>(`/api/flights/${d.flightId}`)
      .then((r) => setFlight(r.flight))
      .catch((e) => setError((e as Error).message));
  }, [router]);

  if (!draft || !draft.cabin) return error ? <div className="container"><Alert kind="err">{error}</Alert></div> : <Loader />;
  if (!flight) return error ? <div className="container mt-24"><Alert kind="err">{error}</Alert><Link className="btn btn-outline mt-16" href="/">Start again</Link></div> : <Loader />;

  const cabin = draft.cabin;
  const priceR = cabin === "first" ? flight.first_price_robux : cabin === "business" ? flight.business_price_robux : cabin === "premium_economy" ? flight.premium_economy_price_robux : flight.economy_price_robux;
  const priceM = cabin === "first" ? flight.first_miles_price : cabin === "business" ? flight.business_miles_price : cabin === "premium_economy" ? flight.premium_economy_miles_price : flight.economy_miles_price;
  const free = priceR === 0;
  const canMiles = !free && (account?.balance ?? 0) >= priceM;
  const total = method === "miles" ? milesText(priceM) : method === "voucher" && voucherOk ? "Covered by voucher" : robuxText(priceR);

  function toggle(key: keyof typeof extras) {
    const next = { ...extras, [key]: !extras[key] };
    setExtras(next);
    writeDraft({ extras: next });
  }

  async function applyVoucher() {
    setVoucherOk(null);
    setVoucherMsg("");
    try {
      const r = await api<{ valid: boolean; message: string }>("/api/vouchers/validate", { method: "POST", json: { code: voucher, cabin } });
      setVoucherOk(r.valid);
      setVoucherMsg(r.message);
    } catch (e) {
      setVoucherOk(false);
      setVoucherMsg((e as Error).message);
    }
  }

  async function confirm() {
    setError("");
    setBusy(true);
    try {
      const body = {
        flightId: flight!.id, cabin, seat, extras,
        method: free ? "robux" : method,
        voucher: method === "voucher" ? voucher : undefined,
      };
      const res = await api<{ booking: TicketWithFlight }>("/api/bookings", { method: "POST", json: body });
      setSaving(res.booking.status === "pending_payment" ? "reserving" : "confirmed");
      setSavedPay(res.booking.payment_method);
      if (res.booking.miles_used > 0 && account) setAccount({ ...account, balance: account.balance - res.booking.miles_used });
      writeDraft(null);
      setTimeout(() => router.push(`/confirmation/${res.booking.booking_ref}`), 1700);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <TripStrip>
        <span className="arrow">{flight.origin_code} <IconArrowRight size={16} /> {flight.destination_code}</span>
        <span>{fmtDateLong(flight.departure_time)} · One way</span>
        <span>1 Passenger</span>
      </TripStrip>

      <div className="container">
        {/* ---------------- Step 1: passenger ---------------- */}
        {step === "passenger" && (
          <>
            <div className="steps-title">
              <h1>Passenger information</h1>
              <p>Please enter the information for each passenger on this booking.</p>
            </div>
            {ready && !session ? (
              <div className="banner-points">
                <strong>R1zz Points</strong>
                <span className="grow">Sign in to R1zz Points to complete this step faster</span>
                <button className="btn btn-outline" style={{ background: "transparent", color: "#fff", borderColor: "#fff" }} onClick={() => openSignIn()}>Sign in</button>
              </div>
            ) : session && promo ? (
              <div className="banner-points">
                <strong>R1zz Points</strong>
                <span className="grow">Signed in as {session.username} · {(account?.balance ?? 0).toLocaleString("en-US")} mi</span>
              </div>
            ) : null}

            <h2 className="section-title">Passenger 1</h2>
            <p><b>Adult (12 years or older)</b></p>
            <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              Passenger information must match the Roblox account that will travel. Once the booking is complete, this information can&apos;t be changed. It is required to issue your boarding pass and to check in at the gate in the R1zz Air game.
            </p>
            <div className="form-grid">
              <div>
                <label className="label" htmlFor="p-user">Roblox username*</label>
                <input id="p-user" className="input" readOnly value={session?.username ?? ""} placeholder="Sign in to fill this in" />
                <div className="hint">Your username, not your display name.</div>
              </div>
              <div>
                <label className="label" htmlFor="p-id">Roblox ID*</label>
                <input id="p-id" className="input" readOnly value={session?.robloxUserId ?? ""} placeholder="Filled in automatically" />
                <div className="hint">Numbers only. Found in your Roblox profile link.</div>
              </div>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={promo} onChange={(e) => setPromo(e.target.checked)} />
              <span>I want to receive promotions and news from R1zz Air.*<br /><span className="hint" style={{ fontWeight: 500 }}>By accepting you agree to our Privacy Policy and Terms and Conditions.</span></span>
            </label>
            <hr className="divider" />
            <div className="nav-row">
              <Link href={`/flights?from=${flight.origin_code}&to=${flight.destination_code}&date=${flight.departure_time.slice(0, 10)}`} className="back"><IconChevronLeft size={16} /> Back to itinerary</Link>
              <button className="btn btn-primary" style={{ minWidth: 240 }} disabled={!session}
                onClick={() => (session ? setStep("extras") : openSignIn())}>Continue</button>
            </div>
          </>
        )}

        {/* ---------------- Step 2: itinerary + extras ---------------- */}
        {step === "extras" && (
          <>
            <h2 className="section-title" style={{ marginTop: 30 }}>Travel itinerary</h2>
            <div className="itinerary">
              <span className="avatar-city"><IconPlane size={24} /></span>
              <div className="route">
                <div><strong>Outbound flight · {fmtDateLong(flight.departure_time)}</strong><div className="muted">Nonstop · {fmtDuration(flight.duration_minutes)}</div></div>
                <div className="grow" />
                <div className="right"><strong>{flight.origin_city} ({flight.origin_code})</strong><div className="muted">{fmtTime(flight.departure_time)} UTC</div></div>
                <IconArrowRight size={18} />
                <div><strong>{flight.destination_city} ({flight.destination_code})</strong><div className="muted">{fmtTime(flight.arrival_time)} UTC</div></div>
              </div>
              <div className="right"><span className="chip">{CABIN_LABEL[cabin]} · Standard</span><div className="hint">{flight.flight_number} · {flight.aircraft}</div></div>
            </div>

            <h2 className="section-title">Passengers on this booking</h2>
            <p className="muted" style={{ fontSize: 13 }}>These are the passengers who will be travelling. Please verify their information before continuing. You can select or change seats any time in My Trips.</p>
            <div className="panel mt-12" style={{ maxWidth: 360 }}>
              <strong>{session?.username}</strong>
              <div className="muted" style={{ fontSize: 12 }}>Adult · ID {session?.robloxUserId}</div>
              <div className="row between mt-12">
                <span className="hint">{seat ? `Seat ${seat}` : "No seat selected"}</span>
                <button className="btn btn-outline btn-sm" onClick={() => setSeatOpen(true)}>{seat ? "Change seat" : "Select seat"}</button>
              </div>
            </div>

            <div className="extras-wrap">
              <h2 className="section-title" style={{ margin: 0 }}>Make your trip even better</h2>
              <p className="muted" style={{ fontSize: 13 }}>Add these extras to your booking for just a little more.</p>
              <div className="extras-grid">
                {([
                  ["priority", "Priority boarding", "Board first and settle in before everyone else.", <IconCrown key="i" size={22} />, true],
                  ["bag", "Extra checked bag", "Add a 23kg bag for less than you'd pay at the airport.", <IconBag key="i" size={22} />, false],
                  ["protection", "Trip protection", "Get covered for cancellations, delays and lost baggage.", <IconShield key="i" size={22} />, false],
                ] as const).map(([key, title, text, icon, popular]) => (
                  <div className="extra" key={key}>
                    {popular && <span className="chip dark pop">Popular</span>}
                    <span className="icon-circle">{icon}</span>
                    <h4>{title}</h4>
                    <p>{text}</p>
                    <div className="foot"><span>Included</span><button className={`btn-toggle${extras[key] ? " on" : ""}`} onClick={() => toggle(key)}>{extras[key] ? "Added" : "Add"}</button></div>
                  </div>
                ))}
              </div>
              <div className="carbon">
                <span className="icon-circle"><IconLeaf size={22} /></span>
                <div className="grow">
                  <div style={{ fontSize: 13 }}>The estimated carbon footprint of this trip is 1,055kg CO2e. Offset it by supporting certified climate projects that reduce, remove or avoid an equal amount of emissions.</div>
                  <div className="radios">
                    <label><input type="radio" name="carbon" checked={extras.carbon} onChange={() => { setExtras({ ...extras, carbon: true }); writeDraft({ extras: { ...extras, carbon: true } }); }} /> Yes, offset my carbon emissions (free)</label>
                    <label><input type="radio" name="carbon" checked={!extras.carbon} onChange={() => { setExtras({ ...extras, carbon: false }); writeDraft({ extras: { ...extras, carbon: false } }); }} /> No, I don&apos;t want to offset my emissions</label>
                  </div>
                </div>
                <div className="right"><div className="hint">Total cost</div><strong>Free</strong><div className="hint">(per passenger)</div></div>
              </div>
            </div>

            <h2 className="section-title">Booking cost</h2>
            <div className="panel">
              <div className="cost">
                <div className="cost-left">
                  <div className="tag">AIRFARE</div>
                  <div className="cost-line"><span>One way (1 adult)</span><span>{robuxText(priceR)}</span></div>
                </div>
                <div className="cost-right">
                  <div className="cost-line"><span>Subtotal (R1zz Air fare)</span><span>{robuxText(priceR)}</span></div>
                  <div className="cost-line"><span>Taxes and fees</span><span>Included</span></div>
                  <div className="cost-total"><span>Total</span><span>{robuxText(priceR)}</span></div>
                </div>
              </div>
            </div>
            <p className="fine mt-12">By continuing, you accept and confirm that all the information in this booking is correct and that you want to proceed with this purchase.</p>
            <div className="nav-row">
              <button className="back" onClick={() => setStep("passenger")}><IconChevronLeft size={16} /> Back</button>
              <button className="btn btn-primary" style={{ minWidth: 260 }} onClick={() => setStep("payment")}>Continue to payment</button>
            </div>
          </>
        )}

        {/* ---------------- Step 3: payment ---------------- */}
        {step === "payment" && (
          <>
            <div className="steps-title"><h1>Payment</h1><p>Choose how you&apos;d like to pay for this flight.</p></div>
            <div className="pay-layout">
              <div>
                <button type="button" className={`pay-opt${method === "miles" ? " sel" : ""}${!canMiles ? " off" : ""}`} style={{ width: "100%", textAlign: "left" }}
                  disabled={!canMiles} onClick={() => setMethod("miles")}>
                  <span className="icon-circle"><IconStar size={20} /></span>
                  <span><strong>R1zz Points</strong><small>{free ? "Miles can't be used for this fare" : canMiles ? `Pay ${milesText(priceM)} · You have ${(account?.balance ?? 0).toLocaleString("en-US")}` : `You need ${milesText(priceM)} · You have ${(account?.balance ?? 0).toLocaleString("en-US")}`}</small></span>
                  <span className="dot" />
                </button>
                <button type="button" className={`pay-opt${method === "robux" ? " sel" : ""}`} style={{ width: "100%", textAlign: "left" }} onClick={() => setMethod("robux")}>
                  <span className="icon-circle"><IconCoin size={20} /></span>
                  <span><strong>Robux</strong><small>{free ? "This fare is free" : `One-time ${robuxText(priceR)} permanent pass. Already own it? You're confirmed instantly.`}</small></span>
                  <span className="dot" />
                </button>
                <button type="button" className={`pay-opt${method === "voucher" ? " sel" : ""}${free ? " off" : ""}`} style={{ width: "100%", textAlign: "left" }}
                  disabled={free} onClick={() => setMethod("voucher")}>
                  <span className="icon-circle"><IconTicket size={20} /></span>
                  <span><strong>Voucher</strong><small>Apply a travel voucher code</small></span>
                  <span className="dot" />
                </button>
                {method === "voucher" && !free && (
                  <>
                    <div className="voucher-box">
                      <input className="input" placeholder="Enter voucher code" value={voucher} onChange={(e) => { setVoucher(e.target.value.toUpperCase()); setVoucherOk(null); }} />
                      <button className="btn btn-outline" disabled={voucher.length < 4} onClick={applyVoucher}>Apply</button>
                    </div>
                    {voucherOk !== null && <p className={voucherOk ? "msg-ok" : "msg-err"} style={{ marginBottom: 12 }}>{voucherMsg}</p>}
                  </>
                )}
                <p className="fine">You&apos;ll only be charged after you confirm the payment.</p>
                {error && <Alert kind="err">{error}</Alert>}
                <button className="btn btn-primary btn-block mt-16" style={{ padding: 16 }}
                  disabled={busy || (method === "voucher" && !free && voucherOk !== true)} onClick={confirm}>
                  {busy ? <IconLoader size={18} /> : null} Confirm payment and continue
                </button>
              </div>
              <div className="panel">
                <div className="tag fine" style={{ fontWeight: 800 }}>AIRFARE</div>
                <div className="cost-line"><span>One way (1 adult)</span><span>{free ? "0 Robux" : method === "miles" ? milesText(priceM) : robuxText(priceR)}</span></div>
                <div className="cost-line"><span>Subtotal</span><span>{free ? "0 Robux" : method === "miles" ? milesText(priceM) : robuxText(priceR)}</span></div>
                <div className="cost-line"><span>Taxes and fees</span><span>Included</span></div>
                <div className="cost-total"><span>Total</span><span>{free ? "0 Robux" : total}</span></div>
                <p className="fine mt-12">Robux and miles are charged from the account signed in to R1zz Air. Make sure your balance covers the total before confirming.</p>
              </div>
            </div>
            <div className="nav-row"><button className="back" onClick={() => setStep("extras")}><IconChevronLeft size={16} /> Back</button></div>
          </>
        )}
      </div>

      {seatOpen && (
        <Modal wide onClose={() => setSeatOpen(false)}>
          <h2>Select your seat</h2>
          <p className="center muted" style={{ fontSize: 13, margin: "6px 0 10px" }}>{CABIN_LABEL[cabin]} · {flight.flight_number}</p>
          <SeatMap flightId={flight.id} cabin={cabin} current={seat} onPick={(s) => { setSeat(s); writeDraft({ seat: s }); setSeatOpen(false); }} />
        </Modal>
      )}

      {saving && (
        <Modal>
          <div className="center">
            <span className="icon-circle lg" style={{ margin: "0 auto" }}><IconCoin size={26} /></span>
            <h2 style={{ marginTop: 14, fontSize: 20 }}>{saving === "confirmed" ? "Booking confirmed" : "Reserving your seat"}</h2>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
              {saving === "confirmed"
                ? <>{savedPay === "miles" ? `Paying ${milesText(priceM)} with your R1zz Points.` : savedPay === "voucher" ? "Voucher applied." : savedPay === "gamepass" ? "Your permanent pass covers this flight." : "Paying 0 Robux with your Roblox account."}</>
                : "Next you'll complete your Robux payment."}
            </p>
            <p className="fine mt-8">Please don&apos;t close this page. This can take a few seconds.</p>
            <div className="progress"><i /></div>
          </div>
        </Modal>
      )}
    </>
  );
}
