import { RevenueChart } from "../../components/charts";
import { isPaid, money, total, useCustomerPayments } from "../../context/CustomerPaymentsContext";
import { Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { rentalTotal, validPaymentId, type BillingBooking, type CustomerPayment } from "../../services/customerApi";

export function BookingBalance({ booking }: { booking: BillingBooking }) {
  const { bookingPayments, complete } = useCustomerPayments();
  const records = bookingPayments(booking.id);
  const charges = records.filter(p => p.type === "Rental");
  const due = rentalTotal(booking);
  // A failed retry is not another charge. Do not infer a balance for refunds or incomplete records.
  if (!complete || due == null || !charges.length || records.some(p => !p.type) ||
      charges.some(p => p.amount == null || p.amount < 0 ||
        !(isPaid(p) || p.status === "Pending" || p.status === "Failed"))) return null;
  const paid = total(charges.filter(isPaid)) ?? 0;
  if (paid > due || (booking.paymentStatus === "Paid") !== (paid === due) ||
      !["Paid", "Pending", "Failed"].includes(booking.paymentStatus ?? "")) return null;
  return <>
    <div><span>Recorded rental payments</span><b>{money(paid)}</b></div>
    {["Active", "Upcoming"].includes(booking.status ?? "") &&
      <div><span>Outstanding incl. deposit</span><b>{money(Math.round((due - paid) * 100) / 100)}</b></div>}
  </>;
}

export function PaymentDetailsLink({ id }: { id: string }) {
  if (!validPaymentId(id)) return null;
  return <Link className="icon-btn" to="/customer/payments" state={{ paymentId: id }}
    aria-label={"View Payment Details " + id} title="View Payment Details"><Eye size={14}/></Link>;
}

export const rentalDays = (row: Pick<BillingBooking, "start" | "end">) => {
  if (!row.start || !row.end || row.end < row.start) return null;
  return Math.max(1, (Date.parse(row.end) - Date.parse(row.start)) / 86400000);
};
export const rentalDuration = (row: Pick<BillingBooking, "start" | "end">) => {
  const days = rentalDays(row);
  if (days == null) return "Unavailable";
  return days + (days === 1 ? " day" : " days");
};


export function PaymentTrend({ rentalOnly = false }: { rentalOnly?: boolean }) {
  const billing = useCustomerPayments();
  const { loading } = billing;
  const paid = rentalOnly ? billing.paid.filter(p => p.type === "Rental") : billing.paid;
  const paidAmount = rentalOnly && !billing.paid.every(p => p.type) ? null : billing.sum(paid);
  if (loading) return <p role="status">Loading payments…</p>;
  if (paidAmount == null || paid.some(p => !p.date)) return <p className="muted">Monthly totals unavailable.</p>;
  const groups = new Map<string, CustomerPayment[]>();
  for (const row of paid) {
    const month = row.date!.slice(0, 7);
    const group = groups.get(month) ?? [];
    group.push(row);
    groups.set(month, group);
  }
  const data = [...groups].reverse().map(([month, rows]) => ({ month, revenue: total(rows)! }));
  if (data.length === 1) return <p>{data[0].month} · {money(data[0].revenue)} paid</p>;
  return <RevenueChart compact data={data} label="Paid" />;
}

export function dateBounds(range: string, from: string, to: string) {
  if (range === "custom") return [from, to];
  if (!range) return ["", ""];
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
  const start = new Date(today);
  if (range === "month") start.setUTCDate(1);
  else if (range === "3m" || range === "6m") {
    const day = start.getUTCDate();
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() - Number(range[0]));
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    start.setUTCDate(Math.min(day, end.getUTCDate()));
  } else start.setUTCDate(start.getUTCDate() - Number(range) + 1);
  return [start.toISOString().slice(0, 10), today];
}

export function downloadSummary(rows: CustomerPayment[]) {
  const cells = (values: unknown[]) => values.map(value => {
    const s = String(value ?? "");
    const safe = typeof value === "string" && /^[\s]*[=+@-]/.test(s) ? "'" + s : s;
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(",");
  const lines = [
    cells(["Personal summary only - not an invoice or receipt"]),
    cells(["Payment ID", "Booking ID", "Category", "Amount (INR)", "Method", "Date", "Status"]),
    ...rows.map(p => cells([p.id, p.bookingId, p.type, p.amount, p.method, p.date, p.status])),
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "personal-payment-summary.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
