import { useMemo, useState } from "react";
import { AlertTriangle, BatteryCharging, CheckCircle2, Info, Route } from "lucide-react";

export function getBatteryStatus(pct: number): {
  label: string;
  tone: "good" | "moderate" | "plan" | "low" | "critical";
  guidance: string;
} {
  if (pct >= 70) {
    return {
      label: "Good",
      tone: "good",
      guidance: "Battery charge looks comfortable for regular city rides.",
    };
  }
  if (pct >= 40) {
    return {
      label: "Moderate",
      tone: "moderate",
      guidance: "Suitable for medium trips. Check range before longer routes.",
    };
  }
  if (pct >= 30) {
    return {
      label: "Plan Charging",
      tone: "plan",
      guidance: "Consider planning a charge or battery swap before your next long ride.",
    };
  }
  if (pct >= 15) {
    return {
      label: "Low Battery",
      tone: "low",
      guidance: "Visit a compatible EV battery swap or charging hub soon.",
    };
  }
  return {
    label: "Critical Battery",
    tone: "critical",
    guidance: "Stop in a safe location if needed and arrange charging or support before continuing.",
  };
}

export function BatteryRangeEstimator({
  battery,
  ratedRange,
  updatedAt,
  showTripChecker = true,
  compact = false,
}: {
  battery?: number | null;
  ratedRange?: number | null;
  updatedAt?: string | null;
  showTripChecker?: boolean;
  compact?: boolean;
}) {
  if (
    battery == null ||
    ratedRange == null ||
    !Number.isFinite(battery) ||
    !Number.isFinite(ratedRange) ||
    ratedRange <= 0
  ) {
    return (
      <div className="cw-range-missing">
        <Info size={14} aria-hidden="true" />
        <span>
          Estimated remaining range unavailable — bike battery percentage or rated
          range is not supplied.
        </span>
      </div>
    );
  }

  const clampedPct = Math.max(0, Math.min(100, battery));
  const estimatedRange = (ratedRange * clampedPct) / 100;
  const status = getBatteryStatus(clampedPct);

  return (
    <div className={`cw-range-card cw-range--${status.tone} ${compact ? "is-compact" : ""}`}>
      <div className="cw-range-top">
        <div className="cw-range-title">
          <BatteryCharging size={16} aria-hidden="true" />
          <strong>Estimated Remaining Range</strong>
        </div>
        <span className={`cw-bat-badge is-${status.tone}`}>{status.label}</span>
      </div>

      <div className="cw-range-metrics">
        <div>
          <small>Battery</small>
          <b>{clampedPct}%</b>
        </div>
        <div>
          <small>Rated range</small>
          <b>{ratedRange} km</b>
        </div>
        <div className="is-highlight">
          <small>Est. remaining</small>
          <b>~{Math.round(estimatedRange)} km</b>
        </div>
      </div>

      <div className="cw-range-track" aria-label={`Battery ${clampedPct}%`}>
        <i style={{ width: `${clampedPct}%` }} />
      </div>

      <p className="cw-range-guidance">{status.guidance}</p>

      <small className="cw-range-footnote">
        Estimated information only — actual range varies with speed, traffic, load,
        weather, and riding style.
        {updatedAt ? ` · Last updated ${updatedAt}` : ""}
      </small>

      {showTripChecker && (
        <TripRangeChecker estimatedRemainingKm={estimatedRange} />
      )}
    </div>
  );
}

export function TripRangeChecker({
  estimatedRemainingKm,
}: {
  estimatedRemainingKm: number;
}) {
  const [oneWayKm, setOneWayKm] = useState("");
  const [roundTrip, setRoundTrip] = useState(false);
  const [extraKm, setExtraKm] = useState("0");
  const [reservePct, setReservePct] = useState("15");

  const result = useMemo(() => {
    const oneWay = Number(oneWayKm);
    const extra = Number(extraKm) || 0;
    const reserve = Math.max(0, Math.min(40, Number(reservePct) || 0));
    if (!oneWayKm.trim() || !Number.isFinite(oneWay) || oneWay <= 0) return null;

    const totalTrip = oneWay * (roundTrip ? 2 : 1) + Math.max(0, extra);
    const safetyReserveKm = (estimatedRemainingKm * reserve) / 100;
    const usableRange = Math.max(0, estimatedRemainingKm - safetyReserveKm);
    const afterTrip = estimatedRemainingKm - totalTrip;

    let status: "sufficient" | "limited" | "insufficient" = "sufficient";
    let message = "Estimated range sufficient.";
    if (totalTrip > estimatedRemainingKm) {
      status = "insufficient";
      message = "Estimated range insufficient — charge or swap before travelling.";
    } else if (totalTrip > usableRange) {
      status = "limited";
      message = "Limited battery range — plan a charging stop.";
    }

    return { totalTrip, safetyReserveKm, afterTrip, status, message, reserve };
  }, [oneWayKm, roundTrip, extraKm, reservePct, estimatedRemainingKm]);

  return (
    <div className="cw-trip-checker">
      <h4>
        <Route size={14} aria-hidden="true" /> Will this battery cover my trip?
      </h4>

      <div className="cw-trip-inputs">
        <label className="field">
          <span className="field-label">One-way (km)</span>
          <input
            type="number"
            min={0.5}
            step={0.5}
            placeholder="e.g. 15"
            value={oneWayKm}
            onChange={(e) => setOneWayKm(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Extra (km)</span>
          <input
            type="number"
            min={0}
            step={0.5}
            value={extraKm}
            onChange={(e) => setExtraKm(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Reserve %</span>
          <input
            type="number"
            min={0}
            max={40}
            value={reservePct}
            onChange={(e) => setReservePct(e.target.value)}
          />
        </label>
      </div>

      <label className="cw-trip-toggle">
        <input
          type="checkbox"
          checked={roundTrip}
          onChange={(e) => setRoundTrip(e.target.checked)}
        />
        <span>Include return trip (×2)</span>
      </label>

      {result && (
        <div className={`cw-trip-result is-${result.status}`} role="status">
          <div className="cw-trip-msg">
            {result.status === "sufficient" ? (
              <CheckCircle2 size={15} aria-hidden="true" />
            ) : (
              <AlertTriangle size={15} aria-hidden="true" />
            )}
            <strong>{result.message}</strong>
          </div>
          <div className="cw-trip-grid">
            <span>
              Total trip: <b>{result.totalTrip.toFixed(1)} km</b>
            </span>
            <span>
              Est. remaining: <b>{estimatedRemainingKm.toFixed(1)} km</b>
            </span>
            <span>
              Safety reserve ({result.reserve}%):{" "}
              <b>{result.safetyReserveKm.toFixed(1)} km</b>
            </span>
            <span>
              After trip:{" "}
              <b>
                {result.afterTrip >= 0
                  ? `~${result.afterTrip.toFixed(1)} km`
                  : `${result.afterTrip.toFixed(1)} km short`}
              </b>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
