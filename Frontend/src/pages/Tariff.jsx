import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeIndianRupee,
  BatteryCharging,
  CalendarDays,
  MapPin,
  Zap,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { BikeImg } from "../components/ui";
import { HOME_LINEUP_IMAGES } from "../data/bikes";
import PhotoCredits from "../components/PhotoCredits";

const periods = [
  { days: 7, label: "7 days", note: "One-week ride" },
  { days: 15, label: "15 days", note: "Two-week ride", discount: 5 },
  { days: 30, label: "30 days", note: "Monthly ride", discount: 10 },
];

const priceFor = (weekly, period) =>
  Math.round(((weekly * period.days) / 7) * (1 - (period.discount || 0) / 100));

export default function Tariff() {
  const { bikes } = useApp();
  const available = bikes.filter((bike) => bike.status === "Available");
  const startingRate = available.length
    ? Math.min(...available.map((bike) => bike.weekly))
    : null;

  return (
    <div className="rental-home inner-page">
      <nav className="nav rental-nav">
        <Link className="home-brand" to="/">
          <span className="brand-mark">
            <Zap size={19} fill="currentColor" />
          </span>
          <span>EV RENTAL HUB</span>
        </Link>
        <div className="rental-nav-links">
          <Link to="/">Home</Link>
          <Link to="/tariff" aria-current="page">
            Tariff
          </Link>
          <Link to="/offers">Offers</Link>
        </div>
        <Link className="btn primary nav-login" to="/profile">
          My profile <ArrowRight size={15} />
        </Link>
      </nav>

      <header className="inner-hero tariff-hero">
        <span className="section-kicker">
          <BadgeIndianRupee size={15} /> EASY-TO-UNDERSTAND ESTIMATES
        </span>
        <h1>
          Choose your ride.
          <br />
          <span>See the estimate.</span>
        </h1>
        <p>
          Compare sample rental totals for a week, 15 days, or a month. Your
          final booking price is confirmed by the rental team.
        </p>
        <div className="tariff-summary">
          <span>
            <CalendarDays size={16} /> Flexible rental periods
          </span>
          <span>
            <BatteryCharging size={16} /> Electric fleet
          </span>
        </div>
      </header>

      <main className="tariff-main">
        <div className="inner-section-heading">
          <div>
            <span className="section-kicker">SAMPLE EV TARIFF</span>
            <h2>Rental estimates by duration</h2>
            <p>
              Estimate based on the weekly demo rate. A refundable deposit may
              apply at booking.
            </p>
          </div>
          {startingRate !== null && (
            <div className="starting-rate">
              From <b>₹{startingRate.toLocaleString("en-IN")}</b>
              <span>/ week</span>
            </div>
          )}
        </div>
        {available.length ? (
          <div className="tariff-grid">
            {available.map((bike, index) => (
              <article className="tariff-card" key={bike.id}>
                <div className="tariff-bike-image">
                  <BikeImg
                    src={
                      HOME_LINEUP_IMAGES[index % HOME_LINEUP_IMAGES.length].src
                    }
                    label={
                      HOME_LINEUP_IMAGES[index % HOME_LINEUP_IMAGES.length]
                        .label
                    }
                  />
                  <span>
                    <MapPin size={13} /> {bike.location}
                  </span>
                </div>
                <div className="tariff-card-content">
                  <div className="tariff-bike-name">
                    <span>{bike.brand}</span>
                    <h3>{bike.model}</h3>
                  </div>
                  <span className="tariff-battery">
                    <BatteryCharging size={14} /> {bike.battery}% battery
                  </span>
                  <div className="tariff-periods">
                    {periods.map((period) => (
                      <div className="tariff-period" key={period.days}>
                        <span>
                          {period.label}
                          <small>{period.note}</small>
                        </span>
                        <b>
                          ₹
                          {priceFor(bike.weekly, period).toLocaleString(
                            "en-IN",
                          )}
                        </b>
                      </div>
                    ))}
                  </div>
                  <p className="tariff-footnote">
                    Estimate only · ₹{bike.weekly.toLocaleString("en-IN")}{" "}
                    weekly base
                  </p>
                  <Link
                    className="btn tariff-book"
                    to={`/login?bikeId=${encodeURIComponent(bike.id)}`}
                  >
                    Request this bike <ArrowRight size={15} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="no-bikes">
            <h3>No bikes are currently available</h3>
            <p>Please check back after the fleet status changes.</p>
          </div>
        )}
        <aside className="tariff-note">
          <BadgeIndianRupee size={20} />
          <div>
            <b>How these estimates work</b>
            <p>
              Seven days use one weekly rate. Longer estimates show illustrative
              5% (15-day) and 10% (30-day) demo reductions. These are sample
              calculations, not a live quote or confirmed offer. Deposit,
              availability, pickup, and final terms are confirmed during
              booking.
            </p>
          </div>
        </aside>
      </main>
      <footer className="inner-footer">
        <span>EV RENTAL HUB · Demo pricing only</span>
        <Link to="/offers">
          See sample offers <ArrowRight size={14} />
        </Link>
        <PhotoCredits />
      </footer>
    </div>
  );
}
