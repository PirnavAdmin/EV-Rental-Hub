import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, CalendarDays, Wallet } from "lucide-react";
import { money, useCustomerPayments } from "../../../context/CustomerPaymentsContext";

function currentMonthKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${y}-${m}`;
}

function shiftMonth(monthKey: string, delta: number) {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonth(monthKey: string) {
  const [y, m] = monthKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(y, m - 1, 15)));
}

function summarizeMonth(
  monthKey: string,
  bookings: { status?: string | null; start?: string | null; createdAt?: string | null }[],
  payments: { status?: string | null; amount?: number | null; date?: string | null }[],
) {
  const monthPayments = payments.filter((p) => (p.date ?? "").startsWith(monthKey));
  const successful = monthPayments.filter((p) =>
    ["Paid", "Success", "Completed"].includes(p.status ?? ""),
  );
  const pending = monthPayments.filter((p) => p.status === "Pending");
  const refunded = monthPayments.filter((p) => p.status === "Refunded");

  const paidTotal = successful.reduce((s, p) => s + (p.amount ?? 0), 0);
  const pendingTotal = pending.reduce((s, p) => s + (p.amount ?? 0), 0);
  const refundTotal = refunded.reduce((s, p) => s + (p.amount ?? 0), 0);
  const netSpending = Math.max(0, paidTotal - refundTotal);

  const monthBookings = bookings.filter((b) =>
    (b.start ?? b.createdAt ?? "").startsWith(monthKey),
  );
  const completedRentals = monthBookings.filter((b) => b.status === "Completed").length;
  const avgPerRental =
    completedRentals > 0 ? netSpending / completedRentals : null;

  return {
    paidTotal,
    pendingTotal,
    refundTotal,
    netSpending,
    completedRentals,
    totalBookings: monthBookings.length,
    successfulTxCount: successful.length,
    avgPerRental,
  };
}

export function MonthlySpendSnapshot({
  showPaymentsLink = true,
}: {
  showPaymentsLink?: boolean;
}) {
  const { bookings, ledger } = useCustomerPayments();
  const thisMonth = useMemo(() => currentMonthKey(), []);
  const prevMonth = useMemo(() => shiftMonth(thisMonth, -1), [thisMonth]);
  const [selectedMonth, setSelectedMonth] = useState(thisMonth);

  const currentStats = useMemo(
    () => summarizeMonth(selectedMonth, bookings ?? [], ledger?.payments ?? []),
    [selectedMonth, bookings, ledger?.payments],
  );
  const compareMonth = useMemo(() => shiftMonth(selectedMonth, -1), [selectedMonth]);
  const prevStats = useMemo(
    () => summarizeMonth(compareMonth, bookings ?? [], ledger?.payments ?? []),
    [compareMonth, bookings, ledger?.payments],
  );

  const chartData = [
    { name: formatMonth(compareMonth).split(" ")[0], net: Math.round(prevStats.netSpending), fill: "#64748b" },
    { name: formatMonth(selectedMonth).split(" ")[0], net: Math.round(currentStats.netSpending), fill: "#eab308" },
  ];

  const diff = currentStats.netSpending - prevStats.netSpending;

  return (
    <section className="card cw-spend-card" aria-labelledby="monthly-spend-heading">
      <div className="card-head">
        <div>
          <h3 id="monthly-spend-heading">
            <Wallet size={15} aria-hidden="true" style={{ color: "var(--yellow-dark)" }} />{" "}
            Your Monthly Rental Spending
          </h3>
          <p>{formatMonth(selectedMonth)} · Calculated from verified account records</p>
        </div>
        <div className="cw-spend-controls">
          <button
            type="button"
            className={`btn btn-sm ${selectedMonth === thisMonth ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setSelectedMonth(thisMonth)}
          >
            This month
          </button>
          <button
            type="button"
            className={`btn btn-sm ${selectedMonth === prevMonth ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setSelectedMonth(prevMonth)}
          >
            Last month
          </button>
          <label className="cw-month-input">
            <CalendarDays size={13} aria-hidden="true" />
            <input
              type="month"
              value={selectedMonth}
              aria-label="Select month"
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
            />
          </label>
        </div>
      </div>

      <div className="card-body">
        <div className="cw-spend-layout">
          <div className="cw-spend-metrics">
            <div className="cw-spend-box">
              <small>Paid this month</small>
              <strong>{money(currentStats.paidTotal)}</strong>
              <span>{currentStats.successfulTxCount} successful payment(s)</span>
            </div>
            <div className="cw-spend-box">
              <small>Refunds</small>
              <strong>{money(currentStats.refundTotal)}</strong>
              <span>Marked refunded</span>
            </div>
            <div className="cw-spend-box is-accent">
              <small>Net spending</small>
              <strong>{money(currentStats.netSpending)}</strong>
              <span>
                {prevStats.netSpending > 0
                  ? `${diff >= 0 ? "+" : ""}${money(diff)} vs prev. month`
                  : "After refunds"}
              </span>
            </div>
            <div className="cw-spend-box">
              <small>Completed rentals</small>
              <strong>{currentStats.completedRentals}</strong>
              <span>of {currentStats.totalBookings} booking(s)</span>
            </div>
            <div className="cw-spend-box">
              <small>Pending payments</small>
              <strong>{money(currentStats.pendingTotal)}</strong>
              <span>Excluded from paid total</span>
            </div>
            <div className="cw-spend-box">
              <small>Avg. per completed rental</small>
              <strong>
                {currentStats.avgPerRental != null
                  ? money(currentStats.avgPerRental)
                  : "—"}
              </strong>
              <span>Net ÷ completed rentals</span>
            </div>
          </div>

          <div className="cw-spend-chart">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "var(--muted)", fontSize: 11.5 }}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    color: "var(--text)",
                    fontSize: 12,
                  }}
                  formatter={(v) => [money(Number(v)), "Net spending"]}
                />
                <Bar dataKey="net" radius={[8, 8, 2, 2]} maxBarSize={56}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            {showPaymentsLink && (
              <Link to="/customer/payments" className="btn btn-ghost btn-sm btn-block" style={{ marginTop: 8 }}>
                View Payment History <ArrowRight size={13} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
