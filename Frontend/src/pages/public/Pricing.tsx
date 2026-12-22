import { BikeReadNotice, useBikeDetails, useRentalFleet } from "../../components/bikes";
import { DriverBooking } from "../../components/DriverBooking";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BatteryCharging, Bike as BikeIcon, Check, Clock3, Info, ShieldCheck, Star, Tag, Truck, Wallet } from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import { canRentBike } from "../../services/customerApi";
import { money } from "../../context/CustomerPaymentsContext";
import { type Booking } from "../../data/seed";
import { DemoNotice, SectionHead } from "../../components/ui";
import { PageHero } from "../../layouts/PublicLayout";

const plans = [
  { id: "Hourly", rate: "hourly", blurb: "Hourly catalogue rate.", save: "Whole-day bookings only", days: 0 },
  { id: "Daily", rate: "daily", blurb: "Choose your pickup and return dates.", save: "Daily billing", days: 1 },
  { id: "Weekly", rate: "weekly", blurb: "Catalogue rate for a week.", save: "Daily estimate below", days: 7 },
  { id: "Monthly", rate: "monthly", blurb: "Catalogue rate for a month.", save: "Daily estimate below", days: 30 },
] as const;

export default function Pricing() {
  const { db, session } = useApp();
  const [plan, setPlan] = useState<Booking["plan"]>("Daily");
  const { bikes, notice } = useRentalFleet();
  const [bikeId, setBikeId] = useState("");
  const selected = bikes.find(b => b.id === bikeId) ?? bikes.find(canRentBike) ?? bikes[0];
  const details = useBikeDetails(selected?.id);
  const bike = details.bike;
  if (!selected || notice) return <div className="container section">{notice || "No bikes available."}</div>;
  return (
    <div>
      <PageHero eyebrow="Pricing & offers" title="Pricing that fits the way you ride" subtitle="Compare the selected bike’s catalogue rates and check the estimated cost for your dates." meta={<>
        <span><ShieldCheck size={13} /> Security deposit</span><span><BatteryCharging size={13} /> Electric fleet</span><span><BikeIcon size={13} /> Hub pickup</span><span><Clock3 size={13} /> Whole-day billing</span>
      </>} />
      {bike && <div className="container" style={{ paddingTop: 28 }}>
        <div className="plan-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 235px), 1fr))" }}>
          {plans.map((p) => (
            <article key={p.id} className={`plan-card ${p.days === 7 ? "popular" : ""}`} style={{ padding: 18 }}>
              {p.days === 7 && <span className="plan-ribbon">7 days</span>}
              <div className="plan-name">{p.id}</div>
              <p className="plan-desc">{p.blurb}</p>
              <div className="plan-price"><strong>{money(bike[p.rate])}</strong><span>/ {p.id.toLowerCase()}</span></div>
              <span className="plan-save"><Tag size={11} /> {p.save}</span>
              <ul className="plan-features">{bike.features.slice(0, 4).map((f) => <li key={f}><Check size={12} /> {f}</li>)}</ul>
              <button className={`btn ${p.days === 7 ? "btn-primary" : "btn-ghost"} btn-block btn-sm`} disabled={!details.available || !p.days} onClick={() => { setPlan(p.id); document.getElementById("calculator")?.scrollIntoView({ behavior: "smooth" }); }}>{!p.days ? "Catalogue only" : "Estimate " + p.days + (p.days === 1 ? " day" : " days")}</button>
            </article>
          ))}
        </div>
        <p className="paper-note" style={{ justifyContent: "center" }}><Info size={12} /> Rates shown for {bike.name}. Tariffs vary by bike category. Security deposit: {money(bike.deposit)}.</p>
      </div>}

      <section className="section" id="calculator">
        <div className="container">
          <SectionHead eyebrow="Cost calculator" title="Build your rental estimate" subtitle="The booking API prices whole days. Catalogue tariffs do not override the estimate." />
          <div className="card card-pad">
            <label className="field"><span className="field-label">Choose a bike</span>
              <select value={selected.id} onChange={e => setBikeId(e.target.value)}>
                {bikes.map(b => <option key={b.id} value={b.id} disabled={!canRentBike(b)}>{b.name} | {money(b.daily)}/day | {b.status}</option>)}
              </select>
            </label>
            {bike && details.available ?
              <DriverBooking key={bike.id + plan} bike={bike} initialDays={plan === "Weekly" ? 7 : plan === "Monthly" ? 30 : 1} /> :
              <BikeReadNotice details={details}/>}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="Offers & coupons" title="Check your promo code at booking" subtitle="Enter your code when you select a bike. Review the confirmed discount in the booking estimate before paying." />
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
                <div><span>Late return</span><b>Check your rental terms</b></div>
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
