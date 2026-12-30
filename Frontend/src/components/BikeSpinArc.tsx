import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useVelocity,
} from "motion/react";
import {
  ArrowRight,
  Bike as BikeIcon,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { canRentBike, type CustomerBike } from "../services/customerApi";
import { cataloguePhoto } from "../utils/cataloguePhotos";
import { imageUrl } from "../utils/bikeImage";
import { money } from "../context/CustomerPaymentsContext";
import { useApp } from "../context/AppContext";
import "./BikeSpinArc.css";

interface ArcBike {
  id: string;
  name: string;
  category: string;
  image: string;
  battery: number | null;
  range: number | null;
  daily: number | null;
  status: string;
  available: boolean;
  isFallback: boolean;
}

const DEFAULT_IMAGES: Record<string, string> = {
  "AMO Jaunty": "/images/bike-amber.jpg",
  "Astrid Glide": "/images/bike-astrid.jpg",
  "BGauss D15": "/images/scooter-silver.jpg",
  "Ryder Pro": "/images/bike-ryder.jpg",
  "Zip Cargo": "/images/bike-cargo.jpg",
  "Volt Urban": "/images/scooter-yellow.jpg",
  "Nimbus Lite": "/images/scooter-teal.jpg",
  "Tracker X": "/images/scooter-red.jpg",
  "Sprint One": "/images/scooter-blue.jpg",
  "Cargo Max": "/images/delivery-rider.jpg",
  "Metro E1": "/images/scooter-pink.jpg",
  "Charge GT": "/images/hero-bike.jpg",
};

function resolveBikePhoto(rawPath: string | null | undefined, name: string): string {
  const mapped = DEFAULT_IMAGES[name.trim()];
  if (rawPath && rawPath.trim()) {
    const viaUtil = imageUrl(rawPath, name);
    if (viaUtil && !viaUtil.startsWith("/images/bike-")) return viaUtil;
    const cat = cataloguePhoto(rawPath, name);
    if (cat) return cat;
    if (viaUtil) return viaUtil;
  }
  return mapped || "/images/scooter-red.jpg";
}

function mod(n: number, m: number) {
  return ((n % m) + m) % m;
}

export interface BikeSpinArcProps {
  bikes: CustomerBike[];
  loading?: boolean;
  error?: string;
}

export function BikeSpinArc({ bikes, loading = false, error = "" }: BikeSpinArcProps) {
  const { db, session } = useApp();
  const reduced = useReducedMotion();

  // Merge live API fleet first; fall back cleanly to local seed catalogue only when live fleet is empty.
  const items = useMemo<ArcBike[]>(() => {
    if (bikes.length > 0) {
      return bikes.map((b) => ({
        id: b.id,
        name: b.name || b.model || b.id,
        category: [b.brand, b.category && b.category !== "Unknown" ? b.category : "Electric Scooter"]
          .filter(Boolean)
          .join(" · "),
        image: resolveBikePhoto(b.image, b.name || ""),
        battery: typeof b.battery === "number" && Number.isFinite(b.battery) ? b.battery : null,
        range: typeof b.range === "number" && Number.isFinite(b.range) ? b.range : null,
        daily: typeof b.daily === "number" && Number.isFinite(b.daily) ? b.daily : null,
        status: b.status || "Unknown",
        available: canRentBike(b),
        isFallback: false,
      }));
    }
    if (loading) return [];
    return db.bikes.slice(0, 12).map((b) => ({
      id: b.id,
      name: b.name,
      category: `${b.brand} · ${b.category}`,
      image: resolveBikePhoto(b.image, b.name),
      battery: Number.isFinite(b.battery) ? b.battery : null,
      range: Number.isFinite(b.range) ? b.range : null,
      daily: Number.isFinite(b.daily) ? b.daily : null,
      status: b.status || "Catalogue",
      available: b.status === "Available",
      isFallback: true,
    }));
  }, [bikes, loading, db.bikes]);

  const count = items.length;
  const usingFallback = items.length > 0 && items[0].isFallback;

  // Responsive viewport geometry (Desktop / Tablet / Mobile)
  const stageRef = useRef<HTMLDivElement>(null);
  const blurWrapRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const wheelTimerRef = useRef<number | undefined>(undefined);
  const [stageWidth, setStageWidth] = useState(1200);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry?.contentRect?.width) setStageWidth(entry.contentRect.width);
    });
    ro.observe(el);
    setStageWidth(el.getBoundingClientRect().width || 1200);
    return () => ro.disconnect();
  }, []);

  const isMobile = stageWidth < 640;
  const isTablet = stageWidth >= 640 && stageWidth < 1024;

  const radius = isMobile ? 460 : isTablet ? 740 : 980;
  const cardW = isMobile ? 210 : isTablet ? 228 : 244;
  const cardH = isMobile ? 196 : isTablet ? 208 : 220;
  const stepDeg = isMobile ? 31 : isTablet ? 20 : 16.2;
  const stageH = isMobile ? 286 : isTablet ? 330 : 362;
  const pivotTop = cardH / 2 + radius + (isMobile ? 26 : 36);

  // MotionValue-driven continuous angle + velocity blur (zero React re-renders per frame!)
  const angle = useMotionValue(0);
  const velocity = useVelocity(angle);
  const animRef = useRef<ReturnType<typeof animate> | null>(null);
  const speedRef = useRef(0);
  const hoverRef = useRef(false);
  const snappingRef = useRef(false);
  const pauseUntilRef = useRef(0);

  const [activeIndex, setActiveIndex] = useState(0);
  const [autoSpin, setAutoSpin] = useState(true);
  const [pausedByHover, setPausedByHover] = useState(false);
  const [pausedByFocus, setPausedByFocus] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [inView, setInView] = useState(true);

  const dragRef = useRef<{
    active: boolean;
    axisLocked: "x" | "y" | null;
    startX: number;
    startY: number;
    startAngle: number;
    moved: boolean;
    pointerId: number;
  }>({ active: false, axisLocked: null, startX: 0, startY: 0, startAngle: 0, moved: false, pointerId: -1 });

  // Pause auto-spin when scrolled offscreen
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Position every bike seamlessly along the upper circular arc from the live MotionValue (zero React re-renders per frame!)
  const layoutCards = useCallback(
    (latestAngle: number) => {
      if (!count) return;
      const fullDeg = count * stepDeg;
      const halfDeg = fullDeg / 2;
      for (let i = 0; i < count; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        // Wrap offset into [-halfDeg, +halfDeg] so the fleet loops seamlessly with zero gap
        let rel = ((i * stepDeg + latestAngle) % fullDeg + fullDeg) % fullDeg;
        if (rel > halfDeg) rel -= fullDeg;
        const rad = ((rel - 90) * Math.PI) / 180;
        const x = Math.cos(rad) * radius;
        const y = Math.sin(rad) * radius;
        const stepsAway = Math.abs(rel) / stepDeg;
        const scale = Math.max(0.82, 1.09 - stepsAway * 0.085);
        const opacity = stepsAway > 3.8 ? 0 : stepsAway > 2.8 ? Math.max(0, 3.8 - stepsAway) : 1;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rel.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(Math.max(1, Math.round(20 - stepsAway * 3)));
        el.style.pointerEvents = opacity > 0.15 ? "auto" : "none";
      }
    },
    [count, radius, stepDeg],
  );

  // Update cards & velocity-based motion blur directly on DOM nodes
  useMotionValueEvent(angle, "change", (latest) => {
    layoutCards(latest);
    if (count > 0) {
      const snapped = mod(Math.round(-latest / stepDeg), count);
      setActiveIndex((prev) => (prev === snapped ? prev : snapped));
    }
  });

  useMotionValueEvent(velocity, "change", (v) => {
    if (!blurWrapRef.current) return;
    if (reduced) {
      blurWrapRef.current.style.setProperty("--bsa-blur", "0px");
      return;
    }
    const speed = Math.abs(v);
    // 0 -> 0px | slow (40) -> ~1.4px | medium (150) -> ~4.2px | fast (360+) -> 9.5px max
    const px = speed < 14 ? 0 : Math.min(9.5, Math.pow(speed / 110, 1.15) * 3.1);
    blurWrapRef.current.style.setProperty("--bsa-blur", `${px.toFixed(2)}px`);
  });

  const stopAnim = useCallback(() => {
    animRef.current?.stop();
    animRef.current = null;
    snappingRef.current = false;
  }, []);

  const spinToStep = useCallback(
    (targetStep: number) => {
      stopAnim();
      const targetAngle = -targetStep * stepDeg;
      if (reduced) {
        angle.set(targetAngle);
        return;
      }
      snappingRef.current = true;
      pauseUntilRef.current = performance.now() + 900;
      animRef.current = animate(angle, targetAngle, {
        type: "spring",
        stiffness: 118,
        damping: 22,
        mass: 0.92,
        onComplete: () => {
          snappingRef.current = false;
          if (blurWrapRef.current) blurWrapRef.current.style.setProperty("--bsa-blur", "0px");
        },
      });
    },
    [angle, reduced, stepDeg, stopAnim],
  );

  const stepBy = useCallback(
    (delta: number) => {
      if (!count) return;
      const currentStep = Math.round(-angle.get() / stepDeg);
      spinToStep(currentStep + delta);
    },
    [angle, count, spinToStep, stepDeg],
  );

  const selectCard = useCallback(
    (index: number) => {
      if (!count) return;
      const currentStep = Math.round(-angle.get() / stepDeg);
      const currentIdx = mod(currentStep, count);
      let diff = index - currentIdx;
      if (diff > count / 2) diff -= count;
      if (diff < -count / 2) diff += count;
      if (diff !== 0) spinToStep(currentStep + diff);
    },
    [angle, count, spinToStep, stepDeg],
  );

  // Sync card layout when responsive geometry or fleet count changes
  useEffect(() => {
    stopAnim();
    const target = -activeIndex * stepDeg;
    angle.set(target);
    layoutCards(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepDeg, radius, count, layoutCards]);

  // Keep hoverRef synced without restarting the continuous rAF loop
  useEffect(() => {
    hoverRef.current = pausedByHover;
  }, [pausedByHover]);

  // Continuous smooth auto-spin: glides steadily when idle, slows down smoothly when cursor hovers/moves over it
  useEffect(() => {
    if (!autoSpin || reduced || count < 2 || pausedByFocus || isDragging || !inView) {
      speedRef.current = 0;
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!snappingRef.current && now >= pauseUntilRef.current) {
        const targetSpeed = hoverRef.current ? -1.6 : -6.8;
        // Smooth deceleration/acceleration lerp when cursor enters/leaves
        speedRef.current += (targetSpeed - speedRef.current) * Math.min(1, dt * 6);
        angle.set(angle.get() + speedRef.current * dt);
      } else {
        speedRef.current = 0;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoSpin, reduced, count, pausedByFocus, isDragging, inView, angle]);

  // Clean up running animation & timers on unmount
  useEffect(() => () => {
    stopAnim();
    window.clearTimeout(wheelTimerRef.current);
  }, [stopAnim]);

  // Pointer drag / touch swipe handlers (preserves vertical page scroll)
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    stopAnim();
    dragRef.current = {
      active: true,
      axisLocked: null,
      startX: e.clientX,
      startY: e.clientY,
      startAngle: angle.get(),
      moved: false,
      pointerId: e.pointerId,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.axisLocked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      d.axisLocked = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      if (d.axisLocked === "x") {
        setIsDragging(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } else {
        d.active = false;
        return;
      }
    }
    if (Math.abs(dx) > 4) d.moved = true;
    const degPerPx = stepDeg / Math.max(150, cardW * 0.92);
    angle.set(d.startAngle + dx * degPerPx);
  };

  const finishDrag = (e?: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    const wasDragging = d.axisLocked === "x";
    d.axisLocked = null;
    if (e && wasDragging) {
      try { e.currentTarget.releasePointerCapture?.(d.pointerId); } catch { /* ignore */ }
    }
    setIsDragging(false);
    if (!wasDragging) return;
    // Momentum projection + magnetic snap to nearest bike
    const projectedAngle = angle.get() + velocity.get() * 0.24;
    const targetStep = Math.round(-projectedAngle / stepDeg);
    spinToStep(targetStep);
  };

  // Wheel support (horizontal trackpad swipe or Shift+wheel so vertical scrolling is never hijacked)
  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!delta) return;
    e.preventDefault();
    stopAnim();
    angle.set(angle.get() - delta * 0.08);
    window.clearTimeout(wheelTimerRef.current);
    wheelTimerRef.current = window.setTimeout(() => {
      spinToStep(Math.round(-angle.get() / stepDeg));
    }, 140);
  };

  // Keyboard Left/Right navigation
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepBy(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepBy(1);
    }
  };

  const active = count ? items[mod(activeIndex, count)] : null;
  const rentTo = active
    ? session?.role === "customer"
      ? `/customer/book/${encodeURIComponent(active.id)}`
      : `/bikes/${encodeURIComponent(active.id)}`
    : "/bikes";

  return (
    <section
      ref={sectionRef}
      className="bsa-section"
      aria-label="Explore our electric fleet"
      onMouseEnter={() => setPausedByHover(true)}
      onMouseLeave={() => setPausedByHover(false)}
      onFocus={() => setPausedByFocus(true)}
      onBlur={() => setPausedByFocus(false)}
    >
      <div className="bsa-inner">
        {loading && !count ? (
          <div className="bsa-state" role="status">
            <BikeIcon size={28} style={{ color: "#facc15", marginBottom: 8 }} />
            <p>Loading electric fleet…</p>
          </div>
        ) : !active ? (
          <div className="bsa-state" role="status">
            <BikeIcon size={28} style={{ color: "#a1a1aa", marginBottom: 8 }} />
            <p>{error || "No electric bikes available to display right now."}</p>
            <Link to="/bikes" className="bsa-btn-primary" style={{ marginTop: 12 }}>
              Browse All Bikes <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          <>
            {/* Active Bike Information Panel */}
            <div className="bsa-info-shell" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active.id}
                  className="bsa-info-panel"
                  initial={reduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.2, 0.75, 0.25, 1] }}
                >
                  <div className="bsa-meta-top">
                    <span className="bsa-counter">
                      {String(activeIndex + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
                    </span>
                    <span className={`bsa-status ${active.available ? "is-available" : ""}`}>
                      <i aria-hidden="true" />
                      {active.status}
                    </span>
                    {usingFallback && (
                      <span className="bsa-status is-preview">Catalogue preview</span>
                    )}
                  </div>

                  <h3 className="bsa-bike-name">{active.name}</h3>

                  <div className="bsa-cta-row">
                    <Link to={`/bikes/${encodeURIComponent(active.id)}`} className="bsa-btn-outline">
                      View Bike Details
                    </Link>
                    <Link to={rentTo} className="bsa-btn-primary">
                      Rent Now <ArrowRight size={14} />
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Fixed Electric-Yellow Center Indicator Needle */}
            <div className="bsa-needle-wrap" aria-hidden="true">
              <span className="bsa-needle-tri" />
              <span className="bsa-needle-line" />
            </div>

            {/* Rotary Bike Arc Stage */}
            <div
              ref={stageRef}
              className="bsa-stage"
              style={{ height: stageH }}
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label={`Electric bike arc showcase, showing ${active.name}`}
              onKeyDown={onKeyDown}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              onWheel={onWheel}
            >
              <div ref={blurWrapRef} className="bsa-wheel-blur">
                <div className="bsa-wheel" style={{ top: pivotTop }}>
                  {/* Seamless Circular Bike Cards Positioned by live MotionValue */}
                  {items.map((bike, i) => {
                    const isActive = i === activeIndex;
                    return (
                      <button
                        key={bike.id}
                        ref={(el) => { cardRefs.current[i] = el; }}
                        type="button"
                        className={`bsa-card-btn ${isActive ? "is-active" : ""}`}
                        style={{
                          width: cardW,
                          height: cardH,
                          marginLeft: -cardW / 2,
                          marginTop: -cardH / 2,
                        }}
                        aria-label={`Select ${bike.name}${bike.daily != null ? `, ${money(bike.daily)} per day` : ""}`}
                        aria-current={isActive ? "true" : undefined}
                        onClick={() => {
                          if (!dragRef.current.moved) selectCard(i);
                        }}
                      >
                        <div className="bsa-card">
                          <div className="bsa-card-media">
                            <img
                              src={bike.image}
                              alt={`${bike.name} electric scooter`}
                              loading="lazy"
                              decoding="async"
                              draggable={false}
                            />
                            <span className={`bsa-card-badge ${bike.available ? "is-available" : ""}`}>
                              {bike.available ? "Available" : bike.status}
                            </span>
                          </div>
                          <div className="bsa-card-foot">
                            <strong>{bike.name}</strong>
                            <span>{bike.daily != null ? `${money(bike.daily)}/d` : "—"}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="bsa-horizon-glow" aria-hidden="true" />
            </div>

            {/* Compact Navigation Bar */}
            <nav className="bsa-controls" aria-label="Bike arc navigation">
              <button
                type="button"
                className="bsa-icon-btn"
                aria-label="Previous bike"
                onClick={() => stepBy(-1)}
              >
                <ChevronLeft size={18} />
              </button>

              <div className="bsa-dots" role="tablist" aria-label="Select bike">
                {items.map((bike, i) => (
                  <button
                    key={bike.id}
                    type="button"
                    role="tab"
                    aria-selected={i === activeIndex}
                    aria-label={`Show ${bike.name}`}
                    className={`bsa-dot ${i === activeIndex ? "is-active" : ""}`}
                    onClick={() => selectCard(i)}
                  />
                ))}
              </div>

              <button
                type="button"
                className="bsa-icon-btn"
                aria-label={autoSpin ? "Pause auto-spin" : "Play auto-spin"}
                aria-pressed={!autoSpin}
                onClick={() => setAutoSpin((v) => !v)}
                disabled={!!reduced}
                title={reduced ? "Disabled for reduced motion" : autoSpin ? "Pause auto-spin" : "Play auto-spin"}
              >
                {autoSpin ? <Pause size={15} /> : <Play size={15} />}
              </button>

              <button
                type="button"
                className="bsa-icon-btn"
                aria-label="Next bike"
                onClick={() => stepBy(1)}
              >
                <ChevronRight size={18} />
              </button>

              <Link to="/bikes" className="bsa-btn-outline" style={{ marginLeft: 6 }}>
                Browse All Bikes <ArrowRight size={14} />
              </Link>
            </nav>

            <p className="bsa-hint">
              <span className="bsa-hint-desktop">Drag to explore our electric fleet</span>
              <span className="bsa-hint-mobile">Swipe to explore</span>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
