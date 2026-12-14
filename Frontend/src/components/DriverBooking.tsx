import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Loader2, Truck } from "lucide-react";
import { useApp } from "../context/AppContext";
import { money, useCustomerPayments } from "../context/CustomerPaymentsContext";
import { useDrivers } from "../context/CustomerDrivers";
import { ApiError, getAuthToken } from "../services/adminApi";
import { bookWithDriver, estimateDriverRental, getCustomerProfile, rentalMethods, type DriverEstimate, type DriverRental } from "../services/customerApi";
import { DriverSelection } from "./DriverSelection";

type Props = Omit<DriverRental, "driverId" | "returnDate"> & {
  days: number;
  location: string;
  back: () => void;
  close: () => void;
  setBusy: (busy: boolean) => void;
};

export function DriverBooking({ bikeId, pickupDate, days, fulfilment, promoCode, location, back, close, setBusy }: Props) {
  const { session, logout, toast } = useApp();
  const directory = useDrivers()!;
  const billing = useCustomerPayments();
  const [quote, setQuote] = useState<{ driverId: string; estimate: DriverEstimate }>();
  const [method, setMethod] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [unknown, setUnknown] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof bookWithDriver>>>();
  const request = useRef<AbortController | null>(null);
  const [busy, setLoading] = useState(false);
  const selected = directory.selected;
  const estimate = quote?.driverId === selected?.id ? quote?.estimate : undefined;
  const end = new Date(pickupDate);
  end.setUTCDate(end.getUTCDate() + days);
  const returnDate = end.toISOString().slice(0, 10);

  useEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, []);
  useEffect(() => {
    setQuote(undefined);
    setConsent(false);
  }, [selected?.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (request.current || !selected || !session || unknown || result) return;
    const input = { bikeId, pickupDate, returnDate, fulfilment, driverId: selected.id, promoCode };
    const token = getAuthToken();
    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    const timer = setTimeout(() => controller.abort(), 25000);
    setLoading(true);
    setBusy(true);
    setError("");
    let sent = false;
    try {
      if (!estimate) {
        const value = await estimateDriverRental(input, signal);
        if (getAuthToken() === token && !signal.aborted) setQuote({ driverId: selected.id, estimate: value });
        return;
      }
      if (!consent || !method) return;
      const profile = await getCustomerProfile(signal);
      if (profile?.id !== session.userId || getAuthToken() !== token) throw new Error("Account changed. Sign in again.");
      const available = await directory.refresh(true);
      if (!available.some(d => d.id === input.driverId)) {
        throw new Error("Could not verify this driver's availability. Refresh and select an available driver.");
      }
      signal.throwIfAborted();
      if (getAuthToken() !== token) throw new Error("Account changed. Sign in again.");
      const latest = await estimateDriverRental(input, signal);
      if (latest.totalPayable !== estimate.totalPayable || latest.driverCharge !== estimate.driverCharge ||
          latest.bikeName !== estimate.bikeName) {
        setQuote({ driverId: selected.id, estimate: latest });
        setConsent(false);
        throw new Error("The estimate changed. Review the new total before confirming.");
      }
      signal.throwIfAborted();
      if (getAuthToken() !== token) throw new Error("Account changed. Sign in again.");
      sent = true;
      const confirmed = await bookWithDriver(input, session.userId, location, method, signal);
      if (getAuthToken() !== token || signal.aborted) return;
      setResult(confirmed);
      directory.select("");
      billing.refresh();
      void directory.refresh(true);
    } catch (err) {
      if (request.current !== controller) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again and check My bookings.");
        return;
      }
      if (sent) {
        billing.refresh();
        void directory.refresh(true);
        if (!(err instanceof ApiError) || err.status >= 500 || err.status === 409) setUnknown(true);
      }
      setError(signal.aborted ? "Request timed out." : err instanceof TypeError ? "Connection interrupted." :
        err instanceof Error ? err.message : "Booking could not be confirmed.");
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
        setBusy(false);
      }
    }
  }

  if (result) return <div className="booking-success">
    <CheckCircle2 size={30} /><h3>Driver assigned</h3>
    <p>{result.driverName} · {result.driverId} · Booking {result.id}</p>
    <Link className="btn btn-primary" to="/customer/bookings" onClick={close}>View my bookings</Link>
  </div>;

  return <form className="booking-form" onSubmit={submit}>
    <div className="booking-grid">
      <fieldset className="booking-main" style={{ minWidth: 0, border: 0, padding: 0 }} disabled={busy || unknown}>
        <DriverSelection compact booking />
      </fieldset>
      <aside className="booking-summary">
        <strong>{estimate?.bikeName ?? bikeId} · {fulfilment}</strong>
        <p>{pickupDate} – {returnDate}</p>
        {estimate && <div className="bs-lines">
          <div><span>Rental</span><b>{money(estimate.bikeRentalAmount)}</b></div>
          <div><span>Driver</span><b>{money(estimate.driverCharge)}</b></div>
          <div><span>Delivery</span><b>{money(estimate.deliveryFee)}</b></div>
          <div><span>GST</span><b>{money(estimate.gstAmount)}</b></div>
          <div><span>Discount</span><b>{money(estimate.discountAmount)}</b></div>
          <div><span>Deposit</span><b>{money(estimate.depositAmount)}</b></div>
          <div className="total"><span>Total</span><b>{money(estimate.totalPayable)}</b></div>
        </div>}
        {estimate && <>
          <label className="field"><span className="field-label">Payment method on record</span>
            <select required disabled={busy} value={method} onChange={e => setMethod(e.target.value)}>
              <option value="">Select method</option>{rentalMethods.map(m => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="consent-row">
            <input type="checkbox" checked={consent} disabled={busy} onChange={e => setConsent(e.target.checked)} />
            <span>I authorize a real booking and driver assignment. The server records this booking as paid without verifying a transfer.</span>
          </label>
        </>}
        {error && <p role="alert" className="form-error boxed">{error}</p>}
        {unknown ? <Link className="link-btn" to="/customer/bookings" onClick={close}>Assignment unknown. Check bookings before retrying.</Link> :
          <button className="btn btn-primary btn-block" disabled={busy || directory.loading || !selected || (!!estimate && (!consent || !method))}>
            {busy ? <Loader2 size={15} className="spin" /> : <Truck size={15} />}
            {estimate ? "Confirm booking with driver" : "Review estimate"}
          </button>}
        <button type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={back}>Back to rental details</button>
      </aside>
    </div>
  </form>;
}
