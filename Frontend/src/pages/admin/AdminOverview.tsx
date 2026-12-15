import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, ArrowUpRight, BatteryCharging, Bike as BikeIcon, CalendarCheck, CheckCircle2, ClipboardCheck,
  Download, FileCheck2, MapPin, Package, ShieldCheck, Sparkles, Truck, Users, Wallet, Wrench, Zap,
} from "lucide-react";
import { currency, formatDate, useApp } from "../../context/AppContext";
import MapView from "../../components/MapView";
import { StatusBadge, ProgressBar } from "../../components/ui";
import { BatteryChart, BookingsBar, ChartCard, ComplaintsPie, FleetDonut, GrowthChart, MaintenanceChart, RevenueChart } from "../../components/charts";

export default function AdminOverview() {
  const { db, toast, exportAdminData, adminCustomers, adminRiders, adminTasks, adminAttendance } = useApp();
  const ready = !adminCustomers.loading && !adminCustomers.error;
  const total = ready ? db.customers.length : "-";
  const month = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }).slice(0,7);
  const newCustomers = ready && db.customers.every(c => c.joined) ? db.customers.filter(c => c.joined.startsWith(month)).length : "-";
  const navigate = useNavigate();
  const available = db.bikes.filter((b) => b.status === "Available").length;
  const rented = db.bikes.filter((b) => b.status === "Rented").length;
  const reserved = db.bikes.filter((b) => b.status === "Reserved").length;
  const maintenance = db.bikes.filter((b) => b.status === "Maintenance").length;
  const revenue = db.payments.filter((p) => p.status === "Paid").reduce((n, p) => n + p.amount, 0);
  const outstanding = db.payments.filter((p) => p.status === "Pending").reduce((n, p) => n + p.amount, 0);
  const kycReady = ready && db.customers.every(c => c.kycStatus);
  const pendingKyc = kycReady ? db.customers.filter(c => c.kycStatus === "Pending") : [];
  const openComplaints = db.complaints.filter((c) => c.status !== "Resolved");
  const pendingRepairs = db.repairs.filter((r) => r.status !== "Resolved");
  const lowStock = db.parts.filter((p) => p.stock < p.reorder);
  const activeBookings = db.bookings.filter((b) => ["Active", "Upcoming"].includes(b.status));
  const recent = db.bookings.slice(0, 5);
  const markers = [
    ...db.hubs.map((h) => ({ id: h.id, lat: h.lat, lng: h.lng, title: h.name, subtitle: `${h.area} · ${h.swapAvailable} swaps ready`, type: "hub" as const })),
    ...db.bikes.filter((b) => b.status === "Available").slice(0, 5).map((b) => ({ id: b.id, lat: b.lat, lng: b.lng, title: b.name, subtitle: `${b.regNo} · ${b.area}`, type: "available" as const, href: "#/bikes/" + b.id })),
    ...db.bikes.filter((b) => b.status === "Rented").slice(0, 3).map((b) => ({ id: b.id, lat: b.lat + 0.003, lng: b.lng - 0.002, title: b.name, subtitle: `On rent · ${b.area}`, type: "rented" as const })),
  ];

  return (
    <>
      <div className="hero-greeting">
        <div>
          <div className="eyebrow">Operations command centre · {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</div>
          <h1>Fleet overview, <span>at a glance</span></h1>
          <p>Hyderabad network performance across {db.bikes.length} bikes, {db.hubs.length} hubs and {total} customers.</p>
        </div>
        <div className="greeting-actions">
          <button className="btn btn-ghost btn-sm" onClick={async () => {
            const snapshot = await exportAdminData();
            const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url; a.download = "evhub-operations-report.json"; a.click(); URL.revokeObjectURL(url);
            toast("success", "Report exported", "Operations report downloaded.");
          }}><Download size={14} /> Export report</button>
          <Link to="/admin/analytics" className="btn btn-primary btn-sm"><ArrowUpRight size={14} /> Open analytics</Link>
        </div>
      </div>
      <div className="stat-grid">
        <div className="stat-card"><span className="stat-icon"><BikeIcon size={16} /></span><div className="stat-copy"><span className="stat-label">Total fleet</span><b className="stat-value">{db.bikes.length}</b><span className="stat-foot"><em>+4.2%</em><span>vs last month</span></span></div></div>
        <div className="stat-card accent-green"><span className="stat-icon"><CheckCircle2 size={16} /></span><div className="stat-copy"><span className="stat-label">Available bikes</span><b className="stat-value">{available}</b><span className="stat-foot"><span>{Math.round((available / db.bikes.length) * 100)}% of fleet</span></span></div></div>
        <div className="stat-card accent-dark"><span className="stat-icon"><Truck size={16} /></span><div className="stat-copy"><span className="stat-label">Rented now</span><b className="stat-value">{rented}</b><span className="stat-foot"><span>{reserved} reserved</span></span></div></div>
        <div className="stat-card accent-red"><span className="stat-icon"><Wrench size={16} /></span><div className="stat-copy"><span className="stat-label">Maintenance</span><b className="stat-value">{maintenance}</b><span className="stat-foot"><span>{pendingRepairs.length} open repairs</span></span></div></div>
      </div>
      <div className="stat-grid">
        <div className="stat-card accent-yellow"><span className="stat-icon"><Wallet size={16} /></span><div className="stat-copy"><span className="stat-label">Monthly revenue</span><b className="stat-value">{currency(revenue)}</b><span className="stat-foot"><em>+12.4%</em><span>simulated</span></span></div></div>
        <div className="stat-card accent-green"><span className="stat-icon"><CalendarCheck size={16} /></span><div className="stat-copy"><span className="stat-label">Active bookings</span><b className="stat-value">{activeBookings.length}</b><span className="stat-foot"><span>{db.bookings.length} total</span></span></div></div>
        <div className="stat-card accent-blue"><span className="stat-icon"><Users size={16} /></span><div className="stat-copy"><span className="stat-label">Customers</span><b className="stat-value">{total}</b><span className="stat-foot"><em>{newCustomers}</em><span>new this month</span></span></div></div>
        <div className="stat-card accent-red"><span className="stat-icon"><AlertTriangle size={16} /></span><div className="stat-copy"><span className="stat-label">Outstanding</span><b className="stat-value">{currency(outstanding)}</b><span className="stat-foot"><span>2 accounts</span></span></div></div>
      </div>
      <div className="grid-main-side">
        <div>
          <ChartCard title="Revenue performance" subtitle="Monthly rental revenue vs target · demo data" action={<span className="chip"><Zap size={11} /> Updated just now</span>}><RevenueChart /></ChartCard>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-head"><div><h3>Live fleet map</h3><p>Hubs, available bikes and active vehicles across Hyderabad</p></div><div className="row"><span className="chip"><span className="status-beacon" /> Demo GPS</span><Link to="/admin/fleet" className="link-btn">Full map <ArrowRight size={11} /></Link></div></div>
            <div className="card-body" style={{ padding: 10 }}><MapView markers={markers} height={300} /></div>
          </div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <ChartCard title="Weekly bookings" subtitle="Bookings vs deliveries fulfilled"><BookingsBar /></ChartCard>
            <ChartCard title="Fleet utilisation" subtitle="Share of bikes on the road or booked"><div className="donut-center"><FleetDonut /><div className="donut-center-label"><b>78%</b><small>Utilised</small></div></div></ChartCard>
          </div>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-head"><div><h3>Recent bookings</h3><p>Latest reservations across the demo network</p></div><Link to="/admin/bookings" className="link-btn">Manage bookings <ArrowRight size={11} /></Link></div>
            <div className="table-shell" style={{ border: 0, boxShadow: "none" }}><div className="table-scroll"><table className="data-table">
              <thead><tr><th>Booking</th><th>Customer</th><th>Vehicle</th><th>Amount</th><th>Status</th><th>Payment</th></tr></thead>
              <tbody>{recent.map((b) => <tr key={b.id}><td><strong style={{ fontSize: 10.5 }}>{b.id}</strong><small className="muted tiny" style={{ display: "block" }}>{formatDate(b.start)}</small></td><td>{b.customerName}</td><td>{b.bikeName}</td><td>{currency(b.amount)}</td><td><StatusBadge status={b.status} /></td><td><StatusBadge status={b.paymentStatus} /></td></tr>)}</tbody>
            </table></div></div>
          </div>
        </div>
        <div className="stack">
          <div className="card"><div className="card-head"><div><h3>Needs attention</h3><p>Approvals and operational alerts</p></div><AlertTriangle size={16} style={{ color: "var(--red)" }} /></div><div className="card-body">
            {[
              { icon: FileCheck2, label: "KYC awaiting review", value: kycReady ? pendingKyc.length : "-", to: "/admin/kyc", tone: "yellow" },
              { icon: AlertTriangle, label: "Open complaints", value: openComplaints.length, to: "/admin/complaints", tone: "red" },
              { icon: ClipboardCheck, label: "Late check-ins today (UTC)", to:"/admin/attendance", tone:"yellow",
                value: adminAttendance.loading || adminAttendance.error || adminAttendance.rows.some(a=>!a.date) ? "-"
                  : adminAttendance.rows.filter(a=>a.date===new Date().toISOString().slice(0,10) && a.status==="Late").length },
              { icon: ClipboardCheck, label: "Pending field tasks", value: !adminTasks.loading && !adminTasks.error && adminTasks.rows.every(t=>t.status) ? adminTasks.rows.filter(t=>t.status==="Pending").length : "-", to:"/admin/delivery", tone:"yellow" },
              { icon: ClipboardCheck, label: "Pending customer requests", value: db.requests.filter((r) => r.status === "Pending").length, to: "/admin/requests", tone: "yellow" },
              { icon: Wrench, label: "Repairs in progress", value: pendingRepairs.length, to: "/admin/repairs", tone: "red" },
              { icon: Package, label: "Low stock parts", value: lowStock.length, to: "/admin/inventory", tone: "yellow" },
              { icon: ShieldCheck, label: "Pending inspections", value: db.inspections.filter((i) => i.status !== "Passed").length, to: "/admin/inspections", tone: "green" },
            ].map((a) => (
              <button className="activity-item" key={a.label} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }} onClick={() => navigate(a.to)}>
                <span className={`activity-icon ${a.tone === "red" ? "" : a.tone}`} style={a.tone === "red" ? { background: "var(--red-soft)", color: "var(--red)" } : {}}><a.icon size={13} /></span>
                <div className="activity-copy"><strong>{a.label}</strong><p>{a.value} item{a.value === 1 ? "" : "s"} need review</p></div>
                <span className="side-badge alert" style={{ background: "var(--yellow-soft)", color: "#a16207" }}>{a.value}</span>
              </button>
            ))}
          </div></div>
          <div className="card"><div className="card-head"><div><h3>KYC review queue</h3><p>{kycReady ? pendingKyc.length : "-"} applications pending</p></div><Link to="/admin/kyc" className="link-btn">Review</Link></div><div className="card-body">
            {pendingKyc.slice(0, 3).map((c) => (
              <div className="upcoming-item" key={c.id}><span className="avatar">{c.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{c.name}</strong><small>{c.id} · {c.area} · {c.documents.length} doc(s)</small></div><StatusBadge status="Pending" /></div>
            ))}
            {kycReady && !pendingKyc.length && <div className="info-strip green"><CheckCircle2 size={15} /><span>No pending applications.</span></div>}
          </div></div>
          <div className="card"><div className="card-head"><div><h3>Delivery team</h3><p>{adminRiders.loading ? "Loading riders..." : adminRiders.error || (adminRiders.rows.every(r => ["Online","On task","Offline"].includes(r.status)) ? adminRiders.rows.filter(r => r.status !== "Offline").length + " online now" : "Duty status incomplete")}</p></div><Link to="/admin/delivery" className="link-btn">Manage</Link></div><div className="card-body">
            {adminRiders.rows.map((r) => <div className="upcoming-item" key={r.id}><span className={`avatar ${r.status === "Offline" ? "" : "green"}`}>{r.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{r.name}</strong><small>{r.zone} · {r.deliveriesToday ?? "-"} deliveries today</small></div><StatusBadge status={r.status || "-"} /></div>)}
          </div></div>
          <div className="membership-spotlight">
            <div className="eyebrow">Fleet utilisation</div><h3>78% of the demo fleet is earning</h3><p>Keep the momentum by approving pending KYC and rebalancing battery stock at Kukatpally.</p>
            <div className="data-bar" style={{ background: "rgba(17,17,17,.16)", marginBottom: 10 }}><i style={{ width: "78%", background: "#111" }} /></div>
            <div className="row"><Link to="/admin/analytics" className="btn btn-secondary btn-sm">View insights</Link><Link to="/admin/battery" className="btn btn-ghost btn-sm">Battery stock</Link></div>
          </div>
          <div className="card"><div className="card-head"><div><h3>Low stock alerts</h3><p>Below reorder threshold</p></div><Link to="/admin/inventory" className="link-btn">Inventory</Link></div><div className="card-body">
            {lowStock.map((p) => <div className="metric-row" key={p.id}><span><Package size={12} /> {p.name}</span><b className="red-text">{p.stock} / {p.reorder}</b></div>)}
            {!lowStock.length && <p className="muted small">Stock levels are healthy.</p>}
          </div></div>
        </div>
      </div>
      <div className="grid-3" style={{ marginTop: 14 }}>
        <ChartCard title="Customer growth" subtitle="Registrations by month"><GrowthChart customers={ready ? db.customers : undefined} /></ChartCard>
        <ChartCard title="Complaint mix" subtitle="By category this month"><ComplaintsPie /></ChartCard>
        <ChartCard title="Maintenance spend" subtitle="Workshop costs · demo data"><MaintenanceChart /></ChartCard>
      </div>
      <div className="grid-2" style={{ marginTop: 14 }}>
        <ChartCard title="Battery health" subtitle="Fleet-wide battery distribution"><BatteryChart /></ChartCard>
        <ChartCard title="Hub stock health" subtitle="Swap-ready batteries by location"><div className="card-body" style={{ padding: 0 }}>{db.hubs.map((h) => <div key={h.id} style={{ marginBottom: 9 }}><div className="split-label"><span><MapPin size={11} /> {h.name}</span><b>{h.swapAvailable}/{h.batteryStock}</b></div><ProgressBar value={(h.swapAvailable / Math.max(1, h.batteryStock)) * 100} tone={h.swapAvailable < 5 ? "red" : "green"} /></div>)}</div></ChartCard>
      </div>
      <div className="row" style={{ marginTop: 14, justifyContent: "space-between" }}>
        <div className="demo-notice compact" style={{ flex: 1 }}><ShieldCheck size={13} /><span>Admin demonstration environment. All operational data is seeded locally and no real financial, personal or GPS information is used.</span></div>
        <div className="row"><Link to="/admin/settings" className="btn btn-ghost btn-sm"><Sparkles size={13} /> Platform settings</Link><Link to="/admin/notifications" className="btn btn-primary btn-sm"><BatteryCharging size={13} /> Send update</Link></div>
      </div>
    </>
  );
}
