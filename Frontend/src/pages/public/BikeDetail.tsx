import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BatteryCharging, Bike as BikeIcon, Check, ChevronRight, Heart, MapPin, Sparkles, Star, Wrench } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { money } from "../../context/CustomerPaymentsContext";
import { canRentBike } from "../../services/customerApi";
import { measure, useRentalFleet, BikeCard, BikeImage, BikeSpecStrip, BookingModal } from "../../components/bikes";
import { EmptyState, SectionHead, StatusBadge } from "../../components/ui";

export default function BikeDetail() {
  const { id } = useParams();
  const { session, toast } = useApp();
  const { bikes, notice, refreshButton } = useRentalFleet();
  const bike = bikes.find((b) => b.id === id);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [favorite, setFavorite] = useState("");
  const [tab, setTab] = useState("overview");

  const similar = useMemo(() => bikes.filter((b) => b.category === bike?.category && b.id !== bike?.id).slice(0, 3), [bikes, bike]);

  if (notice) return notice;
  if (!bike) {
    return <div className="container" style={{ padding: "60px 0" }}><EmptyState title="Bike not found" message="This vehicle may have been removed from the fleet. Browse all available bikes to find another." icon={BikeIcon} action={<Link to="/bikes" className="btn btn-primary">Back to fleet</Link>} /></div>;
  }

  const finish = () => {
    if (!session) { toast("info", "Sign in to book", "Sign in with a customer account."); }
    setBookingOpen(true);
  };

  return (
    <div className="container">
      <div className="breadcrumb" style={{ display: "flex", gap: 6, alignItems: "center", padding: "20px 0 4px", fontSize: 10.5, color: "var(--muted)" }}>
        <Link to="/">Home</Link><ChevronRight size={11} /><Link to="/bikes">Explore bikes</Link><ChevronRight size={11} /><span>{bike.name}</span>
      </div>
      <div className="between" style={{ margin: "10px 0 16px" }}>
        <Link to="/bikes" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Back to fleet</Link>
        <div className="row">{refreshButton}<StatusBadge status={bike.status} />{bike.rating != null && <span className="chip"><Star size={12} /> {bike.rating} {bike.reviews != null && " | " + bike.reviews + " reviews"}</span>}</div>
      </div>
      <div className="detail-layout">
        <div>
          <div className="detail-title-block">
            <div>
              <div className="eyebrow">{bike.brand} · {bike.category}</div>
              <h1>{bike.name}</h1>
              <div className="detail-meta">
                <span>{bike.id}</span><span>{bike.model}</span><span>{bike.regNo}</span><span>{bike.year}</span><span><MapPin size={12} /> {bike.area}</span><span>{bike.color}</span>
              </div>
            </div>
            <div className="row">
              <button className="icon-btn" aria-label="Save bike" aria-pressed={favorite === bike.id} onClick={() => setFavorite(favorite === bike.id ? "" : bike.id)}><Heart size={16} fill={favorite === bike.id ? "currentColor" : "none"} /></button>
              <button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Compare this bike", "Bike comparison is available on the fleet page — select up to three models.")}><Sparkles size={14} /> Compare</button>
            </div>
          </div>
          <div className="gallery-main"><BikeImage src={bike.image} alt={bike.name} /></div>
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
                  <h3>{bike.brand} {bike.model}</h3>
                  <div className="feature-pills">
                    {bike.features.map(f => <span key={f}><Check size={11} /> {f}</span>)}
                  </div>
                  <div className="grid-2" style={{ marginTop: 16 }}>
                    <div className="detail-list">
                      <div><span>Registration number</span><b>{bike.regNo || "Unavailable"}</b></div>
                      <div><span>Vehicle ID</span><b>{bike.id}</b></div>
                      <div><span>Home hub</span><b>{bike.hubId || "Unavailable"}</b></div>
                    </div>
                    <div className="detail-list">
                      <div><span>Daily rental</span><b>{money(bike.daily)}</b></div>
                      <div><span>Security deposit</span><b>{money(bike.deposit)}</b></div>
                      <div><span>Availability</span><StatusBadge status={bike.status} /></div>
                    </div>
                  </div>
                </>
              )}
              {tab === "specs" && (
                <div className="detail-list">
                  {[
                    ["Model", bike.model], ["Charging time", bike.chargingTime], ["Estimated range", measure(bike.range, " km")],
                    ["Top speed", measure(bike.topSpeed, " km/h")], ["Battery", measure(bike.battery, "%")],
                    ["Load capacity", bike.load], ["Battery health", measure(bike.health, "%")], ["Colour", bike.color],
                    ["Year", bike.year?.toString()], ["Category", bike.category],
                  ].map(([k, v]) => <div key={k}><span>{k}</span><b>{v || "Unavailable"}</b></div>)}
                </div>
              )}
              {tab === "inspection" && <div className="info-strip"><Wrench size={15} /> Inspection records and vehicle condition are unavailable.</div>}
              {tab === "policy" && <div className="detail-list">
                <div><span>Rental period</span><b>Whole days</b></div>
                <div><span>Handover</span><b>Hub pickup or doorstep delivery</b></div>
                <div><span>Security deposit</span><b>{money(bike.deposit)}</b></div>
                <p>Review the current estimate before confirming. The booking service uses the daily tariff.</p>
              </div>}
            </div>
          </div>
          <div className="detail-section">
            <SectionHead eyebrow="Pickup location" title={bike.area || "Area unavailable"} subtitle={bike.hubId ? "Hub " + bike.hubId : "Hub unavailable"} />
          </div>
          {similar.length > 0 && (
            <div className="detail-section">
              <SectionHead eyebrow="You may also like" title="Similar electric bikes" action={<Link to="/bikes" className="section-link">All bikes <ArrowRight size={14} /></Link>} />
              <div className="similar-grid">{similar.map((b) => <BikeCard fleet={bikes} key={b.id} bike={b} compact />)}</div>
            </div>
          )}
        </div>
        <aside className="booking-aside">
          <div className="between">
            <h3>Rental tariff</h3>
            <StatusBadge status={bike.status} />
          </div>
          <p>Catalogue rates</p>
          <div className="aside-price"><div><b>{money(bike.daily)}</b><small> / day</small></div><span className="chip chip-yellow"><BatteryCharging size={13} /> {measure(bike.battery, "%")}</span></div>
          <div className="tariff-grid" style={{ marginBottom: 13 }}>
            <div className="tariff"><small>Hourly</small><b>{money(bike.hourly)}</b><span>per hour</span></div>
            <div className="tariff"><small>Weekly</small><b>{money(bike.weekly)}</b><span>per week</span></div>
            <div className="tariff"><small>Monthly</small><b>{money(bike.monthly)}</b><span>per month</span></div>
            <div className="tariff"><small>Deposit</small><b>{money(bike.deposit)}</b><span>security</span></div>
          </div>
          <div className="aside-lines">
            <div><span>Battery range</span><b>{measure(bike.range, " km")}</b></div>
            <div><span>Charging time</span><b>{bike.chargingTime}</b></div>
            <div><span>Battery health</span><b>{measure(bike.health, "%")}</b></div>
            <div><span>Load capacity</span><b>{bike.load}</b></div>
            <div><span>Registration</span><b>{bike.regNo}</b></div>
          </div>
          <div className="aside-hub"><MapPin size={14} /><div><b>{bike.hubId || "Hub unavailable"}</b><br />{bike.area}</div></div>
          <button className="btn btn-primary btn-block" onClick={finish} disabled={!canRentBike(bike)}>
            {canRentBike(bike) ? <>Rent now <ArrowRight size={16} /></> : "Currently unavailable"}
          </button>
          <Link to="/bikes" className="btn btn-ghost btn-block">Find another bike</Link>
        </aside>
      </div>
      <BookingModal fleet={bikes} bike={bike} open={bookingOpen} onClose={() => setBookingOpen(false)} />
    </div>
  );
}

