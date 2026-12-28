import { cardPhotos } from "../../utils/cataloguePhotos";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BatteryCharging, Check, ChevronRight, Heart, MapPin, RefreshCcw, Sparkles, Star, Wrench } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { money } from "../../context/CustomerPaymentsContext";
import { batteryColor, BikeReadNotice, measure, useBikeDetails, useRentalFleet, BikeCard, BikeImage, BikeSpecStrip, BookingModal } from "../../components/bikes";
import { SectionHead, StatusBadge } from "../../components/ui";
import { BatteryRangeEstimator } from "../customer/features/BatteryRangeEstimator";
import { ShareButton } from "../customer/features/ShareButton";
import { recordRecentlyViewedBike } from "../customer/features/useRecentlyViewed";
import "../customer/features/CustomerFeatures.css";

export default function BikeDetail() {
  const { id } = useParams();
  return <BikeDetailView key={id} id={id ?? ""}/>;
}

function BikeDetailView({ id }: { id: string }) {
  const { session, toast } = useApp();
  const isCustomer = session?.role === "customer";
  const details = useBikeDetails(id);
  const { bike } = details;
  const { bikes, refresh } = useRentalFleet(!!bike);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [favorite, setFavorite] = useState("");
  const [tab, setTab] = useState("overview");

  useEffect(() => {
    if (isCustomer && bike?.id) {
      recordRecentlyViewedBike(session?.userId, bike.id);
    }
  }, [isCustomer, session?.userId, bike?.id]);

  const similar = useMemo(() => bikes.filter((b) => b.category === bike?.category && b.id !== bike?.id).slice(0, 3), [bikes, bike]);

  if (!bike) {
    return <div className="container" style={{ padding: "60px 0" }}>
      {details.status === 404 && <h1>Bike not found</h1>}
      <BikeReadNotice details={details}/>
      <Link to="/bikes" className="btn btn-ghost"><ArrowLeft size={14}/> Back to bikes</Link>
    </div>;
  }

  const finish = () => {
    setBookingOpen(true);
  };

  return (
    <div className="container">
      <div className="breadcrumb" style={{ display: "flex", gap: 6, alignItems: "center", padding: "20px 0 4px", fontSize: 10.5, color: "var(--muted)" }}>
        <Link to="/">Home</Link><ChevronRight size={11} /><Link to="/bikes">Explore bikes</Link><ChevronRight size={11} /><span>{bike.name}</span>
      </div>
      <div className="between" style={{ margin: "10px 0 16px", flexWrap: "wrap" }}>
        <Link to="/bikes" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Back to fleet</Link>
        <div className="row" style={{ flexWrap: "wrap" }}>
          <button className="btn btn-ghost btn-sm" onClick={() => { details.refresh(); refresh(); }}><RefreshCcw size={14}/> Refresh bike</button>
          <StatusBadge status={details.displayStatus ?? "Unknown"} />{bike.rating != null && <span className="chip"><Star size={12} /> {bike.rating} {bike.reviews != null && " | " + bike.reviews + " reviews"}</span>}</div>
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
              {isCustomer && (
                <ShareButton
                  title={bike.name}
                  text={`Explore ${bike.name} on EV Rental Hub. Check current rental details and availability.`}
                  path={`/bikes/${encodeURIComponent(bike.id)}`}
                />
              )}
              <button className="icon-btn" aria-label="Save bike" aria-pressed={favorite === bike.id} onClick={() => setFavorite(favorite === bike.id ? "" : bike.id)}><Heart size={16} fill={favorite === bike.id ? "currentColor" : "none"} /></button>
              <button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Compare this bike", "Bike comparison is available on the fleet page — select up to three models.")}><Sparkles size={14} /> Compare</button>
            </div>
          </div>
          <div className="gallery-main"><BikeImage src={bike.image} alt={bike.name} /></div>
          <BikeSpecStrip bike={bike} />
          {isCustomer && (
            <BatteryRangeEstimator battery={bike.battery} ratedRange={bike.range} />
          )}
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
                      <div><span>Availability</span><StatusBadge status={details.displayStatus ?? "Unknown"} /></div>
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
              <div className="similar-grid">{cardPhotos(similar, bike.image).map((b) => <BikeCard fleet={bikes} key={b.id} bike={b} compact />)}</div>
            </div>
          )}
        </div>
        <aside className="booking-aside">
          <div className="between">
            <h3>Rental tariff</h3>
            <StatusBadge status={details.displayStatus ?? "Unknown"} />
          </div>
          <p>Catalogue rates</p>
          <div className="aside-price"><div><b>{money(bike.daily)}</b><small> / day</small></div><span className="chip chip-yellow"><BatteryCharging size={13} color={batteryColor(bike.battery)} /> {measure(bike.battery, "%")}</span></div>
          <div className="tariff-grid" style={{ marginBottom: 13 }}>
            <div className="tariff"><small>Hourly</small><b>{money(bike.hourly)}</b><span>per hour</span></div>
            <div className="tariff"><small>Weekly</small><b>{money(bike.weekly)}</b><span>per week</span></div>
            <div className="tariff"><small>Monthly</small><b>{money(bike.monthly)}</b><span>per month</span></div>
            <div className="tariff"><small>Deposit</small><b>{money(bike.deposit)}</b><span>security</span></div>
          </div>
          <div className="aside-lines">
            <div><span>Battery range</span><b>{measure(bike.range, " km")}</b></div>
            <div><span>Charging time</span><b>{bike.chargingTime || "Unavailable"}</b></div>
            <div><span>Battery health</span><b>{measure(bike.health, "%")}</b></div>
            <div><span>Load capacity</span><b>{bike.load || "Unavailable"}</b></div>
            <div><span>Registration</span><b>{bike.regNo || "Unavailable"}</b></div>
          </div>
          <div className="aside-hub"><MapPin size={14} /><div><b>{bike.hubId || "Hub unavailable"}</b><br />{bike.area}</div></div>
          {details.checking || details.error ? <BikeReadNotice details={details}/> : <>
            <p role="status">{details.available ? "This bike is currently available for rental. Availability does not reserve the bike." :
              details.availability?.isAvailable ? "Daily pricing or pickup hub unavailable." :
              "This bike is currently unavailable. Please select another bike."}</p>
            <button type="button" className="btn btn-ghost btn-block" onClick={details.check}>
              <RefreshCcw size={14}/> {details.availability?.isAvailable ? "Check Availability" : "Check Again"}
            </button>
          </>}
          <button className="btn btn-primary btn-block" onClick={finish} disabled={!details.available}>
            {details.available ? <>Rent now <ArrowRight size={16} /></> : details.checking || details.error ? "Rent now" : "Currently unavailable"}
          </button>
          <Link to="/bikes" className="btn btn-ghost btn-block">Browse Other Bikes</Link>
        </aside>
      </div>
      <BookingModal fleet={bikes} bike={bike} open={bookingOpen} onClose={() => setBookingOpen(false)} />
    </div>
  );
}

