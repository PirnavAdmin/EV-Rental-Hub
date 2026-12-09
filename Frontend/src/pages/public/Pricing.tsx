import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BatteryCharging, Bike as BikeIcon, Check, CheckCircle2, Clock3, Copy, Gift, Info, MapPin, ShieldCheck, Sparkles, Star, Tag, Truck, Users, Wallet, Zap } from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import { planRate, type Booking } from "../../data/seed";
import { DemoNotice, SectionHead } from "../../components/ui";
import { PageHero } from "../../layouts/PublicLayout";

const plans: { id: Booking["plan"]; label: string; blurb: string; save: string; features: string[]; popular?: boolean }[] = [
  { id: "Hourly", label: "Hourly", blurb: "Quick errands and short city hops.", save: "From 1 hour", features: ["Fully charged battery", "Unlimited kilometres", "Helmet included", "Hub pickup"] },
  { id: "Daily", label: "Daily", blurb: "A flexible bike for the whole day.", save: "Best for occasional use", features: ["Everything in hourly", "Doorstep delivery on request", "Basic damage cover", "24×7 roadside demo support"] },
  { id: "Weekly", label: "Weekly", blurb: "Six days billed, seven days ridden.", save: "Save 15%", features: ["Everything in daily", "Free doorstep delivery", "One free battery swap", "Priority support"], popular: true },
  { id: "Monthly", label: "Monthly", blurb: "Best value for delivery partners and commuters.", save: "Save 22%", features: ["Everything in weekly", "Unlimited battery swaps", "Free monthly inspection", "Plan pause up to 3 days"] },
];

export default function Pricing() {
  const { db, toast, session } = useApp();
  const [plan, setPlan] = useState<Booking["plan"]>("Weekly");
  const [bikeId, setBikeId] = useState(db.bikes.find((b) => b.status === "Available")?.id || db.bikes[0].id);
  const [quantity, setQuantity] = useState(1);
  const [fulfilment, setFulfilment] = useState<"Hub pickup" | "Doorstep delivery">("Hub pickup");
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState("");

  const bike = db.bikes.find((b) => b.id === bikeId) || db.bikes[0];
  const unit = plan === "Hourly" ? "hours" : plan === "Daily" ? "days" : plan === "Weekly" ? "weeks" : "months";
  const subtotal = planRate(bike, plan) * quantity;
  const gst = Math.round(subtotal * 0.18);
  const delivery = fulfilment === "Doorstep delivery" ? db.settings.deliveryFee : 0;
  const discount = applied === "RIDEFIRST" ? Math.round(subtotal * 0.2) : applied === "DELIVERMORE" ? 500 : applied === "RIDER2026" ? 250 : applied === "WEEKEND15" ? Math.round(subtotal * 0.15) : 0;
  const total = Math.max(0, subtotal + gst + delivery - discount);
  const offers = useMemo(() => db.offers, [db.offers]);

  const copy = (value: string) => {
    navigator.clipboard?.writeText(value);
    toast("success", "Copied to clipboard", `${value} — apply at the booking step.`);
  };

  const applyCode = () => {
    const offer = db.offers.find((o) => o.code === code.trim().toUpperCase() && o.active);
    if (!offer) { toast("error", "Invalid coupon", "Try RIDEFIRST, DELIVERMORE, RIDER2026 or WEEKEND15."); return; }
    setApplied(offer.code);
    toast("success", "Coupon applied", `${offer.code} is valid for this demo calculation.`);
  };

  return (
    <div>
      <PageHero eyebrow="Pricing & offers" title="Pricing that fits the way you ride" subtitle="Transparent rates, no fuel bills and no surprises. Every plan includes a charged battery, insurance and access to our battery swapping network." meta={<>
        <span><ShieldCheck size={13} /> No hidden charges</span><span><BatteryCharging size={13} /> Free battery swaps</span><span><BikeIcon size={13} /> Unlimited kilometres</span><span><Clock3 size={13} /> Cancel up to 24 hrs before pickup</span>
      </>} />
      <div className="container" style={{ paddingTop: 28 }}>
        <div className="plan-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
          {plans.map((p) => (
            <article key={p.id} className={`plan-card ${p.popular ? "popular" : ""}`} style={{ padding: 18 }}>
              {p.popular && <span className="plan-ribbon">Best value</span>}
              <div className="plan-name">{p.label}</div>
              <p className="plan-desc">{p.blurb}</p>
              <div className="plan-price"><strong>{currency(planRate(bike, p.id))}</strong><span>/ {p.id.toLowerCase()}</span></div>
              <span className="plan-save"><Tag size={11} /> {p.save}</span>
              <ul className="plan-features">{p.features.map((f) => <li key={f}><Check size={12} /> {f}</li>)}</ul>
              <button className={`btn ${p.popular ? "btn-primary" : "btn-ghost"} btn-block btn-sm`} onClick={() => { setPlan(p.id); document.getElementById("calculator")?.scrollIntoView({ behavior: "smooth" }); }}>Calculate {p.label.toLowerCase()}</button>
            </article>
          ))}
        </div>
        <p className="paper-note" style={{ justifyContent: "center" }}><Info size={12} /> Rates shown for {bike.name}. Tariffs vary by bike category. Refundable deposit of {currency(bike.deposit)} applies.</p>
      </div>

      <section className="section" id="calculator">
        <div className="container">
          <SectionHead eyebrow="Cost calculator" title="Build your exact rental estimate" subtitle="Choose a bike, duration and handover method. The breakdown is simulated and includes GST." />
          <div className="grid-main-side">
            <div className="card">
              <div className="card-head"><div><h3>Estimate your ride</h3><p>Demo calculation — no payment will be taken</p></div><span className="chip chip-yellow"><Zap size={12} /> Live estimate</span></div>
              <div className="card-body">
                <div className="form-row">
                  <label className="field"><span className="field-label">Choose a bike</span>
                    <select value={bikeId} onChange={(e) => setBikeId(e.target.value)}>
                      {db.bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {currency(b.daily)}/day · {b.status}</option>)}
                    </select>
                  </label>
                  <label className="field"><span className="field-label">Rental plan</span>
                    <select value={plan} onChange={(e) => setPlan(e.target.value as Booking["plan"])}>
                      {plans.map((p) => <option key={p.id} value={p.id}>{p.label} · {currency(planRate(bike, p.id))}</option>)}
                    </select>
                  </label>
                </div>
                <div className="form-row">
                  <label className="field"><span className="field-label">Duration ({unit})</span>
                    <div className="stepper">
                      <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
                      <span>{quantity} {unit}</span>
                      <button type="button" onClick={() => setQuantity((q) => Math.min(12, q + 1))}>+</button>
                    </div>
                  </label>
                  <label className="field"><span className="field-label">Handover</span>
                    <select value={fulfilment} onChange={(e) => setFulfilment(e.target.value as typeof fulfilment)}>
                      <option>Hub pickup</option><option>Doorstep delivery</option>
                    </select>
                  </label>
                </div>
                <span className="form-section-label">Have a coupon?</span>
                <div className="promo-row">
                  <div className="input-icon"><Tag size={15} /><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter code e.g. RIDEFIRST" /></div>
                  <button className="btn btn-secondary" onClick={applyCode}>Apply coupon</button>
                </div>
                {applied && <div className="applied-code"><CheckCircle2 size={14} /> {applied} applied · −{currency(discount)} <button className="link-btn" onClick={() => { setApplied(""); setCode(""); }}>Remove</button></div>}
                <div className="grid-3" style={{ marginTop: 16 }}>
                  <div className="info-strip green"><BatteryCharging size={15} /><span><b>{bike.battery}% charged</b><br />Ready at handover</span></div>
                  <div className="info-strip"><MapPin size={15} /><span><b>{bike.hubId}</b><br />{fulfilment}</span></div>
                  <div className="insight-strip"><ShieldCheck size={15} /><span><b>Zero fuel cost</b><br />Unlimited battery swaps</span></div>
                </div>
                <div className="row" style={{ marginTop: 16 }}>
                  <Link to={`/bikes/${bike.id}`} className="btn btn-primary">Book {bike.name} <ArrowRight size={15} /></Link>
                  <Link to="/hubs" className="btn btn-ghost">Find a battery hub</Link>
                  {!session && <span className="muted tiny">Sign in at booking to save this ride.</span>}
                </div>
              </div>
            </div>
            <aside className="card">
              <div className="card-head"><h3>Cost breakdown</h3><span className="mini-tag">Estimate</span></div>
              <div className="card-body">
                <div className="bs-bike" style={{ borderBottom: 0, paddingBottom: 0 }}>
                  <div style={{ flex: 1 }}><strong>{bike.name}</strong><small>{bike.regNo} · {bike.category}</small><span><BatteryCharging size={11} /> {bike.range} km range · {bike.load}</span></div>
                </div>
                <div className="bs-lines" style={{ marginTop: 13 }}>
                  <div><span>{plan} plan × {quantity} {unit}</span><b>{currency(subtotal)}</b></div>
                  <div><span>GST (18%)</span><b>{currency(gst)}</b></div>
                  <div><span>Doorstep delivery</span><b>{delivery ? currency(delivery) : "Free"}</b></div>
                  {discount > 0 && <div className="discount"><span>Offer discount</span><b>−{currency(discount)}</b></div>}
                  <div><span>Refundable security deposit</span><b>{currency(bike.deposit)}</b></div>
                  <div className="total"><span>Payable now (simulated)</span><b>{currency(total + bike.deposit)}</b></div>
                </div>
                <div className="demo-notice" style={{ marginTop: 11 }}><Info size={14} /><span>Payment is simulated. No money is collected and no financial data is stored.</span></div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="Offers & coupons" title="Stack a little more value" subtitle="Copy a demo code and apply it at checkout. Offers are validated locally and never touch a payment gateway." action={<span className="chip">{offers.filter((o) => o.active).length} active codes</span>} />
          <div className="grid-4">
            {offers.map((o) => (
              <article className={`offer-card ${o.color === "green" ? "green" : ""}`} key={o.id}>
                <div className="eyebrow">{o.active ? o.discount : "Expired"}</div>
                <h3>{o.title}</h3>
                <p>{o.detail}</p>
                <div className="offer-code"><code>{o.code}</code><button onClick={() => copy(o.code)}><Copy size={11} /> Copy code</button></div>
                <div className="offer-toggle"><span>{o.active ? "Active demo offer" : "Not currently available"}</span><span className={`status ${o.active ? "status-success" : "status-neutral"}`}><i />{o.active ? "Active" : "Inactive"}</span></div>
              </article>
            ))}
          </div>
          <div className="grid-3" style={{ marginTop: 16 }}>
            {[{ icon: Gift, title: "First-time rider", text: "Use RIDEFIRST for 20% off your first rental and a free doorstep delivery." }, { icon: Users, title: "Referral reward", text: "Share RIDER2026 — you and a friend each get ₹250 demo wallet credit." }, { icon: Sparkles, title: "Members save more", text: "Ride+ members receive 10% off every booking automatically at checkout." }].map((x) => (
              <div className="card card-pad" key={x.title}><div className="row"><span className="feature-icon" style={{ margin: 0, width: 36, height: 36 }}><x.icon size={17} /></span><div><strong style={{ fontSize: 12 }}>{x.title}</strong><p className="muted tiny" style={{ lineHeight: 1.5 }}>{x.text}</p></div></div></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead eyebrow="Memberships" title="Make every ride cost less" subtitle="Monthly memberships include rental discounts, free deliveries and priority battery swaps. Cancel anytime." />
          <div className="member-grid" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
            {db.membershipPlans.map((m) => (
              <article key={m.id} className={`member-card ${m.popular ? "current" : ""}`}>
                {m.popular && <span className="member-badge">Recommended</span>}
                <h3>{m.name}</h3><p>{m.discount}</p>
                <div className="member-price"><b>{currency(m.price)}</b><span> / {m.period}</span></div>
                <ul className="member-perks">{m.perks.map((p) => <li key={p}><Check size={12} /> {p}</li>)}</ul>
                <Link to={session ? "/customer/membership" : "/login"} className={`btn ${m.popular ? "btn-primary" : "btn-ghost"}`}>{session ? "View membership" : "Sign in to join"}</Link>
              </article>
            ))}
          </div>
          <div className="membership-spotlight" style={{ marginTop: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, flexWrap: "wrap" }}>
            <div><div className="eyebrow" style={{ color: "#574300" }}>Delivery partner pricing</div><h3>Monthly cargo plans from {currency(11999)}</h3><p>Unlimited swaps, cargo-ready bikes and free roadside assistance. Built for full-time delivery work.</p></div>
            <div className="row"><Link to="/delivery-partners" className="btn btn-secondary">Delivery plans <ArrowRight size={15} /></Link><Link to="/bikes" className="btn btn-ghost">Browse cargo bikes</Link></div>
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="grid-2">
            <div className="card card-pad">
              <div className="eyebrow">Included in every plan</div>
              <h3 style={{ marginBottom: 12 }}>One price, fewer surprises</h3>
              {[
                { icon: ShieldCheck, label: "Comprehensive insurance" }, { icon: BatteryCharging, label: "Charged battery at handover" }, { icon: Truck, label: "Free doorstep delivery on weekly plans" },
                { icon: Wallet, label: "Transparent, refundable deposit" }, { icon: Clock3, label: "24-hour cancellation window" }, { icon: Star, label: "Helmet and portable charger available" },
              ].map((x) => <div className="metric-row" key={x.label}><span><x.icon size={14} /> {x.label}</span><StatusPill /></div>)}
            </div>
            <div className="card card-pad">
              <div className="eyebrow">Cost transparency</div>
              <h3 style={{ marginBottom: 10 }}>What is not included</h3>
              <div className="detail-list">
                <div><span>Traffic violation fines</span><b>Charged at cost</b></div>
                <div><span>Damage beyond fair wear</span><b>Assessed at return</b></div>
                <div><span>Late return</span><b>{currency(db.settings.lateFee)} / day</b></div>
                <div><span>Extra helmet</span><b>{currency(150)}</b></div>
                <div><span>Portable charger (lost)</span><b>{currency(3200)}</b></div>
              </div>
              <div className="demo-notice" style={{ marginTop: 12 }}><Info size={14} /><span>All charges and policies are demonstration content. This prototype does not process real payments.</span></div>
              <Link to="/bikes" className="btn btn-primary" style={{ marginTop: 12 }}>Start a booking <ArrowRight size={15} /></Link>
            </div>
          </div>
          <div style={{ marginTop: 18 }}><DemoNotice /></div>
        </div>
      </section>
    </div>
  );
}

function StatusPill() {
  return <span className="status status-success"><i /> Included</span>;
}
