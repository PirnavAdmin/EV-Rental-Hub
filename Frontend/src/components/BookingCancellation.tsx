import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { useApp, formatDate } from "../context/AppContext";
import { money, useCustomerPayments } from "../context/CustomerPaymentsContext";
import { ApiError, getAuthToken } from "../services/adminApi";
import {
  canCancelBooking, cancelCustomerBooking, getCustomerBookingById, rentalTotal,
  type CancelledBooking, type CustomerBookingRecord,
} from "../services/customerApi";
import { BikeImage } from "./bikes";
import { rentalDuration } from "../pages/customer/paymentSummary";
import { Modal, StatusBadge } from "./ui";

type Selection = { booking: CustomerBookingRecord; onCancelled?: (result: CancelledBooking) => void };
const Cancellation = createContext<{
  open: (selection: Selection) => void;
  busy: boolean;
} | null>(null);

export function CancelBookingButton({ booking, onCancelled, compact }: Selection & { compact?: boolean }) {
  const { session } = useApp();
  const dialog = useContext(Cancellation);
  if (!dialog || session?.role !== "customer" || !canCancelBooking(booking, session.userId)) return null;
  return <button type="button" className={compact ? "link-btn" : "btn btn-ghost btn-sm"}
    disabled={dialog.busy} aria-label={"Cancel booking " + booking.id}
    onClick={() => dialog.open({ booking, onCancelled })}>Cancel Booking</button>;
}

export function BookingCancellationProvider({ children }: { children: ReactNode }) {
  const { session, toast, logout } = useApp();
  const billing = useCustomerPayments();
  const [selection, setSelection] = useState<Selection>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const awaitingRefresh = useRef(false);
  const booking = selection?.booking;
  useEffect(() => () => { request.current?.abort(); }, []);
  useEffect(() => {
    if (!awaitingRefresh.current || billing.loading) return;
    awaitingRefresh.current = false;
    if (billing.error) toast("warning", "Booking cancelled, but some details could not be refreshed.");
  }, [billing.loading, billing.error, billing.updated, toast]);
  function close() {
    if (request.current) return;
    setSelection(undefined);
    setError("");
  }
  useEffect(() => {
    if (!selection) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.stopImmediatePropagation(); close(); }
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [selection]);

  async function confirm() {
    if (!booking || request.current || session?.role !== "customer" || !canCancelBooking(booking, session.userId)) return;
    const controller = new AbortController();
    const token = getAuthToken();
    const current = () => !controller.signal.aborted && token === getAuthToken();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const cancel = () => cancelCustomerBooking(booking.id, controller.signal, booking);
      const result = navigator.locks
        ? await navigator.locks.request("evhub-customer-payment", { ifAvailable: true }, lock => {
            if (!lock) throw new Error("Another booking or payment operation is in progress.");
            return cancel();
          })
        : await cancel();
      if (!current()) return;
      toast("success", "Booking cancelled successfully.", result.id);
      let latest = result;
      try {
        const refreshed = await getCustomerBookingById(result.id, controller.signal, session.userId);
        if (refreshed.status !== "Cancelled") throw new Error("Booking status changed.");
        latest = { ...refreshed, status: refreshed.status };
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) throw err;
        if (current()) toast("warning", "Booking cancelled, but some details could not be refreshed.");
      }
      if (!current()) return;
      setSelection(undefined);
      selection?.onCancelled?.(latest);
      awaitingRefresh.current = true;
      window.dispatchEvent(new Event("customer-fleet-changed"));
      window.dispatchEvent(new CustomEvent("customer-billing-updated", { detail: { cancelledId: latest.id } }));
      if (!billing.ledger) billing.refresh();
      if (latest.paymentStatus === "Refunded") {
        toast("info", "Payment record marked Refunded", "Check your payment provider for receipt of funds.");
      }
    } catch (err) {
      if (!current()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to check the booking.");
        return;
      }
      const message = err instanceof Error ? err.message : "Unable to cancel booking.";
      setError(message);
      toast("warning", "Cancellation not confirmed", message);
      window.dispatchEvent(new Event("customer-billing-updated"));
    } finally {
      request.current = null;
      setBusy(false);
    }
  }

  return <Cancellation.Provider value={{ open: value => {
    if (!selection && !request.current && billing.checkout == null) setSelection(value);
  }, busy }}>
    {children}
    {booking && <Modal open title="Cancel Booking" icon={AlertTriangle} size="md" onClose={close}
      footer={<>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={close}>Keep Booking</button>
        <button type="button" className="btn btn-danger" disabled={busy || !!error} onClick={confirm}>
          {busy ? <><Loader2 size={15} className="spin"/> Cancelling Booking...</> : "Confirm Cancellation"}
        </button>
      </>}>
      <div aria-busy={busy} style={{ overflowWrap: "anywhere" }}>
        <p>Are you sure you want to cancel this booking? Please review the cancellation and refund policy before continuing.</p>
        <div style={{ height: 120, overflow: "hidden" }}>
          <BikeImage src={booking.bikeImage ?? ""} alt={booking.bikeName ?? "Bike"}/>
        </div>
        <div className="detail-list">
          <div><span>Booking ID</span><b>{booking.id}</b></div>
          <div><span>Bike</span><b>{booking.bikeName ?? booking.bikeId ?? "Unavailable"}</b></div>
          <div><span>Rental plan</span><b>{booking.plan ?? "Unavailable"}</b></div>
          <div><span>Pickup</span><b>{booking.start ? formatDate(booking.start) : "Unavailable"}</b></div>
          <div><span>Return</span><b>{booking.end ? formatDate(booking.end) : "Unavailable"}</b></div>
          <div><span>Duration</span><b>{rentalDuration(booking)}</b></div>
          <div><span>Total incl. deposit</span><b>{money(rentalTotal(booking))}</b></div>
          <div><span>Booking status</span><StatusBadge status={booking.status ?? "Unavailable"}/></div>
          <div><span>Payment status</span><StatusBadge status={booking.paymentStatus ?? "Unavailable"}/></div>
        </div>
        <p className="muted small">Only upcoming rentals can be cancelled here. Fees and refund eligibility are unavailable. Contact support before confirming if you need those terms. Cancellation does not confirm a refund.</p>
        {error && <div className="form-error boxed" role="alert">{error} Close and review the latest booking before trying again.</div>}
      </div>
    </Modal>}
  </Cancellation.Provider>;
}
