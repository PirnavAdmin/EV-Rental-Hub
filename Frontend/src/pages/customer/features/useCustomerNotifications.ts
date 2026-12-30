import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatDate, useApp } from "../../../context/AppContext";
import { useCustomerDashboard } from "../../../context/CustomerDashboard";
import { money, useCustomerPayments } from "../../../context/CustomerPaymentsContext";

export type NotifCategory =
  | "all"
  | "unread"
  | "payments"
  | "rentals"
  | "bookings"
  | "offers";

export interface DerivedNotification {
  id: string;
  category: Exclude<NotifCategory, "all" | "unread">;
  title: string;
  body: string;
  timestamp: string | null;
  to: string;
  actionLabel: string;
  tone: "green" | "yellow" | "blue" | "red";
}

export const NOTIF_SYNC_EVENT = "evhub-customer-notif-read";
export const readStorageKey = (userId: string) => `evhub_notif_read_${userId}`;

function loadReadIds(userId: string | null): string[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(readStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function formatBadgeCount(count: number) {
  if (count <= 0) return "";
  return count > 99 ? "99+" : String(count);
}

export function useCustomerNotifications() {
  const { session } = useApp();
  const {
    dashboard,
    loading: dashLoading,
    error: dashError,
    refresh: refreshDash,
    updated,
  } = useCustomerDashboard();
  const { bookings, ledger, refresh: refreshBilling } = useCustomerPayments();

  const userId = session?.role === "customer" ? session.userId : null;
  const [readIds, setReadIds] = useState<string[]>(() => loadReadIds(userId));

  // Sync read state on user switch, same-tab actions, and cross-tab storage events
  useEffect(() => {
    setReadIds(loadReadIds(userId));
    if (!userId) return;
    const key = readStorageKey(userId);
    const syncSameTab = () => setReadIds(loadReadIds(userId));
    const syncOtherTab = (e: StorageEvent) => {
      if (e.key === key) setReadIds(loadReadIds(userId));
    };
    window.addEventListener(NOTIF_SYNC_EVENT, syncSameTab);
    window.addEventListener("storage", syncOtherTab);
    return () => {
      window.removeEventListener(NOTIF_SYNC_EVENT, syncSameTab);
      window.removeEventListener("storage", syncOtherTab);
    };
  }, [userId]);

  const persistRead = useCallback(
    (next: string[]) => {
      setReadIds(next);
      if (!userId) return;
      try {
        localStorage.setItem(readStorageKey(userId), JSON.stringify(next));
      } catch {
        /* Ignore storage quota errors gracefully. */
      }
      window.dispatchEvent(new Event(NOTIF_SYNC_EVENT));
    },
    [userId],
  );

  const notifications = useMemo<DerivedNotification[]>(() => {
    const items: DerivedNotification[] = [];

    // 1. Real dashboard-derived alerts (rental expiry, pending payments, etc.)
    if (dashboard?.alerts) {
      for (const a of dashboard.alerts) {
        items.push({
          id: `alert-${a.id}`,
          category: a.kind === "payment" ? "payments" : "rentals",
          title: a.title,
          body: a.body,
          timestamp: a.date ?? null,
          to: a.kind === "payment" ? "/customer/payments" : "/customer/bookings",
          actionLabel: a.kind === "payment" ? "View payments" : "View bookings",
          tone: a.kind === "payment" || a.kind === "warning" ? "yellow" : "green",
        });
      }
    }

    // 2. Booking & active rental updates
    for (const b of bookings ?? []) {
      if (b.status === "Active") {
        items.push({
          id: `bk-active-${b.id}`,
          category: "rentals",
          title: `Active rental: ${b.bikeName ?? b.bikeId ?? b.id}`,
          body: b.end
            ? `Scheduled return on ${formatDate(b.end)}${b.hubId ? ` at Hub ${b.hubId}` : ""}.`
            : "Your electric bike rental is currently active.",
          timestamp: b.start ?? b.createdAt ?? null,
          to: `/customer/active?id=${encodeURIComponent(b.id)}`,
          actionLabel: "Manage rental",
          tone: "green",
        });
      } else if (b.status === "Upcoming") {
        items.push({
          id: `bk-upcoming-${b.id}`,
          category: "bookings",
          title: `Upcoming pickup: ${b.bikeName ?? b.bikeId ?? b.id}`,
          body: `Booking ${b.id} confirmed${b.start ? ` for ${formatDate(b.start)}` : ""}${b.fulfilment ? ` · ${b.fulfilment}` : ""}.`,
          timestamp: b.createdAt ?? b.start ?? null,
          to: "/customer/bookings",
          actionLabel: "View booking",
          tone: "blue",
        });
      } else if (b.status === "Cancelled") {
        items.push({
          id: `bk-cancelled-${b.id}`,
          category: "bookings",
          title: `Booking cancelled: ${b.id}`,
          body: `${b.bikeName ?? "Rental"} booking is marked cancelled.`,
          timestamp: b.createdAt ?? null,
          to: "/customer/history",
          actionLabel: "View history",
          tone: "red",
        });
      }
    }

    // 3. Payment updates (pending, confirmed, refunded)
    for (const p of ledger?.payments ?? []) {
      if (p.status === "Pending") {
        items.push({
          id: `pay-pending-${p.id}`,
          category: "payments",
          title: `Payment pending: ${money(p.amount)}`,
          body: `Payment ${p.id}${p.bookingId ? ` for booking ${p.bookingId}` : ""} is awaiting completion.`,
          timestamp: p.date ?? null,
          to: "/customer/payments",
          actionLabel: "Pay now",
          tone: "yellow",
        });
      } else if (p.status === "Refunded") {
        items.push({
          id: `pay-refund-${p.id}`,
          category: "payments",
          title: `Payment refunded: ${p.id}`,
          body: `Marked refunded by the backend${p.amount != null ? ` (${money(p.amount)})` : ""}.`,
          timestamp: p.date ?? null,
          to: "/customer/payments",
          actionLabel: "View receipt",
          tone: "blue",
        });
      } else if (p.status === "Paid" || p.status === "Success") {
        items.push({
          id: `pay-paid-${p.id}`,
          category: "payments",
          title: `Payment confirmed: ${money(p.amount)}`,
          body: `Payment ${p.id}${p.method ? ` via ${p.method}` : ""}${p.bookingId ? ` for ${p.bookingId}` : ""}.`,
          timestamp: p.date ?? null,
          to: "/customer/payments",
          actionLabel: "View details",
          tone: "green",
        });
      }
    }

    const seen = new Set<string>();
    return items
      .filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      })
      .sort((a, b) => (b.timestamp ?? "").localeCompare(a.timestamp ?? ""));
  }, [dashboard?.alerts, bookings, ledger?.payments]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(
    () => notifications.filter((n) => !readSet.has(n.id)).length,
    [notifications, readSet],
  );

  const markRead = useCallback(
    (id: string) => {
      if (!readSet.has(id)) persistRead([...readIds, id]);
    },
    [readIds, readSet, persistRead],
  );

  const markAllRead = useCallback(() => {
    persistRead([...new Set([...readIds, ...notifications.map((n) => n.id)])]);
  }, [readIds, notifications, persistRead]);

  const refreshAll = useCallback(() => {
    refreshDash();
    refreshBilling();
  }, [refreshDash, refreshBilling]);

  return {
    notifications,
    readSet,
    unreadCount,
    markRead,
    markAllRead,
    refreshAll,
    loading: dashLoading,
    error: dashError,
    updated,
  };
}

/**
 * Tracks when unreadCount increases so the badge pulses gently on arrival.
 */
export function usePulseOnIncrease(count: number) {
  const prev = useRef(count);
  const [pulsing, setPulsing] = useState(false);

  useEffect(() => {
    if (count > prev.current) {
      setPulsing(true);
      const t = window.setTimeout(() => setPulsing(false), 1200);
      prev.current = count;
      return () => window.clearTimeout(t);
    }
    prev.current = count;
  }, [count]);

  return pulsing;
}
