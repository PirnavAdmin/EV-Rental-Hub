import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Variants,
} from "motion/react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  Search,
  X,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import {
  bannerSlides,
  deliveryPlatforms,
  hyderabadAreas,
  peakWindows,
  verifiedOffers,
} from "./delivery/data";
import {
  addDaysToDateKey,
  computeOfferStatus,
  formatIstClock,
  formatIstDisplayDate,
  getIstParts,
  getOfferTimeSlot,
  isWeekendDateKey,
} from "./delivery/timeUtils";
import type {
  DateOfferFilter,
  DeliveryPlatform,
  FilterCategory,
  PayoutType,
  TimeSlotFilter,
} from "./delivery/types";
import { PlatformLogo } from "./delivery/PlatformLogo";
import { OfferCard } from "./delivery/OfferCard";
import { OfferBannerCarousel } from "./delivery/OfferBannerCarousel";
import { OfferCalendar } from "./delivery/OfferCalendar";
import { PeakHoursSection } from "./delivery/PeakHoursSection";
import { HotspotsSection } from "./delivery/HotspotsSection";
import { PlatformModal } from "./delivery/PlatformModal";
import "./DeliveryPartners.css";

const EASE = [0.22, 1, 0.36, 1] as const;

const TAB_SPRING = {
  type: "spring" as const,
  stiffness: 380,
  damping: 30,
};

const TILT_SPRING = {
  stiffness: 260,
  damping: 26,
  mass: 0.4,
};

const sectionReveal: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: EASE },
  },
};

const categoryFilters: { id: FilterCategory; label: string }[] = [
  { id: "All", label: "All platforms" },
  { id: "Food Delivery", label: "Food" },
  { id: "Grocery Delivery", label: "Grocery" },
  { id: "E-Commerce Delivery", label: "E-commerce" },
  { id: "Parcel Delivery", label: "Parcel" },
  { id: "Courier Delivery", label: "Courier" },
];

const dateFilters: { id: DateOfferFilter; label: string }[] = [
  { id: "all", label: "All dates" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "Weekend" },
  { id: "upcoming", label: "Upcoming" },
  { id: "live", label: "Live now" },
];

const slotFilters: { id: TimeSlotFilter; label: string }[] = [
  { id: "all", label: "Any time" },
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
  { id: "night", label: "Night" },
];

const payoutTabs: { id: PayoutType; label: string; help: string }[] = [
  { id: "per-order", label: "Per-order", help: "Compare single-order payouts only" },
  { id: "completion-bonus", label: "Bonus", help: "Compare target/milestone bonuses only" },
  { id: "delivery-block", label: "Block", help: "Compare full shift block payouts only" },
  { id: "hourly-estimate", label: "Hourly", help: "Compare estimated hourly earnings only" },
];

const scrollToId = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

function useCanTilt() {
  const prefersReduced = useReducedMotion() ?? false;
  const [fine, setFine] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFine(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  return fine && !prefersReduced;
}

/** Animata github-card-skew inspired clamped 3D perspective tilt via Motion values (no rerenders). */
function TiltCard({
  children,
  className,
  maxTilt = 4,
  enableTilt,
  initialDelay = 0,
  prefersReduced = false,
}: {
  children: React.ReactNode;
  className: string;
  maxTilt?: number;
  enableTilt: boolean;
  initialDelay?: number;
  prefersReduced?: boolean;
}) {
  const rxRaw = useMotionValue(0);
  const ryRaw = useMotionValue(0);
  const rx = useSpring(rxRaw, TILT_SPRING);
  const ry = useSpring(ryRaw, TILT_SPRING);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableTilt || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    rxRaw.set(-py * maxTilt * 2);
    ryRaw.set(px * maxTilt * 2);
  };

  const onLeave = () => {
    rxRaw.set(0);
    ryRaw.set(0);
  };

  return (
    <motion.div
      className={className}
      style={
        enableTilt
          ? { rotateX: rx, rotateY: ry, transformPerspective: 900 }
          : undefined
      }
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.36, delay: initialDelay, ease: EASE }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </motion.div>
  );
}

export default function DeliveryPartners() {
  const { db } = useApp();
  const prefersReduced = useReducedMotion() ?? false;
  const canTilt = useCanTilt();

  const [now, setNow] = useState(() => new Date());
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FilterCategory>("All");
  const [dateFilter, setDateFilter] = useState<DateOfferFilter>("all");
  const [slotFilter, setSlotFilter] = useState<TimeSlotFilter>("all");
  const [areaFilter, setAreaFilter] = useState("All areas");
  const [minIncentive, setMinIncentive] = useState("");
  const [sortBy, setSortBy] = useState<"recommended" | "name" | "areas">("recommended");
  const [selectedPayoutTab, setSelectedPayoutTab] = useState<PayoutType>("per-order");
  const [selectedPlatformId, setSelectedPlatformId] = useState<string | null>(null);
  const [selectedHotspot, setSelectedHotspot] = useState("Madhapur");

  // Hero subtle 3D parallax (photo plane only, text stays crisp & stationary)
  const heroXRaw = useMotionValue(0);
  const heroYRaw = useMotionValue(0);
  const heroRxRaw = useMotionValue(0);
  const heroRyRaw = useMotionValue(0);
  const heroX = useSpring(heroXRaw, { stiffness: 180, damping: 24 });
  const heroY = useSpring(heroYRaw, { stiffness: 180, damping: 24 });
  const heroRx = useSpring(heroRxRaw, { stiffness: 180, damping: 24 });
  const heroRy = useSpring(heroRyRaw, { stiffness: 180, damping: 24 });

  // Subtle magnetic pull on hero primary CTA (±2px max)
  const ctaXRaw = useMotionValue(0);
  const ctaYRaw = useMotionValue(0);
  const ctaX = useSpring(ctaXRaw, { stiffness: 320, damping: 26 });
  const ctaY = useSpring(ctaYRaw, { stiffness: 320, damping: 26 });
  const heroRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const ist = useMemo(() => getIstParts(now), [Math.floor(now.getTime() / 60000)]);
  const todayKey = ist.dateKey;
  const tomorrowKey = useMemo(() => addDaysToDateKey(todayKey, 1), [todayKey]);
  const nowMs = now.getTime();

  const activePlatforms = useMemo(
    () => deliveryPlatforms.filter((p) => p.hyderabadAvailable),
    [],
  );
  const directPlatforms = useMemo(
    () => activePlatforms.filter((p) => p.registrationMode === "direct"),
    [activePlatforms],
  );

  const nonExpiredOffers = useMemo(
    () =>
      verifiedOffers.filter(
        (o) =>
          o.verificationStatus === "verified" &&
          computeOfferStatus(o, nowMs) !== "Expired",
      ),
    [nowMs],
  );

  const todaysOffers = useMemo(
    () =>
      nonExpiredOffers.filter(
        (o) => o.startDate <= todayKey && o.endDate >= todayKey,
      ),
    [nonExpiredOffers, todayKey],
  );

  const upcomingOffers = useMemo(
    () => nonExpiredOffers.filter((o) => o.startDate > todayKey),
    [nonExpiredOffers, todayKey],
  );

  const campaignOffers = useMemo(
    () => nonExpiredOffers.filter((o) => !!o.campaignTag),
    [nonExpiredOffers],
  );

  const topOffersByPayout = useMemo(
    () =>
      nonExpiredOffers
        .filter((o) => o.payoutType === selectedPayoutTab)
        .sort(
          (a, b) =>
            (b.additionalIncentiveAmount ?? b.basePayout ?? 0) -
            (a.additionalIncentiveAmount ?? a.basePayout ?? 0),
        ),
    [nonExpiredOffers, selectedPayoutTab],
  );

  const matchesCategory = (subTags: string[], cat: FilterCategory) => {
    if (cat === "All") return true;
    if (cat === "Food Delivery") return subTags.includes("food");
    if (cat === "Grocery Delivery") return subTags.includes("grocery");
    if (cat === "E-Commerce Delivery") return subTags.includes("ecommerce");
    if (cat === "Parcel Delivery") return subTags.includes("parcel");
    if (cat === "Courier Delivery") return subTags.includes("courier");
    return true;
  };

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minVal = Number(minIncentive) || 0;
    return nonExpiredOffers.filter((o) => {
      const pf = deliveryPlatforms.find((p) => p.id === o.platformId);
      if (pf && !matchesCategory(pf.subTags, category)) return false;
      if (dateFilter === "today" && !(o.startDate <= todayKey && o.endDate >= todayKey)) return false;
      if (dateFilter === "tomorrow" && !(o.startDate <= tomorrowKey && o.endDate >= tomorrowKey)) return false;
      if (dateFilter === "weekend" && !isWeekendDateKey(o.startDate) && !isWeekendDateKey(o.endDate)) return false;
      if (dateFilter === "upcoming" && o.startDate <= todayKey) return false;
      if (dateFilter === "live" && computeOfferStatus(o, nowMs) !== "Live Now") return false;
      if (slotFilter !== "all" && getOfferTimeSlot(o.startTime) !== slotFilter) return false;
      if (areaFilter !== "All areas" && !o.applicableAreas.includes(areaFilter)) return false;
      if (minVal > 0 && (o.additionalIncentiveAmount ?? o.basePayout ?? 0) < minVal) return false;
      if (
        q &&
        !`${o.platformName} ${o.offerTitle} ${o.category} ${o.applicableAreas.join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [nonExpiredOffers, search, category, dateFilter, slotFilter, areaFilter, minIncentive, todayKey, tomorrowKey, nowMs]);

  const filteredPlatforms = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = deliveryPlatforms.filter((p) => {
      if (!matchesCategory(p.subTags, category)) return false;
      if (slotFilter !== "all" && !p.peakSlots.includes(slotFilter)) return false;
      if (areaFilter !== "All areas" && !p.areas.includes(areaFilter)) return false;
      if (
        q &&
        !`${p.name} ${p.category} ${p.description} ${p.registrationLabel} ${p.areas.join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "name") return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === "areas") return [...list].sort((a, b) => b.areas.length - a.areas.length);
    return [...list].sort((a, b) => {
      const rank = (m: string) =>
        m === "direct" ? 0 : m === "open-network" ? 1 : m === "partner-3pl" ? 2 : 3;
      return rank(a.registrationMode) - rank(b.registrationMode);
    });
  }, [search, category, slotFilter, areaFilter, sortBy]);

  const hasFilters =
    search !== "" ||
    category !== "All" ||
    dateFilter !== "all" ||
    slotFilter !== "all" ||
    areaFilter !== "All areas" ||
    minIncentive !== "";

  const clearFilters = () => {
    setSearch("");
    setCategory("All");
    setDateFilter("all");
    setSlotFilter("all");
    setAreaFilter("All areas");
    setMinIncentive("");
    setSortBy("recommended");
  };

  const selectedPlatform = useMemo(
    () => deliveryPlatforms.find((p) => p.id === selectedPlatformId) ?? null,
    [selectedPlatformId],
  );

  const areaNames = useMemo(() => hyderabadAreas.map((a) => a.name), []);

  const quickLaunchPlatforms = useMemo(
    () =>
      deliveryPlatforms.filter((p) =>
        [
          "swiggy",
          "zomato",
          "blinkit",
          "zepto",
          "amazon-flex",
          "flipkart",
          "shadowfax",
          "porter",
        ].includes(p.id),
      ),
    [],
  );

  const categoryShowcase = useMemo(
    () => [
      {
        label: "Food delivery",
        filter: "Food Delivery" as FilterCategory,
        image: "/images/delivery/banner-food.jpg",
        count: deliveryPlatforms.filter((p) => p.subTags.includes("food")).length,
      },
      {
        label: "Grocery & quick",
        filter: "Grocery Delivery" as FilterCategory,
        image: "/images/delivery/banner-grocery.jpg",
        count: deliveryPlatforms.filter((p) => p.subTags.includes("grocery")).length,
      },
      {
        label: "E-commerce & parcel",
        filter: "E-Commerce Delivery" as FilterCategory,
        image: "/images/delivery/banner-parcel.jpg",
        count: deliveryPlatforms.filter((p) => p.subTags.includes("ecommerce")).length,
      },
      {
        label: "Courier & logistics",
        filter: "Courier Delivery" as FilterCategory,
        image: "/images/delivery/banner-courier.jpg",
        count: deliveryPlatforms.filter((p) => p.subTags.includes("courier")).length,
      },
    ],
    [],
  );

  const handleHeroMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt || e.pointerType !== "mouse" || !heroRef.current) return;
    const r = heroRef.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    heroXRaw.set(px * -10);
    heroYRaw.set(py * -8);
    heroRxRaw.set(py * -1.8);
    heroRyRaw.set(px * 1.8);
  };

  const handleHeroLeave = () => {
    heroXRaw.set(0);
    heroYRaw.set(0);
    heroRxRaw.set(0);
    heroRyRaw.set(0);
  };

  const handleCtaMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canTilt || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    ctaXRaw.set(px * 4);
    ctaYRaw.set(py * 4);
  };

  const handleCtaLeave = () => {
    ctaXRaw.set(0);
    ctaYRaw.set(0);
  };

  const renderRegTag = (pf: DeliveryPlatform) => {
    const shortLabel =
      pf.registrationMode === "direct"
        ? "Direct"
        : pf.registrationMode === "open-network"
          ? "Open network"
          : pf.registrationMode === "acquired"
            ? "Acquired"
            : "Partner 3PL";
    return (
      <span className={`dp-tag dp-tag-${pf.registrationMode}`} title={pf.registrationLabel}>
        {shortLabel}
      </span>
    );
  };

  return (
    <div className="dp-page">
      {/* 1. Cinematic Hero Section */}
      <div className="dp-hero-perspective">
        <section
          ref={heroRef}
          className="dp-hero"
          aria-label="Delivery partner opportunities"
          onPointerMove={handleHeroMove}
          onPointerLeave={handleHeroLeave}
        >
          <motion.div
            className="dp-hero-media-wrap"
            style={
              canTilt
                ? { x: heroX, y: heroY, rotateX: heroRx, rotateY: heroRy }
                : undefined
            }
          >
            <img
              src="/images/delivery/hero-hyderabad-ev.jpg"
              alt="Delivery riders on electric scooters along Hyderabad skyline at twilight"
              className="dp-hero-img"
            />
          </motion.div>
          <div className="dp-hero-scrim" aria-hidden="true" />
          <div className="dp-hero-scrim-bottom" aria-hidden="true" />

          <div className="dp-hero-body">
            <motion.span
              className="dp-hero-tag"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              <i aria-hidden="true" />
              Delivery partner opportunities
            </motion.span>

            <div className="dp-hero-mask">
              <motion.h1
                initial={prefersReduced ? false : { opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.05, ease: EASE }}
              >
                More deliveries.
                <br />
                Better earnings.
              </motion.h1>
            </div>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.12, ease: EASE }}
            >
              Discover official rider apps, daily shift windows, and Hyderabad
              delivery corridors for your rented EV bike.
            </motion.p>

            <motion.div
              className="dp-hero-ctas"
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.18, ease: EASE }}
            >
              <motion.button
                type="button"
                className="dp-btn dp-btn-primary"
                style={canTilt ? { x: ctaX, y: ctaY } : undefined}
                whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                onPointerMove={handleCtaMove}
                onPointerLeave={handleCtaLeave}
                onClick={() => scrollToId("todays-offers")}
              >
                <span>Explore today&apos;s offers</span>
                <ArrowRight
                  size={16}
                  strokeWidth={1.5}
                  className="dp-arrow"
                  aria-hidden="true"
                />
              </motion.button>

              <Link to="/bikes" className="dp-btn dp-btn-on-dark">
                Rent an EV bike
              </Link>
            </motion.div>

            <motion.div
              className="dp-hero-anchors"
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.24, ease: EASE }}
            >
              <button type="button" onClick={() => scrollToId("offer-calendar")}>
                Calendar
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" onClick={() => scrollToId("high-demand-areas")}>
                Hotspots
              </button>
            </motion.div>
          </div>

          <div
            className="dp-hero-apps"
            aria-label="Quick download official rider apps"
          >
            <span className="dp-hero-apps-label">
              <Download size={15} strokeWidth={1.5} aria-hidden="true" />
              Official rider apps
            </span>
            <div className="dp-hero-app-row">
              {quickLaunchPlatforms.map((pf) => (
                <a
                  key={pf.id}
                  href={pf.playStoreUrl ?? pf.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dp-app-pill"
                  title={`Download ${pf.name} app`}
                >
                  <PlatformLogo platform={pf} size="sm" />
                  <span>{pf.name}</span>
                </a>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 2. Unified Summary Strip */}
      <motion.section
        className="dp-card dp-summary-strip"
        aria-label="Today's summary"
        variants={sectionReveal}
        initial={prefersReduced ? false : "hidden"}
        whileInView="visible"
        viewport={{ once: true, amount: "some" }}
      >
        <div className="dp-summary-grid">
          <div className="dp-summary-cell">
            <span className="dp-summary-label">
              <CalendarDays size={14} strokeWidth={1.5} aria-hidden="true" />
              Asia/Kolkata (IST) live
            </span>
            <strong className="dp-summary-value is-clock">
              {formatIstClock(now)}
            </strong>
            <span className="dp-summary-sub dp-tabular">
              {formatIstDisplayDate(now)}
            </span>
          </div>

          <div className="dp-summary-cell">
            <span className="dp-summary-label">Active platforms</span>
            <strong className="dp-summary-value">{activePlatforms.length}</strong>
            <span className="dp-summary-sub">
              {directPlatforms.length} direct rider apps
            </span>
          </div>

          <div className="dp-summary-cell">
            <span className="dp-summary-label">Verified offers today</span>
            <strong className="dp-summary-value is-accent">
              {todaysOffers.length}
            </strong>
            <span className="dp-summary-sub">
              {todaysOffers.length ? "Verified live feed" : "Check official rider apps"}
            </span>
          </div>

          <div className="dp-summary-cell">
            <span className="dp-summary-label">Hyderabad corridors</span>
            <strong className="dp-summary-value">{hyderabadAreas.length}</strong>
            <span className="dp-summary-sub">Suggested delivery zones</span>
          </div>
        </div>
      </motion.section>

      {/* 3. Category Showcase */}
      <section className="dp-cat-grid" aria-label="Browse delivery categories">
        {categoryShowcase.map((item, idx) => (
          <TiltCard
            key={item.label}
            className={`dp-cat-card ${category === item.filter ? "is-active" : ""}`}
            maxTilt={3.5}
            enableTilt={canTilt}
            prefersReduced={prefersReduced}
            initialDelay={Math.min(idx, 5) * 0.04}
          >
            <button
              type="button"
              onClick={() => {
                setCategory(item.filter);
                scrollToId("all-platforms");
              }}
              style={{
                position: "absolute",
                inset: 0,
                border: 0,
                padding: 16,
                background: "transparent",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-end",
                textAlign: "left",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              <img src={item.image} alt={item.label} loading="lazy" />
              <div className="dp-cat-scrim" aria-hidden="true" />
              <div className="dp-cat-copy">
                <strong>{item.label}</strong>
                <span>{item.count} platforms</span>
              </div>
            </button>
          </TiltCard>
        ))}
      </section>

      {/* 3b. Featured Windows — Animata CardStack Carousel */}
      <OfferBannerCarousel
        slides={bannerSlides}
        platforms={deliveryPlatforms}
        offers={nonExpiredOffers}
        onViewPlatform={setSelectedPlatformId}
      />

      {/* 4. Today's Offers (Honest Empty Offer State — no Sparkles) */}
      <motion.section
        id="todays-offers"
        aria-label="Today's delivery offers"
        variants={sectionReveal}
        initial={prefersReduced ? false : "hidden"}
        whileInView="visible"
        viewport={{ once: true, amount: "some" }}
      >
        {todaysOffers.length > 0 ? (
          <div className="dp-directory-stack">
            <div className="dp-section-head">
              <div>
                <h2>Today&apos;s delivery offers</h2>
                <p>
                  Live incentive status calculated in Asia/Kolkata (IST) ·{" "}
                  {formatIstDisplayDate(now)}
                </p>
              </div>
            </div>
            <div className="dp-offer-grid">
              {todaysOffers.map((offer) => (
                <OfferCard
                  key={offer.offerId}
                  offer={offer}
                  platform={deliveryPlatforms.find((p) => p.id === offer.platformId)}
                  onSelectPlatform={setSelectedPlatformId}
                  nowMs={nowMs}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="dp-card dp-empty-offer">
            <div className="dp-empty-visual">
              <img
                src="/images/delivery/banner-rider-app.jpg"
                alt="EV delivery rider checking smartphone mounted on electric scooter"
                loading="lazy"
              />
            </div>
            <div className="dp-empty-body">
              <div className="dp-empty-head">
                <Info
                  size={18}
                  strokeWidth={1.5}
                  className="dp-empty-icon"
                  aria-hidden="true"
                />
                <div>
                  <h3>Check your official rider app for personalized offers</h3>
                  <p>
                    No live public offer feed is connected right now. Delivery
                    payouts, peak surge multipliers, and daily milestone bonuses
                    appear inside authenticated rider apps by city zone and shift.
                  </p>
                </div>
              </div>
              <div className="dp-quick-links">
                {quickLaunchPlatforms.map((pf) => (
                  <a
                    key={pf.id}
                    href={pf.playStoreUrl ?? pf.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dp-quick-link"
                  >
                    <PlatformLogo platform={pf} size="sm" />
                    <span>{pf.name}</span>
                    <Download size={12} strokeWidth={1.5} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </motion.section>

      {/* 5. All Delivery Platforms + Sticky Filter Bar + Fluid Tabs */}
      <section
        id="all-platforms"
        className="dp-directory-stack"
        aria-label="All delivery platforms"
      >
        <div className="dp-section-head">
          <div>
            <h2>All delivery platforms</h2>
            <p>
              Food, grocery, quick commerce, e-commerce, parcel, and courier
              platforms operating in Hyderabad
            </p>
          </div>
          <span style={{ fontSize: 12, color: "var(--dp-text-3)" }}>
            Independent directory — no official affiliation implied
          </span>
        </div>

        <div
          className="dp-card dp-filter-card"
          role="search"
          aria-label="Search and filter delivery apps and offers"
        >
          <div className="dp-filter-row">
            <div className="dp-search-wrap">
              <Search
                size={16}
                strokeWidth={1.5}
                className="dp-search-icon"
                aria-hidden="true"
              />
              <input
                type="search"
                className="dp-control"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search apps or Hyderabad areas"
                aria-label="Search apps or Hyderabad areas"
              />
              {search && (
                <button
                  type="button"
                  className="dp-search-clear"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  <X size={14} strokeWidth={1.5} />
                </button>
              )}
            </div>

            <select
              className="dp-control"
              aria-label="Filter by Hyderabad area"
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
            >
              <option value="All areas">All Hyderabad areas</option>
              {areaNames.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={0}
              step={10}
              className="dp-control dp-tabular"
              placeholder="Min ₹ incentive"
              aria-label="Minimum incentive amount in rupees"
              value={minIncentive}
              onChange={(e) => setMinIncentive(e.target.value)}
            />

            <select
              className="dp-control"
              aria-label="Sort applications"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            >
              <option value="recommended">Sort: Direct first</option>
              <option value="name">Sort: A – Z</option>
              <option value="areas">Sort: Most areas</option>
            </select>

            {hasFilters && (
              <button
                type="button"
                className="dp-btn dp-btn-secondary"
                onClick={clearFilters}
              >
                <X size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="dp-tabs-row">
            {/* Animata Fluid Tabs — scoped layoutId */}
            <div
              className="dp-fluid-tabs"
              role="tablist"
              aria-label="Category filters"
            >
              {categoryFilters.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className="dp-fluid-tab"
                    onClick={() => setCategory(c.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="dp-category-pill"
                        className="dp-fluid-tab-pill"
                        transition={prefersReduced ? { duration: 0 } : TAB_SPRING}
                      />
                    )}
                    <span className="dp-fluid-tab-label">{c.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="dp-chip-scroll" role="group" aria-label="Date filters">
              {dateFilters.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`dp-mini-pill ${dateFilter === d.id ? "is-active" : ""}`}
                  aria-pressed={dateFilter === d.id}
                  onClick={() => setDateFilter(d.id)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="dp-subfilter-row" role="group" aria-label="Time slot filters">
            {slotFilters.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`dp-mini-pill ${slotFilter === s.id ? "is-active" : ""}`}
                aria-pressed={slotFilter === s.id}
                onClick={() => setSlotFilter(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="dp-results-bar">
          <span>
            Showing <strong>{filteredPlatforms.length}</strong> of{" "}
            {deliveryPlatforms.length} delivery platforms
            {nonExpiredOffers.length > 0 &&
              ` · ${filteredOffers.length} matching verified offers`}
          </span>
          <span className="dp-pf-stamp dp-tabular">
            <CheckCircle2 size={13} strokeWidth={1.5} aria-hidden="true" />
            Updated {deliveryPlatforms[0]?.lastVerified}
          </span>
        </div>

        {filteredPlatforms.length > 0 ? (
          <div className="dp-platform-grid">
            {filteredPlatforms.map((pf, idx) => {
              const pfOfferCount = nonExpiredOffers.filter(
                (o) => o.platformId === pf.id,
              ).length;

              return (
                <TiltCard
                  key={pf.id}
                  className={`dp-pf-card ${
                    pf.registrationMode === "acquired" ? "is-acquired" : ""
                  }`}
                  maxTilt={3.8}
                  enableTilt={canTilt}
                  prefersReduced={prefersReduced}
                  initialDelay={idx < 6 ? idx * 0.04 : 0}
                >
                  <div className="dp-pf-top">
                    <div className="dp-pf-brand">
                      <PlatformLogo platform={pf} />
                      <div style={{ minWidth: 0 }}>
                        <h3>{pf.name}</h3>
                        <span>{pf.category}</span>
                      </div>
                    </div>
                    {renderRegTag(pf)}
                  </div>

                  <p className="dp-pf-desc">{pf.description}</p>

                  <div className="dp-pf-meta">
                    <div>
                      <small>Rider offers</small>
                      <strong>
                        {pfOfferCount > 0
                          ? `${pfOfferCount} verified`
                          : "Check rider app"}
                      </strong>
                    </div>
                    <div>
                      <small>Peak hours</small>
                      <strong>{pf.peakWindows[0]}</strong>
                    </div>
                  </div>

                  <div className="dp-pf-foot">
                    <button
                      type="button"
                      className="dp-btn dp-btn-secondary dp-btn-sm"
                      onClick={() => setSelectedPlatformId(pf.id)}
                    >
                      View offers
                    </button>
                    {pf.playStoreUrl ? (
                      <a
                        href={pf.playStoreUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dp-btn dp-btn-primary dp-btn-sm"
                        title={`Download ${pf.name} on Google Play`}
                      >
                        <Download size={14} strokeWidth={1.5} aria-hidden="true" />
                        <span>Get app</span>
                      </a>
                    ) : (
                      <a
                        href={pf.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dp-btn dp-btn-primary dp-btn-sm"
                      >
                        <span>Official site</span>
                        <ExternalLink size={13} strokeWidth={1.5} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </TiltCard>
              );
            })}
          </div>
        ) : (
          <div className="dp-empty-box">
            <Search size={20} strokeWidth={1.5} aria-hidden="true" />
            <h3>No delivery platforms match your filters</h3>
            <p>
              Try clearing the search query or selecting a broader Hyderabad area.
            </p>
            <button
              type="button"
              className="dp-btn dp-btn-primary dp-btn-sm"
              onClick={clearFilters}
            >
              Clear all filters
            </button>
          </div>
        )}
      </section>

      {/* 6. Payout Comparison Tabs (Apples-to-apples only) */}
      <motion.section
        id="top-earning"
        className="dp-card"
        aria-label="Top earning opportunities"
        variants={sectionReveal}
        initial={prefersReduced ? false : "hidden"}
        whileInView="visible"
        viewport={{ once: true, amount: "some" }}
      >
        <div className="dp-card-head">
          <div>
            <h2>Top earning opportunities</h2>
            <p>
              Compare verified offers strictly within the same payout type — block
              payouts never mix with per-order incentives
            </p>
          </div>

          {/* Animata Fluid Tabs — scoped layoutId */}
          <div
            className="dp-fluid-tabs"
            role="tablist"
            aria-label="Payout type comparison"
          >
            {payoutTabs.map((t) => {
              const active = selectedPayoutTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className="dp-fluid-tab"
                  onClick={() => setSelectedPayoutTab(t.id)}
                >
                  {active && (
                    <motion.span
                      layoutId="dp-payout-pill"
                      className="dp-fluid-tab-pill"
                      transition={prefersReduced ? { duration: 0 } : TAB_SPRING}
                    />
                  )}
                  <span className="dp-fluid-tab-label">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {topOffersByPayout.length > 0 ? (
          <>
            <p className="dp-tab-help">
              <Info size={14} strokeWidth={1.5} aria-hidden="true" />
              {payoutTabs.find((t) => t.id === selectedPayoutTab)?.help}
            </p>
            <div className="dp-offer-grid">
              {topOffersByPayout.map((offer) => (
                <OfferCard
                  key={offer.offerId}
                  offer={offer}
                  platform={deliveryPlatforms.find((p) => p.id === offer.platformId)}
                  onSelectPlatform={setSelectedPlatformId}
                  nowMs={nowMs}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="dp-inline-empty">
            <div className="dp-inline-empty-copy">
              <Info
                size={16}
                strokeWidth={1.5}
                className="dp-empty-icon"
                aria-hidden="true"
              />
              <div>
                <h3>
                  No verified{" "}
                  {payoutTabs
                    .find((t) => t.id === selectedPayoutTab)
                    ?.label.toLowerCase()}{" "}
                  offers published yet
                </h3>
                <p>
                  Check your official rider app for personalized offers. Verified
                  offers from authorized feeds will rank here automatically.
                </p>
              </div>
            </div>
          </div>
        )}
      </motion.section>

      {/* 7. Offer Calendar */}
      <OfferCalendar
        todayKey={todayKey}
        offers={nonExpiredOffers}
        platforms={deliveryPlatforms}
        onSelectPlatform={setSelectedPlatformId}
      />

      {/* 8. Peak Delivery Earning Hours */}
      <PeakHoursSection
        windows={peakWindows}
        currentHourIst={ist.hour}
        todayKey={todayKey}
      />

      {/* 9. Hyderabad Hotspots & Real Leaflet MapView */}
      <HotspotsSection
        areas={hyderabadAreas}
        hubs={db.hubs}
        selectedAreaName={selectedHotspot}
        onSelectArea={setSelectedHotspot}
      />

      {/* 10. Weekend & Festival Offers (Hidden when empty) */}
      {campaignOffers.length > 0 && (
        <section className="dp-card" id="seasonal-campaigns">
          <div className="dp-card-head">
            <div>
              <h2>Weekend &amp; festival offers</h2>
              <p>
                Verified seasonal and weekend delivery campaigns with confirmed dates
              </p>
            </div>
          </div>
          <div className="dp-offer-grid">
            {campaignOffers.map((offer) => (
              <OfferCard
                key={offer.offerId}
                offer={offer}
                platform={deliveryPlatforms.find((p) => p.id === offer.platformId)}
                onSelectPlatform={setSelectedPlatformId}
                nowMs={nowMs}
              />
            ))}
          </div>
        </section>
      )}

      {/* 11. Explore Upcoming Offers (calm Info state — no Sparkles) */}
      <section className="dp-card" id="upcoming-offers">
        <div className="dp-card-head">
          <div>
            <h2>Explore upcoming offers</h2>
            <p>Verified offers scheduled after today in Asia/Kolkata (IST)</p>
          </div>
        </div>
        {upcomingOffers.length > 0 ? (
          <div className="dp-offer-grid">
            {upcomingOffers.map((offer) => (
              <OfferCard
                key={offer.offerId}
                offer={offer}
                platform={deliveryPlatforms.find((p) => p.id === offer.platformId)}
                onSelectPlatform={setSelectedPlatformId}
                nowMs={nowMs}
              />
            ))}
          </div>
        ) : (
          <div className="dp-inline-empty">
            <div className="dp-inline-empty-copy">
              <Info
                size={16}
                strokeWidth={1.5}
                className="dp-empty-icon"
                aria-hidden="true"
              />
              <div>
                <h3>No verified upcoming campaigns scheduled yet</h3>
                <p>
                  Check your official rider app for upcoming weekend boosts and
                  festival incentives in Hyderabad, or revisit the offer calendar.
                </p>
              </div>
            </div>
            <button
              type="button"
              className="dp-btn dp-btn-secondary dp-btn-sm"
              onClick={() => scrollToId("offer-calendar")}
            >
              <span>Open calendar</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* 12. Bottom CTA Banner */}
      <section className="dp-cta-wrap" aria-label="Rent an EV bike">
        <div className="dp-cta-banner">
          <div>
            <h2>Rent an EV bike built for Hyderabad shifts</h2>
            <p>
              Browse available electric scooters near your preferred delivery
              corridor.
            </p>
          </div>
          <div className="dp-cta-actions">
            <Link to="/bikes" className="dp-btn dp-btn-primary">
              <span>Rent an EV bike</span>
              <ArrowRight
                size={16}
                strokeWidth={1.5}
                className="dp-arrow"
                aria-hidden="true"
              />
            </Link>
            <Link to="/pricing" className="dp-btn dp-btn-on-dark">
              View plans
            </Link>
          </div>
        </div>
        <p className="dp-disclaimer">
          EV Rental Hub is an independent EV rental service and is not officially
          affiliated with any delivery platform listed on this page. Platform
          offers are personalized inside each official rider application.
        </p>
      </section>

      {/* Platform Details Modal */}
      <PlatformModal
        platform={selectedPlatform}
        offers={nonExpiredOffers}
        onClose={() => setSelectedPlatformId(null)}
      />
    </div>
  );
}
