import { useEffect, useRef, useState } from "react";
import { useApp } from "../../context/AppContext";
import { adminApi, ApiError, getAuthToken, type AdminBooking } from "../../services/adminApi";

export interface BookingConfirmationProps {
  booking: AdminBooking;
  customer: string;
  bike: string;
  onBack: () => void;
  onVerified: (latest?: AdminBooking) => void;
}

function actionError(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return "Network or CORS error. Check your connection and the API tunnel.";
  if (error instanceof Error && error.name === "TimeoutError") return "The request timed out.";
  return "Could not verify the server response.";
}

export function useBookingAction(
  { booking, onBack, onVerified }: BookingConfirmationProps,
  operation: "return" | "cancellation",
  canSubmit: (booking: AdminBooking) => boolean,
  ready = true,
) {
  const returning = operation === "return";
  const expected = returning ? "Completed" : "Cancelled";
  const { session, logout, toast, refreshAdminData, adminTasks, setDb } = useApp();
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState(false);
  const locked = useRef(false);
  const check = useRef<AbortController | null>(null);
  const id = booking.id;
  const token = getAuthToken();
  const eligible = session?.role === "admin" && !!token && ready && canSubmit(booking);
  const back = () => {
    if (locked.current) return;
    if (unverified) onVerified(undefined);
    else onBack();
  };
  useEffect(() => () => check.current?.abort(), []);

  async function confirm() {
    if (!eligible || locked.current || unverified || token !== getAuthToken()) return;
    locked.current = true;
    setProgress("Checking booking…");
    setError("");
    const controller = new AbortController();
    check.current = controller;
    let submitted = false;
    let failure = "";
    let message = "";
    try {
      const fresh = await adminApi.getAdminBookingById(id, controller.signal);
      if (controller.signal.aborted || token !== getAuthToken()) return;
      if (!canSubmit(fresh) || JSON.stringify(booking) !== JSON.stringify(fresh)) {
        toast("warning", "Booking changed", fresh.status === expected
          ? (returning ? "This bike has already been returned." : "This booking is already cancelled.") : "Review the updated details before proceeding.");
        onVerified(fresh);
        await refreshAdminData();
        return;
      }
      submitted = true;
      setProgress(returning ? "Completing return..." : "Cancelling booking…");
      const result = returning ? await adminApi.completeAdminBookingReturn(id) : await adminApi.cancelAdminBooking(id);
      const text = result.message || result.notice?.body;
      if (typeof text === "string") message = text.trim();
    } catch (err) {
      if (token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) return logout();
      failure = actionError(err);
      if (!submitted) {
        setError(failure);
        locked.current = false;
        setProgress("");
        return;
      }
    }

    await verify(failure, message);
  }

  async function checkStatus() {
    if (!unverified || locked.current || !token || token !== getAuthToken() || session?.role !== "admin") return;
    locked.current = true;
    setError("");
    await verify("", "");
  }

  async function verify(failure: string, message: string) {
    if (token !== getAuthToken()) return;
    // A timeout may occur after the server commits. Never replay the POST.
    setProgress(returning ? "Verifying return..." : "Verifying cancellation…");
    // refreshAdminData fetches bookings, payments, customers and bootstrap together.
    const results = await Promise.allSettled([
      adminApi.getAdminBookingById(id), refreshAdminData(), adminApi.getOverview(),
      adminTasks.refresh(), adminApi.getAdminReports(),
    ]);
    if (token !== getAuthToken()) return;
    if (results.some(r => r.status === "rejected" && r.reason instanceof ApiError && r.reason.status === 401))
      return logout();
    const [detail, , , , reports] = results;
    const latest = detail.status === "fulfilled" ? detail.value : undefined;
    setDb(prev => ({
      ...prev,
      reports: reports.status === "fulfilled" ? reports.value : prev.reports,
    }));
    if (!returning && !latest?.status) {
      const reason = detail.status === "rejected" ? actionError(detail.reason) : "Booking status is missing.";
      setError([failure || message, reason, "Check the latest status. This will not resend the cancellation."].filter(Boolean).join(" "));
      setUnverified(true);
      locked.current = false;
      setProgress("");
      return;
    }
    onVerified(latest);
    if (latest?.status === expected) {
      toast(failure ? "warning" : "success", returning ? "Return completed" : "Booking cancelled",
        failure ? failure + " The latest booking shows " + expected + "." : message || id);
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("evhub-bookings");
        channel.postMessage(returning ? "returned" : "cancelled");
        channel.close();
      }
    } else {
      toast("warning", returning ? "Return not confirmed" : "Cancellation not confirmed",
        [failure || message, "Current status", latest?.status || "unavailable", "Check the booking before trying again."].filter(Boolean).join(" · "));
    }
    if (results.some(r => r.status === "rejected"))
      toast("warning", "Refresh incomplete", "Some records could not be refreshed. Use Refresh Bookings to check again.");
  }

  return { eligible, progress, error, back, confirm, unverified, checkStatus };
}
