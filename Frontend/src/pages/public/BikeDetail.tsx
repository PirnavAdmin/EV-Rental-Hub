import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BatteryCharging, Bike as BikeIcon, Check, CheckCircle2, ChevronRight, Clock3,
  Heart, MapPin, Route, ShieldCheck, Sparkles, Star, Tag, Truck, Wrench,
} from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import { BikeCard, BikeImage, BikeSpecStrip, BookingModal } from "../../components/bikes";
import MapView from "../../components/MapView";
import { DemoNotice, EmptyState, SectionHead, StatusBadge } from "../../components/ui";

export default function BikeDetail() {
  const { id } = useParams();
  const { db, session, toast } = useApp();
  const bike = db.bikes.find((b) => b.id === id);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [gallery, setGallery] = useState(0);
  const [tab, setTab] = useState("overview");

  const hub = db.hubs.find((h) => h.id === bike?.hubId);
  const similar = useMemo(() => db.bikes.filter((b) => b.category === bike?.category && b.id !== bike?.id).slice(0, 3), [db.bikes, bike]);
  const inspection = db.inspections.find((i) => i.bikeId === bike?.id);
  const images = bike ? [
    { src: bike.image, label: "Studio" },
    { src: "/images/battery-hub.jpg", label: "Swap hub" },
    { src: "/images/delivery-rider.jpg", label: "On the road" },
  ] : [];

  if (!bike) {
    return <div className="container" style={{ padding: "60px 0" }}><EmptyState title="Bike not found" message="This vehicle may have been removed from the demo fleet. Browse all available bikes to find another." icon={BikeIcon} action={<Link to="/bikes" className="btn btn-primary">Back to fleet</Link>} /></div>;
  }

  const finish = () => {
    if (!session) { toast("info", "Sign in to book", "Use the customer demo account to complete this simulated booking."); }
    setBookingOpen(true);
  };

  return (
    <div className="container">
      <div className="breadcrumb" style={{ display: "flex", gap: 6, alignItems: "center", padding: "20px 0 4px", fontSize: 10.5, color: "var(--muted)" }}>
        <Link to="/">Home</Link><ChevronRight size={11} /><Link to="/bikes">Explore bikes</Link><ChevronRight size={11} /><span>{bike.name}</span>
      </div>
      <div className="between" style={{ margin: "10px 0 16px" }}>
        <Link to="/bikes" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Back to fleet</Link>
        <div className="row"><StatusBadge status={bike.status} /><span className="chip"><Star size={12} fill="currentColor" style={{ color: "var(--yellow-dark)" }} /> {bike.rating} · {bike.reviews} reviews</span></div>
      </div>
      <div className="detail-layout">
        <div>
          <div className="detail-title-block">
            <div>
              <div className="eyebrow">{bike.brand} · {bike.category}</div>
              <h1>{bike.name}</h1>
              <div className="detail-meta">
                <span>{bike.regNo}</span><span>·</span><span>{bike.year}</span><span>·</span><span><MapPin size={12} /> {hub?.name}</span><span>·</span><span>{bike.color}</span>
              </div>
            </div>
            <div className="row">
              <button className="icon-btn" aria-label="Save bike" onClick={() => toast("success", "Saved to favourites", "Saved locally for this demo session.")}><Heart size={16} /></button>
              <button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Compare this bike", "Bike comparison is available on the fleet page — select up to three models.")}><Sparkles size={14} /> Compare</button>
            </div>
          </div>
          <div className="gallery-main"><BikeImage src={images[gallery].src} alt={`${bike.name} — ${images[gallery].label}`} /></div>
          <div className="gallery-thumbs">
            {images.map((img, i) => (
              <button key={img.label} className={`gallery-thumb ${gallery === i ? "active" : ""}`} onClick={() => setGallery(i)} aria-label={`Show ${img.label} view`}>
                <BikeImage src={img.src} alt={img.label} />
              </button>
            ))}
            <span className="chip" style={{ marginLeft: "auto", alignSelf: "center" }}>{images[gallery].label} view · demo asset</span>
          </div>
          <BikeSpecStrip bike={bike} />
          <div className="tabs" style={{ marginBottom: 14 }}>
            {[{ id: "overview", label: "Overview" }, { id: "specs", label: "Specifications" }, { id: "inspection", label: "Inspection" }, { id: "policy", label: "Rental policy" }].map((t) => (
              <button key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </div>
          <div className="card">
            <div className="card-body">
              {tab === "overview" && (
                <>
                  <h3 style={{ fontFamily: "var(--font-card)", marginBottom: 8 }}>Built for {bike.category === "Cargo" ? "the working day" : bike.category === "Premium" ? "longer, faster rides" : "everyday city movement"}</h3>
                  <p className="overview-text">The {bike.name} pairs a {bike.battery}% healthy removable battery with a practical {bike.range} km range, a {bike.topSpeed} km/h top speed and {bike.load} load capacity. It comes with GPS tracking, regenerative braking and a digital cluster. Every vehicle is inspected before handover and supported by our seven battery hubs across Hyderabad.</p>
                  <div className="feature-pills" style={{ marginTop: 12 }}>
                    {[...bike.features, "Comprehensive insurance", "Unlimited kilometres", "Free battery swaps"].map((f) => <span key={f}><Check size={11} /> {f}</span>)}
                  </div>
                  <div className="grid-3" style={{ marginTop: 16 }}>
                    <div className="insight-strip"><BatteryCharging size={15} /><span><b>{bike.battery}% battery</b><br />Health score {bike.health}%</span></div>
                    <div className="info-strip green"><Route size={15} /><span><b>{bike.range} km range</b><br />Unlimited kilometres on all plans</span></div>
                    <div className="info-strip"><ShieldCheck size={15} /><span><b>Fully insured</b><br />Basic damage cover included</span></div>
                  </div>
                  <div className="grid-2" style={{ marginTop: 16 }}>
                    <div>
                      <h3 style={{ fontFamily: "var(--font-card)", fontSize: 13, marginBottom: 7 }}>Registration & identity</h3>
                      <div className="detail-list">
                        <div><span>Registration number</span><b>{bike.regNo}</b></div>
                        <div><span>Vehicle ID</span><b>{bike.id}</b></div>
                        <div><span>Model year</span><b>{bike.year}</b></div>
                        <div><span>Home hub</span><b>{hub?.id} · {hub?.area}</b></div>
                      </div>
                    </div>
                    <div>
                      <h3 style={{ fontFamily: "var(--font-card)", fontSize: 13, marginBottom: 7 }}>Rental terms</h3>
                      <div className="detail-list">
                        <div><span>Security deposit</span><b>{currency(bike.deposit)}</b></div>
                        <div><span>Minimum age</span><b>18 years</b></div>
                        <div><span>Licence</span><b>Valid two-wheeler</b></div>
                        <div><span>Late return fee</span><b>{currency(db.settings.lateFee)} / day</b></div>
                      </div>
                    </div>
                  </div>
                </>
              )}
              {tab === "specs" && (
                <div className="detail-list">
                  {[
                    ["Battery capacity", "60V · 30Ah removable"], ["Charging time", bike.chargingTime], ["Certified range", `${bike.range} km`], ["Top speed", `${bike.topSpeed} km/h`],
                    ["Load capacity", bike.load], ["Battery health", `${bike.health}%`], ["Odometer", `${bike.odo.toLocaleString("en-IN")} km`], ["Braking", "Front disc + rear drum, regenerative"],
                    ["Tyres", "Tubeless 90/90-12"], ["Connectivity", "GPS + 4G telematics (simulated)"], ["Instrument cluster", "Digital LCD"], ["Colour", bike.color],
                  ].map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
                </div>
              )}
              {tab === "inspection" && (
                <>
                  {inspection ? (
                    <div className="between" style={{ marginBottom: 10 }}>
                      <div><strong style={{ fontSize: 12 }}>{inspection.id} · inspected by {inspection.inspector}</strong><p className="muted tiny">{inspection.date} · demonstration inspection record</p></div>
                      <div className={`inspection-score ${inspection.score < 80 ? "warn" : ""}`}>{inspection.score}</div>
                    </div>
                  ) : <div className="info-strip"><Wrench size={15} /><span>No inspection recorded for this demo vehicle yet. A pre-rental check is performed at handover.</span></div>}
                  <div className="checklist">
                    {[["Brake response", "Checked"], ["Tyre pressure & tread", "Checked"], ["Headlamp, indicators & horn", "Checked"], ["Battery latch and health", inspection?.status === "Needs attention" ? "Needs attention" : "Checked"], ["Charging port", "Checked"], ["Cargo box (if fitted)", bike.category === "Cargo" ? "Checked" : "Not applicable"]].map(([item, status]) => (
                      <div className="checklist-row" key={item}><span><CheckCircle2 size={13} /> {item}</span><StatusBadge status={status === "Needs attention" ? "Needs attention" : status === "Not applicable" ? "Pending" : "Passed"} /></div>
                    ))}
                  </div>
                  <p className="muted tiny">{inspection?.notes} Inspection results are demonstration records.</p>
                </>
              )}
              {tab === "policy" && (
                <div className="detail-list">
                  <div><span>Cancellation</span><b>Free until 24 hours before pickup</b></div>
                  <div><span>Deposit refund</span><b>Within 5–7 working days, simulated</b></div>
                  <div><span>Helmet</span><b>One included · extra ₹150</b></div>
                  <div><span>Battery swaps</span><b>Free within fair-use limits</b></div>
                  <div><span>Damage</span><b>Assessed at return; excess billed</b></div>
                  <div><span>Usage</span><b>Personal & delivery work within Hyderabad</b></div>
                  <div><span>KYC</span><b>Licence + government ID (simulated)</b></div>
                </div>
              )}
            </div>
          </div>
          <div className="detail-section">
            <SectionHead eyebrow="Pickup location" title={`Collect from ${hub?.name || "a nearby hub"}`} subtitle={hub?.address} action={<a href={`https://www.openstreetmap.org/directions?to=${hub?.lat}%2C${hub?.lng}`} target="_blank" rel="noopener noreferrer" className="section-link">Open directions <ArrowRight size={14} /></a>} />
            <div className="grid-2">
              <MapView markers={hub ? [{ id: hub.id, lat: hub.lat, lng: hub.lng, title: hub.name, subtitle: `${hub.swapAvailable} swap-ready batteries · ${hub.hours}`, type: "hub", href: "/hubs" }] : []} height={240} center={hub ? [hub.lat, hub.lng] : undefined} zoom={14} />
              <div className="card"><div className="card-body">
                <div className="detail-list">
                  <div><span><Clock3 size={12} /> Operating hours</span><b>{hub?.hours}</b></div>
                  <div><span><BatteryCharging size={12} /> Charging points</span><b>{hub?.chargingPoints}/{hub?.totalPoints} available</b></div>
                  <div><span><BatteryCharging size={12} /> Swap-ready stock</span><b>{hub?.swapAvailable} packs</b></div>
                  <div><span><MapPin size={12} /> Hub manager</span><b>{hub?.manager}</b></div>
                  <div><span><Truck size={12} /> Doorstep delivery</span><b>{currency(db.settings.deliveryFee)} · same evening</b></div>
                </div>
                <div className="demo-notice" style={{ marginTop: 10 }}><ShieldCheck size={14} /><span>Demonstration location and stock values. Use the map controls to explore.</span></div>
              </div></div>
            </div>
          </div>
          {similar.length > 0 && (
            <div className="detail-section">
              <SectionHead eyebrow="You may also like" title="Similar electric bikes" action={<Link to="/bikes" className="section-link">All bikes <ArrowRight size={14} /></Link>} />
              <div className="similar-grid">{similar.map((b) => <BikeCard key={b.id} bike={b} compact />)}</div>
            </div>
          )}
        </div>
        <aside className="booking-aside">
          <div className="between">
            <h3>Rental tariff</h3>
            <StatusBadge status={bike.status} />
          </div>
          <p>Flexible plans · unlimited kilometres</p>
          <div className="aside-price"><div><b>{currency(bike.daily)}</b><small> / day</small></div><span className="chip chip-yellow">Battery {bike.battery}%</span></div>
          <div className="tariff-grid" style={{ marginBottom: 13 }}>
            <div className="tariff"><small>Hourly</small><b>{currency(bike.hourly)}</b><span>per hour</span></div>
            <div className="tariff"><small>Weekly</small><b>{currency(bike.weekly)}</b><span>save 15%</span></div>
            <div className="tariff"><small>Monthly</small><b>{currency(bike.monthly)}</b><span>save 22%</span></div>
            <div className="tariff"><small>Deposit</small><b>{currency(bike.deposit)}</b><span>refundable</span></div>
          </div>
          <div className="aside-lines">
            <div><span>Battery range</span><b>{bike.range} km</b></div>
            <div><span>Charging time</span><b>{bike.chargingTime}</b></div>
            <div><span>Battery health</span><b>{bike.health}%</b></div>
            <div><span>Load capacity</span><b>{bike.load}</b></div>
            <div><span>Registration</span><b>{bike.regNo}</b></div>
          </div>
          <div className="aside-hub"><MapPin size={14} /><div><b>{hub?.name}</b><br />{hub?.address}</div></div>
          <button className="btn btn-primary btn-block" onClick={finish} disabled={bike.status !== "Available"}>
            {bike.status === "Available" ? <>Book this bike <ArrowRight size={16} /></> : <>Currently unavailable</>}
          </button>
          <Link to="/hubs" className="btn btn-ghost btn-block">Find another hub</Link>
          <div className="offer-inline"><Tag size={15} /><div><b>RIDEFIRST</b> · 20% off your first booking</div></div>
          <div className="aside-trust"><span><ShieldCheck size={11} /> Insured</span><span><BatteryCharging size={11} /> Swappable</span><span><CheckCircle2 size={11} /> Inspected</span></div>
          <div style={{ marginTop: 11 }}><DemoNotice compact /></div>
        </aside>
      </div>
      <BookingModal bike={bike} open={bookingOpen} onClose={() => setBookingOpen(false)} />
    </div>
  );
}


