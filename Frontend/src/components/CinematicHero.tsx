import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import type { CustomerBike } from "../services/customerApi";
import "./CinematicHero.css";

const HERO_IMAGE = "/images/hero-scooter.jpg";
const HERO_ALT = "Matte-black electric scooter with yellow accents in a dark studio";

export interface CinematicHeroProps {
  bikes: CustomerBike[];
  area: string;
  setArea: (v: string) => void;
  date: string;
  setDate: (v: string) => void;
  duration: string;
  setDuration: (v: string) => void;
  onSearch: (e: React.FormEvent) => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function CinematicHero({
  bikes,
  area,
  setArea,
  date,
  setDate,
  duration,
  setDuration,
  onSearch,
}: CinematicHeroProps) {
  const { online } = useApp();
  const reduced = useReducedMotion();

  const areas = [...new Set(bikes.map((b) => b.area).filter(Boolean))];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="ch-outer">
      <section className="ch-frame" aria-label="EV Rental Hub hero">
        <div className="ch-bg-layer">
          <img
            src={HERO_IMAGE}
            alt={HERO_ALT}
            className="ch-bg-slide"
            loading="eager"
            decoding="async"
            fetchPriority="high"
          />
        </div>

        <div className="ch-bg-scrim" aria-hidden="true" />

        <motion.div
          className="ch-content"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EASE }}
        >
          <div className="ch-top-meta">
            <span className="ch-loc-pill">
              <span
                className={`ch-loc-dot ${online ? "" : "is-offline"}`}
                aria-hidden="true"
              />
              Hyderabad, India
            </span>
          </div>

          <div className="ch-main-row">
            <h1 className="ch-title">
              <span className="ch-title-line">Ride smart</span>
              <span className="ch-title-line ch-title-accent">Rent electric</span>
              <span className="ch-title-line">Deliver more</span>
            </h1>
            <p className="ch-subhead">
              Daily, weekly and monthly scooters with battery swaps across seven Hyderabad hubs
            </p>
          </div>

          <form className="ch-search-bar" onSubmit={onSearch}>
            <div className="ch-search-field">
              <label htmlFor="ch-area">
                <MapPin size={14} strokeWidth={1.5} aria-hidden="true" /> Pickup area
              </label>
              <select
                id="ch-area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                aria-label="Pickup area"
              >
                <option value="All areas">All areas</option>
                {areas.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>

            <div className="ch-search-field">
              <label htmlFor="ch-date">
                <CalendarDays size={14} strokeWidth={1.5} aria-hidden="true" /> Start date
              </label>
              <input
                id="ch-date"
                type="date"
                value={date}
                min={today}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Rental start date"
              />
            </div>

            <div className="ch-search-field">
              <label htmlFor="ch-duration">
                <Clock3 size={14} strokeWidth={1.5} aria-hidden="true" /> Duration
              </label>
              <select
                id="ch-duration"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                aria-label="Rental duration"
              >
                <option value="1 day">Daily (1 day)</option>
                <option value="3 days">3 days</option>
                <option value="1 week">Weekly (1 week)</option>
                <option value="2 weeks">2 weeks</option>
                <option value="1 month">Monthly (1 month)</option>
              </select>
            </div>

            <button className="ch-search-submit" type="submit">
              Find a ride <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </form>

          <p className="ch-search-note">
            No credit card required to browse · KYC and payments are simulated in this prototype
          </p>
        </motion.div>
      </section>
    </div>
  );
}
