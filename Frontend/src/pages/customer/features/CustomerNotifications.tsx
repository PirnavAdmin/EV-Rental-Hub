import { useMemo, useState } from "react";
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
import { formatDate } from "../../../context/AppContext";
import { EmptyState, PageHeader, Toggle } from "../../../components/ui";
import {
  useCustomerNotifications,
  type DerivedNotification,
  type NotifCategory,
} from "./useCustomerNotifications";

export function AdvancedCustomerNotifications() {
  const {
    notifications,
    readSet,
    unreadCount,
    markRead,
    markAllRead,
    refreshAll,
    loading: dashLoading,
    error: dashError,
    updated,
  } = useCustomerNotifications();

  const [filter, setFilter] = useState<NotifCategory>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return notifications;
    if (filter === "unread") return notifications.filter((n) => !readSet.has(n.id));
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter, readSet]);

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
              No dedicated customer notification backend endpoint exists yet. Alerts shown
              here are derived directly from your verified bookings and payments, and
              read status is synced locally for your account only.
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
      <Toggle ariaLabel={label} checked={checked} onChange={setChecked} />
    </div>
  );
}
