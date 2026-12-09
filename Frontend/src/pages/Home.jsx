import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BatteryCharging,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Headphones,
  MapPin,
  Moon,
  ShieldCheck,
  Sun,
  WalletCards,
  Zap,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { BikeImg, ScrollReveal } from "../components/ui";
import { HOME_LINEUP_IMAGES } from "../data/bikes";
import RideAssistant from "../components/RideAssistant";
import PhotoCredits from "../components/PhotoCredits";
import rentalHeroVideo from "../assets/346526_medium.mp4";

const localDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const nextDate = (value) => {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + 1);
  return localDate(date);
};

export default function Home() {
  const { bikes, hubs, theme, toggleTheme, user, toast } = useApp();
  const [city, setCity] = useState("All areas");
  const [activeCity, setActiveCity] = useState("All areas");
  const [pickup, setPickup] = useState(() => localDate(new Date()));
  const [dropoff, setDropoff] = useState(() => nextDate(localDate(new Date())));
  const [searched, setSearched] = useState(false);
  const available = bikes.filter((bike) => bike.status === "Available");
  const results = available.filter(
    (bike) => activeCity === "All areas" || bike.location === activeCity,
  );
  const bookingLink = (bikeId) =>
    user?.role === "customer"
      ? `/customer${bikeId ? `?bikeId=${encodeURIComponent(bikeId)}` : ""}`
      : "/login";

  const search = (event) => {
    event.preventDefault();
    if (!pickup || !dropoff || dropoff <= pickup) {
      toast("Choose a return date after your pickup date");
      return;
    }
    setActiveCity(city);
    setSearched(true);
    document.getElementById("bikes")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="rental-home">
      <nav className="nav rental-nav">
        <a className="home-brand" href="#home" aria-label="EV Rental Hub home">
          <span className="brand-mark">
            <Zap size={19} fill="currentColor" />
          </span>
          <span>EV RENTAL HUB</span>
        </a>
        <div className="rental-nav-links">
          <a href="#bikes">Our bikes</a>
          <Link to="/tariff">Tariff</Link>
          <Link to="/offers">Offers</Link>
          <a href="#hubs">Swap hubs</a>
        </div>
        <div className="row rental-nav-actions">
          <button
            className="btn sm theme-toggle"
            aria-label="Toggle color theme"
            onClick={toggleTheme}
          >
            {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <Link
            className="btn primary nav-login"
            to={user ? "/profile" : "/login"}
          >
            {user ? "My profile" : "Sign in"} <ArrowUpRight size={15} />
          </Link>
        </div>
      </nav>

      <main>
        <section className="rental-hero" id="home">
          <div className="rental-hero-video" aria-hidden="true">
            <video
              src={rentalHeroVideo}
              autoPlay
              loop
              muted
              playsInline
            />
          </div>
          <div className="rental-hero-content">
            <span className="hero-kicker">
              <span className="live-dot" /> ELECTRIC RIDES IN HYDERABAD
            </span>
            <h1>
              Your city.
              <br />
              Your ride.
              <br />
              <span>Your way.</span>
            </h1>
            <p>
              Pick an electric bike, choose your dates, and make the city yours.
              Flexible weekly rentals with local swap hubs.
            </p>
            <div className="rental-points">
              <span>
                <Check size={15} /> Simple weekly pricing
              </span>
              <span>
                <Check size={15} /> Convenient pickup areas
              </span>
            </div>
          </div>

          <form className="search-panel" onSubmit={search}>
            <div className="search-heading">
              <div>
                <span className="section-kicker">PLAN YOUR RIDE</span>
                <h2>Where are you headed?</h2>
              </div>
              <span className="search-step">
                01 <span>/ 03</span>
              </span>
            </div>
            <div className="search-fields">
              <label className="search-field">
                <span>
                  <MapPin size={16} /> PICKUP AREA
                </span>
                <span className="select-shell">
                  <select
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    aria-label="Pickup area"
                  >
                    <option>All areas</option>
                    {hubs.map((hub) => (
                      <option key={hub.id} value={hub.area}>
                        {hub.area}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} />
                </span>
              </label>
              <label className="search-field">
                <span>
                  <CalendarDays size={16} /> PICKUP DATE
                </span>
                <input
                  type="date"
                  min={localDate(new Date())}
                  value={pickup}
                  onChange={(event) => {
                    setPickup(event.target.value);
                    if (event.target.value >= dropoff)
                      setDropoff(nextDate(event.target.value));
                  }}
                />
              </label>
              <label className="search-field">
                <span>
                  <Clock3 size={16} /> RETURN DATE
                </span>
                <input
                  type="date"
                  min={pickup ? nextDate(pickup) : localDate(new Date())}
                  value={dropoff}
                  onChange={(event) => setDropoff(event.target.value)}
                />
              </label>
              <button className="btn primary search-submit" type="submit">
                Find my ride <ArrowRight size={17} />
              </button>
            </div>
            <p className="search-disclaimer">
              Demo availability and pricing. Final rental terms are confirmed
              during booking.
            </p>
          </form>
        </section>

        <ScrollReveal
          as="section"
          className="rental-benefits"
          aria-label="Rental benefits"
        >
          <div>
            <span className="benefit-icon">
              <WalletCards size={19} />
            </span>
            <span>
              <b>Clear weekly rates</b>
              <small>Know the demo price upfront</small>
            </span>
          </div>
          <div>
            <span className="benefit-icon">
              <BatteryCharging size={19} />
            </span>
            <span>
              <b>Battery swap network</b>
              <small>Sample hubs across the city</small>
            </span>
          </div>
          <div>
            <span className="benefit-icon">
              <ShieldCheck size={19} />
            </span>
            <span>
              <b>Easy KYC process</b>
              <small>Manage verification online</small>
            </span>
          </div>
          <div>
            <span className="benefit-icon">
              <Headphones size={19} />
            </span>
            <span>
              <b>Here to help</b>
              <small>Demo support information</small>
            </span>
          </div>
        </ScrollReveal>

        <ScrollReveal as="section" className="rental-section" id="bikes">
          <div className="rental-section-heading">
            <div>
              <span className="section-kicker">THE ELECTRIC LINEUP</span>
              <h2>
                {searched
                  ? "Available for your ride"
                  : "Find a bike that fits your day"}
              </h2>
              <p>Explore the bikes currently marked available in this demo.</p>
            </div>
            {searched && activeCity !== "All areas" && (
              <button
                className="text-action"
                onClick={() => {
                  setCity("All areas");
                  setActiveCity("All areas");
                }}
              >
                Clear area <ArrowRight size={15} />
              </button>
            )}
          </div>
          {results.length ? (
            <div className="bike-grid">
              {results.map((bike, index) => (
                <article className="bike-card" key={bike.id}>
                  <div className="bike-card-image">
                    <BikeImg
                      src={
                        HOME_LINEUP_IMAGES[index % HOME_LINEUP_IMAGES.length]
                          .src
                      }
                      label={
                        HOME_LINEUP_IMAGES[index % HOME_LINEUP_IMAGES.length]
                          .label
                      }
                    />
                    <span className="availability-pill">
                      <span /> Available
                    </span>
                  </div>
                  <div className="bike-card-body">
                    <div className="bike-card-title">
                      <div>
                        <span className="bike-brand">{bike.brand}</span>
                        <h3>{bike.model}</h3>
                      </div>
                      <span className="bike-range">
                        <BatteryCharging size={14} /> {bike.battery}%
                      </span>
                    </div>
                    <div className="bike-location">
                      <MapPin size={14} /> {bike.location}
                    </div>
                    <div className="bike-card-footer">
                      <div>
                        <strong>₹{bike.weekly.toLocaleString("en-IN")}</strong>
                        <span> / week</span>
                      </div>
                      <Link
                        className="bike-book-link"
                        to={bookingLink(bike.id)}
                      >
                        Book bike <ArrowRight size={15} />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="no-bikes">
              <h3>No bikes found in this area</h3>
              <p>Try another pickup area or check all available bikes.</p>
              <button
                className="btn primary"
                onClick={() => {
                  setCity("All areas");
                  setActiveCity("All areas");
                }}
              >
                Show all bikes
              </button>
            </div>
          )}
          <p className="demo-caption">
            All listings, locations, and prices shown are sample demo data.
          </p>
        </ScrollReveal>

        <ScrollReveal
          as="section"
          className="how-section"
          id="how-it-works"
        >
          <div className="rental-section-heading centered-heading">
            <span className="section-kicker">THREE STEPS TO GO</span>
            <h2>Getting around, made easy.</h2>
            <p>
              From choosing a bike to picking it up, keep your rental journey
              simple.
            </p>
          </div>
          <div className="how-grid">
            <article>
              <span className="how-number">01</span>
              <span className="how-icon">
                <MapPin size={22} />
              </span>
              <h3>Choose your area</h3>
              <p>
                Find an available electric bike near a sample pickup location.
              </p>
            </article>
            <article>
              <span className="how-number">02</span>
              <span className="how-icon">
                <CalendarDays size={22} />
              </span>
              <h3>Send a booking request</h3>
              <p>
                Select a bike and rental duration from the customer dashboard.
              </p>
            </article>
            <article>
              <span className="how-number">03</span>
              <span className="how-icon">
                <Zap size={22} />
              </span>
              <h3>Pick up and ride</h3>
              <p>
                Complete the demo verification steps and enjoy your electric
                ride.
              </p>
            </article>
          </div>
        </ScrollReveal>

        <ScrollReveal as="section" className="city-section" id="hubs">
          <div className="city-copy">
            <span className="section-kicker">CLOSER TO YOUR ROUTE</span>
            <h2>
              Find a swap hub
              <br />
              around your city.
            </h2>
            <p>
              Explore the sample hub areas and locations in Hyderabad. Station
              information is for demonstration only.
            </p>
            <Link
              className="btn primary"
              to={user ? `/${user.role}/hubs` : "/login"}
            >
              Explore swap hubs <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="city-list">
            {hubs.map((hub, index) => (
              <div className="city-row" key={hub.id}>
                <span className="city-index">0{index + 1}</span>
                <img
                  className="city-row-image"
                  src={hub.image}
                  alt=""
                  loading="lazy"
                />
                <span>
                  <b>{hub.area}</b>
                  <small>{hub.address}</small>
                </span>
                <MapPin size={17} />
              </div>
            ))}
          </div>
        </ScrollReveal>

        <ScrollReveal as="section" className="rental-cta" delay={80}>
          <span className="cta-mark">
            <Zap size={20} fill="currentColor" />
          </span>
          <div>
            <span className="section-kicker">READY WHEN YOU ARE</span>
            <h2>Make your next ride electric.</h2>
            <p>Browse available bikes and start your demo booking.</p>
          </div>
          <Link className="btn primary" to={bookingLink()}>
            Explore available bikes <ArrowRight size={17} />
          </Link>
        </ScrollReveal>
      </main>

      <footer className="rental-footer">
        <div className="footer-main">
          <div className="footer-about">
            <a className="home-brand" href="#home">
              <span className="brand-mark">
                <Zap size={19} fill="currentColor" />
              </span>
              <span>EV RENTAL HUB</span>
            </a>
            <p>
              A demo electric-bike rental experience for Hyderabad. Ride smart,
              keep moving.
            </p>
          </div>
          <div>
            <b>Explore</b>
            <a href="#bikes">Available bikes</a>
            <a href="#how-it-works">How it works</a>
            <Link to="/tariff">Tariff estimates</Link>
            <Link to="/offers">Sample offers</Link>
            <a href="#hubs">Swap hubs</a>
          </div>
          <div>
            <b>Your account</b>
            <Link to={user ? "/profile" : "/login"}>
              {user ? "My profile" : "Sign in"}
            </Link>
            <Link to={user ? `/${user.role}` : "/login"}>Dashboard</Link>
          </div>
          <div>
            <b>Contact</b>
            <a href="tel:+919000000000">+91 90000 00000</a>
            <span>Demo support</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 EV RENTAL HUB · Frontend demonstration only.</span>
          <span>No real payments or confirmed stations.</span>
        </div>
        <PhotoCredits />
      </footer>
      <RideAssistant bikes={bikes} hubs={hubs} />
    </div>
  );
}
