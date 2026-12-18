import { useEffect, useRef, useState } from "react";
import { Loader2, Wallet } from "lucide-react";
import { Modal } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import type { Payment } from "../../data/seed";
import { adminApi, ApiError, getAuthToken, type AdminBooking } from "../../services/adminApi";
import { bookingMoney } from "../../utils/bookingMetrics";

export function settlementBlock(booking: AdminBooking, payments: Payment[]) {
  if (booking.paymentStatus === "Paid") return "This booking is already paid.";
  if (booking.paymentStatus !== "Pending" || !booking.status || booking.status === "Cancelled")
    return "This booking is not eligible for settlement.";
  // The server overwrites every linked payment, including its payment date.
  if (payments.some(p => p.status === "Refunded" || p.type === "Refund"))
    return "This booking has a refund. Review its payments before proceeding.";
  if (payments.length && payments.every(p => p.status === "Paid"))
    return "All linked payments are already paid.";
  return "";
}

function errorMessage(err: unknown) {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.name === "TimeoutError") return "The request timed out.";
  if (err instanceof TypeError) return "Network or CORS error. Check the connection and API tunnel.";
  return "The server response could not be verified.";
}

interface SettlementProps {
  booking: AdminBooking;
  customer: string;
  bike: string;
  duration: string;
  onCancel: () => void;
  onVerified: (latest?: AdminBooking) => void;
}

export function SettlementConfirmation({ booking, customer, bike, duration, onCancel, onVerified }: SettlementProps) {
  const { session, logout, toast, refreshAdminData } = useApp();
  const [payments, setPayments] = useState<Payment[]>();
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const locked = useRef(false);
  const verification = useRef<AbortController | null>(null);
  const id = booking.id;
  const token = getAuthToken();

  useEffect(() => {
    if (session?.role !== "admin" || !token) return;
    const controller = new AbortController();
    verification.current = controller;
    adminApi.getBookingPayments(id, controller.signal).then(rows => {
      if (!controller.signal.aborted && token === getAuthToken()) setPayments(rows);
    }).catch(err => {
      if (controller.signal.aborted || token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) return logout();
      setError(errorMessage(err));
    });
    return () => controller.abort();
  }, [id, session?.role, token, logout]);

  const block = error || settlementBlock(booking, payments ?? []);
  const cancel = () => { if (!locked.current) onCancel(); };

  async function confirm() {
    if (locked.current || block || !payments || !token || session?.role !== "admin" || getAuthToken() !== token) return;
    locked.current = true;
    setProgress("Checking booking…");
    let submitted = false;
    let failure = "";
    let message = "";
    try {
      const signal = verification.current?.signal;
      if (!signal || signal.aborted) return;
      const [fresh, currentPayments] = await Promise.all([
        adminApi.getAdminBookingById(id, signal),
        adminApi.getBookingPayments(id, signal),
      ]);
      if (signal.aborted || token !== getAuthToken()) return;
      const reason = settlementBlock(fresh, currentPayments);
      if (reason || JSON.stringify(fresh) !== JSON.stringify(booking) ||
          JSON.stringify(payments) !== JSON.stringify(currentPayments)) {
        toast("warning", "Booking changed", reason || "Review the latest details before settling.");
        onVerified(fresh);
        await refreshAdminData();
        return;
      }
      submitted = true;
      setProgress("Settling booking…");
      const result = await adminApi.settleAdminBooking(id);
      if (typeof result.message === "string") message = result.message.trim();
    } catch (err) {
      if (token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) return logout();
      failure = errorMessage(err);
      if (!submitted) {
        setError(failure);
        locked.current = false;
        setProgress("");
        return;
      }
    }
    if (token !== getAuthToken()) return;
    // A lost POST response can still mean the write committed. Only retry reads.
    setProgress("Verifying settlement…");
    const [detail, list, overview, reports] = await Promise.allSettled([
      adminApi.getAdminBookingById(id), refreshAdminData(), adminApi.getOverview(), adminApi.getAdminReports(),
    ]);
    if (token !== getAuthToken()) return;
    const results = [detail, list, overview, reports];
    if (results.some(r => r.status === "rejected" && r.reason instanceof ApiError && r.reason.status === 401))
      return logout();
    const latest = detail.status === "fulfilled" ? detail.value : undefined;
    if (latest?.paymentStatus === "Paid") {
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("evhub-bookings");
        channel.postMessage("payment");
        channel.close();
      }
      toast(failure ? "warning" : "success", "Booking paid", message || (failure ? failure + " The latest booking shows Paid." : id));
    } else {
      toast("warning", "Settlement not confirmed",
        [failure || message, "Latest payment status", latest?.paymentStatus || "unavailable",
          "Review payments before any further action."].filter(Boolean).join(" · "));
    }
    if (results.some(r => r.status === "rejected"))
      toast("warning", "Refresh incomplete", "Some records could not be refreshed. Check the latest data before continuing.");
    onVerified(latest);
  }

  return <Modal open onClose={cancel} title="Confirm Booking Settlement" size="md" icon={Wallet}
    footer={<>
      <button className="btn btn-ghost" disabled={!!progress} onClick={cancel}>Cancel</button>
      <button className="btn btn-primary" disabled={!!progress || !!block || !payments || !token || session?.role !== "admin"}
        onClick={() => void confirm()}>
        {progress ? <span role="status"><Loader2 className="spin" size={14}/> {progress}</span> : "Confirm Settlement"}
      </button>
    </>}>
    <p>Are you sure you want to settle this booking? Please verify the booking and payment details before proceeding.</p>
    <div className="detail-list" style={{overflowWrap:"anywhere", marginBlock:14}}>
      {Object.entries({
        "Booking ID":id, Customer:customer, Bike:bike, Duration:duration,
        "Booking amount":bookingMoney(booking.amount), "Driver charge (included)":bookingMoney(booking.driverCharge),
        "Security deposit":bookingMoney(booking.deposit), "Payment status":booking.paymentStatus,
      }).map(([key,value]) => <div key={key}><span>{key}</span><b>{value || "—"}</b></div>)}
    </div>
    {block ? <p role="alert">{block}</p> : !payments ? <p role="status">Checking linked payments…</p> : <>
      {payments.map(p => <div className="metric-row" key={p.id}>
        <span>{p.type} · {p.id} · {p.status === "Pending" ? "Outstanding" : p.status}</span><b>{bookingMoney(p.amount)}</b>
      </div>)}
      <p className="info-strip">Settlement marks the booking and all linked payments as paid and updates their payment dates. The API provides no separate final total or refund.</p>
    </>}
  </Modal>;
}
