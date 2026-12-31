import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  Info,
  MapPin,
  X,
  Zap,
} from "lucide-react";
import type { DeliveryOffer, DeliveryPlatform } from "./types";
import { PlatformLogo } from "./PlatformLogo";
import { formatShortDateKey, formatTime12h } from "./timeUtils";

const EASE = [0.22, 1, 0.36, 1] as const;

export function PlatformModal({
  platform,
  offers,
  onClose,
}: {
  platform: DeliveryPlatform | null;
  offers: DeliveryOffer[];
  onClose: () => void;
}) {
  const prefersReduced = useReducedMotion() ?? false;
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!platform) return;
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    panel?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (prevFocus instanceof HTMLElement && prevFocus.isConnected) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [platform]);

  const platformOffers = platform
    ? offers.filter((o) => o.platformId === platform.id)
    : [];

  return createPortal(
    <AnimatePresence>
      {platform && (
        <div
          className="dp-modal-portal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dp-modal-title"
        >
          <motion.div
            className="dp-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.18, ease: EASE }}
            onMouseDown={onClose}
          />

          <motion.div
            ref={panelRef}
            tabIndex={-1}
            className="dp-modal-panel"
            initial={
              prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }
            }
            animate={
              prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.98, y: 6 }
            }
            transition={{ duration: prefersReduced ? 0.1 : 0.2, ease: EASE }}
          >
            {platform.coverImage && (
              <div className="dp-modal-cover">
                <img
                  src={platform.coverImage}
                  alt={`${platform.name} delivery category`}
                />
                <div className="dp-modal-cover-scrim" aria-hidden="true" />
                <button
                  type="button"
                  className="dp-modal-close"
                  onClick={onClose}
                  aria-label="Close platform details"
                >
                  <X size={16} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="dp-modal-body">
              <div className="dp-modal-head" style={{ justifyContent: "space-between" }}>
                <div className="dp-modal-head">
                  <PlatformLogo platform={platform} size="lg" />
                  <div>
                    <h3 id="dp-modal-title">{platform.name}</h3>
                    <div className="dp-modal-head-meta">
                      <span>{platform.category}</span>
                      <span>·</span>
                      <span className={`dp-tag dp-tag-${platform.registrationMode}`}>
                        {platform.registrationLabel}
                      </span>
                    </div>
                  </div>
                </div>
                {!platform.coverImage && (
                  <button
                    type="button"
                    className="dp-icon-btn"
                    onClick={onClose}
                    aria-label="Close platform details"
                  >
                    <X size={16} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                )}
              </div>

              <p className="dp-modal-desc">{platform.description}</p>

              {platform.partnerNote && (
                <div
                  className={`dp-modal-alert ${
                    platform.registrationMode === "acquired" ? "is-warning" : ""
                  }`}
                >
                  {platform.registrationMode === "acquired" ? (
                    <AlertTriangle
                      size={16}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      style={{ flexShrink: 0, marginTop: 1 }}
                    />
                  ) : (
                    <Info
                      size={16}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      style={{ flexShrink: 0, marginTop: 1 }}
                    />
                  )}
                  <span>{platform.partnerNote}</span>
                </div>
              )}

              <div className="dp-modal-box">
                <h4>Verified offers &amp; incentives</h4>
                {platformOffers.length > 0 ? (
                  <ul className="dp-modal-offer-list">
                    {platformOffers.map((o) => (
                      <li key={o.offerId}>
                        <div>
                          <strong style={{ fontWeight: 500, color: "var(--dp-text-1)" }}>
                            {o.offerTitle}
                          </strong>
                          <p style={{ marginTop: 2 }}>{o.offerDescription}</p>
                          <small className="dp-tabular" style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 4, color: "var(--dp-text-3)" }}>
                            <CalendarClock size={12} strokeWidth={1.5} aria-hidden="true" />
                            {formatShortDateKey(o.startDate)} –{" "}
                            {formatShortDateKey(o.endDate)} ·{" "}
                            {formatTime12h(o.startTime)} –{" "}
                            {formatTime12h(o.endTime)} IST
                          </small>
                        </div>
                        <strong className="dp-tabular" style={{ whiteSpace: "nowrap", color: "var(--dp-text-1)" }}>
                          {o.incentiveLabel}
                        </strong>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    Check your official rider app for personalized offers. Per-order
                    payouts, surge multipliers, and milestone bonuses vary by zone
                    and shift.
                  </p>
                )}
              </div>

              <div className="dp-modal-grid">
                <div className="dp-modal-box">
                  <h4>
                    <Clock3 size={14} strokeWidth={1.5} aria-hidden="true" />
                    Typical peak windows
                  </h4>
                  <ul>
                    {platform.peakWindows.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>

                <div className="dp-modal-box">
                  <h4>
                    <Zap size={14} strokeWidth={1.5} aria-hidden="true" />
                    EV delivery note
                  </h4>
                  <p>{platform.evEligibleNote}</p>
                </div>
              </div>

              <div>
                <h4
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 500,
                    color: "var(--dp-text-3)",
                    marginBottom: 8,
                  }}
                >
                  <MapPin size={14} strokeWidth={1.5} aria-hidden="true" />
                  Supported Hyderabad areas
                </h4>
                <div className="dp-area-platforms">
                  {platform.areas.map((a) => (
                    <span key={a}>{a}</span>
                  ))}
                </div>
              </div>

              <div className="dp-modal-footer">
                <span className="dp-verify-tag dp-tabular">
                  <CheckCircle2 size={14} strokeWidth={1.5} aria-hidden="true" />
                  Info checked: {platform.lastVerified} · Independent listing
                </span>

                <div className="dp-modal-cta-group">
                  {platform.playStoreUrl && (
                    <a
                      href={platform.playStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dp-btn dp-btn-secondary dp-btn-sm"
                    >
                      <Download size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span>Download app</span>
                    </a>
                  )}
                  <a
                    href={platform.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dp-btn dp-btn-primary dp-btn-sm"
                  >
                    <span>{platform.officialLinkLabel}</span>
                    <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
