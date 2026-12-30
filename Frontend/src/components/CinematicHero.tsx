import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  MapPin,
  Sparkles,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import type { CustomerBike } from "../services/customerApi";
import "./CinematicHero.css";

const HERO_IMAGE = "/images/hero-scooter.jpg";
const HERO_ALT = "Matte-black electric scooter with electric-yellow accents";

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

const EASE = [0.2, 0.75, 0.25, 1] as const;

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
  const frameRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: frameRef,
    offset: ["start start", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], reduced ? ["0%", "0%"] : ["0%", "10%"]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.85], reduced ? [1, 1] : [1, 0.25]);

  const areas = [...new Set(bikes.map((b) => b.area).filter(Boolean))];
  const today = new Date().toISOString().slice(0, 10);

  return (
      <div className="ch-outer">
        <motion.section
          ref={frameRef}
          className="ch-frame"
          aria-label="EV Rental Hub hero"
          initial={reduced ? false : { opacity: 0.92 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          {/* Single Static Cinematic Hero Background with gentle parallax */}
          <motion.div className="ch-bg-layer" style={{ y: bgY }}>
            <motion.img
              src={HERO_IMAGE}
              alt={HERO_ALT}
              className="ch-bg-slide"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              initial={reduced ? false : { scale: 1.04 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.05, ease: EASE }}
            />
          </motion.div>

          <div className="ch-bg-scrim" aria-hidden="true" />

          {/* Main Foreground Content */}
          <motion.div className="ch-content" style={{ opacity: contentOpacity }}>
            <div className="ch-top-meta">
              <span className="ch-loc-pill">
                {online && <span className="ch-loc-dot" aria-hidden="true" />}
                Hyderabad, India
              </span>
            </div>

            <div className="ch-main-row">
              <h1 className="ch-title">
                <motion.span
                  className="ch-title-line"
                  initial={reduced ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.08, ease: EASE }}
                >
                  Ride smart.
                </motion.span>
                <motion.span
                  className="ch-title-line ch-title-accent"
                  initial={reduced ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.16, ease: EASE }}
                >
                  Rent electric.
                </motion.span>
                <motion.span
                  className="ch-title-line"
                  initial={reduced ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.24, ease: EASE }}
                >
                  Deliver more.
                </motion.span>
              </h1>
            </div>

            {/* Integrated Floating Rental Search Bar */}
            <motion.form
              className="ch-search-bar"
              onSubmit={onSearch}
              initial={reduced ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 26, delay: 0.36 }}
            >
              <div className="ch-search-field">
                <label htmlFor="ch-area">
                  <MapPin size={12} aria-hidden="true" /> Pickup Area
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
                  <CalendarDays size={12} aria-hidden="true" /> Start Date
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
                  <Clock3 size={12} aria-hidden="true" /> Rental Duration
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
                <Sparkles size={15} aria-hidden="true" /> Find my ride <ArrowRight size={15} aria-hidden="true" />
              </button>
            </motion.form>

            <p className="ch-search-note">
              No credit card needed to browse · KYC &amp; payment are simulated in this prototype
            </p>
          </motion.div>
        </motion.section>
      </div>
  );
}
