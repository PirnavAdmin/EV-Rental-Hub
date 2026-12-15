import { useRentalFleet } from "../../components/bikes";
import { DriverBooking } from "../../components/DriverBooking";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BatteryCharging, Bike as BikeIcon, Check, Clock3, Copy, Gift, Info, ShieldCheck, Sparkles, Star, Tag, Truck, Users, Wallet } from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import { canRentBike } from "../../services/customerApi";
import { money } from "../../context/CustomerPaymentsContext";
import { type Booking } from "../../data/seed";
import { DemoNotice, SectionHead } from "../../components/ui";
import { PageHero } from "../../layouts/PublicLayout";

const plans: { id: Booking["plan"]; label: string; blurb: string; save: string; features: string[]; popular?: boolean }[] = [
  { id: "Hourly", label: "Hourly", blurb: "Quick errands and short city hops.", save: "From 1 hour", features: ["Fully charged battery", "Unlimited kilometres", "Helmet included", "Hub pickup"] },
  { id: "Daily", label: "Daily", blurb: "A flexible bike for the whole day.", save: "Best for occasional use", features: ["Everything in hourly", "Doorstep delivery on request", "Basic damage cover", "24×7 roadside demo support"] },
  { id: "Weekly", label: "Weekly", blurb: "Catalogue rate for a week.", save: "Daily estimate below", features: ["Everything in daily", "Doorstep delivery", "One free battery swap", "Priority support"], popular: true },
  { id: "Monthly", label: "Monthly", blurb: "Best value for delivery partners and commuters.", save: "Daily estimate below", features: ["Everything in weekly", "Unlimited battery swaps", "Free monthly inspection", "Plan pause up to 3 days"] },
];

export default function Pricing() {
  const { db, toast, session } = useApp();
  const [plan, setPlan] = useState<Booking["plan"]>("Daily");
  const { bikes, notice } = useRentalFleet();
  const [bikeId, setBikeId] = useState("");
  const bike = bikes.find(b => b.id === bikeId) ?? bikes.find(canRentBike) ?? bikes[0];
  const offers = useMemo(() => db.offers, [db.offers]);

  const copy = (value: string) => {
    navigator.clipboard?.writeText(value);
    toast("success", "Copied to clipboard", `${value} — apply at the booking step.`);
  };

  if (notice || !bike) return notice;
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
              <div className="plan-price"><strong>{money(bike[p.id.toLowerCase() as "hourly" | "daily" | "weekly" | "monthly"])}</strong><span>/ {p.id.toLowerCase()}</span></div>
              <span className="plan-save"><Tag size={11} /> {p.save}</span>
              <ul className="plan-features">{p.features.map((f) => <li key={f}><Check size={12} /> {f}</li>)}</ul>
              <button className={`btn ${p.popular ? "btn-primary" : "btn-ghost"} btn-block btn-sm`} onClick={() => { setPlan(p.id); document.getElementById("calculator")?.scrollIntoView({ behavior: "smooth" }); }}>{p.id === "Hourly" ? "View daily estimate" : "Estimate " + (p.id === "Weekly" ? "7 days" : p.id === "Monthly" ? "30 days" : "1 day")}</button>
            </article>
          ))}
        </div>
        <p className="paper-note" style={{ justifyContent: "center" }}><Info size={12} /> Rates shown for {bike.name}. Tariffs vary by bike category. Refundable deposit of {money(bike.deposit)} applies.</p>
      </div>

      <section className="section" id="calculator">
        <div className="container">
          <SectionHead eyebrow="Cost calculator" title="Build your rental estimate" subtitle="The booking API prices whole days. Catalogue tariffs do not override the estimate." />
          <div className="card card-pad">
            <label className="field"><span className="field-label">Choose a bike</span>
              <select value={bike.id} onChange={e => setBikeId(e.target.value)}>
                {bikes.map(b => <option key={b.id} value={b.id} disabled={!canRentBike(b)}>{b.name} | {money(b.daily)}/day | {b.status}</option>)}
              </select>
            </label>
            <DriverBooking key={bike.id + plan} bike={bike} initialDays={plan === "Weekly" ? 7 : plan === "Monthly" ? 30 : 1} />
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="Offers & coupons" title="Stack a little more value" subtitle="Only discounts accepted by the estimate service apply." action={<span className="chip">{offers.filter((o) => o.active).length} listed codes</span>} />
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
            {[{ icon: Gift, title: "First-time rider", text: "Apply an offer code to check your discount." }, { icon: Users, title: "Referral reward", text: "Check eligibility with support before booking." }, { icon: Sparkles, title: "Members save more", text: "Review your estimate for confirmed discounts." }].map((x) => (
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
                { icon: ShieldCheck, label: "Comprehensive insurance" }, { icon: BatteryCharging, label: "Charged battery at handover" }, { icon: Truck, label: "Doorstep delivery on weekly plans" },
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
