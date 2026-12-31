import { DriverBooking } from "./DriverBooking";
import { ApiError } from "../services/adminApi";
import {
  canRentBike,
  getCustomerBikeById,
  getCustomerBikeAvailability,
  type CustomerBikeAvailability,
  getCustomerBikes,
  type CustomerBike as Bike,
} from "../services/customerApi";
import {
  money,
} from "../context/CustomerPaymentsContext";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  RefreshCcw,
  Loader2,
  ArrowRight,
  BatteryCharging,
  Bike as BikeIcon,
  Check,
  Clock3,
  Gauge,
  GitCompareArrows,
  Heart,
  MapPin,
  Route,
  ShieldCheck,
  Star,
  Truck,
  X,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { HolographicCard } from "./ev/holographic/HolographicCard";

import { Modal, StatusBadge } from "./ui";

export const measure = (value: number | null, unit: string) =>
  value == null ? "Unavailable" : value + unit;

export const batteryColor = (value: number | null) =>
  value == null ? "var(--muted)" : value >= 70 ? "var(--green)" : value >= 30 ? "#d97706" : "var(--red)";

type BikeRead = { key: string; bike?: Bike; error?: string; status?: number };
type AvailabilityRead = { bike: Bike; revision: number; data?: CustomerBikeAvailability; error?: string };

function useBikeAvailability(bike: Bike | undefined, automatic: boolean) {
  const { session, logout, toast } = useApp();
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<AvailabilityRead>();
  const enabled = !!bike && (automatic || revision > 0);
  const current = result?.bike === bike && result?.revision === revision ? result : undefined;
  const checking = enabled && !current;
  const anonymous = session?.role !== "customer";
  useEffect(() => {
    setResult(undefined);
    if (!enabled || !bike) return;
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const data = await getCustomerBikeAvailability(bike.id, signal, anonymous);
        if (!signal.aborted) setResult({ bike, revision, data });
      } catch (err) {
        if (signal.aborted) return;
        if (err instanceof ApiError && err.status === 401 && !anonymous) logout();
        const error = err instanceof Error ? err.message : "Unable to check bike availability.";
        setResult({ bike, revision, error });
        toast("warning", "Could not check availability", error);
      }
    });
    return () => controller.abort();
  }, [bike, enabled, revision, anonymous, session?.userId, logout, toast]);

  const availability = current?.data;
  const checkedBike = useMemo(() => bike && availability ? {
    ...bike, name: availability.bikeName, status: availability.status,
    battery: availability.battery, range: availability.range,
    area: availability.area, hubId: availability.hubId,
  } : bike, [bike, availability]);
  const displayStatus = checking ? "Checking" : current?.error ? "Unknown" :
    availability?.status === "Available" && !availability.isAvailable ? "Unavailable" : checkedBike?.status;
  return {
    bike: checkedBike, availability, checking, displayStatus, error: current?.error,
    available: !!checkedBike && !!availability?.isAvailable && canRentBike(checkedBike),
    check: () => { if (bike && !checking) setRevision(n => n + 1); },
  };
}

export function useBikeDetails(id?: string | null, mode: "details" | "booking" | "rental" = "details") {
  const { session, logout, toast } = useApp();
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  const [result, setResult] = useState<BikeRead>();
  const anonymous = session?.role !== "customer";
  const key = JSON.stringify([id, mode, session?.userId, anonymous, revision]);
  useEffect(() => {
    setResult(undefined);
    if (!id) return;
    const controller = new AbortController();
    const { signal } = controller;
    if (mode !== "booking") window.addEventListener("customer-fleet-changed", refresh);
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const bike = await getCustomerBikeById(id, signal, anonymous);
        if (!signal.aborted) setResult({ key, bike });
      } catch (err) {
        if (signal.aborted) return;
        const status = err instanceof ApiError ? err.status : undefined;
        if (status === 401 && !anonymous) logout();
        const error = err instanceof Error ? err.message : "Unable to load bike details.";
        setResult({ key, error, status });
        toast("warning", "Bike details unavailable", error);
      }
    });
    return () => {
      controller.abort();
      window.removeEventListener("customer-fleet-changed", refresh);
    };
  }, [id, key, mode, anonymous, refresh, logout, toast]);
  const current = result?.key === key ? result : undefined;
  const check = useBikeAvailability(current?.bike, true);
  return { ...check, error: current?.error ?? check.error, status: current?.status,
    loading: !!id && !current, refresh };

}

export function BikeReadNotice({ details }: { details: ReturnType<typeof useBikeDetails> }) {
  if (details.loading) return <p role="status"><Loader2 size={16} className="spin"/> Loading bike details...</p>;
  if (details.checking) return <p role="status"><Loader2 size={16} className="spin"/> Checking bike availability...</p>;
  return <div className="form-error boxed" role="alert">
    {details.error ?? "This bike is currently unavailable. Please select another bike."}{" "}
    <button type="button" className="btn btn-ghost btn-sm" onClick={details.bike ? details.check : details.refresh}>Retry</button>
  </div>;
}

export function BikeImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [loaded, setLoaded] = useState("");
  const [failed, setFailed] = useState("");
  if (!src || failed === src) {
    return (
      <div
        className={`bike-image-fallback ${className}`}
        role="img"
        aria-label={`${alt} placeholder`}
      >
        <BikeIcon size={54} strokeWidth={1.2} />
        <span>{alt}</span>
        <small>Image placeholder</small>
      </div>
    );
  }
  return (
    <span className={`bike-image ${className}`}>
      {loaded !== src && <span className="img-skeleton" aria-hidden="true" />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoaded(src)}
        onError={() => setFailed(src)}
        style={{ opacity: loaded === src ? 1 : 0 }}
      />
    </span>
  );
}

export function BikeCard({
  bike: listedBike,
  fleet,
  compareActive,
  onCompare,
  favoriteActive,
  onToggleFavorite,
  onRent,
  compact = false,
  holographic = false,
}: {
  bike: Bike;
  fleet: Bike[];
  compareActive?: boolean;
  onCompare?: (id: string) => void;
  favoriteActive?: boolean;
  onToggleFavorite?: (id: string) => void;
  onRent?: (bike: Bike) => void;
  compact?: boolean;
  holographic?: boolean;
}) {
  const [bookingOpen, setBookingOpen] = useState(false);
  const check = useBikeAvailability(listedBike, false);
  const bike = check.bike ?? listedBike;
  const available = !check.checking && !check.error && (check.availability ? check.available : canRentBike(bike));

  const rent = () => {
    if (!available) return;
    if (onRent) {
      onRent(bike);
      return;
    }
    setBookingOpen(true);
  };

  const handleRentMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!holographic || !available || e.pointerType === "touch") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    e.currentTarget.style.setProperty("--mag-x", `${(nx * 2.5).toFixed(2)}px`);
    e.currentTarget.style.setProperty("--mag-y", `${(ny * 2).toFixed(2)}px`);
  };

  const handleRentReset = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!holographic) return;
    e.currentTarget.style.setProperty("--mag-x", "0px");
    e.currentTarget.style.setProperty("--mag-y", "0px");
  };

  const card = (
      <article className={`bike-card ${compact ? "compact" : ""}`}>
        <div className="bike-media">
          <Link
            to={`/bikes/${encodeURIComponent(bike.id)}`}
            aria-label={`View ${bike.name} details`}
          >
            <BikeImage src={listedBike.image} alt={`${bike.name} electric scooter`} />
          </Link>
          <div className="bike-media-top">
            <StatusBadge status={check.displayStatus ?? "Unknown"} />
            {bike.rating != null && (
              <span className="rating-chip">
                <Star size={12} fill="currentColor" /> {bike.rating}
              </span>
            )}
          </div>
          {onToggleFavorite && (
            <button
              type="button"
              className={`cw-fav-btn ${favoriteActive ? "is-active" : ""}`}
              aria-pressed={!!favoriteActive}
              aria-label={favoriteActive ? `Remove ${bike.name} from saved bikes` : `Save ${bike.name}`}
              title={favoriteActive ? "Remove from saved bikes" : "Save bike"}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleFavorite(bike.id);
              }}
            >
              <Heart size={14} fill={favoriteActive ? "currentColor" : "none"} aria-hidden="true" />
            </button>
          )}
          <div className="bike-media-bottom">
            <span className="media-chip">
              <BatteryCharging size={13} /> {measure(bike.battery, "%")}
            </span>
            <span className="media-chip">
              <Route size={13} /> {measure(bike.range, " km")}
            </span>
          </div>
          {onCompare && (
            <button
              className={`compare-toggle ${compareActive ? "active" : ""}`}
              onClick={() => onCompare(bike.id)}
              title="Compare bike"
              aria-pressed={compareActive}
              aria-label={`Compare ${bike.name}`}
            >
              {compareActive ? (
                <Check size={13} />
              ) : (
                <GitCompareArrows size={13} />
              )}{" "}
              {compareActive ? "Added" : "Compare"}
            </button>
          )}
        </div>
        <div className="bike-body">
          <div className="bike-brandline">
            <span>
              {bike.brand} {bike.model}
            </span>
            <em>{bike.category}</em>
          </div>
          <small className="muted tiny">
            {bike.id} {bike.hubId && " | Hub " + bike.hubId}
          </small>
          <button type="button" className="link-btn" disabled={check.checking} onClick={check.check}>
            {check.checking ? <><Loader2 size={12} className="spin"/> Checking bike availability...</> :
              check.error ? "Retry" : check.availability ? "Check Again" : "Check Availability"}
          </button>
          <div className="bike-titleline">
            <h3>
              <Link to={`/bikes/${encodeURIComponent(bike.id)}`}>
                {bike.name}
              </Link>
            </h3>
            <span className="reg-chip">{bike.regNo}</span>
          </div>
          <div className="bike-specs">
            <span>
              <Gauge size={14} /> {measure(bike.topSpeed, " km/h")}
            </span>
            <span>
              <BatteryCharging size={14} /> {measure(bike.health, "% health")}
            </span>
            <span>
              <MapPin size={14} /> {bike.area}
            </span>
          </div>
          <div className="bike-health">
            <span>Battery</span>
            <div className="mini-track">
              <i
                style={{ width: bike.battery == null ? 0 : bike.battery + "%", background: batteryColor(bike.battery) }}
              />
            </div>
            <b>{measure(bike.battery, "%")}</b>
          </div>
          <div className="bike-footer">
            <div className="price">
              <strong>{money(bike.daily)}</strong>
              <span>/ day</span>
              <small>Weekly {money(bike.weekly)}</small>
              <small>Monthly {money(bike.monthly)}</small>
            </div>
            <div className="bike-actions">
              <Link
                to={`/bikes/${encodeURIComponent(bike.id)}`}
                className="btn btn-ghost btn-sm"
              >
                Details
              </Link>
              <button
                className="btn btn-primary btn-sm"
                onClick={rent}
                disabled={!available}
                onPointerMove={holographic ? handleRentMove : undefined}
                onPointerLeave={holographic ? handleRentReset : undefined}
                onPointerCancel={holographic ? handleRentReset : undefined}
              >
                {available ? (
                  holographic ? (
                    <span className="holo-rent-inner">
                      Rent now <ArrowRight size={14} />
                    </span>
                  ) : (
                    <>
                      Rent now <ArrowRight size={14} />
                    </>
                  )
                ) : (
                  "Unavailable"
                )}
              </button>
            </div>
          </div>
        </div>
      </article>
  );

  return (
    <>
      {holographic ? (
        <HolographicCard compared={!!compareActive}>{card}</HolographicCard>
      ) : (
        card
      )}
      <BookingModal
        bike={bike}
        fleet={fleet}
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
      />
    </>
  );
}

export function useRentalFleet(enabled = true) {
  const { session, logout, toast } = useApp();
  const [bikes, setBikes] = useState<Bike[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(enabled);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setBikes([]);
    setError("");
    const timeout = setTimeout(() => controller.abort(), 15000);
    const start = setTimeout(() => {
      getCustomerBikes(controller.signal, session?.role !== "customer")
        .then((rows) => {
          if (active) setBikes(rows);
        })
        .catch((err) => {
          if (!active) return;
          if (
            err instanceof ApiError &&
            err.status === 401 &&
            session?.role === "customer"
          ) {
            logout();
            toast(
              "warning",
              "Session expired",
              "Sign in again to rent a bike.",
            );
          }
          setError(
            controller.signal.aborted
              ? "Fleet request timed out."
              : err instanceof TypeError
                ? "Check your connection, CORS or ngrok tunnel."
                : err instanceof Error
                  ? err.message
                  : "Could not load bikes.",
          );
        })
        .finally(() => {
          clearTimeout(timeout);
          if (active) setLoading(false);
        });
    }, 0);
    const channel =
      typeof BroadcastChannel === "function"
        ? new BroadcastChannel("evhub-fleet")
        : null;
    if (channel) channel.onmessage = refresh;
    window.addEventListener("customer-fleet-changed", refresh);
    return () => {
      active = false;
      clearTimeout(start);
      clearTimeout(timeout);
      controller.abort();
      channel?.close();
      window.removeEventListener("customer-fleet-changed", refresh);
    };
  }, [
    enabled,
    revision,
    refresh,
    session?.role,
    session?.userId,
    logout,
    toast,
  ]);
  const refreshButton = (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      disabled={loading}
      onClick={refresh}
    >
      <RefreshCcw size={14} /> Refresh bikes
    </button>
  );
  const notice = !enabled ? null : loading ? (
    <div className="container" role="status">
      <p>Loading bikes...</p>
      <div className="dashboard-bike-grid">
        {[1, 2, 3].map((i) => (
          <div key={i} className="skeleton-card" style={{ height: 260 }} />
        ))}
      </div>
    </div>
  ) : error ? (
    <div className="form-error boxed" role="alert">
      {error}{" "}
      <button className="btn btn-ghost btn-sm" onClick={refresh}>
        Retry
      </button>
    </div>
  ) : !bikes.length ? (
    <div className="empty-state">
      <p>No bikes available.</p>
      {refreshButton}
    </div>
  ) : null;
  return { bikes, notice, refreshButton, refresh, loading, error };
}

export function BookingModal({
  bike,
  open,
  onClose,
}: {
  bike: Bike;
  fleet: Bike[];
  open: boolean;
  onClose: () => void;
}) {
  const rental = useLocation().state?.rental;
  if (!open) return null;
  return <DriverBooking bike={bike} close={onClose} initialDates={
      rental?.bikeId === bike.id && /^\d{4}-\d{2}-\d{2}$/.test(rental.pickupDate) &&
      /^\d{4}-\d{2}-\d{2}$/.test(rental.returnDate) && rental.returnDate > rental.pickupDate
        ? rental : undefined
    } />;

}

export function CompareModal({
  bikes,
  open,
  onClose,
  onRemove,
  allBikes,
  onAdd,
}: {
  bikes: Bike[];
  open: boolean;
  onClose: () => void;
  onRemove: (id: string) => void;
  allBikes?: Bike[];
  onAdd?: (id: string) => void;
}) {
  const navigate = useNavigate();

  const bestMin = (pick: (b: Bike) => number | null) => {
    if (bikes.length < 2) return null;
    const nums = bikes.map(pick).filter((v): v is number => v != null && Number.isFinite(v));
    if (nums.length < 2) return null;
    const min = Math.min(...nums);
    return nums.every((n) => n === min) ? null : min;
  };
  const bestMax = (pick: (b: Bike) => number | null) => {
    if (bikes.length < 2) return null;
    const nums = bikes.map(pick).filter((v): v is number => v != null && Number.isFinite(v));
    if (nums.length < 2) return null;
    const max = Math.max(...nums);
    return nums.every((n) => n === max) ? null : max;
  };

  const minDaily = bestMin((b) => b.daily);
  const minWeekly = bestMin((b) => b.weekly);
  const minMonthly = bestMin((b) => b.monthly);
  const minDeposit = bestMin((b) => b.deposit);
  const maxBattery = bestMax((b) => b.battery);
  const maxRange = bestMax((b) => b.range);
  const maxSpeed = bestMax((b) => b.topSpeed);
  const maxRating = bestMax((b) => b.rating);

  const cell = (content: React.ReactNode, isBest: boolean, tag?: string) => (
    <span className={isBest ? "cw-cmp-best" : undefined}>
      {content}
      {isBest && tag && <small className="cw-cmp-tag">{tag}</small>}
    </span>
  );

  const specs = [
    { label: "Brand & model", render: (b: Bike) => [b.brand, b.model].filter(Boolean).join(" ") || "Unavailable" },
    { label: "Price / day", render: (b: Bike) => cell(money(b.daily), minDaily != null && b.daily === minDaily, "Lowest") },
    { label: "Weekly", render: (b: Bike) => cell(money(b.weekly), minWeekly != null && b.weekly === minWeekly, "Lowest") },
    { label: "Monthly", render: (b: Bike) => cell(money(b.monthly), minMonthly != null && b.monthly === minMonthly, "Lowest") },
    { label: "Deposit", render: (b: Bike) => cell(money(b.deposit), minDeposit != null && b.deposit === minDeposit, "Lowest") },
    { label: "Battery", render: (b: Bike) => cell(measure(b.battery, "%"), maxBattery != null && b.battery === maxBattery, "Highest") },
    { label: "Est. range", render: (b: Bike) => cell(measure(b.range, " km"), maxRange != null && b.range === maxRange, "Longest") },
    { label: "Top speed", render: (b: Bike) => cell(measure(b.topSpeed, " km/h"), maxSpeed != null && b.topSpeed === maxSpeed, "Fastest") },
    { label: "Charging", render: (b: Bike) => b.chargingTime || "Unavailable" },
    { label: "Load", render: (b: Bike) => b.load || "Unavailable" },
    { label: "Rating", render: (b: Bike) => cell(b.rating != null ? `${b.rating} / 5` : "Unavailable", maxRating != null && b.rating === maxRating, "Top") },
    { label: "Pickup hub", render: (b: Bike) => [b.hubId, b.area].filter(Boolean).join(" · ") || "Unavailable" },
    { label: "Key features", render: (b: Bike) => b.features?.length ? b.features.slice(0, 3).join(", ") : "Unavailable" },
    { label: "Status", render: (b: Bike) => <StatusBadge status={b.status} /> },
  ];

  const remainingOptions =
    onAdd && allBikes && bikes.length < 3
      ? allBikes.filter((b) => !bikes.some((c) => c.id === b.id))
      : [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Compare bikes"
      subtitle="Side-by-side specs for your shortlist."
      size="xl"
      icon={GitCompareArrows}
    >
      {remainingOptions.length > 0 && (
        <div className="cw-cmp-add-row">
          <label htmlFor="cw-cmp-add-select">Add or replace a bike ({bikes.length}/3):</label>
          <select
            id="cw-cmp-add-select"
            className="input-control"
            value=""
            onChange={(e) => {
              if (e.target.value && onAdd) onAdd(e.target.value);
            }}
          >
            <option value="">Choose a bike to add…</option>
            {remainingOptions.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {money(b.daily)}/day ({b.status})
              </option>
            ))}
          </select>
        </div>
      )}
      {bikes.length === 0 ? (
        <p className="modal-message">
          Add up to three bikes using the Compare button on any card.
        </p>
      ) : (
        <div className="compare-scroll">
          <table className="compare-table">
            <thead>
              <tr>
                <th>Specification</th>
                {bikes.map((b) => (
                  <th key={b.id}>
                    <div className="compare-head">
                      <BikeImage src={b.image} alt={b.name} />
                      <strong>{b.name}</strong>
                      <button
                        type="button"
                        onClick={() => onRemove(b.id)}
                        aria-label={`Remove ${b.name} from comparison`}
                      >
                        <X size={14} /> Remove
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {specs.map((s) => (
                <tr key={s.label}>
                  <th>{s.label}</th>
                  {bikes.map((b) => (
                    <td key={b.id}>{s.render(b)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th />
                {bikes.map((b) => (
                  <td key={b.id}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm btn-block"
                      disabled={!canRentBike(b)}
                      title={canRentBike(b) ? `Book ${b.name}` : "Currently unavailable"}
                      onClick={() => {
                        onClose();
                        navigate(`/bikes/${encodeURIComponent(b.id)}`);
                      }}
                    >
                      {canRentBike(b) ? `Book ${b.name}` : "Unavailable"}
                    </button>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Modal>
  );
}

export function CompareBar({
  bikes,
  onClear,
  onCompare,
  onRemove,
}: {
  bikes: Bike[];
  onClear: () => void;
  onCompare: () => void;
  onRemove: (id: string) => void;
}) {
  if (!bikes.length) return null;
  return (
    <div className="compare-bar">
      <span className="compare-bar-label">
        <GitCompareArrows size={17} /> {bikes.length} selected
      </span>
      <div className="compare-thumbs">
        {bikes.map((b) => (
          <span key={b.id} className="compare-thumb">
            <BikeImage src={b.image} alt={b.name} />
            <button
              onClick={() => onRemove(b.id)}
              aria-label={`Remove ${b.name}`}
            >
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <div className="compare-bar-actions">
        <button className="link-btn" onClick={onClear}>
          Clear
        </button>
        <button className="btn btn-primary btn-sm" onClick={onCompare}>
          Compare bikes <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

export function BikeSpecStrip({ bike }: { bike: Bike }) {
  const specs = [
    {
      icon: BatteryCharging,
      label: "Battery",
      value: measure(bike.battery, "%"),
    },
    { icon: Route, label: "Range", value: measure(bike.range, " km") },
    { icon: Clock3, label: "Charging time", value: bike.chargingTime },
    { icon: Gauge, label: "Top speed", value: measure(bike.topSpeed, " km/h") },
    { icon: Truck, label: "Load capacity", value: bike.load },
    {
      icon: ShieldCheck,
      label: "Battery health",
      value: measure(bike.health, "%"),
    },
  ];
  return (
    <div className="spec-strip">
      {specs.map((s) => (
        <div key={s.label}>
          <span>
            <s.icon size={17} />
          </span>
          <div>
            <small>{s.label}</small>
            <b>{s.value || "Unavailable"}</b>
          </div>
        </div>
      ))}
    </div>
  );
}

export function useBikeFilter(bikes: Bike[]) {
  return useMemo(() => bikes, [bikes]);
}

export function FleetSummaryRow({ bike }: { bike: Bike }) {
  return (
    <div className="fleet-row">
      <BikeImage src={bike.image} alt={bike.name} />
      <div>
        <strong>{bike.name}</strong>
        <small>{bike.regNo}</small>
      </div>
      <StatusBadge status={bike.status} />
      <span>{measure(bike.battery, "%")}</span>
    </div>
  );
}
