import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, Bike as BikeIcon, CheckCircle2, RefreshCcw } from "lucide-react";
import { Modal, StatusBadge } from "../../../components/ui";
import { BikeImage } from "../../../components/bikes";
import { money } from "../../../context/CustomerPaymentsContext";
import {
  canRentBike,
  getCustomerBikeAvailability,
  getCustomerBikeById,
  type CustomerBike,
} from "../../../services/customerApi";

function isoPlusDays(days: number) {
  const dt = new Date(Date.now() + 19800000 + days * 86400000);
  return dt.toISOString().slice(0, 10);
}

export function RentAgainModal({
  bikeId,
  bikeName,
  previousPlan,
  fleet,
  onClose,
}: {
  bikeId: string;
  bikeName?: string | null;
  previousPlan?: string | null;
  fleet: CustomerBike[];
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [bike, setBike] = useState<CustomerBike | null>(null);
  const [available, setAvailable] = useState(false);
  const [error, setError] = useState("");
  const defaultPlan: "Daily" | "Weekly" | "Monthly" =
    previousPlan === "Weekly" || previousPlan === "Monthly"
      ? previousPlan
      : "Daily";
  const [plan, setPlan] = useState<"Daily" | "Weekly" | "Monthly">(defaultPlan);
  const [pickupDate, setPickupDate] = useState(() => isoPlusDays(1));
  const [returnDate, setReturnDate] = useState(() =>
    isoPlusDays(defaultPlan === "Weekly" ? 8 : defaultPlan === "Monthly" ? 31 : 2),
  );

  const changePlan = (next: "Daily" | "Weekly" | "Monthly") => {
    setPlan(next);
    const baseMs = Date.parse(`${pickupDate}T00:00:00+05:30`);
    const offset = next === "Weekly" ? 7 : next === "Monthly" ? 30 : 1;
    if (Number.isFinite(baseMs)) {
      const end = new Date(baseMs + offset * 86400000 + 19800000);
      setReturnDate(end.toISOString().slice(0, 10));
    }
  };

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    Promise.all([
      getCustomerBikeById(bikeId, ctrl.signal),
      getCustomerBikeAvailability(bikeId, ctrl.signal),
    ])
      .then(([b, avail]) => {
        if (ctrl.signal.aborted) return;
        const merged: CustomerBike = {
          ...b,
          status: avail.status,
          battery: avail.battery,
          range: avail.range,
          area: avail.area,
          hubId: avail.hubId,
        };
        setBike(merged);
        setAvailable(!!avail.isAvailable && canRentBike(merged));
        setLoading(false);
      })
      .catch((err) => {
        if (ctrl.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not verify live availability.");
        setLoading(false);
      });
    return () => ctrl.abort();
  }, [bikeId]);

  const alternatives = fleet
    .filter((b) => b.id !== bikeId && canRentBike(b))
    .slice(0, 3);

  const invalidDates = !pickupDate || !returnDate || returnDate <= pickupDate;
  const selectedPrice =
    plan === "Daily"
      ? bike?.daily
      : plan === "Weekly"
        ? bike?.weekly
        : bike?.monthly;

  const confirmAndProceed = (targetId: string) => {
    if (invalidDates) return;
    onClose();
    navigate(`/agreement/${encodeURIComponent(targetId)}`, {
      state: { pickupDate, returnDate, plan },
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={`Rent again · ${bike?.name ?? bikeName ?? bikeId}`}
      subtitle="Live availability & current catalogue tariff"
      icon={BikeIcon}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          {bike && available && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={invalidDates}
              onClick={() => confirmAndProceed(bike.id)}
            >
              Confirm &amp; Continue <ArrowRight size={14} aria-hidden="true" />
            </button>
          )}
        </>
      }
    >
      {loading ? (
        <div role="status" className="row" style={{ padding: "18px 0" }}>
          <RefreshCcw size={16} className="spin" aria-hidden="true" /> Checking live bike
          availability and current prices...
        </div>
      ) : error ? (
        <div className="form-error boxed" role="alert">
          {error}
        </div>
      ) : bike ? (
        <div className="stack">
          <div className="cw-rebook-hero">
            <div className="cw-rebook-img">
              <BikeImage src={bike.image} alt={bike.name} />
            </div>
            <div>
              <div className="row" style={{ marginBottom: 6 }}>
                <strong>{bike.name}</strong>
                <StatusBadge status={available ? "Available" : bike.status} />
              </div>
              <p className="muted small">
                {bike.brand} {bike.model} · {bike.regNo} · Hub {bike.hubId}
              </p>
              <p className="small" style={{ marginTop: 6 }}>
                {available ? (
                  <span className="green-text">
                    <CheckCircle2 size={13} aria-hidden="true" /> Available for a new booking
                  </span>
                ) : (
                  <span className="red-text">
                    <AlertTriangle size={13} aria-hidden="true" /> Currently unavailable
                  </span>
                )}
              </p>
            </div>
          </div>

          {available ? (
            <>
              <div className="cw-plan-pick" role="group" aria-label="Choose rental duration">
                {(["Daily", "Weekly", "Monthly"] as const).map((p) => {
                  const rate =
                    p === "Daily"
                      ? bike.daily
                      : p === "Weekly"
                        ? bike.weekly
                        : bike.monthly;
                  return (
                    <button
                      key={p}
                      type="button"
                      className={`cw-plan-pill ${plan === p ? "is-active" : ""}`}
                      aria-pressed={plan === p}
                      onClick={() => changePlan(p)}
                    >
                      <span>{p}</span>
                      <strong>{money(rate)}</strong>
                    </button>
                  );
                })}
              </div>

              <div className="form-row">
                <label className="field">
                  <span className="field-label">Pickup date</span>
                  <input
                    type="date"
                    min={isoPlusDays(0)}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Return date</span>
                  <input
                    type="date"
                    min={pickupDate || isoPlusDays(1)}
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                  />
                </label>
              </div>
              {invalidDates && (
                <p className="form-error" role="alert">
                  Return date must be after the pickup date.
                </p>
              )}

              <p className="muted tiny">
                Current {plan.toLowerCase()} rate: <strong>{money(selectedPrice)}</strong>
                {bike.deposit != null ? ` · Refundable deposit: ${money(bike.deposit)}` : ""}.
                No booking is created until you review the agreement and confirm at checkout.
              </p>
            </>
          ) : (
            <div className="stack">
              <p className="small muted">
                This bike cannot be booked right now. Here are available alternatives:
              </p>
              {alternatives.length > 0 ? (
                alternatives.map((alt) => (
                  <div key={alt.id} className="cw-alt-row">
                    <div>
                      <strong>{alt.name}</strong>
                      <small>
                        {alt.category} · {alt.area} · {money(alt.daily)}/day
                      </small>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => confirmAndProceed(alt.id)}
                    >
                      Select
                    </button>
                  </div>
                ))
              ) : (
                <p className="muted small">
                  No alternative bikes are currently listed as available.
                </p>
              )}
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
