import { useEffect, useRef, useState } from "react";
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
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const slide = slides[index];
  const platform = platforms.find((p) => p.id === slide.platformId);
  const linkedOffer = slide.offerId
    ? offers.find((o) => o.offerId === slide.offerId)
    : undefined;

  const move = (by: number) =>
    setIndex((i) => (i + by + slides.length) % slides.length);

  useEffect(() => {
    if (paused || hover || focus) return;
    const id = window.setTimeout(() => move(1), 5000);
    return () => window.clearTimeout(id);
  }, [paused, hover, focus, index, slides.length]);

  return (
    <div
      className="dp-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured delivery opportunity banners"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current == null) return;
        const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(dx) > 48) move(dx < 0 ? 1 : -1);
      }}
    >
      <div className="dp-carousel-viewport">
        <img
          key={slide.image + slide.id}
          src={slide.image}
          alt={`${slide.headline} electric scooter delivery in Hyderabad`}
          className="dp-carousel-img"
          loading="lazy"
        />
        <div
          className="dp-carousel-scrim"
          style={{
            background: `linear-gradient(100deg, rgba(11,12,16,0.92) 0%, rgba(11,12,16,0.74) 48%, rgba(11,12,16,0.22) 100%)`,
          }}
        />
        <div
          className="dp-carousel-accent-bar"
          style={{ background: slide.accent }}
          aria-hidden="true"
        />

        <div className="dp-carousel-content" aria-live={paused ? "polite" : "off"}>
          <div className="dp-carousel-brand-row">
            {platform && <PlatformLogo platform={platform} size="sm" />}
            <span className="dp-carousel-eyebrow">{slide.eyebrow}</span>
          </div>

          <h3>{slide.headline}</h3>

          <div className="dp-carousel-offer-line">
            {linkedOffer ? (
              <strong>{linkedOffer.incentiveLabel}</strong>
            ) : (
              <span className="dp-carousel-inapp">
                Check your official rider app for personalized offers
              </span>
            )}
          </div>

          <div className="dp-carousel-meta">
            <span>
              <Clock3 size={13} aria-hidden="true" />
              {linkedOffer
                ? `${formatShortDateKey(linkedOffer.startDate)} · ${formatTime12h(linkedOffer.startTime)} – ${formatTime12h(linkedOffer.endTime)} IST`
                : slide.timingLabel}
            </span>
            <span>
              <MapPin size={13} aria-hidden="true" />
              {linkedOffer
                ? linkedOffer.applicableAreas.slice(0, 2).join(", ")
                : slide.locationLabel}
            </span>
          </div>

          <div className="dp-carousel-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onViewPlatform(slide.platformId)}
            >
              View Offer Details <ArrowRight size={14} aria-hidden="true" />
            </button>
            {platform && (
              <a
                href={platform.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm dp-hero-ghost"
              >
                Official App <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="dp-carousel-bar">
        <span className="dp-carousel-count">
          {String(index + 1).padStart(2, "0")} /{" "}
          {String(slides.length).padStart(2, "0")} · {slide.platformName}
        </span>

        <div className="dp-carousel-dots" role="tablist" aria-label="Select banner">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show ${s.headline}`}
              className={`dp-carousel-dot ${i === index ? "is-active" : ""}`}
              style={
                i === index
                  ? ({ background: s.accent } as React.CSSProperties)
                  : undefined
              }
              onClick={() => setIndex(i)}
            />
          ))}
        </div>

        <div className="dp-carousel-btns">
          <button
            type="button"
            className="dp-carousel-nav"
            aria-label="Previous banner"
            onClick={() => move(-1)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dp-carousel-nav"
            aria-label="Next banner"
            onClick={() => move(1)}
          >
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="dp-carousel-nav"
            aria-label={paused ? "Play carousel" : "Pause carousel"}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? (
              <Play size={14} aria-hidden="true" />
            ) : (
              <Pause size={14} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
