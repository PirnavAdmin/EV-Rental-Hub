import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  Info,
  MapPin,
  Zap,
} from "lucide-react";
import { Modal } from "../../../components/ui";
import type { DeliveryOffer, DeliveryPlatform } from "./types";
import { PlatformLogo } from "./PlatformLogo";
import { formatShortDateKey, formatTime12h } from "./timeUtils";

export function PlatformModal({
  platform,
  offers,
  onClose,
}: {
  platform: DeliveryPlatform | null;
  offers: DeliveryOffer[];
  onClose: () => void;
}) {
  if (!platform) return null;

  const platformOffers = offers.filter((o) => o.platformId === platform.id);

  return (
    <Modal
      open={!!platform}
      onClose={onClose}
      size="lg"
      title={platform.name}
      subtitle={`${platform.category} · ${platform.registrationLabel}`}
    >
      <div className="dp-modal-body">
        {platform.coverImage && (
          <div className="dp-modal-cover">
            <img src={platform.coverImage} alt={`${platform.name} delivery category`} loading="lazy" />
            <div className="dp-modal-cover-scrim" aria-hidden="true" />
          </div>
        )}
        <div className="dp-modal-hero">
          <PlatformLogo platform={platform} size="lg" />
          <div>
            <div className="dp-modal-badges">
              <span
                className={`dp-reg-badge dp-reg-badge--${platform.registrationMode}`}
              >
                {platform.registrationLabel}
              </span>
              <span className="dp-cat-pill">{platform.availabilityNote}</span>
            </div>
            <p>{platform.description}</p>
          </div>
        </div>

        {platform.partnerNote && (
          <div
            className={`dp-modal-alert ${
              platform.registrationMode === "acquired" ? "is-warning" : ""
            }`}
          >
            {platform.registrationMode === "acquired" ? (
              <AlertTriangle size={16} aria-hidden="true" />
            ) : (
              <Info size={16} aria-hidden="true" />
            )}
            <span>{platform.partnerNote}</span>
          </div>
        )}

        <section className="dp-modal-section">
          <h4>Verified Offers & Incentives</h4>
          {platformOffers.length > 0 ? (
            <ul className="dp-modal-offer-list">
              {platformOffers.map((o) => (
                <li key={o.offerId}>
                  <div>
                    <strong>{o.offerTitle}</strong>
                    <p>{o.offerDescription}</p>
                    <small>
                      <CalendarClock size={12} aria-hidden="true" />{" "}
                      {formatShortDateKey(o.startDate)} –{" "}
                      {formatShortDateKey(o.endDate)} ·{" "}
                      {formatTime12h(o.startTime)} – {formatTime12h(o.endTime)}{" "}
                      IST
                    </small>
                  </div>
                  <span className="dp-modal-amount">{o.incentiveLabel}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="dp-modal-empty">
              <Info size={15} aria-hidden="true" />
              <div>
                <strong>
                  Check your official rider app for personalized offers.
                </strong>
                <p>
                  Per-order payouts, surge multipliers, and milestone bonuses are
                  personalized inside authenticated rider apps and vary by zone
                  and shift.
                </p>
              </div>
            </div>
          )}
        </section>

        <div className="dp-modal-grid">
          <div className="dp-modal-info-card">
            <h4>
              <Clock3 size={14} aria-hidden="true" /> Typical Peak Windows
            </h4>
            <ul>
              {platform.peakWindows.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>

          <div className="dp-modal-info-card">
            <h4>
              <Zap size={14} aria-hidden="true" /> EV Delivery Note
            </h4>
            <p>{platform.evEligibleNote}</p>
          </div>
        </div>

        <section className="dp-modal-section">
          <h4>
            <MapPin size={14} aria-hidden="true" /> Supported Hyderabad Areas
          </h4>
          <div className="dp-area-platforms">
            {platform.areas.map((a) => (
              <span key={a}>{a}</span>
            ))}
          </div>
        </section>

        <div className="dp-modal-footer">
          <span className="dp-verify-tag">
            <CheckCircle2 size={13} aria-hidden="true" /> Info checked:{" "}
            {platform.lastVerified} · Independent listing (not an official
            partnership)
          </span>
          <div className="dp-modal-cta-group">
            {platform.playStoreUrl && (
              <a
                href={platform.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost"
              >
                <Download size={14} aria-hidden="true" /> Download App
              </a>
            )}
            <a
              href={platform.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              {platform.officialLinkLabel}{" "}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
}
