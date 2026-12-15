import { money } from "../../context/CustomerPaymentsContext";
import { canRentBike } from "../../services/customerApi";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, BatteryCharging, Bike, CalendarDays, Check, CheckCircle2, Clock3, Headphones,
  Leaf, MapPin, Minus, Navigation, Plus, ShieldCheck, Sparkles, Star, Tag, Truck, Users, Wallet, Zap,
} from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import { measure, useRentalFleet, BikeCard, BikeImage } from "../../components/bikes";
import MapView from "../../components/MapView";
import { DemoNotice, SectionHead } from "../../components/ui";

const partnerNames = ["amazon", "Flipkart", "zomato", "swiggy", "blinkit", "zepto", "rapido", "Uber Moto"];

const features = [
  { icon: BatteryCharging, title: "Swap, don't wait", text: "Seven battery hubs across Hyderabad with fresh packs in under three minutes." },
  { icon: ShieldCheck, title: "Inspected before every ride", text: "Brakes, tyres, lights and battery health checked by our field technicians." },
  { icon: Truck, title: "Doorstep handover", text: "Book before 8 PM and get your bike delivered to your doorstep the same evening." },
  { icon: Wallet, title: "Transparent rental pricing", text: "Clear hourly, daily and weekly tariffs. No fuel bills, no hidden charges." },
];

const steps = [
  { title: "Choose your ride", text: "Filter by range, battery, area and category. Compare up to three bikes.", icon: Bike },
  { title: "Verify & book", text: "Complete simulated KYC, pick your plan and handover preference.", icon: ShieldCheck },
  { title: "Collect or get delivery", text: "Pick up at a hub or have a rider bring the bike to your address.", icon: Navigation },
  { title: "Ride & swap", text: "Ride unlimited kilometres. Swap batteries at any EV Hub partner point.", icon: BatteryCharging },
];

const faqs = [
  { q: "How does the rental process work?", a: "Choose a bike and plan, complete a quick simulated KYC, and confirm the booking. You can collect from a hub or choose doorstep delivery. In this prototype, payments, OTP and KYC are demonstrations only." },
  { q: "What is included in the rental?", a: "Every rental includes a fully charged battery, a portable charger on request, comprehensive vehicle insurance and free battery swaps at our hubs. The refundable security deposit is shown in the price breakdown." },
  { q: "Can I use a bike for delivery work?", a: "Yes. Our cargo and commuter plans support delivery work with popular platforms. Names such as Swiggy, Zomato and Amazon reflect supported work use cases, not official partnerships." },
  { q: "What if the battery runs low mid-ride?", a: "Use the hub map to find the nearest swap point, or raise a doorstep battery swap request from your customer dashboard. Our team responds within the estimated time shown in the demo." },
  { q: "Is a driving licence required?", a: "Yes. A valid two-wheeler licence is required for every rider, along with a government ID. KYC uploads are simulated and never persisted as real Aadhaar data." },
  { q: "How do cancellations and refunds work?", a: "Weekly and monthly plans can be cancelled up to 24 hours before pickup. Eligible deposits are refunded to the original payment method within 5–7 working days. Refunds are simulated in this demo." },
];

const testimonials = [
  { name: "Rohan Mehta", role: "Product designer · Madhapur", text: "The weekly plan costs me less than my fuel and parking combined. Battery swaps take less time than a chai break.", avatar: "RM" },
  { name: "Sneha Reddy", role: "Delivery partner · Gachibowli", text: "The cargo bike has carried everything from grocery orders to small parcels. Clear pricing and hubs that stay open late.", avatar: "SR" },
  { name: "Karthik Rao", role: "Startup founder · Secunderabad", text: "Booked a premium bike for a week of client visits. Doorstep delivery was on time and the app tracking was genuinely useful.", avatar: "KR" },
];

export default function Home() {
  const { db, toast, canInstall, installApp } = useApp();
  const navigate = useNavigate();
  const [area, setArea] = useState("All areas");
  const [date, setDate] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); });
  const [duration, setDuration] = useState("1 day");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [leadType, setLeadType] = useState("Personal");
  const [riderPlan, setRiderPlan] = useState("Weekly");

  const { bikes, notice } = useRentalFleet();
  const featured = useMemo(() => bikes.filter(canRentBike).slice(0, 6), [bikes]);
  const mapMarkers = useMemo(() => db.hubs.slice(0, 5).map((h) => ({ id: h.id, lat: h.lat, lng: h.lng, title: h.name, subtitle: `${h.area} · ${h.swapAvailable} batteries ready`, type: "hub" as const, href: "/hubs" })), [db.hubs]);
  const available = bikes.filter(canRentBike);
  const availableCount = available.length;
  const featuredBike = available.sort((a, b) => a.daily! - b.daily!)[0];

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (area !== "All areas") params.set("area", area);
    params.set("date", date);
    params.set("duration", duration);
    if (!notice) toast("success", "Showing available rides", `${availableCount} bikes currently listed as available.`);
    navigate(`/bikes?${params.toString()}`);
  };

  const leadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast("success", "Callback scheduled", "Our team would call you within 20 minutes in a live deployment. Simulated in this demo.");
  };

  return (
    <div>
      <section className="hero">
        <div className="hero-glow" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="hero-eyebrow"><i /> Hyderabad's electric mobility network</span>
            <h1>Ride smart.<br /><span>Rent electric.</span> Deliver more.</h1>
            <p>Premium electric bikes on flexible daily, weekly and monthly plans. Battery swaps at seven hubs, doorstep handover and fleet support built for delivery partners.</p>
            <div className="hero-buttons">
              <Link to="/bikes" className="btn btn-primary btn-lg">Book a bike <ArrowRight size={17} /></Link>
              <Link to="/bikes" className="btn btn-ghost btn-lg">Explore the fleet <Bike size={17} /></Link>
            </div>
            <div className="hero-stats">
              <div><b>{notice ? "..." : bikes.length}</b><small>Electric bikes</small></div>
              <div><b>{notice ? "..." : new Set(bikes.map(b => b.hubId).filter(Boolean)).size}</b><small>Pickup hubs</small></div>
              <div><b>4.8<Star size={12} fill="currentColor" style={{ color: "#facc15" }} /></b><small>Rider rating</small></div>
              <div><b>0</b><small>Fuel bills</small></div>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-img-wrap">
              {featuredBike?.image ? <BikeImage src={featuredBike.image} alt={featuredBike.name} /> : <Bike size={64} aria-label="Bike image unavailable" />}
              <span className="hero-img-badge"><i /> {featuredBike?.name ?? "Electric bikes"}</span>
            </div>
            <div className="float-card fa">
              <span className="float-icon green"><BatteryCharging size={17} /></span>
              <div><small>Battery and range</small><b>{featuredBike ? [measure(featuredBike.battery, "%"), measure(featuredBike.range, " km")].join(" | ") : "Unavailable"}</b></div>
            </div>
            <div className="float-card fb">
              <span className="float-icon"><Zap size={17} /></span>
              <div><small>Daily rentals from</small><b>{money(featuredBike?.daily)} / day</b></div>
            </div>
          </div>
        </div>
      </section>

      <div className="container hero-search-wrap">
        <form className="search-panel" onSubmit={search}>
          <div className="search-field">
            <label><MapPin size={11} /> Pickup area</label>
            <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Pickup area">
              <option>All areas</option>
              {[...new Set(bikes.map(b => b.area).filter(Boolean))].map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div className="search-field">
            <label><CalendarDays size={11} /> Start date</label>
            <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} aria-label="Rental start date" />
          </div>
          <div className="search-field">
            <label><Clock3 size={11} /> Rental duration</label>
            <select value={duration} onChange={(e) => setDuration(e.target.value)} aria-label="Rental duration">
              <option>1 day</option><option>3 days</option><option>1 week</option><option>2 weeks</option><option>1 month</option>
            </select>
          </div>
          <button className="btn btn-primary" type="submit"><Sparkles size={16} /> Find my ride</button>
        </form>
        <p className="search-note">No credit card needed to browse · KYC & payment are simulated in this prototype</p>
      </div>

      <div className="brand-strip">
        <div className="container brand-strip-inner">
          <div><p>Built for delivery partners working with</p><small>Supported use cases — not official partnerships</small></div>
          <div className="brand-marks">{partnerNames.map((p) => <span key={p}>{p}</span>)}</div>
        </div>
      </div>

      <section className="section">
        <div className="container">
          <SectionHead eyebrow="The fleet" title="Electric bikes for every kind of day" subtitle="Choose a nimble commuter, a premium cruiser or a cargo-ready workhorse. Every bike is inspected and charged before handover." action={<Link to="/bikes" className="section-link">View all {bikes.length} bikes <ArrowRight size={15} /></Link>} />
          {notice}
          <div className="bike-grid">{featured.map((bike, i) => <div key={bike.id} className="reveal" style={{ animationDelay: `${i * 60}ms` }}><BikeCard fleet={bikes} bike={bike} compact /></div>)}</div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="Why EV Rental Hub" title="Less friction. More kilometres." subtitle="We built the operational details that make electric rentals genuinely easy — from battery swaps to roadside support." action={<Link to="/pricing" className="section-link">See what's included <ArrowRight size={15} /></Link>} />
          <div className="feature-grid">
            {features.map((f) => (
              <article className="feature-card" key={f.title}>
                <span className="feature-icon"><f.icon size={20} /></span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section dark">
        <div className="container">
          <SectionHead eyebrow="How it works" title="From search to first ride in minutes" subtitle="A simple, transparent journey designed for Hyderabad riders." />
          <div className="how-grid">
            {steps.map((s, i) => (
              <div className="how-card" key={s.title}>
                <div className="how-num"><span><s.icon size={16} /></span>0{i + 1}</div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="rider-cta">
            <div className="rider-cta-copy">
              <div className="eyebrow">Delivery partner plans</div>
              <h2>Your workday, powered better</h2>
              <p>Purpose-built rentals for full-time and flexible delivery work. Cargo-ready bikes, unlimited battery swaps and plans that keep operating costs predictable.</p>
              <div className="rider-points">
                <span><CheckCircle2 size={15} /> Cargo load capacity up to 120 kg</span>
                <span><CheckCircle2 size={15} /> Priority swaps at Kukatpally delivery depot</span>
                <span><CheckCircle2 size={15} /> Weekly, monthly and platform-supported plans</span>
              </div>
              <div className="rider-plans">
                {[{ name: "Weekly", price: 3199, note: "7 days · save 15%" }, { name: "Monthly", price: 11999, note: "30 days · save 22%" }, { name: "Flex", price: 179, note: "per day · no lock-in" }].map((p) => (
                  <button type="button" key={p.name} className={`rider-plan ${riderPlan === p.name ? "active" : ""}`} onClick={() => setRiderPlan(p.name)}>
                    <small>{p.name}</small><b>{currency(p.price)}</b><span>{p.note}</span>
                  </button>
                ))}
              </div>
              <div className="row">
                <Link to="/delivery-partners" className="btn btn-primary">Explore delivery plans <ArrowRight size={16} /></Link>
                <Link to="/pricing" className="btn btn-ghost">Compare pricing</Link>
              </div>
              <p className="paper-note"><ShieldCheck size={13} /> Platform names are supported use cases only. EV Rental Hub is not affiliated with these companies.</p>
            </div>
            <div className="rider-cta-visual">
              <img src="/images/delivery-rider.jpg" alt="Delivery rider with a green electric cargo scooter in Hyderabad" loading="lazy" />
              <div className="rider-float">
                <div><small>Estimated monthly running cost</small><b>₹1,180 · unlimited swaps</b></div>
                <span><Leaf size={12} /> Zero tailpipe</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <SectionHead eyebrow="Battery network" title="Swap batteries, not your plans" subtitle="Seven charging and swapping hubs across Hyderabad's busiest commute and delivery corridors. All locations are demonstration data." action={<Link to="/hubs" className="section-link">Open the hub map <ArrowRight size={15} /></Link>} />
          <div className="grid-2-1" style={{ alignItems: "stretch" }}>
            <div className="card" style={{ overflow: "visible" }}>
              <MapView markers={mapMarkers} height={390} />
            </div>
            <div className="stack">
              {db.hubs.slice(0, 4).map((h) => (
                <Link to="/hubs" className="hub-card" key={h.id} style={{ display: "block" }}>
                  <div className="hub-top">
                    <span className="hub-mark"><BatteryCharging size={18} /></span>
                    <div><h3>{h.name}</h3><small>{h.id} · {h.area}</small></div>
                    <span className={`status ${h.status === "Open" ? "status-success" : "status-warning"}`}><i />{h.status}</span>
                  </div>
                  <div className="hub-metrics">
                    <div><small>Charging</small><b>{h.chargingPoints}/{h.totalPoints}</b></div>
                    <div><small>Batteries</small><b>{h.batteryStock}</b></div>
                    <div><small>Swap ready</small><b className="green">{h.swapAvailable}</b></div>
                  </div>
                  <div className="hub-foot"><span className="hub-hours"><Clock3 size={11} /> {h.hours}</span><span className="text-link">Details <ArrowUpRight size={11} /></span></div>
                </Link>
              ))}
              <div className="insight-strip"><ShieldCheck size={15} /> Battery stock and swap availability are demonstration values, refreshed from local demo data.</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead center eyebrow="Simple pricing" title="One bike. Flexible plans." subtitle="Every plan includes a charged battery, insurance and access to all battery swapping hubs." />
          <div className="plan-grid">
            {[
              { name: "Daily", price: featuredBike?.daily, period: "per day", desc: "Perfect for errands and one-day explorations.", save: "From 1 day", features: ["Fully charged battery", "Unlimited kilometres", "Basic damage cover", "Hub pickup included"], popular: false },
              { name: "Weekly", price: featuredBike?.weekly, period: "per week", desc: "Catalogue tariff for weekly rentals.", save: "Weekly tariff", features: ["All daily benefits", "Free doorstep delivery", "One free battery swap", "Priority support"], popular: true },
              { name: "Monthly", price: featuredBike?.monthly, period: "per month", desc: "Best for delivery partners and long-term commuters.", save: "Monthly tariff", features: ["All weekly benefits", "Unlimited battery swaps", "Free maintenance checks", "Plan pause up to 3 days"], popular: false },
            ].map((p) => (
              <article className={`plan-card ${p.popular ? "popular" : ""}`} key={p.name}>
                {p.popular && <span className="plan-ribbon">Most popular</span>}
                <div className="plan-name">{p.name} plan</div>
                <p className="plan-desc">{p.desc}</p>
                <div className="plan-price"><strong>{money(p.price)}</strong><span>{p.period}</span></div>
                <span className="plan-save"><Tag size={11} /> {p.save}</span>
                <ul className="plan-features">{p.features.map((f) => <li key={f}><Check size={13} /> {f}</li>)}</ul>
                <Link to="/pricing" className={`btn ${p.popular ? "btn-primary" : "btn-ghost"} btn-block`}>Choose {p.name.toLowerCase()} <ArrowRight size={15} /></Link>
              </article>
            ))}
          </div>
          <p className="paper-note" style={{ justifyContent: "center", textAlign: "center" }}><ShieldCheck size={12} /> {featuredBike ? "Catalogue rates for " + featuredBike.name + ". Review the final rental and deposit at checkout." : "No available rental tariffs."}</p>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <div className="between" style={{ marginBottom: 26 }}>
            <SectionHead eyebrow="Offers" title="A little more value on every ride" subtitle="Apply these demo codes at booking. No real discounts or transactions occur." />
            <Link to="/pricing" className="section-link">All offers <ArrowRight size={15} /></Link>
          </div>
          <div className="grid-4">
            {db.offers.filter((o) => o.active).map((o) => (
              <article className={`offer-card ${o.color === "green" ? "green" : ""}`} key={o.id}>
                <div className="eyebrow">{o.discount}</div>
                <h3>{o.title}</h3>
                <p>{o.detail}</p>
                <div className="offer-code"><code>{o.code}</code><button onClick={() => { navigator.clipboard?.writeText(o.code); toast("success", "Code copied", `${o.code} is ready to apply at checkout.`); }}>Copy code</button></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <SectionHead center eyebrow="Rider stories" title="Trusted across Hyderabad" subtitle="Real rider workflows from our prototype dataset, shaped by daily commuting and delivery needs." />
          <div className="testimonial-grid">
            {testimonials.map((t) => (
              <article className="testimonial" key={t.name}>
                <div className="stars">{[1, 2, 3, 4, 5].map((s) => <Star key={s} size={13} fill="currentColor" />)}</div>
                <p>“{t.text}”</p>
                <div className="person"><span className={`avatar ${t.avatar === "SR" ? "green" : ""}`}>{t.avatar}</span><div><strong>{t.name}</strong><small>{t.role}</small></div></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container faq-wrap">
          <div>
            <div className="eyebrow">Good to know</div>
            <h2 style={{ marginBottom: 10 }}>Questions, answered</h2>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.65 }}>Everything you need before your first electric ride. Can't find an answer? Our support team is a call away.</p>
            <div className="faq-help" style={{ marginTop: 20 }}>
              <Headphones size={22} style={{ color: "#facc15" }} />
              <h3>Still need a hand?</h3>
              <p>Talk to a real person between 7 AM and 10 PM, every day. Support is simulated in this prototype.</p>
              <a href="tel:+914048501100" className="btn btn-primary btn-sm"><Headphones size={14} /> Call support</a>
            </div>
          </div>
          <div className="faq-list">
            {faqs.map((f, i) => (
              <div className={`faq-item ${openFaq === i ? "open" : ""}`} key={f.q}>
                <button className="faq-q" onClick={() => setOpenFaq(openFaq === i ? null : i)} aria-expanded={openFaq === i}>
                  {f.q} {openFaq === i ? <Minus size={16} /> : <Plus size={16} />}
                </button>
                {openFaq === i && <div className="faq-a">{f.a}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="contact-banner">
            <div>
              <div className="eyebrow">Let's get you riding</div>
              <h2>Ready for your first electric ride?</h2>
              <p>Visit us in Madhapur or have a fully-charged bike delivered to your doorstep.</p>
              <div className="row" style={{ marginTop: 18 }}>
                <Link to="/bikes" className="btn btn-primary">Browse available bikes <ArrowRight size={16} /></Link>
                <a href="tel:+914048501100" className="btn btn-ghost" style={{ background: "rgba(255,255,255,.06)", color: "#fff", borderColor: "rgba(255,255,255,.2)", boxShadow: "none" }}><Headphones size={15} /> Talk to us</a>
              </div>
            </div>
            <form onSubmit={leadSubmit} style={{ minWidth: 260, flex: "0 1 310px", background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.13)", borderRadius: 13, padding: 15 }}>
              <div className="eyebrow" style={{ color: "#facc15" }}>Request a callback</div>
              <div className="role-note" style={{ background: "rgba(255,255,255,.05)", color: "#d4d4d8" }}><ShieldCheck size={12} /> Callback request is a simulated demo action.</div>
              <div className="audience-row" style={{ marginBottom: 8 }}>
                {["Personal", "Delivery work"].map((t) => <button type="button" key={t} className={leadType === t ? "active" : ""} onClick={() => setLeadType(t)}>{t}</button>)}
              </div>
              <div className="form-row">
                <input className="input-control" placeholder="Your name" required aria-label="Your name" style={{ background: "rgba(255,255,255,.08)", borderColor: "rgba(255,255,255,.16)", color: "#fff" }} />
                <input className="input-control" placeholder="Phone number" required aria-label="Phone number" style={{ background: "rgba(255,255,255,.08)", borderColor: "rgba(255,255,255,.16)", color: "#fff" }} />
              </div>
              <button className="btn btn-primary btn-block btn-sm" type="submit">Request callback <ArrowRight size={14} /></button>
            </form>
          </div>
          <div className="grid-3" style={{ marginTop: 20 }}>
            <div className="card card-pad"><div className="row"><span className="feature-icon" style={{ margin: 0, width: 36, height: 36 }}><MapPin size={17} /></span><div><strong style={{ fontSize: 12 }}>Head office</strong><p className="muted small">Plot 24, Ayyappa Society, Madhapur, Hyderabad</p></div></div></div>
            <div className="card card-pad"><div className="row"><span className="feature-icon" style={{ margin: 0, width: 36, height: 36 }}><Clock3 size={17} /></span><div><strong style={{ fontSize: 12 }}>Ride support</strong><p className="muted small">7:00 AM – 10:00 PM · Seven days a week</p></div></div></div>
            <div className="card card-pad"><div className="row"><span className="feature-icon" style={{ margin: 0, width: 36, height: 36 }}><BatteryCharging size={17} /></span><div><strong style={{ fontSize: 12 }}>Need a swap?</strong><p className="muted small">Find the nearest ready battery in the live hub map.</p></div></div></div>
          </div>
          <div className="row" style={{ marginTop: 16, justifyContent: "space-between" }}>
            <DemoNotice compact />
            {canInstall ? <button className="btn btn-ghost btn-sm" onClick={installApp}><Zap size={14} /> Install EV Hub app</button> : <Link to="/login" className="btn btn-ghost btn-sm"><Users size={14} /> Partner with us</Link>}
          </div>
        </div>
      </section>
    </div>
  );
}
