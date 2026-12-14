import { DriverBooking } from "./DriverBooking";
import { useDrivers } from "../context/CustomerDrivers";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Gauge, GitCompareArrows, House, Loader2, LockKeyhole, MapPin, Route, ShieldCheck, Sparkles, Star, Tag, Truck, X,
} from "lucide-react";
import { useApp, currency, formatDate } from "../context/AppContext";
import { planRate, type Bike, type Booking } from "../data/seed";
import { Field, Modal, StatusBadge } from "./ui";

export function BikeImage({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className={`bike-image-fallback ${className}`} role="img" aria-label={`${alt} placeholder`}>
        <BikeIcon size={54} strokeWidth={1.2} />
        <span>{alt}</span>
        <small>Image placeholder</small>
      </div>
    );
  }
  return (
    <span className={`bike-image ${className}`}>
      {!loaded && <span className="img-skeleton" aria-hidden="true" />}
      <img src={src} alt={alt} loading="lazy" onLoad={() => setLoaded(true)} onError={() => setFailed(true)} style={{ opacity: loaded ? 1 : 0 }} />
    </span>
  );
}

export function BikeCard({
  bike, compareActive, onCompare, onRent, compact = false,
}: { bike: Bike; compareActive?: boolean; onCompare?: (id: string) => void; onRent?: (bike: Bike) => void; compact?: boolean }) {
  const { session, toast } = useApp();
  const navigate = useNavigate();
  const [bookingOpen, setBookingOpen] = useState(false);
  const available = bike.status === "Available";

  const rent = () => {
    if (onRent) { onRent(bike); return; }
    if (!session) {
      toast("info", "Sign in to reserve", "Choose the customer demo account to complete a booking.");
      navigate("/login", { state: { from: `/bikes/${bike.id}`, role: "customer" } });
      return;
    }
    if (session.role !== "customer") {
      toast("warning", "Customer account required", "Sign in with the customer demo account to rent a bike.");
      navigate("/login", { state: { role: "customer" } });
      return;
    }
    setBookingOpen(true);
  };

  return (
    <>
      <article className={`bike-card ${compact ? "compact" : ""}`}>
        <div className="bike-media">
          <Link to={`/bikes/${bike.id}`} aria-label={`View ${bike.name} details`}>
            <BikeImage src={bike.image} alt={`${bike.name} electric scooter`} />
          </Link>
          <div className="bike-media-top">
            <StatusBadge status={bike.status} />
            <span className="rating-chip"><Star size={12} fill="currentColor" /> {bike.rating}</span>
          </div>
          <div className="bike-media-bottom">
            <span className="media-chip"><BatteryCharging size={13} /> {bike.battery}%</span>
            <span className="media-chip"><Route size={13} /> {bike.range} km</span>
          </div>
          {onCompare && (
            <button className={`compare-toggle ${compareActive ? "active" : ""}`} onClick={() => onCompare(bike.id)} title="Compare bike">
              {compareActive ? <Check size={13} /> : <GitCompareArrows size={13} />} {compareActive ? "Added" : "Compare"}
            </button>
          )}
        </div>
        <div className="bike-body">
          <div className="bike-brandline"><span>{bike.brand}</span><em>{bike.category}</em></div>
          <div className="bike-titleline">
            <h3><Link to={`/bikes/${bike.id}`}>{bike.name}</Link></h3>
            <span className="reg-chip">{bike.regNo}</span>
          </div>
          <div className="bike-specs">
            <span><Gauge size={14} /> {bike.topSpeed} km/h</span>
            <span><BatteryCharging size={14} /> {bike.health}% health</span>
            <span><MapPin size={14} /> {bike.area}</span>
          </div>
          <div className="bike-health">
            <span>Battery</span>
            <div className="mini-track"><i style={{ width: `${bike.battery}%` }} /></div>
            <b>{bike.battery}%</b>
          </div>
          <div className="bike-footer">
            <div className="price">
              <strong>{currency(bike.daily)}</strong><span>/ day</span>
              <small>Weekly {currency(bike.weekly)}</small>
            </div>
            <div className="bike-actions">
              <Link to={`/bikes/${bike.id}`} className="btn btn-ghost btn-sm">Details</Link>
              <button className="btn btn-primary btn-sm" onClick={rent} disabled={!available}>
                {available ? <>Rent now <ArrowRight size={14} /></> : "Unavailable"}
              </button>
            </div>
          </div>
        </div>
      </article>
      <BookingModal bike={bike} open={bookingOpen} onClose={() => setBookingOpen(false)} />
    </>
  );
}

const defaultStart = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

const promoDiscount = (code: string, subtotal: number) => {
  if (code === "RIDEFIRST") return Math.round(subtotal * 0.2);
  if (code === "DELIVERMORE") return 500;
  if (code === "RIDER2026") return 250;
  if (code === "WEEKEND15") return Math.round(subtotal * 0.15);
  return 0;
};

export function BookingModal({ bike, open, onClose }: { bike: Bike; open: boolean; onClose: () => void }) {
  const { db, session, createBooking, toast } = useApp();
  const drivers = useDrivers();
  const [driverMode, setDriverMode] = useState(false);
  const navigate = useNavigate();
  const [plan, setPlan] = useState<Booking["plan"]>("Daily");
  const [quantity, setQuantity] = useState(1);
  const [start, setStart] = useState(defaultStart());
  const [fulfilment, setFulfilment] = useState<Booking["fulfilment"]>("Hub pickup");
  const [hubId, setHubId] = useState(bike.hubId);
  const [address, setAddress] = useState("");
  const [promo, setPromo] = useState("");
  const [applied, setApplied] = useState("");
  const [consent, setConsent] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ id: string; otp: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setDriverMode(false);
    setPlan("Daily"); setQuantity(1); setStart(defaultStart()); setFulfilment("Hub pickup"); setHubId(bike.hubId);
    setAddress(""); setPromo(""); setApplied(""); setError(""); setResult(null); setConsent(true); setLoading(false);
  }, [open, bike.hubId]);

  const unitLabel = plan === "Hourly" ? "hours" : plan === "Daily" ? "days" : plan === "Weekly" ? "weeks" : "months";
  const rate = planRate(bike, plan);
  const subtotal = rate * quantity;
  const gst = Math.round(subtotal * 0.18);
  const deliveryFee = fulfilment === "Doorstep delivery" ? db.settings.deliveryFee : 0;
  const discount = applied ? promoDiscount(applied, subtotal) : 0;
  const total = Math.max(0, subtotal + gst + deliveryFee - discount);
  const payable = total + bike.deposit;

  const applyPromo = () => {
    const code = promo.trim().toUpperCase();
    const offer = db.offers.find((o) => o.code === code && o.active);
    if (!offer) { setApplied(""); toast("error", "Invalid offer code", "Try RIDEFIRST, DELIVERMORE or RIDER2026."); return; }
    setApplied(code);
    toast("success", "Offer applied", `${offer.code} · ${offer.discount} on your rental.`);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!consent) { setError("Please accept the rental terms and demo disclaimer."); return; }
    setLoading(true);
    window.setTimeout(() => {
      const res = createBooking({ bikeId: bike.id, plan, startDate: start, quantity, fulfilment, address, hubId, deliveryFee, promo: applied });
      setLoading(false);
      if (!res.ok) { setError(res.error || "Booking could not be created."); return; }
      setResult({ id: res.id || "BK-NEW", otp: res.otp || "4821" });
      toast("success", "Booking confirmed", `${bike.name} · No payment was taken.`);
    }, 900);
  };

  if (!session) {
    return (
      <Modal open={open} onClose={onClose} title="Sign in to continue" size="sm" icon={LockKeyhole}>
        <p className="modal-message">Bookings are tied to a customer account so your rentals, KYC and payments stay in sync.</p>
        <div className="auth-gate">
          <button className="btn btn-primary btn-block" onClick={() => { onClose(); navigate("/login", { state: { role: "customer", from: `/bikes/${bike.id}` } }); }}>Sign in as customer <ArrowRight size={16} /></button>
          <Link to="/register" className="btn btn-ghost btn-block" onClick={onClose}>Create an account</Link>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={() => { if (!loading) onClose(); }} title={driverMode ? "Book with a driver" : result ? "Booking confirmed" : `Book ${bike.name}`} subtitle={result ? undefined : driverMode ? "Review the server estimate before confirming." : "Choose your rental and handover details."} size="lg" icon={result ? CheckCircle2 : Sparkles}>
      {result ? (
        <div className="booking-success">
          <span className="success-badge"><CheckCircle2 size={30} /></span>
          <h3>You're ready to ride</h3>
          <p>Your demo reservation <b>{result.id}</b> is confirmed. No payment was taken.</p>
          <div className="otp-ticket">
            <span><ShieldCheck size={18} /> Handover OTP</span>
            <div>{result.otp.split("").map((d, i) => <b key={i}>{d}</b>)}</div>
            <small>Demo code only. No driver was assigned.</small>
          </div>
          <div className="booking-summary-mini">
            <span><CalendarDays size={15} /> {formatDate(start)}</span>
            <span><BikeIcon size={15} /> {plan} · {quantity} {unitLabel}</span>
            <span><MapPin size={15} /> {fulfilment}</span>
            <span><Tag size={15} /> {currency(payable)} estimated</span>
          </div>
          <div className="modal-actions-center">
            <button className="btn btn-primary" onClick={() => { onClose(); navigate("/customer/bookings"); }}>View my bookings <ArrowRight size={16} /></button>
            <button className="btn btn-ghost" onClick={onClose}>Keep exploring</button>
          </div>
        </div>
      ) : session.role !== "customer" ? (
        <div className="booking-success">
          <span className="success-badge warning"><LockKeyhole size={26} /></span>
          <h3>Customer account required</h3>
          <p>You're signed in as {session.role}. Use the customer demo login to create bookings, or switch dashboards.</p>
          <button className="btn btn-primary" onClick={() => { onClose(); navigate("/login", { state: { role: "customer" } }); }}>Switch account</button>
        </div>
      ) : driverMode && drivers ? (
        <DriverBooking bikeId={bike.id} pickupDate={start} fulfilment={fulfilment} location={fulfilment === "Hub pickup" ? hubId : address}
          days={quantity * (plan === "Monthly" ? 30 : plan === "Weekly" ? 7 : 1)} promoCode={applied || undefined}
          setBusy={setLoading} back={() => setDriverMode(false)} close={onClose} />
      ) : (
        <form onSubmit={submit} className="booking-form">
          <div className="modal-steps"><span className="active"><i>1</i> Plan</span><span><i>2</i> Handover</span><span><i>3</i> Confirm</span></div>
          <div className="booking-grid">
            <div className="booking-main">
              <span className="form-section-label">Rental duration</span>
              <div className="plan-pills">
                {(["Hourly", "Daily", "Weekly", "Monthly"] as Booking["plan"][]).map((p) => (
                  <button type="button" key={p} className={plan === p ? "active" : ""} onClick={() => setPlan(p)}>
                    <b>{p}</b><small>{currency(planRate(bike, p))}</small>
                  </button>
                ))}
              </div>
              <div className="form-row">
                <Field label={`Start date`} htmlFor="booking-start" required>
                  <div className="input-icon"><CalendarDays size={16} /><input id="booking-start" type="date" value={start} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setStart(e.target.value)} required /></div>
                </Field>
                <Field label={`Duration (${unitLabel})`} required>
                  <div className="stepper">
                    <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease duration"><ChevronLeft size={16} /></button>
                    <span>{quantity} {unitLabel}</span>
                    <button type="button" onClick={() => setQuantity((q) => Math.min(12, q + 1))} aria-label="Increase duration"><ChevronRight size={16} /></button>
                  </div>
                </Field>
              </div>
              <span className="form-section-label">Handover method</span>
              <div className="choice-cards">
                <button type="button" className={fulfilment === "Hub pickup" ? "active" : ""} onClick={() => setFulfilment("Hub pickup")}>
                  <span className="choice-icon"><House size={18} /></span><div><b>Hub pickup</b><small>Collect from your nearest hub</small></div>{fulfilment === "Hub pickup" && <Check size={16} />}
                </button>
                <button type="button" className={fulfilment === "Doorstep delivery" ? "active" : ""} onClick={() => setFulfilment("Doorstep delivery")}>
                  <span className="choice-icon"><Truck size={18} /></span><div><b>Doorstep delivery</b><small>{currency(db.settings.deliveryFee)}</small></div>{fulfilment === "Doorstep delivery" && <Check size={16} />}
                </button>
              </div>
              <Field label={fulfilment === "Hub pickup" ? "Pickup hub" : "Delivery address"} required>
                {fulfilment === "Hub pickup" ? (
                  <select value={hubId} onChange={(e) => setHubId(e.target.value)}>
                    {db.hubs.map((h) => <option key={h.id} value={h.id}>{h.name} · {h.area}</option>)}
                  </select>
                ) : (
                  <textarea rows={2} placeholder="Flat / building, street, area, Hyderabad" value={address} onChange={(e) => setAddress(e.target.value)} required />
                )}
              </Field>
              {drivers ? <>
                <button type="button" className="btn btn-secondary btn-block" disabled={loading || plan === "Hourly"}
                  onClick={e => {
                    if (!e.currentTarget.form?.reportValidity()) return;
                    if (fulfilment === "Doorstep delivery" && address.trim().length < 10) {
                      setError("Enter a complete delivery address."); return;
                    }
                    setError("");
                    setDriverMode(true);
                  }}>
                  <Truck size={14} /> {drivers.selected ? "Review driver · " + drivers.selected.name : "Choose a driver"}
                </button>
                <p className="field-hint">{plan === "Hourly" ? "Driver bookings require a daily or longer rental." : "Driver rentals use the server’s daily rates. Review the estimate before confirming."}</p>
              </> : <Link to="/customer/browse" className="link-btn" onClick={onClose}>Book with a driver from your dashboard</Link>}
              <div className="promo-row">
                <div className="input-icon"><Tag size={16} /><input placeholder="Offer code (try RIDEFIRST)" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} /></div>
                <button type="button" className="btn btn-secondary" onClick={applyPromo}>Apply</button>
              </div>
              {applied && <div className="applied-code"><CheckCircle2 size={14} /> {applied} applied · −{currency(discount)}</div>}
              <label className="consent-row">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>Demo reservation only. No driver will be assigned or payment taken.</span>
              </label>
              {error && <div className="form-error boxed">{error}</div>}
            </div>
            <aside className="booking-summary">
              <div className="bs-bike">
                <BikeImage src={bike.image} alt={bike.name} />
                <div><strong>{bike.name}</strong><small>{bike.regNo} · {bike.area}</small><span><BatteryCharging size={13} /> {bike.battery}% battery · {bike.range} km</span></div>
              </div>
              <div className="bs-lines">
                <div><span>{plan} plan × {quantity} {unitLabel}</span><b>{currency(subtotal)}</b></div>
                <div><span>GST (18%)</span><b>{currency(gst)}</b></div>
                <div><span>Delivery fee</span><b>{deliveryFee ? currency(deliveryFee) : "Free"}</b></div>
                {discount > 0 && <div className="discount"><span>Offer discount</span><b>−{currency(discount)}</b></div>}
                <div><span>Refundable deposit</span><b>{currency(bike.deposit)}</b></div>
                <div className="total"><span>Total payable</span><b>{currency(payable)}</b></div>
              </div>
              <div className="payment-demo"><LockKeyhole size={14} /><span>Reservation only · payment unavailable</span></div>
              <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
                {loading ? <><Loader2 size={16} className="spin" /> Confirming…</> : <>Confirm demo reservation</>}
              </button>
              <button className="btn btn-ghost btn-block" type="button" onClick={onClose}>Maybe later</button>
            </aside>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function CompareModal({ bikes, open, onClose, onRemove }: { bikes: Bike[]; open: boolean; onClose: () => void; onRemove: (id: string) => void }) {
  const navigate = useNavigate();
  const specs = [
    { label: "Price / day", render: (b: Bike) => currency(b.daily) },
    { label: "Weekly", render: (b: Bike) => currency(b.weekly) },
    { label: "Battery", render: (b: Bike) => `${b.battery}%` },
    { label: "Range", render: (b: Bike) => `${b.range} km` },
    { label: "Top speed", render: (b: Bike) => `${b.topSpeed} km/h` },
    { label: "Charging", render: (b: Bike) => b.chargingTime },
    { label: "Load", render: (b: Bike) => b.load },
    { label: "Hub", render: (b: Bike) => b.area },
    { label: "Status", render: (b: Bike) => <StatusBadge status={b.status} /> },
    { label: "Deposit", render: (b: Bike) => currency(b.deposit) },
  ];
  return (
    <Modal open={open} onClose={onClose} title="Compare bikes" subtitle="Side-by-side specs for your shortlist." size="xl" icon={GitCompareArrows}>
      {bikes.length === 0 ? <p className="modal-message">Add up to three bikes using the Compare button on any card.</p> : (
        <div className="compare-scroll">
          <table className="compare-table">
            <thead><tr><th>Specification</th>{bikes.map((b) => <th key={b.id}><div className="compare-head"><BikeImage src={b.image} alt={b.name} /><strong>{b.name}</strong><button onClick={() => onRemove(b.id)} aria-label={`Remove ${b.name}`}><X size={14} /> Remove</button></div></th>)}</tr></thead>
            <tbody>{specs.map((s) => <tr key={s.label}><th>{s.label}</th>{bikes.map((b) => <td key={b.id}>{s.render(b)}</td>)}</tr>)}</tbody>
            <tfoot><tr><th /><td colSpan={bikes.length}><div className="compare-actions">{bikes.map((b) => <button key={b.id} className="btn btn-primary btn-sm" onClick={() => { onClose(); navigate(`/bikes/${b.id}`); }}>Book {b.name}</button>)}</div></td></tr></tfoot>
          </table>
        </div>
      )}
    </Modal>
  );
}

export function CompareBar({ bikes, onClear, onCompare, onRemove }: { bikes: Bike[]; onClear: () => void; onCompare: () => void; onRemove: (id: string) => void }) {
  if (!bikes.length) return null;
  return (
    <div className="compare-bar">
      <span className="compare-bar-label"><GitCompareArrows size={17} /> {bikes.length} selected</span>
      <div className="compare-thumbs">
        {bikes.map((b) => (
          <span key={b.id} className="compare-thumb"><BikeImage src={b.image} alt={b.name} /><button onClick={() => onRemove(b.id)} aria-label={`Remove ${b.name}`}><X size={12} /></button></span>
        ))}
      </div>
      <div className="compare-bar-actions">
        <button className="link-btn" onClick={onClear}>Clear</button>
        <button className="btn btn-primary btn-sm" onClick={onCompare}>Compare bikes <ArrowRight size={14} /></button>
      </div>
    </div>
  );
}

export function BikeSpecStrip({ bike }: { bike: Bike }) {
  const specs = [
    { icon: BatteryCharging, label: "Battery", value: `${bike.battery}% · removable` },
    { icon: Route, label: "Range", value: `${bike.range} km` },
    { icon: Clock3, label: "Charging time", value: bike.chargingTime },
    { icon: Gauge, label: "Top speed", value: `${bike.topSpeed} km/h` },
    { icon: Truck, label: "Load capacity", value: bike.load },
    { icon: ShieldCheck, label: "Battery health", value: `${bike.health}%` },
  ];
  return (
    <div className="spec-strip">
      {specs.map((s) => (
        <div key={s.label}><span><s.icon size={17} /></span><div><small>{s.label}</small><b>{s.value}</b></div></div>
      ))}
    </div>
  );
}

export function useBikeFilter(bikes: Bike[]) {
  return useMemo(() => bikes, [bikes]);
}

export function FleetSummaryRow({ bike }: { bike: Bike }) {
  return (
    <div className="fleet-row">
      <BikeImage src={bike.image} alt={bike.name} />
      <div><strong>{bike.name}</strong><small>{bike.regNo}</small></div>
      <StatusBadge status={bike.status} />
      <span>{bike.battery}%</span>
    </div>
  );
}
