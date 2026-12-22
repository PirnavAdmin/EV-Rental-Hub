import type {
  CustomerBookingRecord, CustomerDashboard, CustomerPayment, CustomerProfile,
} from "../services/customerApi";

// Maps the backend CustomerDashboardDto onto the values the customer overview
// renders. Nothing here invents data: a field the API does not send stays
// null, and the UI shows "unavailable" instead of a zero or a demo value.

export interface DashboardBooking extends CustomerBookingRecord {
  durationDays: number | null;
  /** Total the customer still owes for this booking, only when the backend says the balance is open. */
  outstanding: number | null;
}

export interface DashboardRental extends DashboardBooking {
  daysLeft: number | null;
}

export interface BookingCounts {
  total: number | null;
  active: number | null;
  upcoming: number | null;
  completed: number | null;
  cancelled: number | null;
  pending: number | null;
}

export interface PaymentTotals {
  totalPaid: number | null;
  pendingAmount: number | null;
  depositHeld: number | null;
  paidCount: number | null;
  pendingCount: number | null;
  failedCount: number | null;
  refundedCount: number | null;
}

export interface DashboardAlert {
  id: string;
  kind: "warning" | "payment" | "rental" | "kyc" | "booking";
  title: string;
  body: string;
  date: string | null;
}

export interface ChartPoint {
  month: string;
  value: number;
}

export interface CustomerDashboardView {
  profile: CustomerProfile;
  activeRental: DashboardRental | null;
  upcoming: DashboardBooking[];
  recent: DashboardBooking[];
  counts: BookingCounts;
  payments: CustomerPayment[];
  paymentTotals: PaymentTotals;
  membership: { plan: string | null; active: boolean };
  charts: { bookingActivity: ChartPoint[]; paymentHistory: ChartPoint[] };
  alerts: DashboardAlert[];
  /** Which dashboard sections the API actually sent, so empty states can be distinguished from missing data. */
  available: {
    bookings: boolean;
    payments: boolean;
    profile: true;
  };
}

const DAY = 86400000;

function todayIso(): string {
  try {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function durationDays(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
  const from = Date.parse(start + "T00:00:00Z");
  const to = Date.parse(end + "T00:00:00Z");
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return null;
  return Math.max(1, Math.round((to - from) / DAY));
}

function daysLeft(end: string | null): number | null {
  if (!end) return null;
  const to = Date.parse(end + "T00:00:00Z");
  const now = Date.parse(todayIso() + "T00:00:00Z");
  if (!Number.isFinite(to) || !Number.isFinite(now)) return null;
  return Math.max(0, Math.round((to - now) / DAY));
}

/** Sums INR amounts without ever dropping a row: one missing amount makes the total unavailable. */
function sumAmounts(rows: { amount: number | null }[]): number | null {
  if (!rows.length || rows.some(row => row.amount == null)) return null;
  const paise = rows.reduce((total, row) => total + Math.round(row.amount! * 100), 0);
  return Number.isSafeInteger(paise) ? paise / 100 : null;
}

// The API may serialise decimals as numbers or numeric strings; both are accepted.
function asAmount(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function mapBooking(booking: CustomerBookingRecord): DashboardBooking {
  const known = booking.status === "Active" || booking.status === "Upcoming";
  const amount = asAmount(booking.amount);
  const deposit = asAmount(booking.deposit);
  return {
    ...booking,
    amount,
    deposit,
    driverCharge: asAmount(booking.driverCharge),
    durationDays: durationDays(booking.start, booking.end),
    outstanding: known && booking.paymentStatus === "Pending" && amount != null
      ? amount + (deposit ?? 0)
      : null,
  };
}

function mergeBookings(lists: (CustomerBookingRecord[] | null)[]): DashboardBooking[] {
  const seen = new Set<string>();
  const rows: DashboardBooking[] = [];
  for (const list of lists) {
    for (const booking of list ?? []) {
      if (seen.has(booking.id)) continue;
      seen.add(booking.id);
      rows.push(mapBooking(booking));
    }
  }
  return rows;
}

function sortRecent(rows: DashboardBooking[]): DashboardBooking[] {
  return [...rows].sort((a, b) =>
    (b.createdAt ?? b.start ?? "").localeCompare(a.createdAt ?? a.start ?? "") || b.id.localeCompare(a.id));
}

function monthLabel(iso: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const date = new Date(iso + "T00:00:00");
  if (!Number.isFinite(date.getTime())) return null;
  return date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

function bookingActivity(rows: DashboardBooking[]): ChartPoint[] {
  const groups = new Map<string, number>();
  for (const row of rows) {
    const key = row.start ? monthLabel(row.start) : null;
    if (!key) continue;
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  return [...groups].map(([month, value]) => ({ month, value })).reverse();
}

function paymentHistory(rows: CustomerPayment[]): ChartPoint[] {
  const groups = new Map<string, number[]>();
  for (const row of rows) {
    if (row.status !== "Paid" || row.date == null || row.amount == null) continue;
    const key = monthLabel(row.date);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), Math.round(row.amount * 100)]);
  }
  return [...groups]
    .map(([month, paise]) => ({ month, value: paise.reduce((a, b) => a + b, 0) / 100 }))
    .reverse();
}

function buildAlerts(
  active: DashboardBooking | null,
  upcoming: DashboardBooking[],
  payments: CustomerPayment[],
  profile: CustomerProfile,
): DashboardAlert[] {
  const alerts: DashboardAlert[] = [];
  const left = active ? daysLeft(active.end) : null;
  if (active && left != null && left <= 3) {
    alerts.push({
      id: "alert-expiry", kind: "warning",
      title: left === 0 ? "Rental ends today" : `Rental ends in ${left} day${left === 1 ? "" : "s"}`,
      body: `${active.bikeName ?? active.bikeId ?? "Your bike"} is due back on ${active.end}.`,
      date: active.end,
    });
  }
  const pending = payments.filter(p => p.status === "Pending");
  if (pending.length) {
    alerts.push({
      id: "alert-payments", kind: "payment",
      title: `${pending.length} pending payment${pending.length === 1 ? "" : "s"}`,
      body: "Open Payments to review and settle the pending amount.",
      date: pending[0].date,
    });
  }
  const failed = payments.filter(p => p.status === "Failed");
  if (failed.length) {
    alerts.push({
      id: "alert-failed", kind: "payment",
      title: `${failed.length} payment${failed.length === 1 ? "" : "s"} failed`,
      body: "Check your payment method and retry from the payments page.",
      date: failed[0].date,
    });
  }
  if (active?.outstanding != null && active.outstanding > 0) {
    alerts.push({
      id: "alert-outstanding", kind: "payment",
      title: "Rental balance due",
      body: `Booking ${active.id} still shows an unpaid balance.`,
      date: null,
    });
  }
  const next = upcoming[0];
  if (next) {
    alerts.push({
      id: "alert-upcoming", kind: "booking",
      title: "Upcoming booking",
      body: `${next.bikeName ?? next.bikeId ?? "Bike"} · starts ${next.start ?? "date unavailable"}.`,
      date: next.start,
    });
  }
  if (profile.kycStatus && profile.kycStatus !== "Verified") {
    alerts.push({
      id: "alert-kyc", kind: "kyc",
      title: `KYC ${profile.kycStatus.toLowerCase()}`,
      body: "Complete verification to unlock all rentals.",
      date: null,
    });
  }
  return alerts.slice(0, 4);
}

export function mapCustomerDashboard(dto: CustomerDashboard): CustomerDashboardView {
  const activeList = dto.currentBookings ?? [];
  const active = activeList.length ? mapBooking(activeList[0]) : null;
  const all = mergeBookings([
    dto.currentBookings, dto.upcomingBookings, dto.completedBookings, dto.cancelledBookings, dto.bookingHistory,
  ]);
  const upcoming = mergeBookings([dto.upcomingBookings]);
  const payments = dto.payments ?? [];
  // Keep cancelled rentals in payment history without prompting the customer to pay.
  const cancelled = new Set(all.filter(b => b.status === "Cancelled").map(b => b.id));
  const actionable = payments.filter(p => p.type !== "Rental" || !cancelled.has(p.bookingId));
  const bookingsAvailable = dto.currentBookings != null || dto.bookingHistory != null;
  const paymentsAvailable = dto.payments != null;

  const paid = payments.filter(p => p.status === "Paid");
  const pending = actionable.filter(p => p.status === "Pending");
  const refunded = payments.filter(p => p.status === "Refunded");
  const activeDeposits = activeList
    .map(row => mapBooking(row).deposit)
    .filter((value): value is number => value != null);

  const membershipPlan = dto.profile.membership?.trim() || null;
  const activeMembership = membershipPlan != null && membershipPlan.toLowerCase() !== "none";

  return {
    profile: dto.profile,
    activeRental: active ? { ...active, daysLeft: daysLeft(active.end) } : null,
    upcoming,
    recent: sortRecent(all).slice(0, 4),
    counts: {
      total: bookingsAvailable ? all.length : null,
      active: dto.currentBookings ? activeList.length : null,
      upcoming: dto.upcomingBookings ? dto.upcomingBookings.length : null,
      completed: dto.completedBookings ? dto.completedBookings.length : null,
      cancelled: dto.cancelledBookings ? dto.cancelledBookings.length : null,
      // The API only returns active, upcoming, completed and cancelled bookings.
      pending: null,
    },
    payments,
    paymentTotals: {
      totalPaid: paymentsAvailable ? sumAmounts(paid) : null,
      pendingAmount: paymentsAvailable ? sumAmounts(pending) : null,
      depositHeld: !activeList.length ? null
        : activeDeposits.length !== activeList.length ? null
        : sumAmounts(activeDeposits.map(deposit => ({ amount: deposit }))),
      paidCount: paymentsAvailable ? paid.length : null,
      pendingCount: paymentsAvailable ? pending.length : null,
      failedCount: paymentsAvailable ? payments.filter(p => p.status === "Failed").length : null,
      refundedCount: paymentsAvailable ? refunded.length : null,
    },
    membership: { plan: activeMembership ? membershipPlan : null, active: activeMembership },
    charts: {
      bookingActivity: bookingsAvailable ? bookingActivity(all) : [],
      paymentHistory: paymentsAvailable ? paymentHistory(payments) : [],
    },
    alerts: buildAlerts(active, upcoming, actionable, dto.profile),
    available: { bookings: bookingsAvailable, payments: paymentsAvailable, profile: true },
  };
}

export function paidForBooking(payments: CustomerPayment[], bookingId: string): number | null {
  return sumAmounts(payments.filter(p => p.bookingId === bookingId && p.status === "Paid"));
}

export function inr(amount: number | null | undefined): string {
  return amount == null
    ? "—"
    : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

export function repairCosts(rows: readonly { date: string; cost: number }[]) {
  const monthly = new Map<string, number>();
  let totalPaise = 0;
  for (const row of rows) {
    const paise = Math.round(row.cost * 100);
    totalPaise += paise;
    const month = row.date.slice(0, 7);
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) monthly.set(month, (monthly.get(month) ?? 0) + paise);
  }
  const spend = [...monthly].sort(([a], [b]) => a.localeCompare(b)).map(([month, paise]) => ({ month, cost: paise / 100 }));
  return { totalPaise, spend };
}

/** Group recorded creation dates by Monday without inventing missing weeks. */
export function weeklyBookingTrend(rows: readonly { createdAt: string }[]) {
  const weeks = new Map<string, number>();
  for (const row of rows) {
    const day = row.createdAt.slice(0, 10);
    const date = new Date(day + "T00:00:00Z");
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) continue;
    date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
    const start = date.toISOString().slice(0, 10);
    weeks.set(start, (weeks.get(start) ?? 0) + 1);
  }
  return [...weeks.keys()].sort().slice(-8).map(month => ({ month, value: weeks.get(month)! }));
}

/** Six calendar months including the current month, using the app's India business date. */
export function analyticsPeriod(now = new Date()) {
  const end = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
  const first = new Date(end.slice(0, 7) + "-01T00:00:00Z");
  first.setUTCMonth(first.getUTCMonth() - 5);
  const start = first.toISOString().slice(0, 10);
  const valid = (date: string) => {
    const day = date.slice(0, 10);
    const stamp = new Date(day + "T00:00:00Z");
    return Number.isFinite(stamp.getTime()) && stamp.toISOString().slice(0, 10) === day;
  };
  return { start, end, valid, includes: (date: string) => valid(date) && date >= start && date.slice(0, 10) <= end };
}

export function analyticsCollections(rows: readonly import("../data/seed").Payment[]) {
  const weeks = new Map<string, number>();
  const months = new Map<string, Map<string, number>>();
  for (const payment of rows) {
    if (payment.status !== "Paid") continue;
    const monday = new Date(payment.date + "T00:00:00Z");
    if (!Number.isFinite(monday.getTime())) continue;
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    const week = monday.toISOString().slice(0, 10);
    const amount = Math.round(payment.amount * 100);
    weeks.set(week, (weeks.get(week) ?? 0) + amount);
    const month = payment.date.slice(0, 7);
    const types = months.get(month) ?? new Map<string, number>();
    types.set(payment.type, (types.get(payment.type) ?? 0) + amount);
    months.set(month, types);
  }
  return {
    weekly: [...weeks].sort(([a], [b]) => a.localeCompare(b)).map(([month, value]) => ({ month, revenue: value / 100 })),
    stacked: [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, types]) => ({
      month, ...Object.fromEntries([...types].map(([type, amount]) => [type, amount / 100])),
    })),
  };
}

export function analyticsCounts(labels: string[]) {
  const totals = new Map<string, number>();
  for (const label of labels) {
    if (label) totals.set(label, (totals.get(label) ?? 0) + 1);
  }
  return [...totals].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}
