import { useEffect, useRef, useState } from "react";
import { useApp } from "../../context/AppContext";
import type { Payment } from "../../data/seed";
import { adminApi, ApiError, getAuthToken } from "../../services/adminApi";

export function canMarkPaid(p: Payment) {
  return p.status === "Pending" && p.amount > 0 && p.type !== "Refund" && p.method !== "Other";
}

export function canRefund(p: Payment) {
  return p.status === "Paid" && p.type !== "Refund" && p.amount > 0;
}

function samePayment(a: Payment, b: Payment) {
  return a.id === b.id && a.bookingId === b.bookingId && a.customer === b.customer &&
    a.method === b.method && a.type === b.type && a.amount === b.amount && a.date === b.date;
}

function requestError(err: unknown) {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.name === "TimeoutError") return "The payment request timed out.";
  if (err instanceof TypeError) return "Network or CORS error. Check your connection and API tunnel.";
  return "The server response could not be verified.";
}

export interface PaymentConfirmationProps {
  cancellationCharge?: number | null;
  payment: Payment;
  customer?: string;
  onBack: () => void;
  onFinish: () => void;
}

export function usePaymentAction({payment, onBack, onFinish}: PaymentConfirmationProps, operation: "paid" | "refund") {
  const refund = operation === "refund";
  const allowed = refund ? canRefund : canMarkPaid;
  const { session, logout, toast, refreshAdminData, setDb } = useApp();
  const [verified, setVerified] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const reportedStatus = useRef("");
  const locked = useRef(false);
  const preflight = useRef<AbortController | null>(null);
  useEffect(() => () => preflight.current?.abort(), []);
  const token = getAuthToken();
  const authorized = session?.role === "admin" && !!token;
  const eligible = authorized && verified && allowed(payment);
  const close = () => {
    if (!locked.current) (uncertain ? onFinish : onBack)();
  };

  // Only read after the write, even if its response was lost.
  async function verify(message = "", failure = "") {
    setProgress("Checking payment status…");
    const results = await Promise.allSettled([
      refreshAdminData(), adminApi.getOverview(), adminApi.getAdminReports(), adminApi.getAnalytics("6m"),
    ]);
    if (token !== getAuthToken()) return;
    if (results.some(r => r.status === "rejected" && r.reason instanceof ApiError && r.reason.status === 401))
      return logout();
    const [data, , reports] = results;
    if (reports.status === "fulfilled") setDb(prev => ({...prev, reports:reports.value}));
    const latest = data.status === "fulfilled" && data.value
      ? data.value.find(p => p.id === payment.id) : undefined;
    if (!latest) {
      setUncertain(true);
      setError([failure || (refund ? "" : message), "Payment status is unavailable. Check status again without resubmitting."].filter(Boolean).join(" "));
      locked.current = false;
      setProgress("");
      return;
    }
    const confirmed = refund ? latest.status === "Refunded" : latest.status === "Paid";
    const inProgress = refund && (latest.status === "Refund initiated" || latest.status === "Refund processing");
    if (refund && !confirmed && !inProgress && /^(refund )?(initiated|processing|refunded|completed)$/i.test(reportedStatus.current)) {
      setUncertain(true);
      setError("Refund response: " + reportedStatus.current + ". The payment list has not yet confirmed the change. Check status again.");
      locked.current = false;
      setProgress("");
      return;
    }
    if (confirmed || inProgress) {
      if (refund) {
        const title = inProgress ? latest.status : "Payment marked Refunded";
        toast(failure || inProgress ? "warning" : "success", title,
          failure || (confirmed && message) || "Check the payment provider for transfer confirmation.");
      } else {
        toast(failure ? "warning" : "success", "Payment marked paid",
          failure ? failure + " The latest record shows Paid." : message || payment.id);
      }
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("evhub-bookings");
        channel.postMessage("payment");
        channel.close();
      }
    } else {
      toast("warning", refund ? "Refund not confirmed" : "Payment not confirmed",
        [failure || (refund ? "" : message), "Latest status: " + latest.status, "Review the payment before any further action."].filter(Boolean).join(" "));
    }
    if (results.some(r => r.status === "rejected"))
      toast("warning", "Refresh incomplete", "Some dashboard or report data could not be refreshed.");
    onFinish();
  }

  async function confirm() {
    if (locked.current || !authorized || token !== getAuthToken()) return;
    if (uncertain) {
      locked.current = true;
      await verify();
      return;
    }
    if (!eligible) return;
    locked.current = true;
    setError("");
    setProgress("Checking payment…");
    const controller = new AbortController();
    preflight.current = controller;
    let submitted = false;
    let message = "";
    let failure = "";
    try {
      const rows = await adminApi.getAdminPayments(controller.signal);
      if (controller.signal.aborted || token !== getAuthToken()) return;
      const fresh = rows.find(p => p.id === payment.id);
      if (!fresh || !allowed(fresh) || !samePayment(payment, fresh)) {
        toast("warning", "Payment changed", !refund && fresh?.status === "Paid"
          ? "This payment is already paid." : "Review the latest record before proceeding.");
        onFinish();
        await refreshAdminData();
        return;
      }
      submitted = true;
      setProgress(refund ? "Requesting refund..." : "Recording payment...");
      const response = refund
        ? await adminApi.refundAdminPayment(payment.id)
        : await adminApi.markAdminPaymentAsPaid(payment.id);
      if ("status" in response && response.status) reportedStatus.current = response.status;
      if (typeof response.message === "string") message = response.message.trim();
    } catch (err) {
      if (token !== getAuthToken() || controller.signal.aborted) return;
      if (err instanceof ApiError && err.status === 401) return logout();
      failure = requestError(err);
      if (!submitted) {
        setError(failure);
        setVerified(false);
        locked.current = false;
        setProgress("");
        return;
      }
    }
    if (token === getAuthToken()) await verify(message, failure);
  }

  return { eligible, authorized, uncertain, progress, error, verified, setVerified, confirm, close };
}
