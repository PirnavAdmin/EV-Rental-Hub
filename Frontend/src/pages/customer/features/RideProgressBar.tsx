import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Gift,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  apiFetch,
  customerConnection,
  getAuthToken,
} from "../../../services/adminApi";
import { useCustomerPayments } from "../../../context/CustomerPaymentsContext";
import { useApp } from "../../../context/AppContext";

// Matches Loyalty.tsx existing milestone tiers ([1, 5, 10, 25] completed rides)
const DEFAULT_MILESTONES = [1, 5, 10, 25] as const;

interface LoyaltySummary {
  ride: number;
  swap: number;
  balance: {
    trips: number;
    available: number;
    earned: number;
  };
  history?: { status: string; points: number }[];
}

export interface RideProgressProps {
  variant?: "compact" | "detailed";
  /** Optional pre-fetched loyalty data from Loyalty.tsx to avoid duplicate API requests. */
  loyaltyData?: LoyaltySummary;
  milestones?: readonly number[];
}

export function RideProgressBar({
  variant = "compact",
  loyaltyData,
  milestones = DEFAULT_MILESTONES,
}: RideProgressProps) {
  const { session } = useApp();
  const { bookings } = useCustomerPayments();
  const [fetched, setFetched] = useState<LoyaltySummary | null>(null);
  const [error, setError] = useState(false);

  // Only fetch /customer/loyalty when Loyalty.tsx didn't already pass it in (prevents duplicate calls!)
  useEffect(() => {
    if (loyaltyData || session?.role !== "customer") return;
    const token = getAuthToken();
    if (!token) return;
    const ctrl = new AbortController();
    apiFetch<LoyaltySummary>(
      "/customer/loyalty",
      {
        cache: "no-store",
        redirect: "error",
        headers: { Accept: "application/json" },
        signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(15000)]),
      },
      { ...customerConnection, token },
    )
      .then((res) => {
        if (!ctrl.signal.aborted && token === getAuthToken() && res?.balance) {
          setFetched(res);
          setError(false);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setError(true);
      });
    return () => ctrl.abort();
  }, [loyaltyData, session?.role, session?.userId]);

  const source = loyaltyData ?? fetched;

  // Deduplicated unique Completed bookings only (excludes Pending, Cancelled, Active, Upcoming)
  const completedFromBookings = useMemo(() => {
    const ids = new Set<string>();
    for (const b of bookings ?? []) {
      if (b.status === "Completed" && b.id) ids.add(b.id);
    }
    return ids.size;
  }, [bookings]);

  const completedRides =
    source?.balance?.trips != null
      ? source.balance.trips
      : completedFromBookings;

  const sortedTiers = useMemo(
    () => [...milestones].sort((a, b) => a - b),
    [milestones],
  );
  const highestTier = sortedTiers[sortedTiers.length - 1] ?? 5;
  const target =
    sortedTiers.find((t) => completedRides < t) ?? highestTier;
  const remaining = Math.max(0, target - completedRides);
  const pct =
    target > 0 ? Math.min(100, Math.round((completedRides / target) * 100)) : 0;

  const availablePoints = source?.balance?.available ?? null;
  const swapTarget = source?.swap ?? null;
  const ridePoints = source?.ride ?? null;
  const hasClaimedSwap =
    source?.history?.some(
      (h) => h.points > 0 && ["Approved", "Activated", "Completed", "Claimed"].includes(h.status),
    ) ?? false;
  const swapUnlocked =
    availablePoints != null && swapTarget != null && availablePoints >= swapTarget;

  const state:
    | "not-started"
    | "in-progress"
    | "almost"
    | "unlocked"
    | "claimed" =
    swapUnlocked
      ? "unlocked"
      : completedRides >= highestTier
        ? hasClaimedSwap
          ? "claimed"
          : "unlocked"
        : completedRides === 0
          ? "not-started"
          : remaining === 1
            ? "almost"
            : "in-progress";

  const stateLabel =
    state === "unlocked"
      ? "Reward Unlocked"
      : state === "claimed"
        ? "Reward Claimed"
        : state === "almost"
          ? "Almost There"
          : state === "in-progress"
            ? "In Progress"
            : "Not Started";

  const headline =
    completedRides >= highestTier
      ? `All ${highestTier} ride milestones reached (${completedRides} completed)!`
      : `${completedRides} of ${target} completed rides toward your next milestone.`;

  const subMessage = swapUnlocked
    ? `You have ${availablePoints} pts — enough to redeem a free battery swap (${swapTarget} pts).`
    : completedRides === 0
      ? "Complete your first EV rental to start unlocking milestones and loyalty points."
      : remaining === 1
        ? "Just 1 more completed ride to reach your next milestone!"
        : remaining > 1
          ? `Just ${remaining} more completed rides to reach your next milestone!`
          : "Keep riding to earn more loyalty points on every completed rental.";

  const nextSwapRemainingPts =
    availablePoints != null && swapTarget != null
      ? Math.max(0, swapTarget - availablePoints)
      : null;

  return (
    <section
      className={`cw-ride-prog ${variant === "detailed" ? "is-detailed" : "is-compact"} ${
        state === "unlocked" ? "is-unlocked" : ""
      }`}
      aria-labelledby="ride-progress-heading"
    >
      <div className="cw-rp-head">
        <div className="cw-rp-title-wrap">
          <span
            className={`cw-rp-icon ${state === "unlocked" ? "is-celebrate" : ""}`}
            aria-hidden="true"
          >
            {state === "unlocked" ? <Trophy size={19} /> : <Gift size={19} />}
          </span>
          <div>
            <div className="cw-rp-label-row">
              <h3 id="ride-progress-heading">Ride Progress &amp; Milestones</h3>
              <span className={`cw-rp-badge is-${state}`}>
                {state === "unlocked" && <Sparkles size={11} aria-hidden="true" />}
                {stateLabel}
              </span>
            </div>
            <p className="cw-rp-headline">{headline}</p>
          </div>
        </div>

        {variant === "compact" ? (
          <Link to="/customer/rewards" className="btn btn-primary btn-sm">
            View Rewards <ArrowRight size={13} aria-hidden="true" />
          </Link>
        ) : (
          <div className="cw-rp-pct-box">
            <strong>{pct}%</strong>
            <small>
              {completedRides}/{target} rides
            </small>
          </div>
        )}
      </div>

      {/* Animated Progress Bar */}
      <div
        className="cw-rp-bar-wrap"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(completedRides, target)}
        aria-label={`${completedRides} of ${target} completed rides`}
      >
        <div className="cw-rp-track">
          <div className="cw-rp-fill" style={{ width: `${pct}%` }} />
        </div>
        {variant === "compact" && <span className="cw-rp-pct">{pct}%</span>}
      </div>

      <p className="cw-rp-sub">{subMessage}</p>

      {/* Milestone Track Dots */}
      <ol className="cw-rp-tiers" aria-label="Ride milestones">
        {sortedTiers.map((tier, idx) => {
          const done = completedRides >= tier;
          const isFinal = idx === sortedTiers.length - 1;
          const isNext = !done && tier === target;
          return (
            <li
              key={tier}
              className={`cw-rp-tier ${done ? "is-done" : ""} ${isNext ? "is-next" : ""}`}
            >
              <span className="cw-rp-dot" aria-hidden="true">
                {done ? (
                  <Check size={12} strokeWidth={3} />
                ) : isFinal ? (
                  <Trophy size={11} />
                ) : (
                  <Gift size={11} />
                )}
              </span>
              <small>
                {tier === 1 ? "1st Ride" : `${tier} Rides`}
              </small>
            </li>
          );
        })}
      </ol>

      {/* Detailed Rewards Breakdown */}
      {variant === "detailed" && (
        <div className="cw-rp-stats">
          <div>
            <small>Completed rides</small>
            <strong>{completedRides}</strong>
          </div>
          <div>
            <small>Remaining to milestone</small>
            <strong>{remaining}</strong>
          </div>
          <div>
            <small>Available points</small>
            <strong>{availablePoints != null ? availablePoints : "—"}</strong>
          </div>
          <div>
            <small>Points per ride</small>
            <strong>{ridePoints != null ? `+${ridePoints}` : "—"}</strong>
          </div>
          {nextSwapRemainingPts != null && swapTarget != null && (
            <div className={swapUnlocked ? "is-ready" : ""}>
              <small>Free battery swap ({swapTarget} pts)</small>
              <strong>
                {swapUnlocked
                  ? "Ready to redeem!"
                  : `${nextSwapRemainingPts} pts to go`}
              </strong>
            </div>
          )}
        </div>
      )}

      {error && !source && (
        <small className="cw-rp-note">
          Rewards API unavailable — ride count shown from your verified completed bookings.
        </small>
      )}
    </section>
  );
}
