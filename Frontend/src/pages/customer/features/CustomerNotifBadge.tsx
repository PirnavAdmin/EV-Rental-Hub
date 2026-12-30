import { formatBadgeCount, useCustomerNotifications, usePulseOnIncrease } from "./useCustomerNotifications";

/**
 * Mounted ONLY when role === "customer" (inside CustomerBillingProvider + CustomerDashboardProvider).
 * Uses <b> rather than <span> so .compact-nav's ".side-link span { display: none }" keeps it visible!
 */
export function CustomerNotifBadge({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "topbar";
}) {
  const { unreadCount } = useCustomerNotifications();
  const pulsing = usePulseOnIncrease(unreadCount);

  if (unreadCount <= 0) return null;

  const text = formatBadgeCount(unreadCount);
  const aria = `${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"}`;

  return (
    <b
      className={`cw-notif-badge cw-notif-badge--${variant} ${pulsing ? "is-pulsing" : ""}`}
      aria-label={aria}
      title={aria}
    >
      {text}
    </b>
  );
}
