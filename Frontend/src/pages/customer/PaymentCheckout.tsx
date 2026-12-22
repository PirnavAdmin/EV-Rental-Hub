import { AssignedDriverDetails } from "../../components/DriverSelection";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { Modal, StatusBadge } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { money, useCustomerPayments } from "../../context/CustomerPaymentsContext";
import { ApiError, getAuthToken, TOKEN_KEY } from "../../services/adminApi";
import {
  validPaymentId, createCustomerPayment, eligibleRental, loadCustomerBilling, rentalMethods, rentalTotal,
  type BillingBooking, type CustomerPayment,
} from "../../services/customerApi";

type Outcome = {
  booking: BillingBooking;
  record?: CustomerPayment;
  priorIds: Set<string>;
  message?: string;
  changed?: boolean;
  submittedMethod?: string;
};

function confirmation(status: string | null) {
  switch (status) {
    case "Pending": return "Payment request created successfully. Awaiting payment confirmation.";
    case "Failed": return "The backend reports a failed payment.";
    default: return "Record returned by the server. Transfer of funds has not been verified.";
  }
}

export function PaymentCheckout() {
  const { checkout, setCheckout, ledger, bookingPayments, refresh, loading, error } = useCustomerPayments();
  const { session, logout, toast } = useApp();
  const [method, setMethod] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const selection = location.state;
    if (location.pathname !== "/customer/payments" || !selection?.bookingId || !ledger || loading) return;
    const row = ledger.bookings.get(selection.bookingId);
    if (row && eligibleRental(row) && !ledger.blocked.has(row.id)) {
      setMethod(rentalMethods.find(m => m === selection.method) ?? "");
      setCheckout(row.id);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location, ledger, loading, navigate, setCheckout]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [outcome, setOutcome] = useState<Outcome>();
  const submitting = useRef<AbortController | null>(null);
  // A lost response may still mean the server committed. Do not issue another POST on refresh.
  const uncertain = useRef(new Set<string>());

  useEffect(() => {
    function cancel() {
      submitting.current?.abort();
      submitting.current = null;
    }
    const changed = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY || e.key === null) {
        cancel();
        uncertain.current.clear();
        setOutcome(undefined);
        setBusy(false);
        setMethod("");
        setProblem("");
      }
    };
    window.addEventListener("storage", changed);
    return () => {
      cancel();
      window.removeEventListener("storage", changed);
    };
  }, []);

  if (checkout == null) return null;
  const booking = outcome?.booking ?? ledger?.bookings.get(checkout);
  const records = bookingPayments(checkout);
  const existing = records.find(p => p.status !== "Failed");
  const result = outcome && (records.find(p => p.id === outcome.record?.id) ??
    records.find(p => !outcome.priorIds.has(p.id) && p.type === "Rental" &&
      p.method === outcome.submittedMethod && p.amount === rentalTotal(outcome.booking)) ?? outcome.record);
  const choices = [...(ledger?.bookings.values() ?? [])].filter(b => eligibleRental(b) || b.id === checkout);
  const canSubmit = booking && eligibleRental(booking) && ledger?.complete && !ledger.blocked.has(booking.id) &&
    !uncertain.current.has(booking.id) && !outcome && !loading;
  const close = () => {
    if (submitting.current) return;
    setCheckout(null);
    setMethod("");
    setProblem("");
    setOutcome(undefined);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting.current || !canSubmit || !booking || !session || booking.customerId !== session.userId) return;
    if (!rentalMethods.some(m => m === method)) {
      setProblem("Select a payment method.");
      return;
    }
    const token = getAuthToken();
    const controller = new AbortController();
    submitting.current = controller;
    setBusy(true);
    setProblem("");
    let sent = false;
    const priorIds = new Set(records.map(p => p.id));
    const timer = window.setTimeout(() => controller.abort(), 20000);
    const current = () => submitting.current === controller && getAuthToken() === token;
    const submitOnce = async () => {
      const latest = await loadCustomerBilling(session.userId, controller.signal);
      if (!current()) return;
      controller.signal.throwIfAborted();
      const fresh = latest.bookings.get(booking.id);
      if (!latest.complete || !fresh || !eligibleRental(fresh) || latest.blocked.has(booking.id) ||
          fresh.amount !== booking.amount || fresh.deposit !== booking.deposit ||
          fresh.bikeId !== booking.bikeId || fresh.start !== booking.start || fresh.end !== booking.end ||
          fresh.plan !== booking.plan) {
        setOutcome({ booking, priorIds, changed: true, message: "Booking or payment details changed. Review the updated history before continuing." });
        refresh();
        return;
      }
      sent = true;
      const record = await createCustomerPayment({
        bookingId: fresh.id, method, type: "Rental", status: "Pending",
      }, controller.signal);
      if (!current()) return;
      if (record.customer !== latest.customerName || priorIds.has(record.id) || record.amount !== rentalTotal(fresh)) {
        throw new Error("The returned record could not be verified.");
      }
      if (record.status !== "Failed") uncertain.current.add(booking.id);
      setOutcome({ booking, record, priorIds });
      window.dispatchEvent(new Event("customer-billing-updated"));
      refresh();
    };
    try {
      if (navigator.locks) {
        await navigator.locks.request("evhub-customer-payment", { ifAvailable: true }, async lock => {
          if (!lock) { setProblem("Another checkout is in progress. Check history before continuing."); return; }
          await submitOnce();
        });
      } else await submitOnce();
    } catch (err) {
      if (!current()) return;
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in and check payment history before trying again.");
        return;
      }
      const detail = controller.signal.aborted ? "Request timed out." :
        err instanceof TypeError ? "Connection interrupted. Check the network, tunnel or CORS." :
        err instanceof Error ? err.message : "Request unavailable.";
      if (sent && ![400, 403, 404, 422, 429].includes(status)) {
        uncertain.current.add(booking.id);
        setOutcome({ booking, priorIds, submittedMethod: method, message: detail + " Submission status unknown. Check history or contact support before retrying." });
        window.dispatchEvent(new Event("customer-billing-updated"));
        refresh();
      } else {
        setProblem(status === 403 ? "You do not have access to this booking." :
          status === 404 && !detail.includes("ngrok") && !detail.includes("NGROK") ? "Booking or payment endpoint unavailable." : detail);
      }
    } finally {
      window.clearTimeout(timer);
      if (submitting.current === controller) {
        submitting.current = null;
        setBusy(false);
      }
    }
  }

  const record = outcome ? result : existing;
  return (
    <Modal open onClose={close} title={outcome ? "Payment request" : "Rental checkout"} size="md" icon={CreditCard}
      subtitle="Create a pending record. No funds are transferred here."
      footer={outcome ? <>
        <Link className="btn btn-ghost" to="/customer" onClick={close}>Back to dashboard</Link>
        <Link className="btn btn-ghost" to="/customer/bookings" state={{ detailsId: outcome.booking.id }} onClick={close}>View booking</Link>
        {record && validPaymentId(record.id) && <Link className="btn btn-ghost" to="/customer/payments"
          state={{ paymentId: record.id }} onClick={close}>View payment details</Link>}
        <Link className="btn btn-primary" to="/customer/payments" onClick={close}>View payment history</Link>
      </> : <>
        {existing && validPaymentId(existing.id) && <Link className="btn btn-ghost" to="/customer/payments"
          state={{ paymentId: existing.id }} onClick={close}>View payment details</Link>}
        <button className="btn btn-ghost" disabled={busy} onClick={close}>Close</button>
        <button className="btn btn-primary" type="submit" form="rental-checkout" disabled={!canSubmit || busy}>
          {busy ? <><Loader2 className="spin" size={15} /> Submitting…</> : "Create payment request"}
        </button>
      </>}>
      <form id="rental-checkout" onSubmit={submit} aria-busy={busy}>
        {!outcome && <label className="field"><span className="field-label">Rental booking</span>
          <select value={checkout} disabled={busy} required onChange={e => {
            setCheckout(e.target.value); setMethod(""); setProblem("");
          }}>
            <option value="">Select booking</option>
            {choices.map(b => <option key={b.id} value={b.id}>{b.id} · {b.bikeName ?? b.bikeId}</option>)}
          </select>
        </label>}
        {!choices.length && !outcome && <p>No eligible rental bookings. Only active or upcoming rentals with pending or failed billing can be selected.</p>}
        {booking && <div className="bs-lines">
          <div><span>Booking ID</span><b>{booking.id}</b></div>
          <div><span>Bike</span><b>{booking.bikeName ?? "—"} · {booking.bikeId ?? "—"}</b></div>
          <div><span>Driver</span><b>{booking.driverName ?? booking.driverId ?? "No driver assigned"}</b></div>
          {booking.driverId && <AssignedDriverDetails id={booking.driverId}/>}
          {booking.driverCharge != null && <div><span>Driver charge included in rental</span><b>{money(booking.driverCharge)}</b></div>}
          <div><span>Plan</span><b>{booking.plan ?? "—"}</b></div>
          <div><span>Rental period</span><b>{booking.start ?? "—"} – {booking.end ?? "—"}</b></div>
          <div><span>Rental amount</span><b>{money(booking.amount)}</b></div>
          <div><span>Deposit</span><b>{money(booking.deposit)}</b></div>
          <div className="total"><span>Booking total</span><b>{money(rentalTotal(booking))}</b></div>
        </div>}
        {canSubmit && <label className="field"><span className="field-label">Payment method</span>
          <select disabled={busy} value={method} required onChange={e => { setMethod(e.target.value); setProblem(""); }}>
            <option value="">Select method</option>
            {rentalMethods.map(m => <option key={m}>{m}</option>)}
          </select>
          <span className="field-hint">Rental · Initial status Pending</span>
        </label>}
        {record && <div className="bs-lines">
          <div><span>Payment ID</span><b>{record.id}</b></div>
          <div><span>Category</span><b>{record.type ?? "—"}</b></div>
          <div><span>Method</span><b>{record.method ?? "—"}</b></div>
          <div><span>Payment date</span><b>{record.date ?? "—"}</b></div>
          <div><span>Record amount</span><b>{money(record.amount)}</b></div>
          <div><span>Status</span><StatusBadge status={record.status ?? "Unavailable"} /></div>
        </div>}
        {outcome && <p role="status">{result && !outcome.changed ? confirmation(result.status) : outcome.message}</p>}
        {outcome && loading && <p role="status">Refreshing bookings and payment history…</p>}
        {outcome && error && <button className="btn btn-ghost" type="button" onClick={refresh}>Refresh history</button>}
        {!outcome && booking && !canSubmit && <div className="info-strip"><ShieldCheck size={15} />
          {existing ? "A payment record already exists. Check history for updates." :
            "A new request is unavailable. Check your booking and payment history or contact support."}
        </div>}
        {(problem || error) && <div role="alert" className="form-error boxed">{problem || error}</div>}
      </form>
    </Modal>
  );
}
