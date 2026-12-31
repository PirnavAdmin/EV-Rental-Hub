import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  ExternalLink,
  MapPin,
  Pause,
  Play,
} from "lucide-react";
import type { BannerSlide, DeliveryOffer, DeliveryPlatform } from "./types";
import { PlatformLogo } from "./PlatformLogo";
import { formatShortDateKey, formatTime12h } from "./timeUtils";

/**
 * Animata Card Stack mechanics (https://animata.design/docs/card/card-stack)
 * Adapted with approved scale ramp (1 / 0.94 / 0.88) and neutral graphite framing.
 */
const PROMOTE_SPRING: Transition = {
  type: "spring",
  visualDuration: 0.22,
  bounce: 0,
};

const THROW_SPRING: Transition = {
  type: "spring",
  visualDuration: 0.24,
  bounce: 0.06,
};

const STEP_COOLDOWN_MS = 260;

const STACK_LAYERS = [
  { y: 0, scale: 1, rotate: 0, opacity: 1, zIndex: 20 },
  { y: -14, scale: 0.94, rotate: -0.6, opacity: 0.88, zIndex: 10 },
  { y: -26, scale: 0.88, rotate: 0.6, opacity: 0.72, zIndex: 5 },
] as const;

export function OfferBannerCarousel({
  slides,
  platforms,
  offers,
  onViewPlatform,
}: {
  slides: BannerSlide[];
  platforms: DeliveryPlatform[];
  offers: DeliveryOffer[];
  onViewPlatform: (platformId: string) => void;
}) {
  const prefersReduced = useReducedMotion() ?? false;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(prefersReduced);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [inView, setInView] = useState(true);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [dragOffset, setDragOffset] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);
  const lastStepRef = useRef(0);

  const total = slides.length;

  useEffect(() => {
    if (prefersReduced) setPaused(true);
  }, [prefersReduced]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const stepTo = useCallback(
    (nextIndex: number, dir: 1 | -1, force = false) => {
      if (!total) return;
      const now = Date.now();
      if (!force && now - lastStepRef.current < STEP_COOLDOWN_MS) return;
      lastStepRef.current = now;
      setDirection(dir);
      setIndex(((nextIndex % total) + total) % total);
    },
    [total],
  );

  const move = useCallback(
    (by: number) => stepTo(index + by, by >= 0 ? 1 : -1),
    [index, stepTo],
  );

  useEffect(() => {
    if (paused || hover || focus || !inView || total <= 1) return;
    const id = window.setTimeout(() => move(1), 5000);
    return () => window.clearTimeout(id);
  }, [paused, hover, focus, inView, index, total, move]);

  if (!total) return null;

  const visibleDepth = Math.min(3, total);
  const visibleStack = Array.from({ length: visibleDepth }, (_, stackIndex) => {
    const slideIndex = (index + stackIndex) % total;
    return {
      slide: slides[slideIndex],
      slideIndex,
      stackIndex,
    };
  }).reverse();

  const currentSlide = slides[index];

  return (
    <section
      ref={rootRef}
      className="dp-card"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured delivery windows and highlights"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocus(false);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          move(-1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          move(1);
        }
      }}
    >
      <div className="dp-stack-head">
        <div>
          <h2>Delivery windows &amp; highlights</h2>
          <p>Layered card stack across food, grocery, parcel, and weekend shifts</p>
        </div>

        <div className="dp-stack-controls">
          <span className="dp-stack-count">
            {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
          <button
            type="button"
            className="dp-icon-btn"
            aria-label="Previous highlight"
            onClick={() => move(-1)}
          >
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dp-icon-btn"
            aria-label="Next highlight"
            onClick={() => move(1)}
          >
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dp-icon-btn"
            aria-label={paused ? "Play carousel" : "Pause carousel"}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? (
              <Play size={15} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Pause size={15} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div
        className="dp-stack-stage"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
          setDragOffset(0);
        }}
        onTouchMove={(e) => {
          if (touchStartX.current == null || prefersReduced) return;
          const dx = (e.touches[0]?.clientX ?? 0) - touchStartX.current;
          setDragOffset(Math.max(-140, Math.min(140, dx)));
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current == null) return;
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
          touchStartX.current = null;
          setDragOffset(0);
          if (Math.abs(dx) >= 48) {
            move(dx < 0 ? 1 : -1);
          }
        }}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {visibleStack.map(({ slide, stackIndex }) => {
            const isTop = stackIndex === 0;
            const layer = STACK_LAYERS[stackIndex] ?? STACK_LAYERS[2];
            const platform = platforms.find((p) => p.id === slide.platformId);
            const linkedOffer = slide.offerId
              ? offers.find((o) => o.offerId === slide.offerId)
              : undefined;

            const topDragX = isTop && !prefersReduced ? dragOffset : 0;
            const topDragRotate = isTop && !prefersReduced ? dragOffset * 0.025 : 0;

            return (
              <motion.div
                key={slide.id}
                className="dp-stack-card"
                aria-hidden={!isTop}
                style={{
                  zIndex: layer.zIndex,
                  pointerEvents: isTop ? "auto" : "none",
                }}
                initial={
                  prefersReduced
                    ? { opacity: 0 }
                    : {
                        y: layer.y - 10,
                        scale: Math.max(0.84, layer.scale - 0.04),
                        rotate: layer.rotate,
                        opacity: 0,
                      }
                }
                animate={
                  prefersReduced
                    ? { opacity: isTop ? 1 : layer.opacity, y: layer.y, scale: layer.scale }
                    : {
                        x: topDragX,
                        y: layer.y,
                        scale: layer.scale,
                        rotate: layer.rotate + topDragRotate,
                        opacity: layer.opacity,
                      }
                }
                exit={
                  prefersReduced
                    ? { opacity: 0, transition: { duration: 0.12 } }
                    : isTop
                      ? {
                          x: direction * 28,
                          y: 120,
                          rotate: direction * 3,
                          scale: 0.92,
                          opacity: 0,
                          zIndex: 30,
                          transition: THROW_SPRING,
                        }
                      : { opacity: 0, transition: { duration: 0.16 } }
                }
                transition={prefersReduced ? { duration: 0.12 } : dragOffset ? { duration: 0 } : PROMOTE_SPRING}
              >
                <img
                  src={slide.image}
                  alt={`${slide.headline} in Hyderabad`}
                  className="dp-stack-img"
                  loading={isTop ? "eager" : "lazy"}
                />
                <div className="dp-stack-scrim" aria-hidden="true" />

                <div
                  className="dp-stack-content"
                  aria-live={isTop && paused ? "polite" : "off"}
                >
                  <div>
                    <div className="dp-stack-brand">
                      {platform && <PlatformLogo platform={platform} size="sm" />}
                      <span className="dp-stack-eyebrow">{slide.eyebrow}</span>
                    </div>

                    <h3>{slide.headline}</h3>

                    {linkedOffer ? (
                      <strong className="dp-stack-offer-badge">
                        {linkedOffer.incentiveLabel}
                      </strong>
                    ) : (
                      <p className="dp-stack-sub">
                        Check your official rider app for personalized offers
                      </p>
                    )}

                    <div className="dp-stack-meta">
                      <span>
                        <Clock3 size={15} strokeWidth={1.5} aria-hidden="true" />
                        {linkedOffer
                          ? `${formatShortDateKey(linkedOffer.startDate)} · ${formatTime12h(linkedOffer.startTime)} – ${formatTime12h(linkedOffer.endTime)} IST`
                          : slide.timingLabel}
                      </span>
                      <span>
                        <MapPin size={15} strokeWidth={1.5} aria-hidden="true" />
                        {linkedOffer
                          ? linkedOffer.applicableAreas.slice(0, 2).join(", ")
                          : slide.locationLabel}
                      </span>
                    </div>
                  </div>

                  <div className="dp-stack-actions">
                    <motion.button
                      type="button"
                      className="dp-btn dp-btn-primary dp-btn-sm"
                      tabIndex={isTop ? 0 : -1}
                      whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                      onClick={() => onViewPlatform(slide.platformId)}
                    >
                      <span>View offer details</span>
                      <ArrowRight
                        size={15}
                        strokeWidth={1.5}
                        className="dp-arrow"
                        aria-hidden="true"
                      />
                    </motion.button>
                    {platform && (
                      <a
                        href={platform.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={isTop ? 0 : -1}
                        className="dp-btn dp-btn-on-dark dp-btn-sm"
                      >
                        <span>Official app</span>
                        <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <div className="dp-stack-footer">
        <div className="dp-stack-dots" role="tablist" aria-label="Select highlight slide">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show ${s.headline}`}
              className={`dp-stack-dot ${i === index ? "is-active" : ""}`}
              onClick={() => stepTo(i, i >= index ? 1 : -1, true)}
            />
          ))}
        </div>
        <span className="dp-stack-count" style={{ marginRight: 0 }}>
          {currentSlide.platformName}
        </span>
      </div>
    </section>
  );
}
