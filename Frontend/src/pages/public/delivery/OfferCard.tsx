import { useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  ExternalLink,
  MapPin,
  ShieldAlert,
  Timer,
} from "lucide-react";
import type { DeliveryOffer, DeliveryPlatform } from "./types";
import {
  computeOfferStatus,
  formatCountdown,
  formatShortDateKey,
  formatTime12h,
  getOfferCountdownTargetMs,
} from "./timeUtils";
import { PlatformLogo } from "./PlatformLogo";

const payoutLabels = {
  "per-order": "Per-order payout",
  "completion-bonus": "Completion bonus",
  "delivery-block": "Delivery block",
  "hourly-estimate": "Hourly estimate",
} as const;

export function OfferCountdown({
  targetMs,
  prefix,
}: {
  targetMs: number;
  prefix: string;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = targetMs - now;
  if (remaining <= 0) return null;

  return (
    <span className="dp-countdown" aria-live="off">
      <Timer size={12} aria-hidden="true" />
      <span>
        {prefix} {formatCountdown(remaining)}
      </span>
    </span>
  );
}

export function OfferCard({
  offer,
  platform,
  onSelectPlatform,
  nowMs,
}: {
  offer: DeliveryOffer;
  platform?: DeliveryPlatform;
  onSelectPlatform: (platformId: string) => void;
  nowMs: number;
}) {
  const status = computeOfferStatus(offer, nowMs);
  const targetMs = getOfferCountdownTargetMs(offer, nowMs);
  const countdownPrefix =
    status === "Live Now" || status === "Ending Soon" ? "Ends in" : "Starts in";

  const statusTone =
    status === "Live Now"
      ? "live"
      : status === "Starting Soon"
        ? "soon"
        : status === "Ending Soon"
          ? "ending"
          : status === "Expired"
            ? "expired"
            : status === "Verification Pending"
              ? "pending"
              : "upcoming";

  return (
    <article
      className="dp-offer-card"
      style={
        platform
          ? ({ "--platform-accent": platform.accent } as React.CSSProperties)
          : undefined
      }
    >
      <div className="dp-offer-top">
        <div className="dp-offer-brand">
          {platform && <PlatformLogo platform={platform} size="sm" />}
          <div>
            <strong>{offer.platformName}</strong>
            <span>{offer.category}</span>
          </div>
        </div>
        <span className={`dp-status dp-status--${statusTone}`}>
          <i aria-hidden="true" />
          {status}
        </span>
      </div>

      <h3 className="dp-offer-title">{offer.offerTitle}</h3>
      <p className="dp-offer-desc">{offer.offerDescription}</p>

      <div className="dp-offer-payout">
        <div>
          <small>{payoutLabels[offer.payoutType]}</small>
          <strong>{offer.incentiveLabel}</strong>
        </div>
        <div className="dp-offer-breakdown">
          {offer.basePayout != null && <span>Base: ₹{offer.basePayout}</span>}
          {offer.additionalIncentiveAmount != null && (
            <span>Bonus: +₹{offer.additionalIncentiveAmount}</span>
          )}
          {offer.minimumOrders != null && (
            <span>Min orders: {offer.minimumOrders}</span>
          )}
        </div>
      </div>

      <div className="dp-offer-meta">
        <span>
          <CalendarClock size={13} aria-hidden="true" />
          {formatShortDateKey(offer.startDate)}
          {offer.endDate !== offer.startDate
            ? ` – ${formatShortDateKey(offer.endDate)}`
            : ""}
        </span>
        <span>
          <Clock3 size={13} aria-hidden="true" />
          {formatTime12h(offer.startTime)} – {formatTime12h(offer.endTime)} IST
        </span>
        <span>
          <MapPin size={13} aria-hidden="true" />
          {offer.applicableAreas.slice(0, 2).join(", ")}
          {offer.applicableAreas.length > 2
            ? ` +${offer.applicableAreas.length - 2}`
            : ""}
        </span>
      </div>

      {targetMs && (
        <div className="dp-offer-timer-row">
          <OfferCountdown targetMs={targetMs} prefix={countdownPrefix} />
        </div>
      )}

      <div className="dp-offer-foot">
        <span className="dp-verify-tag">
          {offer.verificationStatus === "verified" ? (
            <>
              <CheckCircle2 size={12} aria-hidden="true" /> Verified{" "}
              {offer.lastVerifiedDate}
            </>
          ) : (
            <>
              <ShieldAlert size={12} aria-hidden="true" /> Pending verification
            </>
          )}
        </span>
        <div className="dp-offer-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onSelectPlatform(offer.platformId)}
          >
            View Offer Details
          </button>
          <a
            href={offer.officialSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="dp-icon-link"
            aria-label={`Open official source for ${offer.platformName}`}
            title="Official source"
          >
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}
