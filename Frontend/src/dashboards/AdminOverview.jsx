import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { useApp } from "../context/AppContext";

const weekly = ["W1", "W2", "W3", "W4", "W5", "W6"].map((w, i) => ({
  w,
  revenue: [14000, 18000, 16000, 22000, 24000, 26000][i],
  customers: 6 + i * 2,
}));

export default function AdminOverview() {
  const {
    bikes,
    customers,
    payments,
    tasks,
    deliveryPeople,
    repairs,
    spareParts,
    complaints,
    inspections,
    attendance,
    bookings,
    memberships,
    sosAlerts,
  } = useApp();
  const count = (s) => bikes.filter((b) => b.status === s).length;
  const activeDeliveryPeople = deliveryPeople.filter(
    (person) => person.status === "Active",
  ).length;
  const currentDate = new Date().toISOString().slice(0, 10);
  const currentMonth = currentDate.slice(0, 7);
  const completedRentals = bookings.filter(
    (booking) => booking.status === "Completed",
  ).length;
  const premiumMembers = Object.values(memberships).filter(
    (membership) => membership.plan && membership.plan !== "Basic",
  );
  const membershipRevenue = premiumMembers.reduce(
    (sum, membership) =>
      sum + (membership.plan === "Unlimited" ? 799 : 299),
    0,
  );
  const stats = [
    ["Total bikes", bikes.length],
    ["Available", count("Available")],
    ["Rented", count("Rented")],
    ["Booked", count("Booked")],
    ["Requires inspection", count("Under Inspection")],
    ["Maintenance", count("Under Maintenance")],
    ["Customers", customers.length],
    ["Premium members", premiumMembers.length],
    ["Membership revenue / month (₹)", membershipRevenue],
    ["Reward points issued", completedRentals * 100],
    ["Demo SOS alerts", sosAlerts.length],
    ["Delivery persons", deliveryPeople.length],
    ["Active delivery staff", activeDeliveryPeople],
    ["Inactive delivery staff", deliveryPeople.length - activeDeliveryPeople],
    ["Pending payments", payments.filter((p) => p.pending > 0).length],
    ["Overdue", payments.filter((p) => p.status === "Overdue").length],
    [
      "Overdue amount (₹)",
      payments
        .filter((p) => p.status === "Overdue")
        .reduce((sum, p) => sum + p.pending, 0),
    ],
    ["Revenue (₹)", payments.reduce((a, p) => a + p.paid, 0)],
    ["Pending KYC", customers.filter((c) => c.kyc === "Pending").length],
    [
      "Open tasks",
      tasks.filter((t) => t.status !== "Completed" && t.status !== "Rejected")
        .length,
    ],
    [
      "Open repair requests",
      repairs.filter((repair) => repair.status !== "Completed").length,
    ],
    [
      "Low stock parts",
      spareParts.filter((part) => part.quantity <= part.minimum).length,
    ],
    [
      "Customer complaints",
      complaints.filter((complaint) => complaint.status !== "Resolved").length,
    ],
    ["Inspection records", inspections.length],
    [
      "Clocked in today",
      attendance.filter(
        (entry) => entry.date === currentDate && !entry.checkOut,
      ).length,
    ],
    [
      "Today's deliveries",
      tasks.filter(
        (task) =>
          ["Delivery", "Pickup"].includes(task.type) &&
          task.dueDate === currentDate,
      ).length,
    ],
    [
      "Today's returns",
      tasks.filter(
        (task) => task.type === "Return" && task.dueDate === currentDate,
      ).length,
    ],
    [
      "Maintenance this month (₹)",
      repairs
        .filter((repair) => repair.completedDate?.startsWith(currentMonth))
        .reduce((sum, repair) => sum + Number(repair.cost || 0), 0),
    ],
  ];
  return (
    <>
      <h2>Overview</h2>
      <p className="muted">Sample data stored in your browser.</p>
      <div
        className="grid"
        style={{ gridTemplateColumns: "repeat(auto-fill,minmax(170px,1fr))" }}
      >
        {stats.map(([l, v]) => (
          <div key={l} className="card hover stat">
            <b>{v}</b>
            <span className="muted">{l}</span>
          </div>
        ))}
      </div>
      <div
        className="grid"
        style={{
          marginTop: 18,
          gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))",
        }}
      >
        <div className="card">
          <h3>Weekly revenue</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={weekly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#9CA3AF55" />
              <XAxis dataKey="w" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="revenue" fill="#16A34A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Customer growth</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={weekly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#9CA3AF55" />
              <XAxis dataKey="w" />
              <YAxis />
              <Tooltip />
              <Line dataKey="customers" stroke="#FACC15" strokeWidth={3} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );
}
