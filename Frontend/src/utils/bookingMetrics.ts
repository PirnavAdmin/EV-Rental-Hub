import type { AdminBooking } from "../services/adminApi";

export const unpaid = (b: AdminBooking) => ["Pending", "Unpaid", "Failed"].includes(b.paymentStatus);

export function bookingMetrics(rows: AdminBooking[]) {
  const counts = new Map<string, number>();
  const months = new Map<string, { month: string; value: number; revenue: number }>();
  let revenue = 0, outstanding = 0, paid = 0;
  let missingRevenue = false, missingBalance = false;
  for (const b of rows) {
    counts.set(b.status, (counts.get(b.status) ?? 0) + 1);
    const month = b.createdAt.slice(0, 7);
    const point = months.get(month) ?? { month, value: 0, revenue: 0 };
    point.value++;
    if (/^\d{4}-\d{2}$/.test(month)) months.set(month, point);
    // Amount includes the driver charge. Deposits and payment rows are separate.
    if (b.status === "Cancelled") continue;
    if (b.paymentStatus === "Paid") {
      paid++;
      if (b.amount == null) missingRevenue = true;
      else {
        revenue += b.amount;
        point.revenue += b.amount;
      }
    } else if (unpaid(b)) {
      if (b.amount == null) missingBalance = true;
      else outstanding += b.amount;
    }
  }
  const trend = [...months.values()].sort((a,b) => a.month.localeCompare(b.month));
  return {
    count: (status: string) => counts.get(status) ?? 0,
    revenue: missingRevenue ? null : revenue,
    outstanding: missingBalance ? null : outstanding,
    average: paid && !missingRevenue ? revenue / paid : null,
    trend, revenueTrend: missingRevenue ? [] : trend,
  };
}

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const bookingMoney = (amount?: number | null) => amount == null ? "—" : rupees.format(amount);
