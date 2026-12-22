import { CancelBookingButton } from "./BookingCancellation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, House, Loader2, Tag, Truck } from "lucide-react";
import { useApp } from "../context/AppContext";
import { money, useBookingBilling } from "../context/CustomerPaymentsContext";
import { useDrivers } from "../context/CustomerDrivers";
import { ApiError, getAuthToken } from "../services/adminApi";
import {
  BookingOutcomeUnknown,
  createCustomerBooking,
  estimateCustomerBooking,
  getCustomerProfile,
  rentalMethods,
  eligibleRental,
  rentalTotal,
  type BookingEstimateRequest,
  type BookingEstimateResponse,
} from "../services/customerApi";
import { canRentBike, type CustomerBike as Bike } from "../services/customerApi";
import { AssignedDriverDetails, DriverSelection } from "./DriverSelection";
import { BikeImage } from "./bikes";
import { Field } from "./ui";

type Props = {
  bike: Bike;
  fleet?: Bike[];
  close?: () => void;
  setBusy?: (busy: boolean) => void;
  initialDays?: number;
  initialDates?: { pickupDate: string; returnDate: string };
};
const dateIn = (days: number) =>
  new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

function requestMessage(error: unknown, timeout: boolean) {
  if (timeout) return "Request timed out. Check the connection and retry.";
  if (error instanceof TypeError)
    return "Could not reach the server. Check the network, CORS or ngrok tunnel.";
  if (error instanceof ApiError && error.status === 409)
    return error.message || "Availability changed. Check the bike and driver.";
  return error instanceof Error
    ? error.message
    : "Could not verify this rental.";
}

export function DriverBooking({
  bike,
  fleet = [bike],
  close,
  setBusy,
  initialDays = 1,
  initialDates,
}: Props) {
  const { session, logout, toast } = useApp();
  const directory = useDrivers();
  const billing = useBookingBilling();
  const [pickupDate, setPickup] = useState(() => initialDates?.pickupDate ?? dateIn(1));
  const [returnDate, setReturn] = useState(() => initialDates?.returnDate ?? dateIn(1 + initialDays));
  const [fulfilment, setFulfilment] =
    useState<BookingEstimateRequest["fulfilment"]>("Hub pickup");
  const [address, setAddress] = useState("");
  const [withDriver, setWithDriver] = useState(!!directory?.selected);
  const [code, setCode] = useState("");
  const [promoCode, setPromo] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [method, setMethod] = useState("");
  const [consent, setConsent] = useState(false);
  const [unknown, setUnknown] = useState("");
  const [result, setResult] =
    useState<Awaited<ReturnType<typeof createCustomerBooking>>>();
  const request = useRef<AbortController | null>(null);
  const [busy, setLoading] = useState(false);
  const driverId = withDriver ? (directory?.selected?.id ?? null) : null;
  // Customer APIs expose fleet hub IDs and bike areas, not an accessible hub directory.
  const hubs = [
    ...new Set(fleet.map((b) => b.hubId).filter((id) => id?.trim())),
  ];
  const [hubId, setHubId] = useState(bike.hubId ?? "");
  const selectedHub = fulfilment === "Hub pickup" ? hubId : bike.hubId;
  const locationError = !hubs.includes(selectedHub)
    ? "Choose an available hub."
    : fulfilment === "Doorstep delivery" && !address.trim()
      ? "Enter a delivery address."
      : "";
  useEffect(() => {
    if (!result && !unknown) return;
    return () => {
      window.dispatchEvent(new Event("customer-fleet-changed"));
    };
  }, [result, unknown]);
  const today = dateIn(0);
  const duration = (Date.parse(returnDate) - Date.parse(pickupDate)) / 86400000;
  const tariffs = [
    { label: "Hourly", rate: bike.hourly, days: 0 },
    { label: "Daily", rate: bike.daily, days: 1 },
    { label: "Weekly", rate: bike.weekly, days: 7 },
    { label: "Monthly", rate: bike.monthly, days: 30 },
  ];
  const validation =
    !canRentBike(bike)
      ? "This bike is unavailable."
      : !pickupDate || !returnDate
        ? "Choose both dates."
        : pickupDate < today
          ? "Pickup cannot be in the past."
          : returnDate <= pickupDate
            ? "Return must be after pickup."
            : withDriver && !driverId
              ? "Select an available driver."
              : code.trim() !== (promoCode ?? "")
                ? "Apply or clear the promo code."
                : "";
  const input = useMemo<BookingEstimateRequest | null>(() => {
    if (validation || result || unknown) return null;
    return {
      bikeId: bike.id,
      pickupDate,
      returnDate,
      fulfilment,
      withDriver,
      driverId,
      promoCode,
    };
  }, [
    bike.id,
    pickupDate,
    returnDate,
    fulfilment,
    withDriver,
    driverId,
    promoCode,
    validation,
    revision,
    result,
    unknown,
  ]);
  const [quote, setQuote] = useState<{
    input: BookingEstimateRequest;
    value?: BookingEstimateResponse;
    error?: string;
  }>();
  const current = input && quote?.input === input ? quote : undefined;
  const estimate = current?.value;
  const calculating = !!input && !current;

  // Revalidate an applied code without sharing administrative offer data.
  useEffect(() => {
    if (!promoCode || busy || !input || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("evhub-offers");
    channel.onmessage = () => setRevision(n => n + 1);
    return () => channel.close();
  }, [promoCode, busy, input]);

  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );

  useEffect(() => {
    setConsent(false);
    if (!input) return;
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 16000);
    const debounce = setTimeout(async () => {
      try {
        const value = await estimateCustomerBooking(input, controller.signal, session?.role !== "customer");
        if (active) setQuote({ input, value });
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          logout();
          toast("warning", "Session expired", "Sign in again to book.");
        }
        setQuote({
          input,
          error: requestMessage(err, controller.signal.aborted),
        });
      } finally {
        clearTimeout(timeout);
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(debounce);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [input, logout, session?.role, toast]);

  async function confirm() {
    if (
      !close ||
      request.current ||
      session?.role !== "customer" ||
      !input ||
      !estimate ||
      !consent ||
      !method ||
      locationError ||
      unknown ||
      result ||
      pickupDate < dateIn(0)
    )
      return;
    const token = getAuthToken();
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 25000);
    setLoading(true);
    setBusy?.(true);
    let sent = false;
    try {
      const profile = await getCustomerProfile(signal);
      if (profile?.id !== session.userId || getAuthToken() !== token)
        throw new Error("Account changed. Sign in again.");
      const driver = withDriver
        ? (await directory?.refresh(true))?.find((d) => d.id === driverId)
        : null;
      if (withDriver && !driver)
        throw new Error("Driver unavailable. Choose another driver.");
      signal.throwIfAborted();
      const latest = await estimateCustomerBooking(input, signal);
      signal.throwIfAborted();
      if (getAuthToken() !== token)
        throw new Error("Account changed. Sign in again.");
      if (
        Object.keys(estimate).some(
          (k) =>
            latest[k as keyof BookingEstimateResponse] !==
            estimate[k as keyof BookingEstimateResponse],
        )
      ) {
        setQuote({
          input,
          value: latest,
          error: "Pricing changed. Review the updated estimate.",
        });
        setConsent(false);
        return;
      }
      sent = true;
      const booking = await createCustomerBooking(
        {
          ...input,
          promoCode: latest.appliedPromoCode ?? null,
          hubId: selectedHub,
          pickupLocation:
            fulfilment === "Doorstep delivery" ? address.trim() : null,
          driverEmploymentType: driver?.employmentType ?? null,
          paymentMethod: method,
        },
        session.userId,
        signal,
      );
      if (request.current !== controller) return;
      if (getAuthToken() !== token)
        throw new BookingOutcomeUnknown("Account changed.");
      setResult(booking);
      window.dispatchEvent(new Event("customer-billing-updated"));
      directory?.select("");
      billing?.refresh();
      if (withDriver) void directory?.refresh(true);
    } catch (err) {
      if (request.current !== controller) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast(
          "warning",
          "Session expired",
          "Sign in again and check My bookings.",
        );
        return;
      }
      if (sent) {
        billing?.refresh();
        if (err instanceof BookingOutcomeUnknown) setUnknown(err.message);
      }
      setConsent(false);
      setQuote({ input, error: requestMessage(err, signal.aborted) });
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
        setBusy?.(false);
      }
    }
  }

  if (result) {
    const confirmed =
      result.status === "Active" || result.status === "Upcoming";
    const verified = billing?.ledger?.bookings.get(result.id);
    const canPay =
      verified &&
      eligibleRental(verified) &&
      !billing?.ledger?.blocked.has(result.id) &&
      verified.amount === result.amount &&
      verified.deposit === result.deposit &&
      verified.paymentStatus === result.paymentStatus;
    return (
      <div className="booking-success" style={{ overflowWrap: "anywhere" }}>
        {confirmed && <CheckCircle2 size={30} />}
        <h3>
          {confirmed ? "Booking confirmed" : "Booking status: " + result.status}
        </h3>
        <p>
          {result.id} | {result.customerName ?? session?.name} | {result.status}
        </p>
        <div className="detail-list" style={{ textAlign: "left" }}>
          <div>
            <span>Bike</span>
            <b>
              {result.bikeName ?? bike.name} | {bike.regNo}
            </b>
          </div>
          <div>
            <span>Rental</span>
            <b>
              {result.start} to {result.end} ({duration}{" "}
              {duration === 1 ? "day" : "days"})
            </b>
          </div>
          <div>
            <span>{result.fulfilment}</span>
            <b>
              {result.hubId} {result.address}
            </b>
          </div>
          <div>
            <span>Driver</span>
            <b>
              {result.withDriver
                ? (result.driverName ?? result.driverId ?? "No driver assigned")
                : "Without driver"}
            </b>
          </div>
          <div>
            <span>Selected method</span>
            <b>{method}</b>
          </div>
          {result.driverId && <AssignedDriverDetails id={result.driverId} />}
          <div>
            <span>Total incl. deposit</span>
            <b>{money(rentalTotal(result))}</b>
          </div>
          <div>
            <span>Payment status from server</span>
            <b>{result.paymentStatus}</b>
          </div>
        </div>
        {result.paymentStatus === "Paid" && (
          <p>
            The server recorded this booking as paid. No transfer was initiated
            here.
          </p>
        )}
        {billing?.error && (
          <p role="alert">
            Could not verify payment history. Review payments before continuing.
          </p>
        )}
        <div className="row" style={{ flexWrap: "wrap" }}>
          <Link
            className="btn btn-primary"
            to="/customer/bookings"
            state={{ detailsId: result.id }}
            onClick={close}
          >
            View my bookings
          </Link>
          <CancelBookingButton booking={result} onCancelled={close}/>
          <Link
            className="btn btn-ghost"
            to="/customer/payments"
            onClick={close}
            state={canPay ? { bookingId: result.id, method } : null}
          >
            {canPay ? "Continue to payment" : "Review payments"}
          </Link>
          <Link className="btn btn-ghost" to="/customer" onClick={close}>
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="booking-form" onSubmit={(e) => e.preventDefault()}>
      <div className="booking-grid">
        <fieldset
          className="booking-main"
          style={{ minWidth: 0, border: 0, margin: 0, padding: 0 }}
          disabled={busy || !!unknown}
        >
          <span className="form-section-label">Catalogue tariffs</span>
          <div className="plan-pills">
            {tariffs.map(({ label, rate, days }) => (
              <button
                type="button"
                key={label}
                disabled={!days || !pickupDate}
                className={days && duration === days ? "active" : ""}
                title={
                  days ? "Set duration to " + days + " days" : "Whole days only"
                }
                onClick={() =>
                  setReturn(
                    new Date(Date.parse(pickupDate) + days * 86400000)
                      .toISOString()
                      .slice(0, 10),
                  )
                }
              >
                <b>{label}</b>
                <small>{money(rate)}</small>
              </button>
            ))}
          </div>
          <span className="form-section-label">Rental dates</span>
          <div className="form-row">
            <Field label="Pickup date" htmlFor="booking-start" required>
              <input
                id="booking-start"
                type="date"
                value={pickupDate}
                min={today}
                required
                onChange={(e) => setPickup(e.target.value)}
              />
            </Field>
            <Field label="Return date" htmlFor="booking-end" required>
              <input
                id="booking-end"
                type="date"
                value={returnDate}
                min={pickupDate || today}
                required
                onChange={(e) => setReturn(e.target.value)}
              />
            </Field>
          </div>
          <p className="field-hint">
            Daily billing at {money(bike.daily)} per day. Weekly and monthly
            tariffs are catalogue rates only.
          </p>
          <span className="form-section-label">Handover method</span>
          <div className="choice-cards">
            {(["Hub pickup", "Doorstep delivery"] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={fulfilment === option ? "active" : ""}
                onClick={() => setFulfilment(option)}
              >
                {option === "Hub pickup" ? (
                  <House size={18} />
                ) : (
                  <Truck size={18} />
                )}
                <b>{option}</b>
              </button>
            ))}
          </div>
          {fulfilment === "Hub pickup" ? (
            <Field label="Pickup hub" required>
              <select
                value={hubId}
                required
                onChange={(e) => {
                  setHubId(e.target.value);
                  setConsent(false);
                }}
              >
                <option value="">Select hub</option>
                {hubs.map((id) => {
                  const rows = fleet.filter((b) => b.hubId === id);
                  return (
                    <option key={id} value={id}>
                      {id} | {rows[0].area} |{" "}
                      {rows.filter((b) => b.status === "Available").length}{" "}
                      available
                    </option>
                  );
                })}
              </select>
            </Field>
          ) : (
            <Field label="Delivery address" required>
              <textarea
                rows={2}
                value={address}
                required
                onChange={(e) => {
                  setAddress(e.target.value);
                  setConsent(false);
                }}
              />
            </Field>
          )}
          {close && locationError && (
            <p role="alert" className="form-error">
              {locationError}
            </p>
          )}
          {directory && session?.role === "customer" && (
            <>
              <span className="form-section-label">Driver</span>
              <div className="choice-cards">
                <button
                  type="button"
                  className={!withDriver ? "active" : ""}
                  onClick={() => {
                    setWithDriver(false);
                    directory.select("");
                  }}
                >
                  Without driver
                </button>
                <button
                  type="button"
                  className={withDriver ? "active" : ""}
                  onClick={() => setWithDriver(true)}
                >
                  With driver
                </button>
              </div>
              {withDriver && <DriverSelection compact booking />}
            </>
          )}
          <div className="promo-row" style={{ flexWrap: "wrap" }}>
            <div className="input-icon">
              <Tag size={16} />
              <input
                placeholder="Promo code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (!e.target.value.trim()) setPromo(null);
                }}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={
                !code.trim() || calculating || code.trim() === promoCode
              }
              onClick={() => setPromo(code.trim())}
            >
              Apply
            </button>
            {(code || promoCode) && (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setCode("");
                  setPromo(null);
                }}
              >
                Remove
              </button>
            )}
          </div>
          {estimate?.appliedPromoCode && (
            <div className="applied-code">
              {estimate.appliedPromoCode} applied
            </div>
          )}
        </fieldset>
        <aside
          className="booking-summary"
          aria-live="polite"
          style={{ minWidth: 0 }}
        >
          <div className="bs-bike">
            <BikeImage src={bike.image} alt={bike.name} />
            <div>
              <strong>{bike.name}</strong>
              <small>
                {bike.brand} {bike.model} | {bike.regNo}
              </small>
              <small>
                {bike.id} {bike.battery != null && "| " + bike.battery + "%"} | {bike.hubId}
              </small>
              <span>{estimate ? "Available" : bike.area}</span>
            </div>
          </div>
          {calculating && (
            <div
              className="skeleton-card"
              role="status"
              aria-label="Calculating estimate"
            />
          )}
          {estimate && (
            <div className="bs-lines">
              <div>
                <span>
                  Rental ({estimate.days} {estimate.days === 1 ? "day" : "days"}
                  )
                </span>
                <b>{money(estimate.bikeRentalAmount)}</b>
              </div>
              <div>
                <span>Driver</span>
                <b>{money(estimate.driverCharge)}</b>
              </div>
              <div>
                <span>Delivery</span>
                <b>{money(estimate.deliveryFee)}</b>
              </div>
              <div>
                <span>GST</span>
                <b>{money(estimate.gstAmount)}</b>
              </div>
              <div>
                <span>Discount</span>
                <b>{money(estimate.discountAmount)}</b>
              </div>
              <div>
                <span>Rental total</span>
                <b>{money(estimate.totalRentalAmount)}</b>
              </div>
              <div>
                <span>Deposit</span>
                <b>{money(estimate.depositAmount)}</b>
              </div>
              <div className="total">
                <span>Total payable</span>
                <b>{money(estimate.totalPayable)}</b>
              </div>
            </div>
          )}
          {(validation || current?.error) && (
            <p role="alert" className="form-error boxed">
              {validation || current?.error}
            </p>
          )}
          {unknown && (
            <p className="form-error" role="alert">
              {unknown}
            </p>
          )}
          {unknown ? (
            <Link to="/customer/bookings" onClick={close}>
              Booking status could not be verified. Check My bookings before
              trying again.
            </Link>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                disabled={!input || busy || calculating}
                onClick={() => setRevision((n) => n + 1)}
              >
                {calculating ? (
                  <>
                    <Loader2 size={15} className="spin" /> Calculating...
                  </>
                ) : current?.error ? (
                  "Retry"
                ) : (
                  "Calculate Estimate"
                )}
              </button>
              {close && estimate && (
                <>
                  <p
                    className="field-hint"
                    style={{ overflowWrap: "anywhere" }}
                  >
                    {pickupDate} to {returnDate} | {fulfilment} | {selectedHub}{" "}
                    {fulfilment === "Doorstep delivery" && address.trim()} |{" "}
                    {withDriver ? directory?.selected?.name : "Without driver"}
                  </p>
                  <label className="field">
                    <span className="field-label">
                      Payment method on record
                    </span>
                    <select
                      required
                      disabled={busy}
                      value={method}
                      onChange={(e) => {
                        setMethod(e.target.value);
                        setConsent(false);
                      }}
                    >
                      <option value="">Select method</option>
                      {rentalMethods.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label className="consent-row">
                    <input
                      type="checkbox"
                      checked={consent}
                      disabled={busy}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    <span>
                      I authorize a real booking. The server records it as paid
                      without verifying a transfer.
                    </span>
                  </label>
                </>
              )}
              {close ? (
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={confirm}
                  disabled={
                    !estimate ||
                    !!locationError ||
                    !consent ||
                    !method ||
                    busy ||
                    (withDriver && directory?.loading)
                  }
                >
                  {busy ? (
                    <>
                      <Loader2 size={15} className="spin" /> Confirming...
                    </>
                  ) : (
                    "Confirm booking"
                  )}
                </button>
              ) : (
                <Link
                  className="btn btn-primary btn-block"
                  to={"/bikes/" + encodeURIComponent(bike.id)}
                  state={{ rental: { bikeId: bike.id, pickupDate, returnDate } }}
                >
                  View bike and book
                </Link>
              )}
            </>
          )}
        </aside>
      </div>
    </form>
  );
}
