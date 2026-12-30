import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  CreditCard,
  Gauge,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Tag,
  Wallet,
} from "lucide-react";
import { useApp, formatDate } from "../../../context/AppContext";
import { useCustomerDashboard } from "../../../context/CustomerDashboard";
import { money, useCustomerPayments } from "../../../context/CustomerPaymentsContext";
import { EmptyState, PageHeader, Toggle } from "../../../components/ui";

type NotifCategory = "all" | "unread" | "payments" | "rentals" | "bookings" | "offers";

interface DerivedNotification {
  id: string;
  category: Exclude<NotifCategory, "all" | "unread">;
  title: string;
  body: string;
  timestamp: string | null;
  to: string;
  actionLabel: string;
  tone: "green" | "yellow" | "blue" | "red";
}

const readKey = (userId: string) => `evhub_notif_read_${userId}`;

function loadReadIds(userId: string | null): string[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(readKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function AdvancedCustomerNotifications() {
  const { session } = useApp();
  const { dashboard, loading: dashLoading, error: dashError, refresh: refreshDash, updated } =
    useCustomerDashboard();
  const { bookings, ledger, refresh: refreshBilling } = useCustomerPayments();

  const userId = session?.role === "customer" ? session.userId : null;
  const [readIds, setReadIds] = useState<string[]>(() => loadReadIds(userId));
  const [filter, setFilter] = useState<NotifCategory>("all");

  useEffect(() => {
    setReadIds(loadReadIds(userId));
  }, [userId]);

  const persistRead = (next: string[]) => {
    setReadIds(next);
    if (!userId) return;
    try {
      localStorage.setItem(readKey(userId), JSON.stringify(next));
    } catch {
      /* Ignore storage quota errors gracefully. */
    }
  };

  const notifications = useMemo<DerivedNotification[]>(() => {
    const items: DerivedNotification[] = [];

    // 1. Real backend-derived alerts already computed by CustomerDashboard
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

    // 2. Booking-derived updates (confirmations, cancellations, active rentals, upcoming pickups/returns)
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

    // 3. Payment-derived updates (pending, confirmed, refunded)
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

    // Deduplicate by id and sort newest first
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
  const unreadCount = notifications.filter((n) => !readSet.has(n.id)).length;

  const filtered = useMemo(() => {
    if (filter === "all") return notifications;
    if (filter === "unread") return notifications.filter((n) => !readSet.has(n.id));
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter, readSet]);

  const markRead = (id: string) => {
    if (!readSet.has(id)) persistRead([...readIds, id]);
  };

  const markAllRead = () => {
    persistRead([...new Set([...readIds, ...notifications.map((n) => n.id)])]);
  };

  const refreshAll = () => {
    refreshDash();
    refreshBilling();
  };

  const categoryIcon = (cat: DerivedNotification["category"]) => {
    if (cat === "payments") return Wallet;
    if (cat === "rentals") return Gauge;
    if (cat === "offers") return Tag;
    return CalendarDays;
  };

  const tabs: { id: NotifCategory; label: string; count: number }[] = [
    { id: "all", label: "All", count: notifications.length },
    { id: "unread", label: "Unread", count: unreadCount },
    { id: "payments", label: "Payments", count: notifications.filter((n) => n.category === "payments").length },
    { id: "rentals", label: "Rentals", count: notifications.filter((n) => n.category === "rentals").length },
    { id: "bookings", label: "Bookings", count: notifications.filter((n) => n.category === "bookings").length },
    { id: "offers", label: "Offers", count: notifications.filter((n) => n.category === "offers").length },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        subtitle={
          updated
            ? `Derived from your live account records · Last synced ${updated.toLocaleString("en-IN")}`
            : "Account updates derived from your bookings, rentals, and payments."
        }
        actions={
          <div className="row" style={{ flexWrap: "wrap" }}>
            <span className="chip">
              <Bell size={12} aria-hidden="true" /> {unreadCount} unread
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={refreshAll}
              disabled={dashLoading}
            >
              <RefreshCcw size={13} className={dashLoading ? "spin" : ""} aria-hidden="true" /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={markAllRead}
              disabled={unreadCount === 0}
            >
              <CheckCheck size={14} aria-hidden="true" /> Mark all as read
            </button>
          </div>
        }
      />

      {dashError && (
        <div className="form-error boxed" role="alert" style={{ marginBottom: 12 }}>
          Unable to connect: {dashError}{" "}
          <button type="button" className="link-btn" onClick={refreshAll}>
            Retry
          </button>
        </div>
      )}

      <div className="grid-side-main">
        <div className="stack">
          <div className="cw-notif-tabs" role="tablist" aria-label="Notification filters">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={filter === t.id}
                className={`cw-notif-tab ${filter === t.id ? "is-active" : ""}`}
                onClick={() => setFilter(t.id)}
              >
                {t.label}
                <span>{t.count}</span>
              </button>
            ))}
          </div>

          <div className="card card-pad">
            {filtered.length > 0 ? (
              <ul className="cw-notif-list">
                {filtered.map((item) => {
                  const Icon = categoryIcon(item.category);
                  const isRead = readSet.has(item.id);
                  return (
                    <li
                      key={item.id}
                      className={`cw-notif-item ${isRead ? "is-read" : "is-unread"}`}
                    >
                      <span className={`cw-notif-icon is-${item.tone}`} aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <div className="cw-notif-copy">
                        <div className="cw-notif-head">
                          <strong>{item.title}</strong>
                          {!isRead && <span className="cw-unread-dot" aria-label="Unread" />}
                        </div>
                        <p>{item.body}</p>
                        <div className="cw-notif-foot">
                          <small>
                            {item.timestamp
                              ? formatDate(item.timestamp)
                              : "Account record"}
                          </small>
                          <div className="row" style={{ gap: 8 }}>
                            {!isRead && (
                              <button
                                type="button"
                                className="link-btn"
                                onClick={() => markRead(item.id)}
                              >
                                <CheckCircle2 size={12} aria-hidden="true" /> Mark as read
                              </button>
                            )}
                            <Link
                              to={item.to}
                              className="link-btn"
                              onClick={() => markRead(item.id)}
                            >
                              {item.actionLabel}
                            </Link>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={Bell}
                title={
                  filter === "offers"
                    ? "No verified offer alerts"
                    : filter === "unread"
                      ? "You're all caught up"
                      : "No notifications yet"
                }
                message={
                  filter === "offers"
                    ? "Visit Offers & coupons or Delivery partners to explore current opportunities."
                    : "Notifications derived from your real bookings, rentals, and payments will appear here."
                }
                action={
                  filter !== "all" ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setFilter("all")}
                    >
                      Show all notifications
                    </button>
                  ) : (
                    <Link to="/customer/browse" className="btn btn-primary btn-sm">
                      Browse bikes
                    </Link>
                  )
                }
              />
            )}
          </div>
        </div>

        <aside className="stack">
          <div className="card">
            <div className="card-head">
              <div>
                <h3>Alert channels</h3>
                <p>Local preferences</p>
              </div>
              <Sparkles size={15} className="muted" aria-hidden="true" />
            </div>
            <div className="card-body">
              <PrefRow label="Rental reminders" desc="Pickup & return updates" initial />
              <PrefRow label="Payment alerts" desc="Pending & refund updates" initial />
              <PrefRow label="Offers & rewards" desc="Verified promos only" initial />
              <PrefRow label="SMS notifications" desc="Not enabled on backend" initial={false} />
            </div>
          </div>

          <div className="info-strip">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              No dedicated push/notification backend endpoint exists yet. Alerts shown
              here are derived directly from your verified bookings and payments, and
              read status is saved in your browser for your account only.
            </span>
          </div>
          <Link to="/customer/payments" className="btn btn-ghost btn-block btn-sm">
            <CreditCard size={13} aria-hidden="true" /> Go to Payments
          </Link>
        </aside>
      </div>
    </>
  );
}

function PrefRow({
  label,
  desc,
  initial,
}: {
  label: string;
  desc: string;
  initial: boolean;
}) {
  const [checked, setChecked] = useState(initial);
  return (
    <div className="pref-row">
      <div>
        <strong>{label}</strong>
        <small>{desc}</small>
      </div>
      <Toggle checked={checked} onChange={setChecked} />
    </div>
  );
}
