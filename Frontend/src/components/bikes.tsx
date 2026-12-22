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
  CustomerBillingProvider,
  money,
} from "../context/CustomerPaymentsContext";
import {
  CustomerDriversProvider,
  useDrivers,
} from "../context/CustomerDrivers";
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
  MapPin,
  Route,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  X,
} from "lucide-react";
import { useApp } from "../context/AppContext";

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
  onRent,
  compact = false,
}: {
  bike: Bike;
  fleet: Bike[];
  compareActive?: boolean;
  onCompare?: (id: string) => void;
  onRent?: (bike: Bike) => void;
  compact?: boolean;
}) {
  const { session, toast } = useApp();
  const navigate = useNavigate();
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
    if (!session) {
      toast(
        "info",
        "Sign in to reserve",
        "Choose the customer account to complete a booking.",
      );
      navigate("/login", {
        state: {
          from: `/bikes/${encodeURIComponent(bike.id)}`,
          role: "customer",
        },
      });
      return;
    }
    if (session.role !== "customer") {
      toast(
        "warning",
        "Customer account required",
        "Sign in with the customer account to rent a bike.",
      );
      navigate("/login", { state: { role: "customer" } });
      return;
    }
    setBookingOpen(true);
  };

  return (
    <>
      <article className={`bike-card ${compact ? "compact" : ""}`}>
        <div className="bike-media">
          <Link
            to={`/bikes/${encodeURIComponent(bike.id)}`}
            aria-label={`View ${bike.name} details`}
          >
            <BikeImage src={bike.image} alt={`${bike.name} electric scooter`} />
          </Link>
          <div className="bike-media-top">
            <StatusBadge status={check.displayStatus ?? "Unknown"} />
            {bike.rating != null && (
              <span className="rating-chip">
                <Star size={12} fill="currentColor" /> {bike.rating}
              </span>
            )}
          </div>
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
              >
                {available ? (
                  <>
                    Rent now <ArrowRight size={14} />
                  </>
                ) : (
                  "Unavailable"
                )}
              </button>
            </div>
          </div>
        </div>
      </article>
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
  fleet,
  open,
  onClose,
}: {
  bike: Bike;
  fleet: Bike[];
  open: boolean;
  onClose: () => void;
}) {
  const { session } = useApp();
  const directory = useDrivers();
  const [busy, setBusy] = useState(false);
  const details = useBikeDetails(open && session?.role === "customer" ? bike.id : null, "booking");
  const rental = useLocation().state?.rental;
  if (!open) return null;
  const selected = details.bike;
  const form = selected && details.available && (
    <DriverBooking
      key={session?.userId + ":" + selected.id}
      bike={selected}
      initialDates={rental?.bikeId === selected.id && typeof rental.pickupDate === "string" &&
        typeof rental.returnDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rental.pickupDate) &&
        /^\d{4}-\d{2}-\d{2}$/.test(rental.returnDate) && rental.returnDate > rental.pickupDate ? rental : undefined}
      fleet={[selected, ...fleet.filter(b => b.id !== selected.id)]}
      close={onClose}
      setBusy={setBusy}
    />
  );
  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={"Book " + (selected?.name ?? bike.name)}
      subtitle="Choose your rental and handover details."
      size="lg"
      icon={Sparkles}
    >
      {session?.role !== "customer" ? (
        <Link className="btn btn-primary" to="/login">
          Sign in as a customer
        </Link>
      ) : !form ? (
        <>
          <BikeReadNotice details={details}/>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
        </>
      ) : directory ? (
        form
      ) : (
        <CustomerBillingProvider>
          <CustomerDriversProvider>{form}</CustomerDriversProvider>
        </CustomerBillingProvider>
      )}
    </Modal>
  );
}

export function CompareModal({
  bikes,
  open,
  onClose,
  onRemove,
}: {
  bikes: Bike[];
  open: boolean;
  onClose: () => void;
  onRemove: (id: string) => void;
}) {
  const navigate = useNavigate();
  const specs = [
    { label: "Price / day", render: (b: Bike) => money(b.daily) },
    { label: "Weekly", render: (b: Bike) => money(b.weekly) },
    { label: "Battery", render: (b: Bike) => measure(b.battery, "%") },
    { label: "Range", render: (b: Bike) => measure(b.range, " km") },
    { label: "Top speed", render: (b: Bike) => measure(b.topSpeed, " km/h") },
    { label: "Charging", render: (b: Bike) => b.chargingTime },
    { label: "Load", render: (b: Bike) => b.load },
    { label: "Hub", render: (b: Bike) => b.area },
    { label: "Status", render: (b: Bike) => <StatusBadge status={b.status} /> },
    { label: "Deposit", render: (b: Bike) => money(b.deposit) },
  ];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Compare bikes"
      subtitle="Side-by-side specs for your shortlist."
      size="xl"
      icon={GitCompareArrows}
    >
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
                        onClick={() => onRemove(b.id)}
                        aria-label={`Remove ${b.name}`}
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
                <td colSpan={bikes.length}>
                  <div className="compare-actions">
                    {bikes.map((b) => (
                      <button
                        key={b.id}
                        className="btn btn-primary btn-sm"
                        disabled={!canRentBike(b)}
                        onClick={() => {
                          onClose();
                          navigate(`/bikes/${encodeURIComponent(b.id)}`);
                        }}
                      >
                        Book {b.name}
                      </button>
                    ))}
                  </div>
                </td>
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
