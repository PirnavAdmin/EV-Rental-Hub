import { AdminExportButton } from "./AdminReports";
import { useEffect } from "react";
import { average, fleetMetrics, located, lowBattery } from "../../utils/fleet";
import { repairCosts, weeklyBookingTrend } from "../../utils/dashboardDataMapper";
import { paymentMetrics } from "../../utils/paymentMetrics";
import { bookingMoney } from "../../utils/bookingMetrics";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, ArrowUpRight, BatteryCharging, Bike as BikeIcon, CalendarCheck, CheckCircle2, ClipboardCheck,
  FileCheck2, Loader2, MapPin, Package, RefreshCw, ShieldCheck, Sparkles, Truck, Users, Wallet, Wrench,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import MapView from "../../components/MapView";
import { StatusBadge, ProgressBar } from "../../components/ui";
import { BatteryChart, MonthlyBookingChart, ChartCard, ComplaintsPie, FleetDonut, GrowthChart, MaintenanceChart, RevenueChart } from "../../components/charts";

import { useAdminSettings } from "../../context/AdminSettingsContext";
import { useAdminNotifications } from "../../context/AdminNotificationsContext";

export default function AdminOverview() {
  const notifications = useAdminNotifications();
  const { data: settings, refresh: refreshSettings } = useAdminSettings();
  const { db, adminBootstrap, adminOverview, adminFleet, adminCustomers, adminRiders, adminTasks, adminAttendance, adminBookings, adminPayments, adminRequests, adminComplaints } = useApp();
  const navigate = useNavigate();
  useEffect(() => {
    // Load fresh overview statistics each time an authenticated admin opens this page.
    void adminOverview.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!adminBootstrap.initialized || (!adminOverview.data && adminOverview.loading)) return (
    <div aria-busy="true">
      <div className="skeleton-loader" role="status"><Loader2 size={18} className="spin" /> Loading EV Rental Hub Admin Dashboard...</div>
      <div className="stat-grid">{Array.from({ length: 8 }, (_, i) => <div className="skeleton-card" key={i} />)}</div>
      <div className="grid-main-side"><div className="skeleton-card" /><div className="skeleton-card" /></div>
    </div>
  );
  const { missing } = adminBootstrap;
  const { spend } = repairCosts(db.repairs);
  const hasParts = !missing.includes("parts") || db.parts.length > 0;
  const hasRepairs = !missing.includes("repairs") || db.repairs.length > 0;
  const ready = !adminCustomers.loading && !adminCustomers.error;
  const month = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }).slice(0,7);
  const newCustomers = ready && db.customers.every(c => c.joined) ? db.customers.filter(c => c.joined.startsWith(month)).length : "-";
  const fleetReady = !adminFleet.error && (!adminFleet.loading || !!db.bikes.length);
  const { available, rented, reserved, maintenance, distribution, utilization, ranges } = fleetMetrics(db.bikes);
  const weekly = weeklyBookingTrend(db.bookings);
  const payments = paymentMetrics(db.payments);
  const paymentsReady = !adminPayments.loading && !adminPayments.error;
  const bookingsReady = !adminBookings.loading && !adminBookings.error;
  const kycReady = ready && db.customers.every(c => c.kycStatus);
  const pendingKyc = kycReady ? db.customers.filter(c => c.kycStatus === "Pending") : [];
  const openComplaints = db.complaints.filter((c) => c.status !== "Resolved");
  const pendingRepairs = db.repairs.filter((r) => r.status !== "Resolved");
  const lowStock = db.parts.filter((p) => p.stock < p.reorder);
  const activeBookings = db.bookings.filter((b) => b.status === "Active" || b.status === "Upcoming");
  const recent = [...db.bookings].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  // Overview KPIs take priority. Module data is used only when the API does not send a value.
  const kpi = adminOverview.data?.kpis;
  const show = (value: number | null | undefined) => value == null ? "—" : value;
  const totalBikes = kpi?.totalFleet ?? (fleetReady ? db.bikes.length : null);
  const availableBikes = kpi?.availableBikes ?? (fleetReady ? available : null);
  const rentedBikes = kpi?.rentedNow ?? (fleetReady ? rented : null);
  const reservedBikes = kpi?.reservedBikes ?? (fleetReady ? reserved : null);
  const maintenanceBikes = kpi?.maintenanceBikes ?? (fleetReady ? maintenance : null);
  const totalCustomers = kpi?.totalCustomers ?? (ready ? db.customers.length : null);
  const activeBookingsCount = kpi?.activeBookings ?? (bookingsReady ? activeBookings.length : null);
  const totalBookingsCount = kpi?.totalBookings ?? (bookingsReady ? db.bookings.length : null);
  // GetOverview sums all Paid records under monthlyRevenue without a date filter.
  const totalRevenue = kpi?.monthlyRevenue ?? (paymentsReady ? payments.gross : null);
  const datedPayments = paymentsReady && payments.gross === totalRevenue && db.payments.every(p => p.status !== "Paid" || /^\d{4}-\d{2}-\d{2}/.test(p.date));
  const monthlyRevenue = datedPayments ? payments.monthly.find(p => p.month === month)?.revenue ?? 0 : null;
  const riderCount = adminRiders.loading || adminRiders.error ? null : adminRiders.rows.length;
  const lowCount = fleetReady && db.bikes.length === totalBikes && db.bikes.every(b => Number.isFinite(b.battery))
    ? db.bikes.filter(b => b.battery < lowBattery).length : null;
  const outstandingAmount = kpi?.outstandingAmount ?? (paymentsReady ? payments.outstanding : null);
  const pendingKycCount = kpi?.pendingKyc ?? (kycReady ? pendingKyc.length : null);
  const lowStockCount = kpi?.lowStockParts ?? (hasParts ? lowStock.length : null);
  const openComplaintsCount = kpi?.openComplaints ?? (adminComplaints.loading || adminComplaints.error ? null : openComplaints.length);
  const pendingRequestsCount = kpi?.pendingRequests ?? (adminRequests.error || adminRequests.loading ? null : db.requests.filter((r) => r.status === "Pending").length);
  const pendingRepairsCount = kpi?.pendingRepairs ?? (hasRepairs ? pendingRepairs.length : null);
  const pendingInspectionsCount = kpi?.pendingInspections ?? (missing.includes("inspections") && !db.inspections.length ? null : db.inspections.filter((i) => i.status !== "Passed").length);
  const onlineRidersCount = kpi?.onlineRiders ?? (adminRiders.loading || adminRiders.error || !adminRiders.rows.every(r => ["Online","On task","Offline"].includes(r.status)) ? null : adminRiders.rows.filter(r => r.status !== "Offline").length);
  const utilisationLabel = kpi?.utilisationPct != null ? `${kpi.utilisationPct}%` : fleetReady ? utilization : "\u2014";
  const kpiFleetReady = kpi != null && [kpi.availableBikes, kpi.rentedNow, kpi.reservedBikes, kpi.maintenanceBikes].every(v => v != null);
  const donutData = kpiFleetReady
    ? [
        { name: "Available", value: kpi!.availableBikes!, color: "#16a34a" },
        { name: "Rented", value: kpi!.rentedNow!, color: "#2563eb" },
        { name: "Reserved", value: kpi!.reservedBikes!, color: "#f59e0b" },
        { name: "Maintenance", value: kpi!.maintenanceBikes!, color: "#dc2626" },
      ].filter(item => item.value)
    : distribution;
  const recentRows = adminOverview.data?.sections.recentBookings ? adminOverview.data.recentBookings : recent;
  const hubStock = adminOverview.data?.sections.hubStockHealth
    ? adminOverview.data.hubStockHealth.map(h => ({
        id: h.id, name: h.name || h.area,
        swapAvailable: h.swapAvailable, batteryStock: h.batteryStock,
        percent: h.percent ?? (h.swapAvailable != null && h.batteryStock ? Math.round(h.swapAvailable * 100 / h.batteryStock) : null),
      }))
    : db.hubs.map(h => ({
        id: h.id, name: h.name, swapAvailable: h.swapAvailable, batteryStock: h.batteryStock,
        percent: h.batteryStock ? Math.round(h.swapAvailable * 100 / h.batteryStock) : null,
      }));
  const kpiPartial = adminOverview.data?.sections.kpis && Object.values(adminOverview.data.kpis).some(v => v == null);
  const refreshing = adminBootstrap.loading || adminOverview.loading || adminOverview.refreshing;
  const markers = [
    ...db.hubs.map((h) => ({ id: h.id, lat: h.lat, lng: h.lng, title: h.name, subtitle: `${h.area} · ${h.swapAvailable} swaps ready`, type: "hub" as const })),
    ...db.bikes.filter(located).filter((b) => b.status === "Available").map((b) => ({ id: b.id, lat: b.lat, lng: b.lng, title: b.name, subtitle: `${b.regNo} · ${b.area}`, type: "available" as const, href: "#/admin/bikes" })),
    ...db.bikes.filter(located).filter((b) => b.status === "Rented").map((b) => ({ id: b.id, lat: b.lat, lng: b.lng, title: b.name, subtitle: `On rent · ${b.area}`, type: "rented" as const })),
  ].filter(m => Number.isFinite(m.lat) && Number.isFinite(m.lng) && Math.abs(m.lat) <= 90 && Math.abs(m.lng) <= 180 && (m.lat !== 0 || m.lng !== 0));

  return (
    <>
      {!adminBootstrap.error && missing.length > 0 && <div className="info-strip" role="status">
        <AlertTriangle size={16} /> Some dashboard sections were unavailable. Missing counts are shown as dashes.
      </div>}
      {!adminOverview.data && adminOverview.error && (
        <div className="info-strip" role="alert">
          <AlertTriangle size={16} />
          <span>{adminOverview.error} Module data below may still be current.</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={refreshing} onClick={() => void adminOverview.refresh()}>Retry</button>
        </div>
      )}
      {adminOverview.data && adminOverview.stale && adminOverview.error && (
        <div className="info-strip" role="alert">
          <AlertTriangle size={16} />
          <span>Showing the last successful overview data. It may be outdated. {adminOverview.error}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={refreshing} onClick={() => void adminOverview.refresh()}>Retry</button>
        </div>
      )}
      {adminOverview.data && (!adminOverview.data.sections.kpis || kpiPartial) && (
        <div className="info-strip" role="status">
          <AlertTriangle size={16} /> Some overview statistics were not provided by the API. Available module records supply missing values.
        </div>
      )}
      <div className="hero-greeting">
        <div>
          <div className="eyebrow">Operations command centre · {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
            {adminOverview.updatedAt ? ` · Last refreshed ${new Date(adminOverview.updatedAt).toLocaleTimeString("en-IN")}` : ""}
          </div>
          <h1>Fleet overview, <span>at a glance</span></h1>
          <p>Network performance across {show(totalBikes)} bikes, {missing.includes("hubs") && !db.hubs.length && !hubStock.length ? "—" : hubStock.length} hubs and {show(totalCustomers)} customers.</p>
        </div>
        <div className="greeting-actions">
          <button className="btn btn-ghost btn-sm" disabled={refreshing} onClick={() => {
            void adminBootstrap.refresh();
            void adminOverview.refresh();
            notifications.refresh();
            refreshSettings();
          }}>
            <RefreshCw size={14} className={refreshing ? "spin" : ""} />
            {refreshing ? "Refreshing dashboard..." : "Refresh Dashboard"}
          </button>
          <AdminExportButton/>
          <Link to="/admin/analytics" className="btn btn-primary btn-sm"><ArrowUpRight size={14} /> Open analytics</Link>
        </div>
      </div>
      <div className="stat-grid">
        <div className="stat-card"><span className="stat-icon"><BikeIcon size={16} /></span><div className="stat-copy"><span className="stat-label">Total fleet</span><b className="stat-value">{show(totalBikes)}</b><span className="stat-foot"><span>Registered bikes</span></span></div></div>
        <div className="stat-card accent-green"><span className="stat-icon"><CheckCircle2 size={16} /></span><div className="stat-copy"><span className="stat-label">Available bikes</span><b className="stat-value">{show(availableBikes)}</b><span className="stat-foot"><span>{totalBikes && availableBikes != null ? Math.round(availableBikes * 100 / totalBikes)+"% of fleet" : "—"}</span></span></div></div>
        <div className="stat-card accent-dark"><span className="stat-icon"><Truck size={16} /></span><div className="stat-copy"><span className="stat-label">Rented now</span><b className="stat-value">{show(rentedBikes)}</b><span className="stat-foot"><span>On rent</span></span></div></div>
        <div className="stat-card accent-red"><span className="stat-icon"><Wrench size={16} /></span><div className="stat-copy"><span className="stat-label">Maintenance</span><b className="stat-value">{show(maintenanceBikes)}</b><span className="stat-foot"><span>{show(pendingRepairsCount)} open repairs</span></span></div></div>
      </div>
      <div className="stat-grid">
        <div className="stat-card accent-yellow"><span className="stat-icon"><Wallet size={16} /></span><div className="stat-copy"><span className="stat-label">Total revenue</span><b className="stat-value">{bookingMoney(totalRevenue)}</b><span className="stat-foot"><span>All paid transactions</span></span></div></div>
        <div className="stat-card accent-green"><span className="stat-icon"><CalendarCheck size={16} /></span><div className="stat-copy"><span className="stat-label">Active bookings</span><b className="stat-value">{show(activeBookingsCount)}</b><span className="stat-foot"><span>{show(totalBookingsCount)} total</span></span></div></div>
        <div className="stat-card accent-blue"><span className="stat-icon"><Users size={16} /></span><div className="stat-copy"><span className="stat-label">Customers</span><b className="stat-value">{show(totalCustomers)}</b><span className="stat-foot"><em>{newCustomers}</em><span>new this month</span></span></div></div>
        <div className="stat-card accent-red"><span className="stat-icon"><AlertTriangle size={16} /></span><div className="stat-copy"><span className="stat-label">Outstanding</span><b className="stat-value">{bookingMoney(outstandingAmount)}</b><span className="stat-foot"><span>Pending payments</span></span></div></div>
      </div>
      <div className="stat-grid">
        {[
          { label: "Reserved bikes", value: show(reservedBikes), icon: CalendarCheck, foot: "Reserved fleet" },
          { label: "Monthly revenue", value: bookingMoney(monthlyRevenue), icon: Wallet, foot: month },
          { label: "Delivery persons", value: show(riderCount), icon: Truck, foot: show(onlineRidersCount) + " online" },
          { label: "Pending KYC", value: show(pendingKycCount), icon: FileCheck2, foot: "Awaiting review" },
          { label: "Low battery bikes", value: show(lowCount), icon: BatteryCharging, foot: "Below " + lowBattery + "%" },
          { label: "Low stock inventory", value: show(lowStockCount), icon: Package, foot: "Below reorder level" },
        ].map(({ label, value, icon: Icon, foot }) => (
          <div key={label} className="stat-card"><span className="stat-icon"><Icon size={16} /></span>
            <div className="stat-copy"><span className="stat-label">{label}</span><b className="stat-value">{value}</b>
              <span className="stat-foot">{foot}</span></div>
          </div>
        ))}
      </div>
      <div className="grid-main-side">
        <div>
          <ChartCard title="Monthly revenue" subtitle="Gross paid transactions by payment month">{datedPayments && payments.monthly.length ? <RevenueChart compact data={payments.monthly}/> : <p className="muted">No payment trend available.</p>}</ChartCard>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-head"><div><h3>Fleet map</h3><p>Hubs, available bikes and active vehicles</p></div><div className="row"><span className="chip"><span className="status-beacon" /> Recorded locations</span><Link to="/admin/fleet" className="link-btn">Full map <ArrowRight size={11} /></Link></div></div>
            <div className="card-body" style={{ padding: 10 }}>{markers.length ? <MapView markers={markers} height={300} /> : <p className="muted">No fleet locations available.</p>}</div>
          </div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <ChartCard title="Weekly booking trends" subtitle="Bookings created by week starting Monday">{bookingsReady && weekly.length ? <MonthlyBookingChart data={weekly}/> : <p className="muted">No weekly booking data available.</p>}</ChartCard>
            <ChartCard title="Fleet utilisation" subtitle="Share of bikes on the road or booked"><div className="donut-center"><FleetDonut data={donutData} /><div className="donut-center-label"><b>{utilisationLabel}</b><small>Utilised</small></div></div></ChartCard>
          </div>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-head"><div><h3>Recent bookings</h3><p>Latest reservations</p></div><Link to="/admin/bookings" className="link-btn">Manage bookings <ArrowRight size={11} /></Link></div>
            <div className="table-shell" style={{ border: 0, boxShadow: "none" }}><div className="table-scroll"><table className="data-table">
              <thead><tr><th>Booking</th><th>Customer</th><th>Vehicle</th><th>Amount</th><th>Status</th><th>Payment</th><th>Actions</th></tr></thead>
              <tbody>
                {recentRows.map((b) => <tr key={b.id}><td><strong style={{ fontSize: 10.5 }}>{b.id}</strong><small className="muted tiny" style={{ display: "block" }}>{b.start || "-"}</small></td><td>{b.customerName}</td><td>{b.bikeName}</td><td>{bookingMoney(b.amount)}</td><td><StatusBadge status={b.status} /></td><td><StatusBadge status={b.paymentStatus} /></td><td><Link to="/admin/bookings" className="link-btn">View details</Link></td></tr>)}
                {!recentRows.length && <tr><td colSpan={7} className="muted">No recent bookings available.</td></tr>}
              </tbody>
            </table></div></div>
          </div>
        </div>
        <div className="stack">
          <div className="card"><div className="card-head"><div><h3>Needs attention</h3><p>Approvals and operational alerts</p></div><AlertTriangle size={16} style={{ color: "var(--red)" }} /></div><div className="card-body">
            {[
              { icon: AlertTriangle, label: "Unread notifications", value: notifications.rows && notifications.inbox.every(n => n.read !== null) ? notifications.unread : "-", to: "/admin/notifications", tone: "yellow" },
              { icon: FileCheck2, label: "KYC awaiting review", value: show(pendingKycCount), to: "/admin/kyc", tone: "yellow" },
              { icon: AlertTriangle, label: "Unresolved complaints", value: show(openComplaintsCount), to: "/admin/complaints", tone: "red" },
              { icon: ClipboardCheck, label: "Late check-ins today (UTC)", to:"/admin/attendance", tone:"yellow",
                value: adminAttendance.loading || adminAttendance.error || adminAttendance.rows.some(a=>!a.date) ? "-"
                  : adminAttendance.rows.filter(a=>a.date===new Date().toISOString().slice(0,10) && a.status==="Late").length },
              { icon: ClipboardCheck, label: "Pending field tasks", value: !adminTasks.loading && !adminTasks.error && adminTasks.rows.every(t=>t.status) ? adminTasks.rows.filter(t=>t.status==="Pending").length : "-", to:"/admin/delivery", tone:"yellow" },
              { icon: ClipboardCheck, label: "Pending customer requests", value: show(pendingRequestsCount), to: "/admin/requests", tone: "yellow" },
              { icon: Wrench, label: "Repairs in progress", value: show(pendingRepairsCount), to: "/admin/repairs", tone: "red" },
              { icon: Package, label: "Low stock parts", value: show(lowStockCount), to: "/admin/inventory", tone: "yellow" },
              { icon: ShieldCheck, label: "Pending inspections", value: show(pendingInspectionsCount), to: "/admin/inspections", tone: "green" },
            ].map((a) => (
              <button className="activity-item" key={a.label} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }} onClick={() => navigate(a.to)}>
                <span className={`activity-icon ${a.tone === "red" ? "" : a.tone}`} style={a.tone === "red" ? { background: "var(--red-soft)", color: "var(--red)" } : {}}><a.icon size={13} /></span>
                <div className="activity-copy"><strong>{a.label}</strong><p>{a.value} item{a.value === 1 ? "" : "s"} need review</p></div>
                <span className="side-badge alert" style={{ background: "var(--yellow-soft)", color: "#a16207" }}>{a.value}</span>
              </button>
            ))}
          </div></div>
          <div className="card"><div className="card-head"><div><h3>KYC review queue</h3><p>{show(pendingKycCount)} applications pending</p></div><Link to="/admin/kyc" className="link-btn">Review</Link></div><div className="card-body">
            {pendingKyc.slice(0, 3).map((c) => (
              <div className="upcoming-item" key={c.id}><span className="avatar">{c.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{c.name}</strong><small>{c.id} · {c.area} · {c.documents.length} doc(s)</small></div><StatusBadge status="Pending" /></div>
            ))}
            {kycReady && pendingKycCount === 0 && !pendingKyc.length && <div className="info-strip green"><CheckCircle2 size={15} /><span>No pending applications.</span></div>}
          </div></div>
          <div className="card"><div className="card-head"><div><h3>Delivery team</h3><p>{onlineRidersCount != null ? onlineRidersCount + " online now" : adminRiders.loading ? "Loading riders..." : adminRiders.error || "Duty status incomplete"}</p></div><Link to="/admin/delivery" className="link-btn">Manage</Link></div><div className="card-body">
            {adminRiders.rows.map((r) => <div className="upcoming-item" key={r.id}><span className={`avatar ${r.status === "Offline" ? "" : "green"}`}>{r.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{r.name}</strong><small>{r.zone} · {r.deliveriesToday ?? "-"} deliveries today</small></div><StatusBadge status={r.status || "-"} /></div>)}
          </div></div>
          <div className="membership-spotlight">
            <div className="eyebrow">Fleet utilisation</div><h3>{utilisationLabel} rented or reserved</h3><p>{show(availableBikes)} available · {show(maintenanceBikes)} in maintenance</p>
            <div className="data-bar" style={{ background: "rgba(17,17,17,.16)", marginBottom: 10 }}><i style={{ width: utilisationLabel === "—" ? 0 : utilisationLabel, background: "#111" }} /></div>
            <div className="row"><Link to="/admin/analytics" className="btn btn-secondary btn-sm">View insights</Link><Link to="/admin/battery" className="btn btn-ghost btn-sm">Battery stock</Link></div>
          </div>
          <div className="card"><div className="card-head"><div><h3>Low stock alerts</h3><p>Below reorder threshold</p></div><Link to="/admin/inventory" className="link-btn">Inventory</Link></div><div className="card-body">
            {lowStockCount != null && !lowStock.length && lowStockCount > 0 && <p className="muted small">{lowStockCount} low stock item{lowStockCount === 1 ? "" : "s"} reported by the overview API.</p>}
            {lowStock.map((p) => <div className="metric-row" key={p.id}><span><Package size={12} /> {p.name}</span><b className="red-text">{p.stock} / {p.reorder}</b></div>)}
            {lowStock.length === 0 && lowStockCount === 0 && hasParts && <p className="muted small">{db.parts.length ? "No parts below reorder level." : "No inventory items."}</p>}
            {lowStockCount == null && !hasParts && <p className="muted small">Inventory unavailable.</p>}
          </div></div>
        </div>
      </div>
      <div className="grid-3" style={{ marginTop: 14 }}>
        <ChartCard title="Customer growth" subtitle="Registrations by month"><GrowthChart customers={ready ? db.customers : undefined} /></ChartCard>
        <ChartCard title="Complaint mix" subtitle="By category"><ComplaintsPie rows={db.complaints} /></ChartCard>
        <ChartCard title="Maintenance spend" subtitle="Recorded repair costs by month">{spend.length ? <MaintenanceChart data={spend} /> : <p className="muted">No maintenance costs available.</p>}</ChartCard>
      </div>
      <div className="grid-2" style={{ marginTop: 14 }}>
        <ChartCard title="Battery charge" subtitle={fleetReady ? "Average battery health " + average(db.bikes, "health") : "Battery health unavailable"}>{fleetReady && db.bikes.some(b => Number.isFinite(b.battery)) ? <BatteryChart data={ranges} /> : <p className="muted">No battery readings available.</p>}</ChartCard>
        <ChartCard title="Hub stock health" subtitle="Swap-ready batteries by location"><div className="card-body" style={{ padding: 0 }}>
          {hubStock.map((h) => <div key={h.id} style={{ marginBottom: 9 }}><div className="split-label"><span><MapPin size={11} /> {h.name}</span><b>{h.swapAvailable != null && h.batteryStock != null ? `${h.swapAvailable}/${h.batteryStock}` : "—"}</b></div>{h.percent != null && <ProgressBar value={h.percent} tone={(h.swapAvailable ?? 0) < 5 ? "red" : "green"} />}</div>)}
          {!hubStock.length && <p className="muted small">No hub stock data available.</p>}
        </div></ChartCard>
      </div>
      <div className="row" style={{ marginTop: 14, justifyContent: "space-between" }}>
        <div className="demo-notice compact" style={{ flex: 1 }}><ShieldCheck size={13} /><span>{adminFleet.error || (adminFleet.loading ? "Refreshing fleet…" : "Fleet counts reflect the latest bike records.")}</span></div>
        <div className="row"><Link to="/admin/settings" className="btn btn-ghost btn-sm"><Sparkles size={13} /> Platform settings{settings?.maintenanceMode === true && " (maintenance mode enabled)"}</Link><Link to="/admin/notifications" className="btn btn-primary btn-sm"><BatteryCharging size={13} /> View notifications</Link></div>
      </div>
    </>
  );
}
