import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  animate,
  AnimatePresence,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  BatteryCharging,
  BatteryFull,
  BatteryLow,
  Bike as BikeIcon,
  Clock3,
  Compass,
  LocateFixed,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  Phone,
  RefreshCcw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  Zap,
} from "lucide-react";
import { measure, useRentalFleet } from "../../components/bikes";
import { money } from "../../context/CustomerPaymentsContext";
import { canRentBike } from "../../services/customerApi";
import { useApp } from "../../context/AppContext";
import MapView, { type MapMarker } from "../../components/MapView";
import { DemoNotice, EmptyState, SearchInput, StatusBadge } from "../../components/ui";
import { EVStackedJourney, type EVJourneyStep } from "../../components/ev/EVStackedJourney";
import "./Hubs.css";

const EASE = [0.22, 1, 0.36, 1] as const;

function CountUp({ value, reduce }: { value: number; reduce: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: "some" });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduce || !inView || !Number.isFinite(value)) {
      setDisplay(value);
      return;
    }
    const controls = animate(0, value, {
      duration: 0.75,
      ease: EASE,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value, inView, reduce]);

  return <span ref={ref}>{Number.isFinite(display) ? display : "—"}</span>;
}

function useFinePointer() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setOk(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return ok;
}

function BatteryMeter({
  ready,
  total,
  reduce,
}: {
  ready: number;
  total: number;
  reduce: boolean;
}) {
  if (!Number.isFinite(ready) || !Number.isFinite(total) || total <= 0) {
    return (
      <div className="hub-meter">
        <div className="hub-meter-head">
          <span>Swap battery availability</span>
          <b>Capacity unavailable</b>
        </div>
      </div>
    );
  }
  const ratio = Math.max(0, Math.min(1, ready / total));
  const pct = Math.round(ratio * 100);
  const tone = pct >= 60 ? "is-good" : pct >= 30 ? "is-warn" : "is-low";
  const label = pct >= 60 ? "Healthy stock" : pct >= 30 ? "Moderate stock" : "Low stock";

  return (
    <div className="hub-meter">
      <div className="hub-meter-head">
        <span>Swap-ready · {label}</span>
        <b>
          {ready} / {total} packs ({pct}%)
        </b>
      </div>
      <div
        className="hub-meter-track"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${ready} of ${total} batteries ready (${label})`}
      >
        <motion.span
          className={`hub-meter-fill ${tone}`}
          initial={reduce ? false : { scaleX: 0 }}
          animate={{ scaleX: ratio }}
          transition={reduce ? { duration: 0 } : { duration: 0.55, ease: EASE }}
        />
      </div>
    </div>
  );
}

function Hub3DCard({
  active,
  canTilt,
  reduce,
  children,
}: {
  active: boolean;
  canTilt: boolean;
  reduce: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const lift = useMotionValue(0);
  const srx = useSpring(rx, { stiffness: 220, damping: 24 });
  const sry = useSpring(ry, { stiffness: 220, damping: 24 });
  const sy = useSpring(lift, { stiffness: 220, damping: 24 });
  const enabled = canTilt && !reduce;

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabled || (e.pointerType !== "mouse" && e.pointerType !== "pen") || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rx.set((0.5 - py) * 8);
    ry.set((px - 0.5) * 8);
    lift.set(-4);
    ref.current.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    ref.current.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    ref.current.style.setProperty("--glare-op", "1");
  };

  const onLeave = () => {
    rx.set(0);
    ry.set(0);
    lift.set(0);
    ref.current?.style.setProperty("--glare-op", "0");
  };

  return (
    <motion.div
      ref={ref}
      className={`hub3d-shell ${active ? "is-active" : ""}`}
      style={enabled ? { rotateX: srx, rotateY: sry, y: sy } : undefined}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </motion.div>
  );
}

export default function Hubs() {
  const { db, session, toast } = useApp();
  const reduce = !!useReducedMotion();
  const canTilt = useFinePointer();

  const [type, setType] = useState<"hubs" | "bikes" | "all">("all");
  const [area, setArea] = useState("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(db.hubs[0]?.id || "");
  const [swapHub, setSwapHub] = useState(db.hubs[0]?.id || "");
  const [swapBike, setSwapBike] = useState("");
  const [expandedMap, setExpandedMap] = useState(false);
  const [resetViewCount, setResetViewCount] = useState(0);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    nonce: number;
  } | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [mapInView, setMapInView] = useState(true);
  const [pageInView, setPageInView] = useState(true);
  const [swapStage, setSwapStage] = useState<0 | 1 | 2>(0);
  const [demoRunning, setDemoRunning] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const mapCardRef = useRef<HTMLDivElement>(null);
  const demoTimersRef = useRef<number[]>([]);

  const { bikes, loading, error, refresh } = useRentalFleet();

  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroImgY = useTransform(heroScroll, [0, 1], reduce ? [0, 0] : [0, 26]);

  useEffect(() => {
    const el = mapCardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setMapInView(entry.isIntersecting), {
      threshold: 0.1,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = pageRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setPageInView(entry.isIntersecting), {
      threshold: 0.02,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => () => demoTimersRef.current.forEach(window.clearTimeout), []);

  const totalPacksReady = useMemo(
    () => db.hubs.reduce((n, h) => n + h.swapAvailable, 0),
    [db.hubs],
  );
  const hubs24x7 = useMemo(
    () => db.hubs.filter((h) => /24/.test(h.hours)).length,
    [db.hubs],
  );

  const areas = useMemo(() => ["All", ...new Set(db.hubs.map((h) => h.area))], [db.hubs]);
  const filteredHubs = useMemo(
    () =>
      db.hubs.filter((h) => {
        if (area !== "All" && h.area !== area) return false;
        if (
          search &&
          !`${h.name} ${h.id} ${h.area} ${h.address}`.toLowerCase().includes(search.toLowerCase())
        )
          return false;
        return true;
      }),
    [db.hubs, area, search],
  );

  const activeHub = db.hubs.find((h) => h.id === selected) || filteredHubs[0] || db.hubs[0];

  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];
    if (type === "hubs" || type === "all") {
      filteredHubs.forEach((h) =>
        list.push({
          id: h.id,
          lat: h.lat,
          lng: h.lng,
          title: h.name,
          subtitle: `${h.swapAvailable} packs ready · ${h.hours}`,
          type: "hub",
          href: "#/hubs",
        }),
      );
    }
    if (type === "bikes" || type === "all") {
      bikes.filter(canRentBike).forEach((b) => {
        if (b.lat == null || b.lng == null || (area !== "All" && b.area !== area)) return;
        list.push({
          id: b.id,
          lat: b.lat,
          lng: b.lng,
          title: b.name,
          subtitle: [b.regNo, b.area, money(b.daily) + "/day"].join(" | "),
          type: "available",
          href: "#/bikes/" + encodeURIComponent(b.id),
        });
      });
    }
    return list;
  }, [bikes, area, filteredHubs, type]);

  const focusHubOnMap = useCallback((hub: (typeof db.hubs)[number]) => {
    setSelected(hub.id);
    if (Number.isFinite(hub.lat) && Number.isFinite(hub.lng)) {
      setFocusTarget({ lat: hub.lat, lng: hub.lng, zoom: 14, nonce: Date.now() });
    }
  }, []);

  const resetFilters = () => {
    setSearch("");
    setArea("All");
    setType("all");
  };

  const resetMapView = () => {
    setFocusTarget(null);
    setResetViewCount((n) => n + 1);
  };

  const locateMe = () => {
    if (!navigator.geolocation) {
      toast("warning", "Location unavailable", "Your browser does not support geolocation.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setUserLocation({ lat: coords.latitude, lng: coords.longitude });
        setFocusTarget({
          lat: coords.latitude,
          lng: coords.longitude,
          zoom: 13,
          nonce: Date.now(),
        });
        toast("success", "Location pinned", "Showing your approximate position on the map.");
      },
      () => {
        setLocating(false);
        toast("warning", "Location permission denied", "Allow location access to centre the map.");
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const runSwapDemo = () => {
    demoTimersRef.current.forEach(window.clearTimeout);
    if (reduce) {
      setSwapStage((s) => (s === 2 ? 0 : ((s + 1) as 0 | 1 | 2)));
      return;
    }
    setDemoRunning(true);
    setSwapStage(0);
    const t1 = window.setTimeout(() => setSwapStage(1), 650);
    const t2 = window.setTimeout(() => setSwapStage(2), 1450);
    const t3 = window.setTimeout(() => setDemoRunning(false), 2100);
    demoTimersRef.current = [t1, t2, t3];
  };

  return (
    <div
      ref={pageRef}
      className="hubs-page"
      data-inview={pageInView ? "true" : "false"}
    >
      {/* 1. Editorial Hero */}
      <section className="hubs-hero" ref={heroRef} aria-labelledby="hubs-hero-heading">
        <motion.div
          className="hubs-hero-orb"
          aria-hidden="true"
          animate={
            reduce || !pageInView
              ? undefined
              : { scale: [1, 1.08, 1], opacity: [0.45, 0.7, 0.45], y: [0, 10, 0] }
          }
          transition={
            reduce ? undefined : { duration: 7, repeat: Infinity, ease: "easeInOut" }
          }
        />
        <div className="container hubs-hero-grid">
          <div>
            <div className="hubs-breadcrumb">
              <Link to="/">Home</Link>
              <span>/</span>
              <span>Battery network</span>
            </div>
            <div className="hubs-eyebrow-row">
              <div className="eyebrow" style={{ margin: 0, color: "#facc15" }}>
                Battery network
              </div>
              <span className="hubs-live-pill">
                <span className="hubs-live-dot" aria-hidden="true" />
                Demonstration data
              </span>
            </div>

            <h1 id="hubs-hero-heading" className="hubs-hero-title">
              <motion.span
                className="hubs-hero-line"
                initial={reduce ? false : { opacity: 0, y: 20, clipPath: "inset(0 0 100% 0)" }}
                animate={{ opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                Charge less.
              </motion.span>
              <motion.span
                className="hubs-hero-line hubs-hero-accent"
                initial={reduce ? false : { opacity: 0, y: 20, clipPath: "inset(0 0 100% 0)" }}
                animate={{ opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" }}
                transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
              >
                Ride more.
              </motion.span>
            </h1>

            <p className="hubs-hero-sub">
              Battery swapping and charging hubs across Hyderabad&apos;s commute and delivery
              corridors. Hub locations and stock are demonstration data. Available bikes use
              catalogue coordinates.
            </p>

            <div className="hubs-hero-stats">
              <div className="hubs-stat-chip">
                <MapPin size={14} aria-hidden="true" />
                <strong>
                  <CountUp value={db.hubs.length} reduce={reduce} />
                </strong>
                <span>hubs</span>
              </div>
              <div className="hubs-stat-chip">
                <BatteryCharging size={14} aria-hidden="true" />
                <strong>
                  <CountUp value={totalPacksReady} reduce={reduce} />
                </strong>
                <span>packs ready</span>
              </div>
              <div className="hubs-stat-chip">
                <Clock3 size={14} aria-hidden="true" />
                <strong>
                  <CountUp value={hubs24x7} reduce={reduce} />
                </strong>
                <span>24×7 hubs</span>
              </div>
              <div className="hubs-stat-chip">
                <Zap size={14} aria-hidden="true" />
                <span>3-minute average swap</span>
              </div>
            </div>
          </div>

          <motion.div
            className="hubs-hero-visual"
            style={{ y: heroImgY }}
            initial={reduce ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, ease: EASE }}
          >
            <img
              src="/images/battery-hub.jpg"
              alt="EV Rental Hub battery charging and swap station"
              loading="eager"
              decoding="async"
            />
            <div className="hubs-hero-visual-scrim" aria-hidden="true" />
            <div className="hubs-hero-visual-caption">
              <span>
                <BatteryCharging size={13} aria-hidden="true" /> Swap network
              </span>
              <span>
                <ShieldCheck size={13} aria-hidden="true" /> Demo coordinates
              </span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Main Explorer */}
      <div id="hub-explorer" className="container" style={{ paddingTop: 26, paddingBottom: 52 }}>
        <div className="grid-side-main">
          {/* Hub Finder Sidebar */}
          <aside>
            <div className="card" style={{ position: "sticky", top: 90 }}>
              <div className="card-head">
                <div>
                  <h3>Hub finder</h3>
                  <p>Filter demonstration locations</p>
                </div>
                <Compass size={16} className="muted" aria-hidden="true" />
              </div>
              <div className="card-body">
                <div className="stack" style={{ gap: 9, marginBottom: 12 }}>
                  <SearchInput
                    value={search}
                    onChange={setSearch}
                    placeholder="Search hub, ID or area…"
                  />
                  <select
                    aria-label="Filter by area"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    style={{
                      minHeight: 38,
                      borderRadius: 9,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                      padding: "0 10px",
                      fontSize: 12,
                    }}
                  >
                    {areas.map((a) => (
                      <option key={a} value={a}>
                        {a === "All" ? "All areas" : a}
                      </option>
                    ))}
                  </select>

                  {/* Sliding active filter pill */}
                  <div className="hubs-filter-pills" role="tablist" aria-label="Map marker filters">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "hubs", label: "Charging hubs" },
                        { id: "bikes", label: "Available bikes" },
                      ] as const
                    ).map((t) => {
                      const active = type === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className={`hubs-filter-btn ${active ? "is-active" : ""}`}
                          onClick={() => setType(t.id)}
                        >
                          {active && !reduce && (
                            <motion.span
                              layoutId="hub-filter-pill"
                              className="hubs-filter-pill-bg"
                              transition={{ type: "spring", stiffness: 360, damping: 30 }}
                              aria-hidden="true"
                            />
                          )}
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="hubs-result-count">
                    <motion.span
                      key={filteredHubs.length}
                      initial={reduce ? false : { opacity: 0.4, y: -3 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      {filteredHubs.length} hub{filteredHubs.length === 1 ? "" : "s"} found
                    </motion.span>
                    {(search || area !== "All" || type !== "all") && (
                      <button type="button" className="link-btn" onClick={resetFilters}>
                        Reset filters
                      </button>
                    )}
                  </div>
                </div>

                <div className="stack" style={{ gap: 7 }}>
                  <AnimatePresence initial={false}>
                    {filteredHubs.map((h) => {
                      const isActive = h.id === activeHub?.id;
                      return (
                        <motion.button
                          key={h.id}
                          type="button"
                          layout={!reduce}
                          initial={reduce ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduce ? undefined : { opacity: 0, y: -6 }}
                          transition={{ duration: 0.2, ease: EASE }}
                          className={`hubs-mini-row ${isActive ? "is-active" : ""}`}
                          aria-pressed={isActive}
                          onClick={() => focusHubOnMap(h)}
                        >
                          {isActive && !reduce && (
                            <motion.span
                              layoutId="active-hub-row"
                              className="hubs-active-bar"
                              transition={{ type: "spring", stiffness: 380, damping: 32 }}
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className="hub-mark"
                            style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0 }}
                          >
                            <BatteryCharging size={14} aria-hidden="true" />
                          </span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <strong
                              style={{
                                display: "block",
                                fontSize: 12,
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {h.name}
                            </strong>
                            <small className="muted tiny">
                              {h.id} · {h.area}
                            </small>
                          </div>
                          <b className="mono" style={{ fontSize: 12.5 }}>
                            {h.swapAvailable}
                          </b>
                        </motion.button>
                      );
                    })}
                  </AnimatePresence>

                  {!filteredHubs.length && (
                    <EmptyState
                      title="No hubs found"
                      message="Try a different area or clear your search term."
                      icon={Search}
                      action={
                        <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}>
                          Reset filters
                        </button>
                      }
                    />
                  )}
                </div>

                <div className="demo-notice compact" style={{ marginTop: 12 }}>
                  <ShieldCheck size={13} aria-hidden="true" />
                  <span>Hub coordinates, battery stock and operating hours are prototype values.</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Column */}
          <div>
            {/* Map Card */}
            <motion.div
              ref={mapCardRef}
              data-inview={mapInView ? "true" : "false"}
              className={`card hubs-map-card ${expandedMap ? "is-expanded" : ""}`}
              style={{ overflow: "visible", marginBottom: 14 }}
              initial={reduce ? false : { opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              <div className="card-body" style={{ padding: 10 }}>
                <div className="map-toolbar">
                  <div className="row">
                    <span className="eyebrow" style={{ margin: 0 }}>
                      Live hub map
                    </span>
                    <motion.span
                      key={markers.length}
                      className="mini-tag mono"
                      initial={reduce ? false : { opacity: 0.4, scale: 0.88 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.22 }}
                    >
                      {markers.length} markers
                    </motion.span>
                  </div>
                  <div className="hubs-map-controls">
                    <span className="map-legend" style={{ position: "static" }}>
                      <span>
                        <i className="lg-yellow" /> Hubs
                      </span>
                      <span>
                        <i className="lg-green" /> Bikes
                      </span>
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Center map on my location"
                      title="My location"
                      disabled={locating}
                      onClick={locateMe}
                    >
                      <LocateFixed size={15} className={locating ? "spin" : ""} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Reset map view"
                      title="Reset map view"
                      onClick={resetMapView}
                    >
                      <RotateCcw size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={expandedMap ? "Collapse map" : "Expand map"}
                      title={expandedMap ? "Collapse map" : "Expand map"}
                      onClick={() => setExpandedMap((v) => !v)}
                    >
                      {expandedMap ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                    </button>
                    <a
                      className="btn btn-ghost btn-sm"
                      href={
                        activeHub
                          ? `https://www.openstreetmap.org/directions?to=${activeHub.lat}%2C${activeHub.lng}`
                          : "https://www.openstreetmap.org"
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Navigation size={13} aria-hidden="true" /> Directions
                    </a>
                  </div>
                </div>
                <MapView
                  markers={markers}
                  height={expandedMap ? 560 : 420}
                  center={activeHub ? [activeHub.lat, activeHub.lng] : undefined}
                  zoom={12}
                  selectedId={activeHub?.id}
                  focusTarget={focusTarget}
                  resetView={resetViewCount}
                  userLocation={userLocation}
                  radar
                  reduceMotion={reduce}
                />
              </div>
            </motion.div>

            {/* Fleet API error / loading banner (keeps hubs usable!) */}
            {error && (
              <div className="form-error boxed between" role="alert" style={{ marginBottom: 14 }}>
                <span>Live bikes on map unavailable: {error}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={refresh}>
                  <RefreshCcw size={13} /> Retry
                </button>
              </div>
            )}

            {/* Active Hub Spotlight Card */}
            {activeHub && (
              <div style={{ marginBottom: 16 }}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeHub.id}
                    className="hub-card"
                    initial={reduce ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: EASE }}
                  >
                    <div className="hub-top">
                      <span className="hub-mark">
                        <MapPin size={18} aria-hidden="true" />
                      </span>
                      <div>
                        <h3>{activeHub.name}</h3>
                        <small>
                          {activeHub.id} · {activeHub.manager}
                        </small>
                      </div>
                      <StatusBadge status={activeHub.status} />
                    </div>
                    <p className="hub-address">
                      <MapPin size={13} aria-hidden="true" /> {activeHub.address}
                    </p>
                    <div className="hub-metrics" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))" }}>
                      <div>
                        <small>Charging points</small>
                        <b className="mono">
                          {activeHub.chargingPoints}/{activeHub.totalPoints}
                        </b>
                      </div>
                      <div>
                        <small>Battery stock</small>
                        <b className="mono">{activeHub.batteryStock}</b>
                      </div>
                      <div>
                        <small>Swap ready</small>
                        <b className="green mono">{activeHub.swapAvailable}</b>
                      </div>
                      <div>
                        <small>Hours</small>
                        <b style={{ fontSize: 10.5 }}>{activeHub.hours}</b>
                      </div>
                    </div>

                    <BatteryMeter
                      ready={activeHub.swapAvailable}
                      total={activeHub.batteryStock}
                      reduce={reduce}
                    />

                    <div className="hub-foot" style={{ marginTop: 12 }}>
                      <a href={`tel:${activeHub.contact.replace(/\s/g, "")}`} className="hub-hours">
                        <Phone size={11} aria-hidden="true" /> {activeHub.contact}
                      </a>
                      <div className="row">
                        <Link
                          to={`/bikes?area=${encodeURIComponent(activeHub.area)}`}
                          className="btn btn-ghost btn-sm"
                        >
                          Bikes here <ArrowRight size={11} aria-hidden="true" />
                        </Link>
                        <a
                          href={`https://www.openstreetmap.org/directions?to=${activeHub.lat}%2C${activeHub.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-primary btn-sm"
                        >
                          Directions <Navigation size={11} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            )}

            {/* 3D Hub Cards Grid */}
            <div className="hub-grid hubs-3d-grid">
              {loading && !db.hubs.length
                ? [0, 1, 2].map((i) => (
                    <div key={i} className="skeleton-card" style={{ height: 210 }} />
                  ))
                : filteredHubs.map((h) => (
                    <Hub3DCard
                      key={h.id}
                      active={h.id === activeHub?.id}
                      canTilt={canTilt}
                      reduce={reduce}
                    >
                      <article className="hub-card hub3d-card">
                        <span className="hub3d-fx" aria-hidden="true" />
                        <div className="hub-top" style={{ position: "relative", zIndex: 2 }}>
                          <span className="hub-mark hub3d-icon">
                            <BatteryCharging size={18} aria-hidden="true" />
                          </span>
                          <div>
                            <h3>{h.name}</h3>
                            <small>
                              {h.id} · {h.area}
                            </small>
                          </div>
                          <StatusBadge status={h.status} />
                        </div>
                        <p className="hub-address" style={{ position: "relative", zIndex: 2 }}>
                          <MapPin size={13} aria-hidden="true" /> {h.address}
                        </p>
                        <div className="hub-metrics" style={{ position: "relative", zIndex: 2 }}>
                          <div>
                            <small>Charging</small>
                            <b className="mono">
                              {h.chargingPoints}/{h.totalPoints}
                            </b>
                          </div>
                          <div>
                            <small>Battery stock</small>
                            <b className="mono">{h.batteryStock}</b>
                          </div>
                          <div>
                            <small>Swap ready</small>
                            <b className="green mono">{h.swapAvailable}</b>
                          </div>
                        </div>
                        <div className="hub-foot" style={{ position: "relative", zIndex: 2, marginTop: "auto" }}>
                          <span className="hub-hours">
                            <Clock3 size={11} aria-hidden="true" /> {h.hours}
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => focusHubOnMap(h)}
                          >
                            Show on map
                          </button>
                        </div>
                      </article>
                    </Hub3DCard>
                  ))}
            </div>

            {/* 3-Step Scroll Timeline + Swap Request + Interactive Demo */}
            <section className="card" style={{ marginTop: 18 }}>
              <div className="card-head">
                <div>
                  <h3>How battery swapping works</h3>
                  <p>Three simple steps from low battery to full charge</p>
                </div>
                <Sparkles size={17} style={{ color: "var(--yellow-dark)" }} aria-hidden="true" />
              </div>
              <div className="card-body">
                <div className="swap-timeline">
                  <div className="swap-timeline-line" aria-hidden="true">
                    <motion.span
                      className="swap-timeline-fill is-desktop"
                      initial={reduce ? false : { scaleX: 0 }}
                      whileInView={{ scaleX: 1 }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{ duration: 0.9, ease: EASE }}
                    />
                    <motion.span
                      className="swap-timeline-fill is-mobile"
                      initial={reduce ? false : { scaleY: 0 }}
                      whileInView={{ scaleY: 1 }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{ duration: 0.9, ease: EASE }}
                    />
                  </div>
                  {[
                    {
                      n: "01",
                      title: "Find your nearest hub",
                      text: "Check available packs on the hub map before you arrive.",
                      Icon: MapPin,
                    },
                    {
                      n: "02",
                      title: "Swap your battery",
                      text: "Hand over your depleted pack — our technician checks health and installs a charged pack.",
                      Icon: BatteryCharging,
                    },
                    {
                      n: "03",
                      title: "Continue your ride",
                      text: "Ride out fully charged in minutes — no long waiting for a wall outlet.",
                      Icon: BikeIcon,
                    },
                  ].map((s, idx) => (
                    <motion.div
                      key={s.n}
                      className="swap-step-card"
                      initial={reduce ? false : { opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: "some" }}
                      transition={{ duration: 0.42, delay: idx * 0.1, ease: EASE }}
                    >
                      <span className="swap-step-badge" aria-hidden="true">
                        <s.Icon size={19} />
                      </span>
                      <span className="swap-step-num mono">STEP {s.n}</span>
                      <h4>{s.title}</h4>
                      <p>{s.text}</p>
                    </motion.div>
                  ))}
                </div>

                {/* Compact Interactive Battery Swap Demonstration */}
                <div className="swap-demo-stage" aria-live="polite">
                  <motion.div
                    className={`swap-demo-node ${swapStage === 0 ? "is-active" : ""}`}
                    animate={reduce ? undefined : { scale: swapStage === 0 ? 1.03 : 0.98 }}
                  >
                    <BatteryLow size={22} color="#dc2626" aria-hidden="true" />
                    <span>Depleted pack</span>
                    <small>{swapStage === 0 ? "Ready to remove" : "Returned to slot"}</small>
                  </motion.div>
                  <span className="swap-demo-arrow" aria-hidden="true">
                    <ArrowRight size={18} />
                  </span>
                  <motion.div
                    className={`swap-demo-node ${swapStage === 1 ? "is-active" : ""}`}
                    animate={reduce ? undefined : { scale: swapStage === 1 ? 1.04 : 0.98 }}
                  >
                    <BatteryCharging size={22} color="#eab308" aria-hidden="true" />
                    <span>Swap cabinet</span>
                    <small>{swapStage === 1 ? "Swapping pack…" : "Verified & charged"}</small>
                  </motion.div>
                  <span className="swap-demo-arrow" aria-hidden="true">
                    <ArrowRight size={18} />
                  </span>
                  <motion.div
                    className={`swap-demo-node ${swapStage === 2 ? "is-active" : ""}`}
                    animate={reduce ? undefined : { scale: swapStage === 2 ? 1.03 : 0.98, x: swapStage === 2 ? 4 : 0 }}
                  >
                    <BatteryFull size={22} color="#16a34a" aria-hidden="true" />
                    <span>Scooter ready</span>
                    <small>{swapStage === 2 ? "Charged & ready to go!" : "Fresh pack"}</small>
                  </motion.div>
                </div>

                <div className="between" style={{ gap: 12, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={demoRunning}
                    onClick={runSwapDemo}
                  >
                    <Zap size={14} aria-hidden="true" />
                    {demoRunning ? "Demonstrating swap…" : "See how swapping works"}
                  </button>
                  <small className="muted">
                    Illustrative demonstration only — not a live battery reservation or real swap.
                  </small>
                </div>
              </div>
            </section>

            {/* Existing Doorstep Swap Request Card */}
            <div className="grid-2" style={{ marginTop: 16 }}>
              <div className="card">
                <div className="card-head">
                  <div>
                    <h3>Request a doorstep battery swap</h3>
                    <p>Doorstep dispatch unavailable</p>
                  </div>
                  <BatteryCharging size={17} style={{ color: "var(--green)" }} aria-hidden="true" />
                </div>
                <div className="card-body">
                  <label className="field">
                    <span className="field-label">Select your bike</span>
                    {loading ? (
                      <div className="skeleton-card" style={{ height: 42 }} />
                    ) : (
                      <select value={swapBike} onChange={(e) => setSwapBike(e.target.value)}>
                        <option value="">Choose a bike</option>
                        {bikes.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} · {b.regNo} · {measure(b.battery, "%")}
                          </option>
                        ))}
                      </select>
                    )}
                  </label>
                  <label className="field">
                    <span className="field-label">Preferred hub</span>
                    <select value={swapHub} onChange={(e) => setSwapHub(e.target.value)}>
                      {db.hubs.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} · {h.swapAvailable} ready
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="info-strip" style={{ marginBottom: 11 }}>
                    <Truck size={15} aria-hidden="true" />
                    <span>Drivers can be selected only for new rentals.</span>
                  </div>
                  <Link to="/customer/drivers" className="btn btn-primary btn-block">
                    {session ? "View drivers" : "Sign in to view drivers"}{" "}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="card">
                <div className="card-head">
                  <div>
                    <h3>Network summary</h3>
                    <p>Prototype demonstration values</p>
                  </div>
                  <ShieldCheck size={17} style={{ color: "var(--yellow-dark)" }} aria-hidden="true" />
                </div>
                <div className="card-body">
                  <div className="info-strip green">
                    <BikeIcon size={15} aria-hidden="true" />
                    <span>
                      <b>{totalPacksReady} batteries ready</b> across {db.hubs.length} demo hubs.
                    </span>
                  </div>
                  <p className="muted small" style={{ marginTop: 12, lineHeight: 1.6 }}>
                    Hub availability, operating hours, and swap pack counts shown here are local
                    demonstration data. Live bike coordinates load from the fleet API when online.
                  </p>
                  <Link to="/bikes" className="btn btn-ghost btn-sm" style={{ marginTop: 14 }}>
                    Find a bike to start <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <DemoNotice />
            </div>
          </div>
        </div>
      </div>

      <EVStackedJourney
        id="swap-process"
        eyebrow="Battery swapping"
        title="How swapping works across Hyderabad."
        subtitle="A simple four-step process designed to keep you moving with less downtime."
        alt
        stickyTopOffset={74}
        minScale={0.89}
        steps={[
          {
            id: "swap-01",
            step: "01",
            label: "Find a hub",
            title: "Locate a Nearby Hub.",
            description: "Use the interactive hub map above to filter stations by area and open status across Hyderabad.",
            image: "/images/journey/ready-to-ride.jpg",
            imageAlt: "Electric scooter parked on a modern Hyderabad urban avenue",
            imagePosition: "center 45%",
            icon: MapPin,
            highlights: [`${db.hubs.length} demo hubs`, "Live map filters"],
            action: {
              label: "Open Hub Finder",
              onClick: () =>
                document
                  .getElementById("hub-explorer")
                  ?.scrollIntoView({ behavior: "smooth" }),
            },
          },
          {
            id: "swap-02",
            step: "02",
            label: "Check availability",
            title: "Review Available Packs.",
            description: "Check displayed battery stock and operating hours before heading to a station. Values shown are local demonstration data.",
            image: "/images/journey/smart-booking.jpg",
            imageAlt: "3D floating smartphone showing a confirmation checkmark badge",
            imagePosition: "center 50%",
            icon: BatteryFull,
            highlights: [`${totalPacksReady} ready (demo)`, "Operating hours"],
            action: {
              label: "View Battery Availability",
              onClick: () =>
                document
                  .getElementById("hub-explorer")
                  ?.scrollIntoView({ behavior: "smooth" }),
            },
          },
          {
            id: "swap-03",
            step: "03",
            label: "Swap your battery",
            title: "Swap at the Cabinet.",
            description: "Dock your depleted pack and collect a charged battery using the supported hub exchange process.",
            image: "/images/journey/battery-swap.jpg",
            imageAlt: "Modern matte charcoal battery swapping cabinet beside an electric scooter",
            imagePosition: "center 48%",
            icon: BatteryCharging,
            highlights: ["Removable packs", "Staff support"],
            note: "Illustrative visual — hub stock and timings are demonstration values.",
          },
          {
            id: "swap-04",
            step: "04",
            label: "Continue your ride",
            title: "Back on the Road.",
            description: "Continue your commute or delivery shift with electric mobility across the city.",
            image: "/images/journey/sustainability-ev.jpg",
            imageAlt: "Electric scooter riding along a tree-lined modern urban boulevard",
            imagePosition: "center 38%",
            icon: Zap,
            highlights: ["Clean urban rides", "Flexible plans"],
            action: { label: "Browse EV Bikes", to: "/bikes" },
          },
        ] satisfies EVJourneyStep[]}
      />
    </div>
  );
}
