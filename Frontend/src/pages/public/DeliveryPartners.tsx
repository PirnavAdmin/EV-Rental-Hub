import { cardPhotos } from "../../utils/cataloguePhotos";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, BatteryCharging, Check, CheckCircle2, ChevronDown, ChevronUp, Clock3, Fuel, Leaf,
  MapPin, Package, Route as RouteIcon, ShieldCheck, Star, Tag, TrendingDown, Truck, Users, Wallet, Zap,
} from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import { BikeCard, useRentalFleet } from "../../components/bikes";
import { SectionHead } from "../../components/ui";
import { PageHero } from "../../layouts/PublicLayout";

const platforms = ["Amazon", "Flipkart", "Zomato", "Swiggy", "Blinkit", "Zepto", "Rapido", "Uber Moto"];
const planOptions = ["Weekly", "Monthly", "Flex"];
const planRates = { Weekly: 3199, Monthly: 11999, Flex: 179 };
const faqs = [
  { q: "Can I use the bike across delivery platforms?", a: "Yes. The rental is a standard personal two-wheeler rental — you can use it for delivery work on any platform. Names shown on this page reflect supported work use cases, not official partnerships or integrations." },
  { q: "How many kilometres can I ride in a day?", a: "All plans include unlimited kilometres. You can swap the battery at any of our seven Hyderabad hubs as often as your workday requires, within fair-use limits." },
  { q: "What documents do I need?", a: "A valid two-wheeler driving licence and a government ID. In this prototype, KYC uploads are simulated and stored only as demo file names in your browser." },
  { q: "What happens if the bike breaks down?", a: "Raise an issue from the support section of your dashboard. In a live deployment, roadside assistance is dispatched within 45 minutes and a replacement vehicle is arranged for major repairs." },
];

export default function DeliveryPartners() {
  const { session } = useApp();
  const { bikes, notice } = useRentalFleet();
  const [plan, setPlan] = useState("Weekly");
  const [dailyKm, setDailyKm] = useState(70);
  const [load, setLoad] = useState("Up to 80 kg");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const recommended = useMemo(() => bikes.filter((b) => ["Cargo", "Commuter"].includes(b.category)).slice(0, 4), [bikes]);
  const rentalPerDay = Math.round(planRates[plan as keyof typeof planRates] / (plan === "Weekly" ? 7 : plan === "Monthly" ? 30 : 1));
  const energyCost = Math.round(dailyKm * 0.34);
  const swapCost = plan === "Monthly" ? 0 : plan === "Weekly" ? 12 : 25;
  const dailyTotal = rentalPerDay + energyCost + swapCost;
  const monthlyTotal = dailyTotal * 30;

  return (
    <div>
      <PageHero eyebrow="Delivery partners" title="Your workday, powered better" subtitle="Purpose-built electric rentals for delivery and gig work. Cargo-ready bikes, unlimited swaps and predictable costs across Hyderabad." meta={<>
        <span><Truck size={13} /> Cargo-ready fleet</span><span><BatteryCharging size={13} /> Unlimited monthly swaps</span><span><Wallet size={13} /> Plans from {currency(179)}/day</span><span><ShieldCheck size={13} /> Free roadside demo support</span>
      </>}>
        <div className="row" style={{ marginTop: 20 }}><Link to="/bikes" className="btn btn-primary">Find a work bike <ArrowRight size={15} /></Link><Link to="/pricing" className="btn btn-ghost" style={{ background: "rgba(255,255,255,.06)", color: "#fff", borderColor: "rgba(255,255,255,.2)", boxShadow: "none" }}>Compare all plans</Link></div>
      </PageHero>
      <section className="section tight">
        <div className="container">
          <div className="brand-strip-inner" style={{ alignItems: "center" }}>
            <div><p>Work with the platforms you already know</p><small className="muted tiny">Supported use cases — not official partnerships or integrations</small></div>
            <div className="brand-marks">{platforms.map((p) => <span key={p}>{p}</span>)}</div>
          </div>
        </div>
      </section>
      <section className="section" style={{ paddingTop: 20 }}>
        <div className="container">
          <div className="rider-cta">
            <div className="rider-cta-copy">
              <div className="eyebrow">Built for full-time riders</div>
              <h2>Cover more deliveries, spend less on fuel</h2>
              <p>Your bike should be the cheapest, most reliable part of your workday. We include charged batteries, maintenance checks and a network of swap stations around Hyderabad's delivery corridors.</p>
              <div className="rider-points">
                <span><Package size={15} /> Cargo capacity up to 120 kg</span>
                <span><BatteryCharging size={15} /> Swap in under 3 minutes at seven hubs</span>
                <span><Wallet size={15} /> Estimated 60% lower running cost than petrol</span>
                <span><ShieldCheck size={15} /> Breakdown replacement in the demo workflow</span>
              </div>
              <div className="row">
                <Link to={session ? "/customer/browse" : "/login"} state={{ role: "customer" }} className="btn btn-primary">Start a delivery plan <ArrowRight size={15} /></Link>
                <Link to="/hubs" className="btn btn-ghost"><MapPin size={14} /> View swap hubs</Link>
              </div>
            </div>
            <div className="rider-cta-visual">
              <img src="/images/delivery-rider.jpg" alt="Delivery professional riding an electric cargo scooter" loading="lazy" />
              <div className="rider-float"><div><small>Ev Hub delivery partner</small><b>96% on-time handovers</b></div><span><Star size={11} fill="currentColor" /> 4.8</span></div>
            </div>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="Choose your plan" title="Plans built around shifts, not calendar days" subtitle="Switch between flexible daily rentals and long-term monthly plans. All plans include unlimited kilometres." />
          <div className="plan-grid">
            {[
              { name: "Weekly", price: 3199, period: "7 days", desc: "Try the work setup with a low commitment.", save: "Save 15%", features: ["Cargo or commuter bike", "1 battery swap included", "Insurance & helmet", "Hub pickup"] },
              { name: "Monthly", price: 11999, period: "30 days", desc: "Best for full-time delivery partners.", save: "Save 22%", features: ["Any cargo bike", "Unlimited battery swaps", "Free doorstep delivery", "Priority maintenance"], popular: true },
              { name: "Flex", price: 179, period: "per day", desc: "Pay only for days you ride.", save: "No lock-in", features: ["Daily bike access", "Swap at hub rate", "Insurance included", "Cancel anytime"] },
            ].map((p) => (
              <article className={`plan-card ${p.popular ? "popular" : ""}`} key={p.name}>
                {p.popular && <span className="plan-ribbon">Most popular</span>}
                <div className="plan-name">{p.name}</div><p className="plan-desc">{p.desc}</p>
                <div className="plan-price"><strong>{currency(p.price)}</strong><span>/ {p.period}</span></div>
                <span className="plan-save"><Tag /> {p.save}</span>
                <ul className="plan-features">{p.features.map((f) => <li key={f}><Check size={12} /> {f}</li>)}</ul>
                <button className={`btn ${p.popular ? "btn-primary" : "btn-ghost"} btn-block`} onClick={() => { setPlan(p.name); document.getElementById("work-estimate")?.scrollIntoView({ behavior: "smooth" }); }}>Estimate this plan</button>
              </article>
            ))}
          </div>
          <p className="paper-note" style={{ textAlign: "center", justifyContent: "center" }}><ShieldCheck size={12} /> A refundable deposit of {currency(2000)} applies to cargo bikes. Prices include GST and site delivery within Hyderabad.</p>
        </div>
      </section>
      <section className="section" id="work-estimate">
        <div className="container grid-main-side">
          <div className="card">
            <div className="card-head"><div><h3>Workday cost estimator</h3><p>Indicative daily and monthly operating cost</p></div><TrendingDown size={17} style={{ color: "var(--green)" }} /></div>
            <div className="card-body">
              <div className="role-note"><Leaf size={13} /><span>Simulated estimate. Actual costs vary with distance, swaps and plan terms.</span></div>
              <div className="form-row">
                <label className="field"><span className="field-label">Rental plan</span>
                  <select value={plan} onChange={(e) => setPlan(e.target.value)}>{planOptions.map((p) => <option key={p}>{p}</option>)}</select>
                </label>
                <label className="field"><span className="field-label">Cargo load</span>
                  <select value={load} onChange={(e) => setLoad(e.target.value)}><option>Up to 80 kg</option><option>Up to 120 kg</option><option>No cargo box</option></select>
                </label>
              </div>
              <label className="field"><span className="field-label">Average distance per day — <b className="yellow-text">{dailyKm} km</b></span>
                <input className="price-range" type="range" min={20} max={140} step={5} value={dailyKm} onChange={(e) => setDailyKm(Number(e.target.value))} />
                <span className="field-hint">Daily city distance including waiting time and returns.</span>
              </label>
              <div className="grid-3" style={{ marginTop: 14 }}>
                <div className="card card-pad" style={{ textAlign: "center" }}><small className="muted tiny">Rental / day</small><div className="price-display" style={{ fontSize: 22 }}>{currency(rentalPerDay)}</div></div>
                <div className="card card-pad" style={{ textAlign: "center" }}><small className="muted tiny">Energy / day</small><div className="price-display green" style={{ fontSize: 22 }}>{currency(energyCost)}</div></div>
                <div className="card card-pad" style={{ textAlign: "center" }}><small className="muted tiny">Swaps / day</small><div className="price-display" style={{ fontSize: 22 }}>{swapCost ? currency(swapCost) : "Free"}</div></div>
              </div>
              <div className="insight-strip" style={{ marginTop: 14 }}><Wallet size={15} /><span><b>{currency(monthlyTotal)} estimated monthly cost.</b> Includes rental, energy and swaps for {load.toLowerCase()}. No fuel or servicing costs.</span></div>
            </div>
          </div>
          <aside className="stack">
            <div className="panel-dark">
              <div className="eyebrow">Typical savings</div>
              <h3 style={{ marginBottom: 6 }}>Electric vs petrol, per month</h3>
              <p style={{ marginBottom: 14 }}>Based on 70 km a day and 30 working days at demo rates.</p>
              {[["Petrol scooter fuel", 5400], ["Petrol servicing", 950], ["EV rental — monthly", 11999], ["EV energy + swaps", 714]].map(([label, amount], i) => (
                <div className="metric-row" key={label as string} style={{ borderColor: "#2d2d31" }}><span style={{ color: "#a1a1aa" }}>{label as string}</span><b style={{ color: i > 1 ? "#facc15" : "#f4f4f5" }}>{currency(amount as number)}</b></div>
              ))}
              <div className="info-strip green" style={{ marginTop: 12 }}><Fuel size={15} /><span><b>₹0 fuel cost.</b> Energy is included in monthly swaps in this demo estimate.</span></div>
            </div>
            <div className="card"><div className="card-body">
              <h3 style={{ fontSize: 13, marginBottom: 9 }}>Included with every work plan</h3>
              <div className="detail-list">{[{ icon: ShieldCheck, label: "Comprehensive insurance" }, { icon: BatteryCharging, label: "Unlimited monthly swaps" }, { icon: Truck, label: "Doorstep delivery & pickup" }, { icon: Clock3, label: "Support from 7 AM to 10 PM" }].map((x) => <div key={x.label}><span><x.icon size={13} /> {x.label}</span><span className="status status-success"><i />Included</span></div>)}</div>
            </div></div>
          </aside>
        </div>
      </section>
      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="Recommended fleet" title="Bikes that earn their keep" subtitle="Cargo-ready and commuter models suited to long shifts and frequent stops." action={<Link to="/bikes" className="section-link">All bikes <ArrowRight size={14} /></Link>} />
          {notice}<div className="bike-grid">{cardPhotos(recommended, "/images/delivery-rider.jpg").map((b) => <BikeCard fleet={bikes} key={b.id} bike={b} compact />)}</div>
        </div>
      </section>
      <section className="section">
        <div className="container grid-2">
          <div>
            <SectionHead eyebrow="Get started" title="From sign-up to your first shift" subtitle="A four-step onboarding process, simulated end to end." />
            {[{ n: "01", title: "Create your customer account", text: "Sign in with the demo customer account or create a new rider profile." }, { n: "02", title: "Submit KYC simulation", text: "Upload a demo licence and ID — no real Aadhaar or personal documents." }, { n: "03", title: "Choose a bike or work plan", text: "Select a cargo model, plan length and doorstep delivery slot." }, { n: "04", title: "Collect with OTP handover", text: "Receive the bike, verify the demo OTP and start your first shift." }].map((s) => (
              <div className="activity-item" key={s.n} style={{ padding: "11px 0" }}>
                <span className="activity-icon yellow">{s.n}</span>
                <div className="activity-copy"><strong>{s.title}</strong><p>{s.text}</p></div>
              </div>
            ))}
            <Link to="/register" className="btn btn-primary" style={{ marginTop: 13 }}>Begin onboarding <ArrowRight size={15} /></Link>
          </div>
          <div>
            <SectionHead eyebrow="Common questions" title="Before your first shift" subtitle="What delivery partners ask us most." />
            <div className="faq-list">
              {faqs.map((f, i) => (
                <div className={`faq-item ${openFaq === i ? "open" : ""}`} key={f.q}>
                  <button className="faq-q" onClick={() => setOpenFaq(openFaq === i ? null : i)}>{f.q}{openFaq === i ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button>
                  {openFaq === i && <div className="faq-a">{f.a}</div>}
                </div>
              ))}
            </div>
            <div className="info-strip" style={{ marginTop: 13 }}><Users size={15} /><span>Need a bigger fleet for your team? Use the contact form on the home page — fleet sales are simulated in this demo.</span></div>
          </div>
        </div>
      </section>
      <section className="section alt">
        <div className="container">
          <div className="contact-banner">
            <div><div className="eyebrow">Ready to ride for work?</div><h2>Let's get you on the right bike.</h2><p>Start with a weekly plan and upgrade to monthly once you know your daily routine.</p></div>
            <div className="row"><Link to="/bikes" className="btn btn-primary">Browse work-ready bikes <ArrowRight size={15} /></Link><Link to="/pricing" className="btn btn-ghost" style={{ color: "#fff", background: "rgba(255,255,255,.06)", borderColor: "rgba(255,255,255,.2)" }}>See all pricing</Link></div>
          </div>
          <div className="row" style={{ marginTop: 16, justifyContent: "center" }}><Zap size={13} style={{ color: "var(--yellow-dark)" }} /><span className="muted tiny">EV Rental Hub is an independent rental platform and is not officially affiliated with any delivery company named on this page.</span><CheckCircle2 size={13} style={{ color: "var(--green)" }} /><RouteIcon size={13} /></div>
        </div>
      </section>
    </div>
  );
}
