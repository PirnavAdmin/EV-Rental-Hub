import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarCheck, Check, CheckCircle2,
  ClipboardCheck, ClipboardList, Clock3, Download, FileCheck2, FileText, Gauge, Info, MapPin, MessageSquare,
  Package, Plus, RefreshCcw, Save, Settings as SettingsIcon, ShieldCheck, Sparkles, Star, Tag, Trash2,
  Truck, User, Users, Wallet, Wrench, X, Zap,
} from "lucide-react";
import { currency, formatDate, useApp } from "../../context/AppContext";
import { ConfirmModal, DataTable, DemoNotice, EmptyState, Field, Modal, NotificationList, PageHeader, ProgressBar, SearchInput, StatCard, StatusBadge, Tabs, Toggle } from "../../components/ui";
import MapView from "../../components/MapView";
import { BatteryChart, BookingsBar, ChartCard, ComplaintsPie, EarningChart, FleetDonut, GrowthChart, MaintenanceChart, PerformanceChart, RevenueChart, weeklyBookings } from "../../components/charts";
import type { Bike, Booking, Customer, Inspection, Offer, Part, Payment, Repair } from "../../data/seed";

const blankBike = (): Bike => ({
  id: "", name: "", brand: "", model: "", category: "Standard", regNo: "", battery: 100, range: 100, health: 100,
  hourly: 80, daily: 399, weekly: 2394, monthly: 8778, deposit: 1500, area: "Madhapur", hubId: "HUB-01",
  status: "Available", odo: 0, chargingTime: "3.5 hrs", topSpeed: 55, load: "150 kg", rating: 4.5, reviews: 0,
  image: "/images/bike-amber.jpg", color: "White", year: 2026, features: ["Removable battery", "GPS enabled"], lat: 17.4483, lng: 78.3915,
});

export function AdminBikes() {
  const { db, saveBike, deleteBike, updateBikeStatus, toast } = useApp();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<Bike | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const bikes = db.bikes.filter((b) => {
    if (status !== "all" && b.status.toLowerCase() !== status) return false;
    return `${b.name} ${b.brand} ${b.regNo} ${b.area}`.toLowerCase().includes(search.toLowerCase());
  });
  const startNew = () => {
    const maxId = db.bikes.reduce((max, b) => {
      const n = Number(b.id.replace("EV-", ""));
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    setEditing({ ...blankBike(), id: `EV-${String(maxId + 1).padStart(3, "0")}` });
  };
  const changeStatus = (id: string, next: Bike["status"]) => updateBikeStatus(id, next);
  const exportBikes = () => {
    const headers = ["Id", "Name", "Brand", "Category", "RegNo", "HubId", "Area", "Battery", "Daily", "Status"];
    const rows = bikes.map((b) => [b.id, b.name, b.brand, b.category, b.regNo, b.hubId, b.area, b.battery, b.daily, b.status].join(","));
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "evhub-fleet.csv"; a.click(); URL.revokeObjectURL(url);
    toast("success", "Fleet exported", `${bikes.length} vehicles exported to CSV.`);
  };
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Bike management" subtitle="Add, edit, retire and rebalance the fleet. Changes persist to the backend database." actions={<><button className="btn btn-ghost btn-sm" onClick={exportBikes}><Download size={13} /> Export</button><button className="btn btn-primary btn-sm" onClick={startNew}><Plus size={14} /> Add bike</button></>} />
      <div className="stat-grid">
        {[{ label: "Total fleet", value: db.bikes.length, icon: BikeIcon }, { label: "Available", value: db.bikes.filter((b) => b.status === "Available").length, icon: CheckCircle2, accent: "green" }, { label: "On rent / reserved", value: db.bikes.filter((b) => ["Rented", "Reserved"].includes(b.status)).length, icon: Truck, accent: "blue" }, { label: "Maintenance", value: db.bikes.filter((b) => b.status === "Maintenance").length, icon: Wrench, accent: "red" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as "yellow" | "green" | "blue" | "red"} />)}
      </div>
      <div className="toolbar"><div className="toolbar-left"><SearchInput value={search} onChange={setSearch} placeholder="Search model, reg no, brand…" /><Tabs active={status} onChange={setStatus} tabs={[{ id: "all", label: "All", count: db.bikes.length }, { id: "available", label: "Available", count: db.bikes.filter((b) => b.status === "Available").length }, { id: "rented", label: "Rented", count: db.bikes.filter((b) => b.status === "Rented").length }, { id: "reserved", label: "Reserved", count: db.bikes.filter((b) => b.status === "Reserved").length }, { id: "maintenance", label: "Maintenance", count: db.bikes.filter((b) => b.status === "Maintenance").length }]} /></div><span className="muted tiny">{bikes.length} vehicles</span></div>
      <DataTable rows={bikes} columns={[
        { key: "bike", label: "Vehicle", render: (b) => <div className="table-cell-main"><span style={{ width: 45, height: 34, borderRadius: 6, overflow: "hidden", flexShrink: 0 }}><img src={b.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></span><div><strong>{b.name}</strong><small>{b.id} · {b.regNo}</small></div></div> },
        { key: "category", label: "Category", render: (b) => <div><span className="mini-tag">{b.category}</span><small className="muted tiny" style={{ display: "block", marginTop: 2 }}>{b.brand} · {b.year}</small></div> },
        { key: "hub", label: "Hub / area", render: (b) => <div><strong style={{ fontSize: 10.5 }}>{b.area}</strong><small className="muted tiny" style={{ display: "block" }}>{b.hubId}</small></div> },
        { key: "battery", label: "Battery", render: (b) => <div style={{ width: 90 }}><ProgressBar value={b.battery} tone={b.battery < 40 ? "red" : "green"} /><span className="muted tiny">{b.battery}% · health {b.health}%</span></div> },
        { key: "price", label: "Daily", render: (b) => <b>{currency(b.daily)}</b> },
        { key: "status", label: "Status", render: (b) => <StatusBadge status={b.status} /> },
        { key: "actions", label: "Actions", render: (b) => <div className="table-actions"><button className="icon-btn" title="Edit bike" aria-label="Edit bike" onClick={() => setEditing(b)}><FileText size={13} /></button><button className="icon-btn" title="Toggle maintenance" aria-label="Toggle maintenance" onClick={() => changeStatus(b.id, b.status === "Maintenance" ? "Available" : "Maintenance")}><Wrench size={13} /></button><button className="icon-btn" title="Delete bike" aria-label="Delete bike" onClick={() => setConfirmDelete(b.id)}><Trash2 size={13} /></button></div> },
      ]} />
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing && db.bikes.some((b) => b.id === editing.id) ? "Edit vehicle" : "Add a new vehicle"} subtitle="Fleet changes are stored in your local demo database" size="lg" icon={BikeIcon}
        footer={<><button className="btn btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" onClick={() => { if (!editing) return; if (!editing.name || !editing.regNo || !editing.brand) { toast("error", "Missing details", "Name, brand and registration number are required."); return; } saveBike(editing); setEditing(null); }}><Save size={14} /> Save vehicle</button></>}>
        {editing && <div>
          <div className="form-row"><Field label="Model name" required><input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field><Field label="Brand" required><input value={editing.brand} onChange={(e) => setEditing({ ...editing, brand: e.target.value })} /></Field></div>
          <div className="form-row"><Field label="Registration number" required><input value={editing.regNo} onChange={(e) => setEditing({ ...editing, regNo: e.target.value })} /></Field><Field label="Category"><select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as Bike["category"] })}>{["Standard", "Premium", "Cargo", "Commuter"].map((c) => <option key={c}>{c}</option>)}</select></Field></div>
          <div className="form-row"><Field label="Daily price (₹)"><input type="number" min={100} value={editing.daily} onChange={(e) => setEditing({ ...editing, daily: Math.max(100, Number(e.target.value)), weekly: Math.max(100, Number(e.target.value)) * 6, hourly: Math.max(100, Number(e.target.value)) / 5, monthly: Math.max(100, Number(e.target.value)) * 22 })} /></Field><Field label="Security deposit (₹)"><input type="number" min={0} value={editing.deposit} onChange={(e) => setEditing({ ...editing, deposit: Math.max(0, Number(e.target.value)) })} /></Field></div>
          <div className="form-row"><Field label="Battery (%)"><input type="number" min={0} max={100} value={editing.battery} onChange={(e) => setEditing({ ...editing, battery: Math.min(100, Math.max(0, Number(e.target.value))) })} /></Field><Field label="Range (km)"><input type="number" min={10} value={editing.range} onChange={(e) => setEditing({ ...editing, range: Math.max(10, Number(e.target.value)) })} /></Field></div>
          <div className="form-row"><Field label="Home hub"><select value={editing.hubId} onChange={(e) => { const hub = db.hubs.find((h) => h.id === e.target.value); setEditing({ ...editing, hubId: e.target.value, area: hub?.area || editing.area }); }}>{db.hubs.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></Field><Field label="Status"><select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as Bike["status"] })}>{["Available", "Reserved", "Maintenance"].map((s) => <option key={s}>{s}</option>)}</select></Field></div>
          <div className="form-row"><Field label="Colour"><input value={editing.color} onChange={(e) => setEditing({ ...editing, color: e.target.value })} /></Field><Field label="Image path"><select value={editing.image} onChange={(e) => setEditing({ ...editing, image: e.target.value })}><option value="/images/bike-amber.jpg">Cream studio</option><option value="/images/bike-astrid.jpg">White studio</option><option value="/images/bike-ryder.jpg">Black studio</option><option value="/images/bike-cargo.jpg">Cargo studio</option></select></Field></div>
          <div className="demo-hint"><ShieldCheck size={13} /> Demo fleet data only. Registration numbers are fictional and images are sample assets.</div>
        </div>}
      </Modal>
      <ConfirmModal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} onConfirm={() => { if (!confirmDelete) return; const res = deleteBike(confirmDelete); if (!res.ok) toast("error", "Cannot delete vehicle", res.error || "Try another vehicle."); }} title="Remove this vehicle?" message="The vehicle will be removed from the demo fleet. Actively rented bikes cannot be deleted." confirmLabel="Remove vehicle" />
    </>
  );
}

export function AdminFleetMap() {
  const { db } = useApp();
  const [type, setType] = useState("all");
  const [area, setArea] = useState("All");
  const markers = useMemo(() => {
    const list: any[] = [];
    if (type === "all" || type === "hubs") db.hubs.forEach((h) => list.push({ id: h.id, lat: h.lat, lng: h.lng, title: h.name, subtitle: `${h.area} · ${h.swapAvailable} swap packs`, type: "hub", href: "/admin/hubs" }));
    if (type === "all" || type === "bikes") db.bikes.filter((b) => (area === "All" || b.area === area) && b.status !== "Maintenance").forEach((b) => list.push({ id: b.id, lat: b.lat + (Number(b.id.slice(-1)) * 0.0006), lng: b.lng - (Number(b.id.slice(-1)) * 0.0005), title: b.name, subtitle: `${b.status} · ${b.area} · ${b.battery}%`, type: b.status === "Available" ? "available" : "rented", href: `/bikes/${b.id}` }));
    if (type === "all" || type === "riders") db.riders.forEach((r, i) => list.push({ id: r.id, lat: 17.44 + i * 0.006, lng: 78.38 + i * 0.009, title: r.name, subtitle: `${r.status} · ${r.zone}`, type: "rider" }));
    if (type === "all" || type === "attention") db.bikes.filter((b) => b.battery < 70 || b.status === "Maintenance").forEach((b) => list.push({ id: `att-${b.id}`, lat: b.lat - 0.002, lng: b.lng + 0.002, title: b.name, subtitle: `Attention · ${b.battery}% battery · ${b.status}`, type: "maintenance" }));
    return list;
  }, [db, type, area]);
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Interactive fleet map" subtitle="Demo positions for hubs, available bikes, rented vehicles, riders and vehicles needing attention." actions={<span className="chip"><ShieldCheck size={12} /> OpenStreetMap · demo data</span>} />
      <div className="toolbar"><div className="toolbar-left"><Tabs active={type} onChange={setType} tabs={[{ id: "all", label: "All markers" }, { id: "hubs", label: "Battery hubs" }, { id: "bikes", label: "Bikes" }, { id: "riders", label: "Delivery riders" }, { id: "attention", label: "Needs attention" }]} /><select value={area} onChange={(e) => setArea(e.target.value)}><option value="All">All areas</option>{[...new Set(db.bikes.map((b) => b.area))].map((a) => <option key={a}>{a}</option>)}</select></div><span className="muted tiny">{markers.length} markers</span></div>
      <div className="card"><div className="card-body" style={{ padding: 10 }}><MapView markers={markers} height={480} zoom={12} /></div></div>
      <div className="grid-4" style={{ marginTop: 14 }}>
        {[{ label: "Battery hubs", value: db.hubs.length, icon: BatteryCharging }, { label: "Available bikes", value: db.bikes.filter((b) => b.status === "Available").length, icon: BikeIcon }, { label: "Active riders", value: db.riders.filter((r) => r.status !== "Offline").length, icon: Truck }, { label: "Vehicles flagged", value: db.bikes.filter((b) => b.battery < 70 || b.status === "Maintenance").length, icon: AlertTriangle }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} />)}
      </div>
      <div className="insight-strip" style={{ marginTop: 14 }}><MapPin size={15} /><span>Markers are offset slightly for demonstration clarity. Map tiles are loaded from OpenStreetMap and may require internet access; local demo data remains available offline.</span></div>
    </>
  );
}

export function AdminCustomers() {
  const { db, updateCustomer, approveKyc, addCustomer } = useApp();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [view, setView] = useState<Customer | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", email: "", area: "Madhapur" });
  const customers = db.customers.filter((c) => {
    if (tab === "pending" && c.kycStatus !== "Pending") return false;
    if (tab === "blocked" && c.status !== "Blocked") return false;
    if (tab === "active" && c.status !== "Active") return false;
    return `${c.name} ${c.phone} ${c.email} ${c.area} ${c.id}`.toLowerCase().includes(search.toLowerCase());
  });
  return (
    <>
      <PageHeader eyebrow="People" title="Customer management" subtitle="Review riders, KYC state, membership and account access." actions={<button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Plus size={14} /> Add customer</button>} />
      <div className="stat-grid">
        {[{ label: "Total customers", value: db.customers.length, icon: Users }, { label: "KYC verified", value: db.customers.filter((c) => c.kycStatus === "Verified").length, icon: ShieldCheck, accent: "green" }, { label: "KYC pending", value: db.customers.filter((c) => c.kycStatus === "Pending").length, icon: FileCheck2, accent: "yellow" }, { label: "Blocked", value: db.customers.filter((c) => c.status === "Blocked").length, icon: AlertTriangle, accent: "red" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <div className="toolbar"><div className="toolbar-left"><SearchInput value={search} onChange={setSearch} placeholder="Search name, phone, ID…" /><Tabs active={tab} onChange={setTab} tabs={[{ id: "all", label: "All", count: db.customers.length }, { id: "active", label: "Active", count: db.customers.filter((c) => c.status === "Active").length }, { id: "pending", label: "KYC pending", count: db.customers.filter((c) => c.kycStatus === "Pending").length }, { id: "blocked", label: "Blocked", count: db.customers.filter((c) => c.status === "Blocked").length }]} /></div></div>
      <DataTable<Customer> rows={customers} columns={[
        { key: "customer", label: "Customer", render: (c) => <div className="table-cell-main"><span className="avatar">{c.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{c.name}</strong><small>{c.id} · {c.area}</small></div></div> },
        { key: "contact", label: "Contact", render: (c) => <div><strong style={{ fontSize: 10 }}>{c.phone}</strong><small className="muted tiny" style={{ display: "block" }}>{c.email}</small></div> },
        { key: "membership", label: "Membership", render: (c) => <span className="mini-tag">{c.membership}</span> },
        { key: "trips", label: "Rides / spend", render: (c) => <div><strong style={{ fontSize: 10.5 }}>{c.trips} rides</strong><small className="muted tiny" style={{ display: "block" }}>{currency(c.spend)}</small></div> },
        { key: "kyc", label: "KYC", render: (c) => <StatusBadge status={c.kycStatus} /> },
        { key: "status", label: "Account", render: (c) => <StatusBadge status={c.status} /> },
        { key: "actions", label: "Actions", render: (c) => <div className="table-actions"><button className="btn btn-ghost" onClick={() => setView(c)}>View</button>{c.kycStatus === "Pending" && <button className="btn btn-primary" onClick={() => approveKyc(c.id, true)}>Approve KYC</button>}<button className="icon-btn" onClick={() => updateCustomer(c.id, { status: c.status === "Blocked" ? "Active" : "Blocked" })} title={c.status === "Blocked" ? "Unblock" : "Block"} aria-label="Toggle account access">{c.status === "Blocked" ? <Check size={12} /> : <X size={12} />}</button></div> },
      ]} />
      <Modal open={Boolean(view)} onClose={() => setView(null)} title={view?.name || "Customer"} subtitle={`${view?.id || ""} · demonstration profile`} size="md" icon={User} footer={<><button className="btn btn-ghost" onClick={() => setView(null)}>Close</button>{view && view.kycStatus !== "Verified" && <button className="btn btn-primary" onClick={() => { approveKyc(view.id, true); setView(null); }}>Approve KYC</button>}</>}>
        {view && <><div className="profile-block"><span className="avatar lg">{view.name.split(" ").map((n) => n[0]).join("")}</span><div><h3>{view.name}</h3><p>{view.email} · {view.phone}</p><div className="row"><StatusBadge status={view.kycStatus} /><span className="mini-tag">{view.membership}</span><span className="mini-tag">{view.status}</span></div></div></div><div className="detail-list"><div><span>Home area</span><b>{view.area}</b></div><div><span>Joined</span><b>{formatDate(view.joined)}</b></div><div><span>Total rides</span><b>{view.trips}</b></div><div><span>Lifetime spend</span><b>{currency(view.spend)}</b></div><div><span>Documents</span><b>{view.documents.length}</b></div></div><div className="doc-grid" style={{ marginTop: 10 }}>{view.documents.map((d) => <div className="doc-card" key={d.type + d.name}><span className="doc-icon"><FileText size={14} /></span><div><strong>{d.type}</strong><small>{d.name}</small><StatusBadge status={d.status} /></div></div>)}</div></>}
      </Modal>
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add customer" subtitle="Create a rider account in the database" size="md" icon={Users}
        footer={<><button className="btn btn-ghost" onClick={() => setAddOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={!newCustomer.name || !newCustomer.phone || !newCustomer.email} onClick={() => { addCustomer(newCustomer); setNewCustomer({ name: "", phone: "", email: "", area: "Madhapur" }); setAddOpen(false); }}><Save size={14} /> Add customer</button></>}>
        <div className="form-row"><Field label="Full name" required><input value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} placeholder="Rider name" /></Field><Field label="Phone number" required><input value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="9849000000" /></Field></div>
        <div className="form-row"><Field label="Email" required><input type="email" value={newCustomer.email} onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} placeholder="rider@example.in" /></Field><Field label="Area"><select value={newCustomer.area} onChange={(e) => setNewCustomer({ ...newCustomer, area: e.target.value })}>{["Madhapur", "Hitech City", "Gachibowli", "Jubilee Hills", "Banjara Hills", "Kukatpally", "Secunderabad", "Financial District"].map((a) => <option key={a}>{a}</option>)}</select></Field></div>
      </Modal>
    </>
  );
}

export function AdminDelivery() {
  const { db, inviteRider, toggleRiderStatus } = useApp();
  const [view, setView] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [riderForm, setRiderForm] = useState({ name: "", phone: "", zone: "West Hyderabad", vehicle: "" });
  const riders = db.riders;
  return (
    <>
      <PageHeader eyebrow="People" title="Delivery team" subtitle="Field workforce, assignment load and live duty status." actions={<button className="btn btn-primary btn-sm" onClick={() => setInviteOpen(true)}><Plus size={14} /> Invite rider</button>} />
      <div className="stat-grid">
        {[{ label: "Delivery partners", value: riders.length, icon: Truck }, { label: "Online now", value: riders.filter((r) => r.status !== "Offline").length, icon: Zap, accent: "green" }, { label: "Tasks in progress", value: db.tasks.filter((t) => ["Accepted", "In progress"].includes(t.status)).length, icon: ClipboardCheck, accent: "blue" }, { label: "Avg. rating", value: (riders.reduce((n, r) => n + r.rating, 0) / Math.max(1, riders.length)).toFixed(1), icon: Star, accent: "yellow" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <div className="grid-2" style={{ marginBottom: 14 }}>{riders.map((r) => (
        <div className="card" key={r.id}><div className="card-body">
          <div className="rider-top"><span className="avatar green">{r.name.split(" ").map((n) => n[0]).join("")}</span><div><h3>{r.name}</h3><p>{r.zone} · {r.vehicle}</p></div><span className="rider-rating"><Star size={11} /> {r.rating}</span></div>
          <div className="grid-3" style={{ marginBottom: 8 }}><div><small className="muted tiny">Tasks done</small><b style={{ display: "block", fontSize: 14 }}>{r.tasksDone}</b></div><div><small className="muted tiny">Today</small><b style={{ display: "block", fontSize: 14 }}>{r.deliveriesToday}</b></div><div><small className="muted tiny">Earnings</small><b style={{ display: "block", fontSize: 14 }}>{currency(r.earningsToday)}</b></div></div>
          <div className="between"><StatusBadge status={r.status} /><div className="table-actions"><button className="btn btn-ghost" onClick={() => toggleRiderStatus(r.id)}>{r.status === "Offline" ? "Set online" : "Set offline"}</button><button className="btn btn-primary" onClick={() => setView(r.id)}>View tasks</button></div></div>
        </div></div>
      ))}</div>
      <div className="toolbar"><h3 style={{ fontSize: 13 }}>Field task allocation</h3><span className="muted tiny">{db.tasks.filter((t) => t.status !== "Completed").length} open tasks</span></div>
      <DataTable rows={db.tasks} pageSize={6} columns={[
        { key: "task", label: "Task", render: (t) => <div><strong style={{ fontSize: 10.5 }}>{t.id} · {t.type}</strong><small className="muted tiny" style={{ display: "block" }}>{t.customer}</small></div> },
        { key: "rider", label: "Rider", render: (t) => db.riders.find((r) => r.id === t.riderId)?.name || "Unassigned" },
        { key: "bike", label: "Vehicle", render: (t) => t.bikeName },
        { key: "time", label: "Scheduled", render: (t) => t.time },
        { key: "amount", label: "Fee", render: (t) => currency(t.amount) },
        { key: "status", label: "Status", render: (t) => <StatusBadge status={t.status} /> },
        { key: "action", label: "", render: (t) => <button className="btn btn-ghost" onClick={() => setView(t.riderId)}>Rider details</button> },
      ]} />
      <Modal open={Boolean(view)} onClose={() => setView(null)} title="Rider tasks" subtitle={db.riders.find((r) => r.id === view)?.name} size="md" icon={Truck} footer={<button className="btn btn-primary" onClick={() => setView(null)}>Close</button>}>
        <div className="task-list">{db.tasks.filter((t) => t.riderId === view).map((t) => <div className="task-card" key={t.id}><div className="task-top"><span className="task-type-icon"><ClipboardCheck size={13} /></span><div><strong>{t.type} · {t.bikeName}</strong><small>{t.customer} · {t.address}</small></div><StatusBadge status={t.status} /></div><div className="task-meta"><span><Clock3 size={10} /> {t.time}</span><span><Wallet size={10} /> {currency(t.amount)}</span><span><ShieldCheck size={10} /> OTP {t.otp}</span></div></div>)}</div>
      </Modal>
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Add delivery partner" subtitle="Register a field rider in the database" size="md" icon={Truck}
        footer={<><button className="btn btn-ghost" onClick={() => setInviteOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={!riderForm.name || riderForm.phone.length < 10} onClick={() => { inviteRider(riderForm); setRiderForm({ name: "", phone: "", zone: "West Hyderabad", vehicle: "" }); setInviteOpen(false); }}><Save size={14} /> Add rider</button></>}>
        <div className="form-row"><Field label="Rider name" required><input value={riderForm.name} onChange={(e) => setRiderForm({ ...riderForm, name: e.target.value })} placeholder="Full name" /></Field><Field label="Phone" required><input value={riderForm.phone} onChange={(e) => setRiderForm({ ...riderForm, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="9849000000" /></Field></div>
        <div className="form-row"><Field label="Zone"><input value={riderForm.zone} onChange={(e) => setRiderForm({ ...riderForm, zone: e.target.value })} /></Field><Field label="Assigned vehicle"><input value={riderForm.vehicle} onChange={(e) => setRiderForm({ ...riderForm, vehicle: e.target.value })} placeholder="EV Cargo · TG 09..." /></Field></div>
      </Modal>
    </>
  );
}

export function AdminBookings() {
  const { db, cancelBooking, payBooking, completeReturn } = useApp();
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [view, setView] = useState<Booking | null>(null);
  const bookings = db.bookings.filter((b) => {
    if (tab !== "all" && b.status.toLowerCase() !== tab) return false;
    return `${b.id} ${b.customerName} ${b.bikeName}`.toLowerCase().includes(search.toLowerCase());
  });
  return (
    <>
      <PageHeader eyebrow="Revenue & operations" title="Booking management" subtitle="Review, cancel, complete and settle bookings. Actions update the local demonstration database." actions={<span className="chip"><CalendarCheck size={12} /> {db.bookings.filter((b) => ["Active", "Upcoming"].includes(b.status)).length} active</span>} />
      <div className="toolbar"><div className="toolbar-left"><Tabs active={tab} onChange={setTab} tabs={[{ id: "all", label: "All", count: db.bookings.length }, { id: "active", label: "Active", count: db.bookings.filter((b) => b.status === "Active").length }, { id: "upcoming", label: "Upcoming", count: db.bookings.filter((b) => b.status === "Upcoming").length }, { id: "completed", label: "Completed", count: db.bookings.filter((b) => b.status === "Completed").length }, { id: "cancelled", label: "Cancelled", count: db.bookings.filter((b) => b.status === "Cancelled").length }]} /><SearchInput value={search} onChange={setSearch} placeholder="Search bookings…" /></div></div>
      <DataTable<Booking> rows={bookings} columns={[
        { key: "id", label: "Booking", render: (b) => <div><strong style={{ fontSize: 10.5 }}>{b.id}</strong><small className="muted tiny" style={{ display: "block" }}>{formatDate(b.start)} → {formatDate(b.end)}</small></div> },
        { key: "customer", label: "Customer", render: (b) => b.customerName },
        { key: "bike", label: "Vehicle", render: (b) => <div className="table-cell-main"><span style={{ width: 38, height: 28, borderRadius: 5, overflow: "hidden" }}><img src={b.bikeImage} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></span><div><strong>{b.bikeName}</strong><small>{b.plan} · {b.fulfilment}</small></div></div> },
        { key: "amount", label: "Amount", render: (b) => <div><b>{currency(b.amount)}</b><small className="muted tiny" style={{ display: "block" }}>Deposit {currency(b.deposit)}</small></div> },
        { key: "status", label: "Status", render: (b) => <StatusBadge status={b.status} /> },
        { key: "payment", label: "Payment", render: (b) => <StatusBadge status={b.paymentStatus} /> },
        { key: "actions", label: "Actions", render: (b) => <div className="table-actions"><button className="icon-btn" title="View booking" aria-label="View booking" onClick={() => setView(b)}><FileText size={12} /></button>{b.paymentStatus === "Pending" && <button className="btn btn-primary" onClick={() => payBooking(b.id)}>Settle</button>}{["Active", "Upcoming"].includes(b.status) && <><button className="btn btn-ghost" onClick={() => setCancelId(b.id)}>Cancel</button>{b.status === "Active" && <button className="btn btn-green" onClick={() => completeReturn(b.id)}>Return</button>}</>}</div> },
      ]} />
      <ConfirmModal open={Boolean(cancelId)} onClose={() => setCancelId(null)} onConfirm={() => cancelId && cancelBooking(cancelId)} title="Cancel this booking?" message="The booking will be cancelled, the bike released to the fleet and the simulated payment marked refunded." confirmLabel="Cancel booking" />
      <Modal open={Boolean(view)} onClose={() => setView(null)} title={`Booking ${view?.id || ""}`} subtitle="Demonstration booking record" size="md" icon={CalendarCheck} footer={<button className="btn btn-primary" onClick={() => setView(null)}>Close</button>}>
        {view && <><div className="bs-bike"><span style={{ width: 90, height: 60, borderRadius: 7, overflow: "hidden" }}><img src={view.bikeImage} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></span><div><strong>{view.bikeName}</strong><small>{view.customerName} · {view.plan}</small><span>{currency(view.amount)}</span></div></div><div className="detail-list"><div><span>Booking status</span><StatusBadge status={view.status} /></div><div><span>Payment</span><StatusBadge status={view.paymentStatus} /></div><div><span>Rental period</span><b>{formatDate(view.start)} – {formatDate(view.end)}</b></div><div><span>Handover</span><b>{view.fulfilment}</b></div><div><span>Hub</span><b>{db.hubs.find((h) => h.id === view.hubId)?.name}</b></div><div><span>Address</span><b style={{ maxWidth: 220 }}>{view.address}</b></div><div><span>Handover OTP</span><b>{view.otp}</b></div></div></>}
      </Modal>
    </>
  );
}

export function AdminPayments() {
  const { db, markPaymentPaid, refundPayment, toast } = useApp();
  const [tab, setTab] = useState("all");
  const payments = db.payments.filter((p) => tab === "all" || p.status.toLowerCase() === tab);
  const paid = db.payments.filter((p) => p.status === "Paid").reduce((n, p) => n + p.amount, 0);
  const refund = (id: string) => refundPayment(id);
  return (
    <>
      <PageHeader eyebrow="Revenue & operations" title="Payment management" subtitle="Track simulated rental, deposit and membership payments. No real financial information is stored." actions={<button className="btn btn-ghost btn-sm" onClick={() => toast("success", "Statement exported", "A demo revenue statement has been prepared.")}><Download size={13} /> Export statement</button>} />
      <div className="stat-grid">
        {[{ label: "Collected revenue", value: currency(paid), icon: Wallet, accent: "green" }, { label: "Pending payments", value: currency(db.payments.filter((p) => p.status === "Pending").reduce((n, p) => n + p.amount, 0)), icon: Clock3, accent: "red" }, { label: "Refunds", value: currency(db.payments.filter((p) => p.status === "Refunded").reduce((n, p) => n + p.amount, 0)), icon: RefreshCcw, accent: "blue" }, { label: "Transactions", value: db.payments.length, icon: FileText }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <div className="grid-main-side" style={{ marginBottom: 14 }}>
        <ChartCard title="Revenue trend" subtitle="Monthly simulated revenue and target"><RevenueChart /></ChartCard>
        <ChartCard title="Booking mix" subtitle="Fleet status distribution"><FleetDonut /></ChartCard>
      </div>
      <div className="toolbar"><Tabs active={tab} onChange={setTab} tabs={[{ id: "all", label: "All", count: db.payments.length }, { id: "paid", label: "Paid", count: db.payments.filter((p) => p.status === "Paid").length }, { id: "pending", label: "Pending", count: db.payments.filter((p) => p.status === "Pending").length }, { id: "refunded", label: "Refunded", count: db.payments.filter((p) => p.status === "Refunded").length }]} /></div>
      <DataTable<Payment> rows={payments} columns={[
        { key: "id", label: "Payment", render: (p) => <div><strong style={{ fontSize: 10.5 }}>{p.id}</strong><small className="muted tiny" style={{ display: "block" }}>{p.bookingId}</small></div> },
        { key: "customer", label: "Customer", render: (p) => p.customer },
        { key: "type", label: "Type", render: (p) => <span className="mini-tag">{p.type}</span> },
        { key: "amount", label: "Amount", render: (p) => <b>{currency(p.amount)}</b> },
        { key: "method", label: "Method", render: (p) => p.method },
        { key: "date", label: "Date", render: (p) => formatDate(p.date) },
        { key: "status", label: "Status", render: (p) => <StatusBadge status={p.status} /> },
        { key: "actions", label: "", render: (p) => <div className="table-actions">{p.status === "Pending" && <button className="btn btn-primary" onClick={() => markPaymentPaid(p.id)}>Mark paid</button>}{p.status === "Paid" && <button className="btn btn-ghost" onClick={() => refund(p.id)}>Refund</button>}</div> },
      ]} />
    </>
  );
}

export function AdminMemberships() {
  const { db, assignMembership } = useApp();
  const activeMembers = db.customers.filter((c) => c.membership !== "None");
  const assign = (customerId: string, plan: string) => assignMembership(customerId, plan);
  return (
    <>
      <PageHeader eyebrow="Revenue & operations" title="Membership management" subtitle="Plan performance, active members and simulated membership revenue." actions={<span className="chip"><Sparkles size={12} /> {activeMembers.length} active members</span>} />
      <div className="member-grid" style={{ marginBottom: 14 }}>{db.membershipPlans.map((m) => { const members = db.customers.filter((c) => c.membership === m.name); return (
        <div className={`member-card ${m.popular ? "current" : ""}`} key={m.id}><h3>{m.name}</h3><p>{m.discount}</p><div className="member-price"><b>{currency(m.price)}</b><span> / {m.period}</span></div><div className="detail-list" style={{ marginTop: 9 }}><div><span>Active members</span><b>{members.length}</b></div><div><span>Monthly value</span><b>{currency(members.length * m.price)}</b></div><div><span>Perks</span><b>{m.perks.length}</b></div></div><Link to="/admin/offers" className="btn btn-ghost btn-sm" style={{ marginTop: 8, width: "100%" }}>Manage offer <ArrowRight size={12} /></Link></div>
      ); })}</div>
      <DataTable<Customer> rows={db.customers} columns={[
        { key: "customer", label: "Customer", render: (c) => <div className="table-cell-main"><span className="avatar">{c.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{c.name}</strong><small>{c.id} · {c.area}</small></div></div> },
        { key: "current", label: "Current plan", render: (c) => <StatusBadge status={c.membership === "None" ? "Pending" : "Active"} dot={false} /> },
        { key: "trips", label: "Rides", render: (c) => c.trips },
        { key: "spend", label: "Spend", render: (c) => currency(c.spend) },
        { key: "assign", label: "Change membership", render: (c) => <select value={c.membership} onChange={(e) => assign(c.id, e.target.value)} style={{ minHeight: 30, fontSize: 10, borderRadius: 6, border: "1px solid var(--border)", background: "var(--surface)", color: "var(--text)" }}>{["None", ...db.membershipPlans.map((m) => m.name)].map((m) => <option key={m}>{m}</option>)}</select> },
      ]} />
      <div className="insight-strip" style={{ marginTop: 12 }}><ShieldCheck size={15} /><span>Membership assignment and billing are simulations. No payment gateway or real customer data is involved.</span></div>
    </>
  );
}

export function AdminOffers() {
  const { db, createOffer, toggleOffer, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Offer>({ id: "", title: "", code: "", detail: "", discount: "", active: true, color: "yellow" });
  const toggle = (id: string) => toggleOffer(id);
  return (
    <>
      <PageHeader eyebrow="Revenue & operations" title="Offers management" subtitle="Create, activate and retire promo codes. Offers validate locally during the demo booking flow." actions={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> New offer</button>} />
      <div className="grid-2">{db.offers.map((o) => (
        <article className={`offer-card ${o.color === "green" ? "green" : ""}`} key={o.id}>
          <div className="between"><div className="eyebrow">{o.discount}</div><StatusBadge status={o.active ? "Active" : "Cancelled"} /></div>
          <h3>{o.title}</h3><p>{o.detail}</p><div className="offer-code"><code>{o.code}</code><button onClick={() => toast("info", "Offer details", `${o.id} · ${o.discount} · ${o.active ? "Active" : "Inactive"}`)}>View details</button></div>
          <div className="offer-toggle"><span>{o.active ? "Live in demo checkout" : "Not redeemable"}</span><Toggle checked={o.active} onChange={() => toggle(o.id)} /></div>
        </article>
      ))}</div>
      <div className="grid-3" style={{ marginTop: 14 }}>{db.offers.map((o) => <div className="card card-pad" key={o.id} style={{ textAlign: "center" }}><small className="muted tiny">Redemptions (demo)</small><div className="price-display" style={{ fontSize: 24 }}>{o.active ? 18 + o.code.length : 0}</div><p className="muted tiny">Code {o.code}</p></div>)}</div>
      <Modal open={open} onClose={() => setOpen(false)} title="Create an offer" subtitle="Demo promotion, validated locally at checkout" size="md" icon={Tag}
        footer={<><button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={() => { if (!form.title || !form.code) { toast("error", "Missing fields", "Add a title and promo code."); return; } createOffer({ title: form.title, code: form.code, detail: form.detail, discount: form.discount, active: form.active, color: form.color }); setForm({ id: "", title: "", code: "", detail: "", discount: "", active: true, color: "yellow" }); setOpen(false); }}><Save size={14} /> Create offer</button></>}>
        <div className="form-row"><Field label="Offer title"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Weekend explorer" /></Field><Field label="Promo code"><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WEEKEND20" /></Field></div>
        <div className="form-row"><Field label="Discount label"><input value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} placeholder="15% off" /></Field><Field label="Theme"><select value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })}><option value="yellow">Yellow</option><option value="green">Green</option><option value="dark">Dark</option></select></Field></div>
        <Field label="Description"><textarea rows={3} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} placeholder="What does this offer include?" /></Field>
        <div className="demo-hint"><ShieldCheck size={13} /> New codes are matched only in the local demo calculator.</div>
      </Modal>
    </>
  );
}

export function AdminHubs() {
  const { db, rebalanceHub, updateHub } = useApp();
  const [selected, setSelected] = useState(db.hubs[0]?.id || "HUB-01");
  const [editOpen, setEditOpen] = useState(false);
  const hub = db.hubs.find((h) => h.id === selected) || db.hubs[0];
  const [hubForm, setHubForm] = useState({ hours: hub?.hours || "", status: hub?.status || "Open", contact: hub?.contact || "", manager: hub?.manager || "" });
  const rebalance = () => hub && rebalanceHub(hub.id);
  const openEdit = () => {
    if (!hub) return;
    setHubForm({ hours: hub.hours, status: hub.status, contact: hub.contact, manager: hub.manager });
    setEditOpen(true);
  };
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Hub management" subtitle="Charging points, battery stock and hours across the demonstration network." actions={<button className="btn btn-primary btn-sm" onClick={rebalance}><BatteryCharging size={14} /> Rebalance stock</button>} />
      <div className="grid-main-side">
        <div>
          <div className="hub-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>{db.hubs.map((h) => (
            <div className="hub-card" key={h.id} style={{ cursor: "pointer", borderColor: h.id === selected ? "var(--yellow-dark)" : undefined }} onClick={() => setSelected(h.id)}>
              <div className="hub-top"><span className="hub-mark"><MapPin size={17} /></span><div><h3>{h.name}</h3><small>{h.id} · {h.area}</small></div><StatusBadge status={h.status} /></div>
              <p className="hub-address"><MapPin size={12} /> {h.address}</p>
              <div className="hub-metrics"><div><small>Charging</small><b>{h.chargingPoints}/{h.totalPoints}</b></div><div><small>Stock</small><b>{h.batteryStock}</b></div><div><small>Swap</small><b className="green">{h.swapAvailable}</b></div></div>
              <div className="hub-foot"><span className="hub-hours"><Clock3 size={11} /> {h.hours}</span><span className="text-link">Select hub</span></div>
            </div>
          ))}</div>
        </div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>{hub.name}</h3><p>{hub.id} · {hub.manager}</p></div><BatteryCharging size={16} className="muted" /></div><div className="card-body" style={{ padding: 10 }}><MapView markers={[{ id: hub.id, lat: hub.lat, lng: hub.lng, title: hub.name, subtitle: `${hub.swapAvailable} swap-ready batteries`, type: "hub" }]} height={220} center={[hub.lat, hub.lng]} zoom={14} /></div><div className="card-body" style={{ borderTop: "1px solid var(--border)" }}><div className="detail-list"><div><span>Address</span><b style={{ maxWidth: 170 }}>{hub.address}</b></div><div><span>Contact</span><b>{hub.contact}</b></div><div><span>Manager</span><b>{hub.manager}</b></div><div><span>Charging points</span><b>{hub.chargingPoints} / {hub.totalPoints}</b></div><div><span>Battery stock</span><b>{hub.batteryStock}</b></div><div><span>Opening hours</span><b>{hub.hours}</b></div></div><div className="row" style={{ marginTop: 9 }}><button className="btn btn-primary btn-sm" onClick={rebalance}><RefreshCcw size={12} /> Rebalance</button><button className="btn btn-ghost btn-sm" onClick={openEdit}><SettingsIcon size={12} /> Edit hours</button></div></div></div>
          <div className="info-strip"><MapPin size={15} /><span>OpenStreetMap coordinates are demonstration data. Hub contact numbers and managers are fictional.</span></div>
          <DemoNotice compact />
        </aside>
      </div>
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={`Edit ${hub.name}`} subtitle="Update hub hours, contact and status" size="md" icon={MapPin}
        footer={<><button className="btn btn-ghost" onClick={() => setEditOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={() => { updateHub(hub.id, hubForm as any); setEditOpen(false); }}><Save size={14} /> Save hub</button></>}>
        <div className="form-row"><Field label="Opening hours"><input value={hubForm.hours} onChange={(e) => setHubForm({ ...hubForm, hours: e.target.value })} /></Field><Field label="Status"><select value={hubForm.status} onChange={(e) => setHubForm({ ...hubForm, status: e.target.value as any })}>{["Open", "Busy", "Closed"].map((s) => <option key={s}>{s}</option>)}</select></Field></div>
        <div className="form-row"><Field label="Manager"><input value={hubForm.manager} onChange={(e) => setHubForm({ ...hubForm, manager: e.target.value })} /></Field><Field label="Contact"><input value={hubForm.contact} onChange={(e) => setHubForm({ ...hubForm, contact: e.target.value })} /></Field></div>
      </Modal>
    </>
  );
}

export function AdminBattery() {
  const { db, chargeBike, createSwapTask } = useApp();
  const [filter, setFilter] = useState("all");
  const bikes = db.bikes.filter((b) => filter === "all" ? true : filter === "low" ? b.battery < 40 : b.health < 80);
  const charge = (id: string) => chargeBike(id);
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Battery management" subtitle="Monitor reminder charge levels, health and swap stock. All values are demo data." actions={<span className="chip"><BatteryCharging size={12} /> {db.hubs.reduce((n, h) => n + h.swapAvailable, 0)} packs ready</span>} />
      <div className="stat-grid">
        {[{ label: "Average fleet battery", value: `${Math.round(db.bikes.reduce((n, b) => n + b.battery, 0) / db.bikes.length)}%`, icon: BatteryCharging, accent: "green" }, { label: "Low battery bikes", value: db.bikes.filter((b) => b.battery < 40).length, icon: AlertTriangle, accent: "red" }, { label: "Battery health avg", value: `${Math.round(db.bikes.reduce((n, b) => n + b.health, 0) / db.bikes.length)}%`, icon: Gauge }, { label: "Swap-ready packs", value: db.hubs.reduce((n, h) => n + h.swapAvailable, 0), icon: Zap, accent: "blue" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <div className="grid-main-side">
        <div>
          <div className="toolbar"><Tabs active={filter} onChange={setFilter} tabs={[{ id: "all", label: "All vehicles", count: db.bikes.length }, { id: "low", label: "Low charge", count: db.bikes.filter((b) => b.battery < 40).length }, { id: "health", label: "Health flagged", count: db.bikes.filter((b) => b.health < 80).length }]} /></div>
          <DataTable rows={bikes} columns={[
            { key: "bike", label: "Vehicle", render: (b) => <div><strong style={{ fontSize: 10.5 }}>{b.name}</strong><small className="muted tiny" style={{ display: "block" }}>{b.regNo}</small></div> },
            { key: "charge", label: "Charge", render: (b) => <div style={{ width: 100 }}><ProgressBar value={b.battery} tone={b.battery < 40 ? "red" : "green"} /><span className="muted tiny">{b.battery}% · {b.range} km</span></div> },
            { key: "health", label: "Health", render: (b) => `${b.health}%` },
            { key: "hub", label: "Hub", render: (b) => b.area },
            { key: "status", label: "Status", render: (b) => <StatusBadge status={b.status} /> },
            { key: "action", label: "", render: (b) => <button className="btn btn-ghost" disabled={b.battery >= 100} onClick={() => charge(b.id)}>{b.battery >= 100 ? "Charged" : "Log charge"}</button> },
          ]} />
          <div className="grid-2" style={{ marginTop: 14 }}><ChartCard title="Battery distribution" subtitle="Fleet-wide demo health ranges"><BatteryChart /></ChartCard><ChartCard title="Swap requests" subtitle="Daily battery swap operations"><BookingsBar height={230} /></ChartCard></div>
        </div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>Hub battery stock</h3><p>Swap-ready packs by hub</p></div></div><div className="card-body">{db.hubs.map((h) => <div key={h.id} style={{ marginBottom: 9 }}><div className="split-label"><span>{h.area}</span><b>{h.swapAvailable} / {h.batteryStock}</b></div><ProgressBar value={(h.swapAvailable / Math.max(1, h.batteryStock)) * 100} tone={h.swapAvailable < 5 ? "red" : "green"} /></div>)}</div></div>
          <div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 7 }}>Battery operations</h3><div className="detail-list"><div><span>Swap requests today</span><b>{db.tasks.filter((t) => t.type === "Swap").length}</b></div><div><span>Completed swaps</span><b>{db.tasks.filter((t) => t.type === "Swap" && t.status === "Completed").length}</b></div><div><span>Low-stock hubs</span><b className="red-text">{db.hubs.filter((h) => h.swapAvailable < 4).length}</b></div><div><span>Average swap time</span><b>3.2 min</b></div></div><button className="btn btn-primary btn-block btn-sm" style={{ marginTop: 9 }} onClick={() => { const target = bikes[0] || db.bikes[0]; if (target) createSwapTask(target.id); }}><Plus size={13} /> Create swap task</button></div>
          <div className="info-strip"><ShieldCheck size={15} /><span>Battery readings, health and hub stock are simulated. No connected vehicle telemetry is used.</span></div>
        </aside>
      </div>
    </>
  );
}

export function AdminKyc() {
  const { db, approveKyc } = useApp();
  const pending = db.customers.filter((c) => c.kycStatus === "Pending");
  const [filter, setFilter] = useState("pending");
  const rows = db.customers.filter((c) => filter === "all" ? true : c.kycStatus.toLowerCase() === filter);
  return (
    <>
      <PageHeader eyebrow="People" title="KYC review" subtitle="Approve or reject demonstration KYC submissions. No real identity documents are stored." actions={<span className="chip"><FileCheck2 size={12} /> {pending.length} pending</span>} />
      <div className="toolbar"><Tabs active={filter} onChange={setFilter} tabs={[{ id: "pending", label: "Pending", count: pending.length }, { id: "verified", label: "Verified", count: db.customers.filter((c) => c.kycStatus === "Verified").length }, { id: "rejected", label: "Rejected", count: db.customers.filter((c) => c.kycStatus === "Rejected").length }, { id: "all", label: "All", count: db.customers.length }]} /></div>
      <div className="grid-2" style={{ marginBottom: 14 }}>{pending.map((c) => (
        <div className="review-card" key={c.id}>
          <div className="review-card-head"><div className="row"><span className="avatar">{c.name.split(" ").map((n) => n[0]).join("")}</span><div><h3>{c.name}</h3><p>{c.id} · {c.area} · joined {formatDate(c.joined)}</p></div></div><StatusBadge status={c.kycStatus} /></div>
          <div className="doc-grid">{c.documents.map((d) => <div className="doc-card" key={d.type}><span className="doc-icon"><FileText size={13} /></span><div><strong>{d.type}</strong><small>{d.name}</small><StatusBadge status={d.status} /></div></div>)}</div>
          <div className="review-card-foot row" style={{ justifyContent: "space-between" }}><span className="muted tiny">{c.phone} · {c.email}</span><div className="row"><button className="btn btn-ghost btn-sm" onClick={() => approveKyc(c.id, false)}><X size={12} /> Reject</button><button className="btn btn-primary btn-sm" onClick={() => approveKyc(c.id, true)}><Check size={12} /> Approve KYC</button></div></div>
        </div>
      ))}</div>
      {!pending.length && <div className="card" style={{ marginBottom: 14 }}><EmptyState title="Review queue is clear" message="All demonstration KYC applications have been reviewed." icon={ShieldCheck} /></div>}
      <DataTable<Customer> rows={rows} columns={[
        { key: "customer", label: "Customer", render: (c) => <div className="table-cell-main"><span className="avatar">{c.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{c.name}</strong><small>{c.id}</small></div></div> },
        { key: "phone", label: "Phone", render: (c) => c.phone },
        { key: "docs", label: "Documents", render: (c) => c.documents.length ? c.documents.map((d) => d.type).join(", ") : "None submitted" },
        { key: "status", label: "KYC status", render: (c) => <StatusBadge status={c.kycStatus} /> },
        { key: "action", label: "Actions", render: (c) => c.kycStatus === "Pending" ? <div className="table-actions"><button className="btn btn-primary" onClick={() => approveKyc(c.id, true)}>Approve</button><button className="btn btn-ghost" onClick={() => approveKyc(c.id, false)}>Reject</button></div> : <span className="muted tiny">Reviewed</span> },
      ]} />
      <div className="insight-strip" style={{ marginTop: 12 }}><ShieldCheck size={15} /><span>KYC demonstrations store only file names. Never upload real Aadhaar, PAN or banking documents to this prototype.</span></div>
    </>
  );
}

export function AdminInspections() {
  const { db, addInspection } = useApp();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ bikeId: db.bikes[0].id, score: 90, notes: "", status: "Passed" as Inspection["status"] });
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Inspection management" subtitle="Review field inspection scores and schedule pre-rental checks." actions={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> New inspection</button>} />
      <div className="stat-grid">
        {[{ label: "Inspections", value: db.inspections.length, icon: ClipboardList }, { label: "Passed", value: db.inspections.filter((i) => i.status === "Passed").length, icon: CheckCircle2, accent: "green" }, { label: "Needs attention", value: db.inspections.filter((i) => i.status === "Needs attention").length, icon: AlertTriangle, accent: "yellow" }, { label: "Failed", value: db.inspections.filter((i) => i.status === "Failed").length, icon: X, accent: "red" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <DataTable<Inspection> rows={db.inspections} columns={[
        { key: "id", label: "Inspection", render: (i) => <div><strong style={{ fontSize: 10.5 }}>{i.id}</strong><small className="muted tiny" style={{ display: "block" }}>{formatDate(i.date)}</small></div> },
        { key: "bike", label: "Vehicle", render: (i) => <div><strong style={{ fontSize: 10.5 }}>{i.bikeName}</strong><small className="muted tiny" style={{ display: "block" }}>{i.bikeId}</small></div> },
        { key: "inspector", label: "Inspector", render: (i) => i.inspector },
        { key: "score", label: "Score", render: (i) => <div className="row" style={{ gap: 6 }}><span className={`inspection-score ${i.score < 80 ? "warn" : ""}`} style={{ width: 30, height: 30, fontSize: 9 }}>{i.score}</span><span className="muted tiny">/100</span></div> },
        { key: "notes", label: "Notes", render: (i) => <span className="muted tiny" style={{ maxWidth: 270, display: "block" }}>{i.notes}</span> },
        { key: "status", label: "Result", render: (i) => <StatusBadge status={i.status} /> },
      ]} />
      <Modal open={open} onClose={() => setOpen(false)} title="Record an inspection" subtitle="Admin demonstration inspection entry" size="md" icon={ClipboardCheck}
        footer={<><button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={() => { addInspection(form); setOpen(false); }}>Save inspection</button></>}>
        <label className="field"><span className="field-label">Vehicle</span><select value={form.bikeId} onChange={(e) => setForm({ ...form, bikeId: e.target.value })}>{db.bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo}</option>)}</select></label>
        <label className="field"><span className="field-label">Score — {form.score}/100</span><input className="price-range" type="range" min={0} max={100} value={form.score} onChange={(e) => { const score = Number(e.target.value); setForm({ ...form, score, status: score >= 85 ? "Passed" : score >= 60 ? "Needs attention" : "Failed" }); }} /></label>
        <label className="field"><span className="field-label">Inspector notes</span><textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Brakes, tyres, lights, battery health…" /></label>
        <div className="between"><StatusBadge status={form.status} /><span className="muted tiny">Inspection is saved to the demo database.</span></div>
      </Modal>
    </>
  );
}

export function AdminRepairs() {
  const { db, addRepair, updateRepair } = useApp();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ bikeId: db.bikes[0].id, issue: "", severity: "Low", cost: 500 });
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Repair management" subtitle="Track the maintenance pipeline from report to resolution. Click a card to advance its state." actions={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Log repair</button>} />
      <div className="kanban">{(["Reported", "In repair", "Quality check", "Resolved"] as Repair["status"][]).map((s) => (
        <div className="kanban-col" key={s}><div className="kanban-col-head">{s}<span>{db.repairs.filter((r) => r.status === s).length}</span></div>
          {db.repairs.filter((r) => r.status === s).map((r) => <div className="kanban-card" key={r.id} onClick={() => updateRepair(r.id, s === "Reported" ? "In repair" : s === "In repair" ? "Quality check" : "Resolved")}><div className="between"><strong>{r.bikeName}</strong><StatusBadge status={r.severity} /></div><p>{r.issue}</p><div className="row"><span>{r.id}</span><span>{currency(r.cost)}</span><b style={{ color: "var(--yellow-dark)" }}>{s === "Resolved" ? "Done" : "Advance →"}</b></div></div>)}
        </div>
      ))}</div>
      <div className="grid-2" style={{ marginTop: 14 }}><ChartCard title="Maintenance spend" subtitle="Workshop costs across the demo fleet"><MaintenanceChart /></ChartCard><ChartCard title="Repair workload" subtitle="Reported vs resolved jobs"><PerformanceChart /></ChartCard></div>
      <Modal open={open} onClose={() => setOpen(false)} title="Log a repair" subtitle="Add a demo maintenance job" size="md" icon={Wrench} footer={<><button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={form.issue.length < 6} onClick={() => { addRepair(form); setOpen(false); setForm({ ...form, issue: "" }); }}>Log repair</button></>}>
        <label className="field"><span className="field-label">Vehicle</span><select value={form.bikeId} onChange={(e) => setForm({ ...form, bikeId: e.target.value })}>{db.bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo}</option>)}</select></label>
        <label className="field"><span className="field-label">Issue</span><textarea rows={3} value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} placeholder="Describe the fault and required repair." /></label>
        <div className="form-row"><label className="field"><span className="field-label">Severity</span><select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label><label className="field"><span className="field-label">Estimated cost (₹)</span><input type="number" value={form.cost} min={0} onChange={(e) => setForm({ ...form, cost: Math.max(0, Number(e.target.value)) })} /></label></div>
      </Modal>
    </>
  );
}

export function AdminInventory() {
  const { db, updatePartStock, restockPart, addPart } = useApp();
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", category: "Battery", sku: "", stock: 5, reorder: 5, price: 1000, supplier: "Demo supplier" });
  const parts = db.parts.filter((p) => (lowOnly ? p.stock < p.reorder : true) && `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Spare parts inventory" subtitle="Stock levels and reorder thresholds. Stock cannot go below zero." actions={<><button className="btn btn-ghost btn-sm" onClick={() => setLowOnly((v) => !v)}><AlertTriangle size={13} /> {lowOnly ? "Show all" : "Low stock only"}</button><button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Add part</button></>} />
      <div className="stat-grid">
        {[{ label: "Total SKUs", value: db.parts.length, icon: Package }, { label: "Units in stock", value: db.parts.reduce((n, p) => n + p.stock, 0), icon: ClipboardCheck, accent: "green" }, { label: "Low stock", value: db.parts.filter((p) => p.stock < p.reorder).length, icon: AlertTriangle, accent: "red" }, { label: "Inventory value", value: currency(db.parts.reduce((n, p) => n + p.stock * p.price, 0)), icon: Wallet, accent: "yellow" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <div className="toolbar"><SearchInput value={search} onChange={setSearch} placeholder="Search parts, SKU, category…" /><span className="muted tiny">{parts.length} parts · demo inventory</span></div>
      <DataTable<Part> rows={parts} columns={[
        { key: "part", label: "Part", render: (p) => <div className="table-cell-main"><span className="task-type-icon" style={{ width: 27, height: 27 }}><Package size={13} /></span><div><strong>{p.name}</strong><small>{p.sku} · {p.category}</small></div></div> },
        { key: "stock", label: "Stock", render: (p) => <div className="stepper-sm"><button onClick={() => updatePartStock(p.id, -1)} aria-label="Reduce stock">−</button><span>{p.stock}</span><button onClick={() => updatePartStock(p.id, 1)} aria-label="Increase stock">+</button></div> },
        { key: "reorder", label: "Reorder at", render: (p) => p.reorder },
        { key: "price", label: "Unit price", render: (p) => currency(p.price) },
        { key: "supplier", label: "Supplier", render: (p) => p.supplier },
        { key: "status", label: "Status", render: (p) => <StatusBadge status={p.stock === 0 ? "Maintenance" : p.stock < p.reorder ? "Pending" : "Available"} /> },
        { key: "action", label: "Reorder", render: (p) => <button className="btn btn-ghost" onClick={() => restockPart(p.id, 10)}>Restock +10</button> },
      ]} />
      <div className="grid-3" style={{ marginTop: 14 }}>
        <div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 7 }}>Inventory health</h3><div className="inventory-summary"><span><Package size={12} /> SKUs <b>{db.parts.length}</b></span><span><AlertTriangle size={12} /> Low <b>{db.parts.filter((p) => p.stock < p.reorder).length}</b></span><span><CheckCircle2 size={12} /> Healthy <b>{db.parts.filter((p) => p.stock >= p.reorder).length}</b></span></div><div className="data-bar" style={{ marginTop: 10 }}><i style={{ width: `${(db.parts.filter((p) => p.stock >= p.reorder).length / db.parts.length) * 100}%` }} /></div></div>
        <div className="info-strip"><ShieldCheck size={15} /><span>Stock adjustments are clamped at zero and persist to local storage. No real procurement occurs.</span></div>
        <div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 7 }}>Low-stock alerts</h3>{db.parts.filter((p) => p.stock < p.reorder).slice(0, 4).map((p) => <div className="metric-row" key={p.id}><span><Package size={12} /> {p.name}</span><b className="red-text">{p.stock}</b></div>)}</div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Add a spare part" subtitle="New items appear in inventory immediately" size="md" icon={Package} footer={<><button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={!form.name || !form.sku} onClick={() => { addPart(form); setOpen(false); setForm({ name: "", category: "Battery", sku: "", stock: 5, reorder: 5, price: 1000, supplier: "Demo supplier" }); }}><Save size={14} /> Add part</button></>}>
        <div className="form-row"><label className="field"><span className="field-label">Part name</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Brake lever assembly" /></label><label className="field"><span className="field-label">SKU</span><input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })} placeholder="BRK-LVR-3" /></label></div>
        <div className="form-row"><label className="field"><span className="field-label">Category</span><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{["Battery", "Tyres", "Brakes", "Electricals", "Bodywork", "Controls", "Suspension"].map((c) => <option key={c}>{c}</option>)}</select></label><label className="field"><span className="field-label">Supplier</span><input value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} /></label></div>
        <div className="form-row"><label className="field"><span className="field-label">Opening stock</span><input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: Math.max(0, Number(e.target.value)) })} /></label><label className="field"><span className="field-label">Reorder threshold</span><input type="number" min={0} value={form.reorder} onChange={(e) => setForm({ ...form, reorder: Math.max(0, Number(e.target.value)) })} /></label></div>
        <label className="field"><span className="field-label">Unit price (₹)</span><input type="number" min={0} value={form.price} onChange={(e) => setForm({ ...form, price: Math.max(0, Number(e.target.value)) })} /></label>
      </Modal>
    </>
  );
}

export function AdminComplaints() {
  const { db, reviewComplaint, resolveComplaint } = useApp();
  const [tab, setTab] = useState("open");
  const [view, setView] = useState<string | null>(null);
  const complaints = db.complaints.filter((c) => tab === "all" ? true : tab === "open" ? c.status !== "Resolved" : c.status === tab);
  const detail = db.complaints.find((c) => c.id === view);
  const review = (id: string) => reviewComplaint(id);
  return (
    <>
      <PageHeader eyebrow="Customer support" title="Complaint management" subtitle="Triage, investigate and resolve customer complaints. Admin actions update the shared demo database." actions={<span className="chip"><AlertTriangle size={12} /> {db.complaints.filter((c) => c.status !== "Resolved").length} unresolved</span>} />
      <div className="toolbar"><Tabs active={tab} onChange={setTab} tabs={[{ id: "open", label: "Open", count: db.complaints.filter((c) => c.status !== "Resolved").length }, { id: "Open", label: "New", count: db.complaints.filter((c) => c.status === "Open").length }, { id: "In review", label: "In review", count: db.complaints.filter((c) => c.status === "In review").length }, { id: "Resolved", label: "Resolved", count: db.complaints.filter((c) => c.status === "Resolved").length }]} /><span className="muted tiny">{complaints.length} tickets</span></div>
      <div className="grid-2">{complaints.map((c) => (
        <div className="card" key={c.id}><div className="card-body">
          <div className="between" style={{ marginBottom: 4 }}><div className="row"><span className="mini-tag">{c.category}</span><StatusBadge status={c.priority} /></div><StatusBadge status={c.status} /></div>
          <strong style={{ fontSize: 12 }}>{c.subject}</strong><p className="muted tiny" style={{ margin: "4px 0 8px", lineHeight: 1.55 }}>{c.description.slice(0, 150)}{c.description.length > 150 ? "…" : ""}</p>
          <div className="detail-list"><div><span>Customer</span><b>{c.customer}</b></div><div><span>Vehicle</span><b>{c.bikeName || "General"}</b></div><div><span>Raised</span><b>{formatDate(c.date)}</b></div></div>
          <div className="row" style={{ marginTop: 9 }}><button className="btn btn-ghost btn-sm" onClick={() => setView(c.id)}>View</button>{c.status === "Open" && <button className="btn btn-secondary btn-sm" onClick={() => review(c.id)}>Assign to me</button>}{c.status !== "Resolved" && <button className="btn btn-green btn-sm" onClick={() => resolveComplaint(c.id)}><Check size={12} /> Resolve</button>}</div>
        </div></div>
      ))}</div>
      {!complaints.length && <div className="card"><EmptyState title="No complaints in this view" message="Demo support tickets will appear here when customers submit them." icon={CheckCircle2} /></div>}
      <Modal open={Boolean(detail)} onClose={() => setView(null)} title={detail?.subject || "Complaint"} subtitle={`${detail?.id || ""} · ${detail?.category || ""}`} size="md" icon={MessageSquare} footer={<><button className="btn btn-ghost" onClick={() => setView(null)}>Close</button>{detail && detail.status !== "Resolved" && <button className="btn btn-green" onClick={() => { resolveComplaint(detail.id); setView(null); }}>Mark resolved</button>}</>}>
        {detail && <><div className="between" style={{ marginBottom: 8 }}><StatusBadge status={detail.status} /><StatusBadge status={detail.priority} /></div><p className="overview-text">{detail.description}</p><div className="detail-list" style={{ marginTop: 10 }}><div><span>Customer</span><b>{detail.customer}</b></div><div><span>Vehicle</span><b>{detail.bikeName || "General"}</b></div><div><span>Raised</span><b>{formatDate(detail.date)}</b></div><div><span>Support owner</span><b>{db.admins[0].name}</b></div></div><div className="demo-notice compact" style={{ marginTop: 10 }}><ShieldCheck size={13} /><span>Demo support record. Real customer communication integrations are not connected.</span></div></>}
      </Modal>
    </>
  );
}

export function AdminRequests() {
  const { db, updateRequest } = useApp();
  const [tab, setTab] = useState("Pending");
  const rows = db.requests.filter((r) => tab === "All" ? true : r.status === tab);
  return (
    <>
      <PageHeader eyebrow="Customer support" title="Customer requests" subtitle="Approve or decline extension, hub change, invoice and battery swap requests." actions={<span className="chip"><MessageSquare size={12} /> {db.requests.filter((r) => r.status === "Pending").length} pending</span>} />
      <div className="toolbar"><Tabs active={tab} onChange={setTab} tabs={[{ id: "Pending", label: "Pending", count: db.requests.filter((r) => r.status === "Pending").length }, { id: "Approved", label: "Approved", count: db.requests.filter((r) => r.status === "Approved").length }, { id: "Declined", label: "Declined", count: db.requests.filter((r) => r.status === "Declined").length }, { id: "All", label: "All", count: db.requests.length }]} /></div>
      <DataTable rows={rows} columns={[
        { key: "id", label: "Request", render: (r) => <div><strong style={{ fontSize: 10.5 }}>{r.id}</strong><small className="muted tiny" style={{ display: "block" }}>{formatDate(r.date)}</small></div> },
        { key: "customer", label: "Customer", render: (r) => r.customer },
        { key: "type", label: "Type", render: (r) => <span className="mini-tag">{r.type}</span> },
        { key: "detail", label: "Detail", render: (r) => <span style={{ maxWidth: 330, display: "block" }}>{r.detail}</span> },
        { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
        { key: "actions", label: "Actions", render: (r) => r.status === "Pending" ? <div className="table-actions"><button className="btn btn-primary" onClick={() => updateRequest(r.id, "Approved")}><Check size={11} /> Approve</button><button className="btn btn-ghost" onClick={() => updateRequest(r.id, "Declined")}><X size={11} /> Decline</button></div> : <span className="muted tiny">Reviewed</span> },
      ]} />
      <div className="info-strip" style={{ marginTop: 12 }}><ShieldCheck size={15} /><span>Approvals update the request status in local storage. Email, SMS or rider dispatch integrations are simulated.</span></div>
    </>
  );
}

export function AdminReports() {
  const { db, toast } = useApp();
  return (
    <>
      <PageHeader eyebrow="People" title="Work reports" subtitle="Daily rider shift summaries, distance and simulated earnings." actions={<button className="btn btn-primary btn-sm" onClick={() => toast("success", "Report exported", "A demo work report has been prepared for download.")}><Download size={13} /> Export report</button>} />
      <div className="stat-grid">
        {[{ label: "Reports", value: db.reports.length, icon: FileText }, { label: "Deliveries", value: db.reports.reduce((n, r) => n + r.deliveries, 0), icon: Truck, accent: "green" }, { label: "Distance", value: `${db.reports.reduce((n, r) => n + r.distance, 0)} km`, icon: Gauge, accent: "blue" }, { label: "Rider earnings", value: currency(db.reports.reduce((n, r) => n + r.earnings, 0)), icon: Wallet, accent: "yellow" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <div className="grid-2" style={{ marginBottom: 14 }}><ChartCard title="Daily earnings" subtitle="Rider payouts · demo data"><EarningChart /></ChartCard><ChartCard title="Delivery volume" subtitle="Weekly deliveries and bookings"><BookingsBar data={weeklyBookings} /></ChartCard></div>
      <DataTable rows={db.reports} columns={[
        { key: "rider", label: "Rider", render: (r) => <div className="table-cell-main"><span className="avatar">{r.rider.split(" ").map((n) => n[0]).join("")}</span><div><strong>{r.rider}</strong><small>{r.id}</small></div></div> },
        { key: "date", label: "Date", render: (r) => formatDate(r.date) },
        { key: "deliveries", label: "Deliveries", render: (r) => r.deliveries },
        { key: "pickups", label: "Pickups", render: (r) => r.pickups },
        { key: "distance", label: "Distance", render: (r) => `${r.distance} km` },
        { key: "rating", label: "Rating", render: (r) => `${r.rating} / 5` },
        { key: "earnings", label: "Earnings", render: (r) => <b>{currency(r.earnings)}</b> },
        { key: "status", label: "Review", render: () => <StatusBadge status="Approved" /> },
      ]} />
    </>
  );
}

export function AdminAttendance() {
  const { db, toast } = useApp();
  const [tab, setTab] = useState("today");
  const rows = tab === "today" ? db.attendance.filter((a) => a.date === new Date().toISOString().slice(0, 10)) : db.attendance;
  return (
    <>
      <PageHeader eyebrow="People" title="Attendance" subtitle="Field rider shift logs for payroll and performance demos." actions={<button className="btn btn-ghost btn-sm" onClick={() => toast("success", "Attendance exported", "A demo attendance sheet has been prepared.")}><Download size={13} /> Export sheet</button>} />
      <div className="stat-grid">
        {[{ label: "Present today", value: db.attendance.filter((a) => a.date === new Date().toISOString().slice(0, 10) && a.status !== "Leave").length, icon: CheckCircle2, accent: "green" }, { label: "Late arrivals", value: db.attendance.filter((a) => a.status === "Late").length, icon: Clock3, accent: "yellow" }, { label: "On leave", value: db.attendance.filter((a) => a.status === "Leave").length, icon: User, accent: "red" }, { label: "Average hours", value: "9.4", icon: Clock3, accent: "blue" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <div className="grid-side-main">
        <div className="card"><div className="card-head"><div><h3>Rider attendance</h3><p>Local demonstration records</p></div><Tabs active={tab} onChange={setTab} tabs={[{ id: "today", label: "Today", count: db.attendance.filter((a) => a.date === new Date().toISOString().slice(0, 10)).length }, { id: "all", label: "All records", count: db.attendance.length }]} /></div><div className="card-body">
          {rows.map((a) => <div className="attendance-row" key={a.id}><span className="avatar">{a.rider.split(" ").map((n) => n[0]).join("")}</span><div><strong>{a.rider}</strong><small>{formatDate(a.date)} · in {a.checkIn} · out {a.checkOut}</small></div><div style={{ textAlign: "right" }}><StatusBadge status={a.status} /><small className="muted tiny" style={{ display: "block", marginTop: 2 }}>{a.hours || 0} hrs</small></div></div>)}
          {!rows.length && <EmptyState title="No attendance records" message="Rider check-ins will appear here once shifts begin." icon={CalendarCheck} />}
        </div></div>
        <div className="stack"><div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 8 }}>Team attendance</h3>{db.riders.map((r) => { const a = db.attendance.find((x) => x.rider === r.name && x.date === new Date().toISOString().slice(0, 10)); return <div className="metric-row" key={r.id}><span>{r.name}</span><StatusBadge status={a?.status || "Pending"} /></div>; })}</div><ChartCard title="Attendance trend" subtitle="Present vs late arrivals"><BookingsBar height={190} /></ChartCard><div className="info-strip"><Clock3 size={15} /><span>Attendance is used only for demo payroll and performance displays.</span></div></div>
      </div>
    </>
  );
}

export function AdminNotifications() {
  const { db, sendNotice } = useApp();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<"all" | "customer" | "delivery" | "admin">("all");
  return (
    <>
      <PageHeader eyebrow="System" title="Notifications" subtitle="Send announcements and review the demonstration notification feed." actions={<span className="chip"><BellIcon /> {db.notifications.filter((n) => !n.read).length} unread</span>} />
      <div className="grid-side-main">
        <div className="card"><div className="card-head"><div><h3>Compose a notification</h3><p>Delivered to the selected role in local demo state</p></div><SendIcon /></div><div className="card-body notification-compose">
          <label className="field"><span className="field-label">Audience</span><div className="audience-row">{(["all", "customer", "delivery", "admin"] as const).map((a) => <button key={a} className={audience === a ? "active" : ""} onClick={() => setAudience(a)}>{a === "all" ? "Everyone" : a === "admin" ? "Admins" : `${a}s`}</button>)}</div></label>
          <Field label="Title" required><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Maintenance window this Sunday" /></Field>
          <Field label="Message" required><textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Share operational updates with the demo network." /></Field>
          <div className="between"><span className="muted tiny">No real push or SMS is sent.</span><button className="btn btn-primary" disabled={!title || !body} onClick={() => { sendNotice({ title, body, audience }); setTitle(""); setBody(""); }}><Plus size={14} /> Send notification</button></div>
        </div></div>
        <div className="stack">
          <div className="card"><div className="card-head"><div><h3>Recent notifications</h3><p>All demo audiences</p></div></div><div className="card-body" style={{ padding: 0 }}><NotificationList /></div></div>
          <div className="info-strip"><Info size={15} /><span>Notification delivery is simulated locally. The audience filter determines which dashboard shows the update.</span></div>
        </div>
      </div>
    </>
  );
}

function BellIcon() { return <Sparkles size={12} />; }
function SendIcon() { return <Zap size={16} style={{ color: "var(--yellow-dark)" }} />; }

export function AdminSettings() {
  const { db, updateSettings, exportAdminData, resetDemo, theme, toggleTheme, toast, canInstall, installApp } = useApp();
  const [form, setForm] = useState(db.settings);
  const [resetOpen, setResetOpen] = useState(false);
  useEffect(() => { setForm(db.settings); }, [db.settings]);
  const save = (e: React.FormEvent) => { e.preventDefault(); updateSettings(form); };
  const exportData = async () => {
    const snapshot = await exportAdminData();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "evhub-demo-data.json"; a.click(); URL.revokeObjectURL(url);
    toast("success", "Data exported", "A JSON snapshot has been downloaded.");
  };
  return (
    <>
      <PageHeader eyebrow="System" title="Platform settings" subtitle="Organisation details, operational defaults and demo data controls." actions={<button className="btn btn-ghost btn-sm" onClick={exportData}><Download size={13} /> Export data</button>} />
      <div className="grid-side-main">
        <div>
          <div className="card"><div className="card-head"><div><h3>Organisation profile</h3><p>Shown across invoices and support pages</p></div><SettingsIcon size={16} className="muted" /></div><div className="card-body"><form onSubmit={save}>
            <div className="form-row"><Field label="Company name"><input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></Field><Field label="Operating city"><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field></div>
            <div className="form-row"><Field label="Support phone"><input value={form.supportPhone} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} /></Field><Field label="Support email"><input type="email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} /></Field></div>
            <div className="form-row"><Field label="Doorstep delivery fee (₹)"><input type="number" min={0} value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: Math.max(0, Number(e.target.value)) })} /></Field><Field label="Default security deposit (₹)"><input type="number" min={0} value={form.securityDeposit} onChange={(e) => setForm({ ...form, securityDeposit: Math.max(0, Number(e.target.value)) })} /></Field></div>
            <Field label="Late return fee (₹ / day)"><input type="number" min={0} value={form.lateFee} onChange={(e) => setForm({ ...form, lateFee: Math.max(0, Number(e.target.value)) })} /></Field>
            <div className="setting-row"><div><strong>Auto-approve demo KYC</strong><small>When enabled, new submissions would be marked verified without admin review.</small></div><Toggle checked={form.autoApproveKyc} onChange={(v) => setForm({ ...form, autoApproveKyc: v })} /></div>
            <div className="setting-row"><div><strong>Maintenance mode</strong><small>Display a maintenance notice on the public site. Not connected to real availability.</small></div><Toggle checked={form.maintenanceMode} onChange={(v) => setForm({ ...form, maintenanceMode: v })} /></div>
            <button className="btn btn-primary" style={{ marginTop: 12 }} type="submit"><Save size={14} /> Save settings</button>
          </form></div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Demo data & reset</h3><p>Stored locally under the evhub_ prefix</p></div><RefreshCcw size={16} className="muted" /></div><div className="card-body"><div className="reset-card"><strong><RefreshCcw size={13} /> Restore demonstration data</strong><p>Reset bookings, fleet changes, payments, KYC decisions, settings and all local activity back to the seeded state. You will be signed out.</p><div className="row"><button className="btn btn-danger btn-sm" onClick={() => setResetOpen(true)}>Reset all demo data</button><button className="btn btn-ghost btn-sm" onClick={exportData}><Download size={12} /> Download current data</button></div></div><div className="grid-3" style={{ marginTop: 12 }}><div><small className="muted tiny">Bikes</small><b style={{ display: "block", fontSize: 15 }}>{db.bikes.length}</b></div><div><small className="muted tiny">Bookings</small><b style={{ display: "block", fontSize: 15 }}>{db.bookings.length}</b></div><div><small className="muted tiny">Customers</small><b style={{ display: "block", fontSize: 15 }}>{db.customers.length}</b></div><div><small className="muted tiny">Payments</small><b style={{ display: "block", fontSize: 15 }}>{db.payments.length}</b></div><div><small className="muted tiny">Notifications</small><b style={{ display: "block", fontSize: 15 }}>{db.notifications.length}</b></div><div><small className="muted tiny">Fleet hubs</small><b style={{ display: "block", fontSize: 15 }}>{db.hubs.length}</b></div></div></div></div>
        </div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>Appearance</h3><p>Theme preference</p></div><Sparkles size={15} className="muted" /></div><div className="card-body"><div className="pref-row"><div><strong>{theme === "dark" ? "Dark" : "Light"} theme active</strong><small>Persisted locally across sessions</small></div><button className="btn btn-ghost btn-sm" onClick={toggleTheme}>{theme === "dark" ? "Light" : "Dark"}</button></div><div className="pref-row"><div><strong>Install PWA</strong><small>Add the dashboard to your home screen</small></div><button className="btn btn-primary btn-sm" onClick={installApp}>{canInstall ? "Install" : "How to"}</button></div></div></div>
          <div className="card"><div className="card-head"><div><h3>Demo accounts</h3><p>Role-based prototype access</p></div><ShieldCheck size={15} style={{ color: "var(--green)" }} /></div><div className="card-body">{db.admins.map((a) => <div className="upcoming-item" key={a.id}><span className="avatar dark">{a.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{a.name}</strong><small>{a.email} · {a.role}</small></div><span className="mini-tag">Admin</span></div>)}<div className="detail-list" style={{ marginTop: 8 }}><div><span>Customer demo</span><b>98490 12345</b></div><div><span>Delivery demo</span><b>98490 22334</b></div><div><span>Admin demo</span><b>98490 00001</b></div><div><span>Demo OTP</span><b>123456</b></div></div></div></div>
          <div className="card"><div className="card-head"><div><h3>Security & data</h3><p>Prototype safeguards</p></div><ShieldCheck size={15} className="muted" /></div><div className="card-body"><div className="info-strip green"><ShieldCheck size={15} /><span>No Aadhaar, banking, card or real KYC data is stored. All operational records are local demo data.</span></div><div className="setting-row"><div><strong>Service worker</strong><small>Offline shell cached on production builds</small></div><span className="mini-tag">PWA</span></div></div></div>
          <div className="info-strip"><Info size={15} /><span>Production recommendations: connect real authentication, a payments gateway with server-side validation, device telemetry and a privacy-reviewed KYC provider.</span></div>
        </aside>
      </div>
      <ConfirmModal open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={resetDemo} title="Reset the entire demo?" message="All modifications will be discarded and the seeded Hyderabad demonstration dataset restored. This cannot be undone." confirmLabel="Reset everything" />
    </>
  );
}

export function AdminAnalytics() {
  const { db, toast } = useApp();
  const paid = db.payments.filter((p) => p.status === "Paid").reduce((n, p) => n + p.amount, 0);
  return (
    <>
      <PageHeader eyebrow="Command centre" title="Analytics & insights" subtitle="A consolidated view of fleet, revenue, customers, payments and service quality." actions={<><select style={{ minHeight: 36, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 11, padding: "0 8px" }}><option>Last 6 months</option><option>This year</option><option>This month</option></select><button className="btn btn-primary btn-sm" onClick={() => toast("success", "Analytics exported", "Demo analytics data prepared for export.")}><Download size={13} /> Export</button></>} />
      <div className="stat-grid">
        {[{ label: "Gross revenue", value: currency(paid), delta: "+12.4%", icon: Wallet, accent: "yellow" }, { label: "Fleet utilisation", value: "78%", delta: "+6.2%", icon: Truck, accent: "green" }, { label: "Avg. rental value", value: currency(paid / Math.max(1, db.payments.length)), delta: "+4.8%", icon: CalendarCheck, accent: "blue" }, { label: "Customer NPS", value: "72", delta: "+5", icon: Star, accent: "dark" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={s.accent as any} delta={s.delta} />)}
      </div>
      <div className="grid-main-side"><ChartCard title="Revenue and target" subtitle="Monthly recurring rental revenue"><RevenueChart /></ChartCard><ChartCard title="Utilisation" subtitle="Fleet share earning today"><div className="donut-center"><FleetDonut /><div className="donut-center-label"><b>78%</b><small>Utilised</small></div></div></ChartCard></div>
      <div className="grid-3" style={{ marginTop: 14 }}><ChartCard title="Weekly bookings" subtitle="Bookings vs fulfilled deliveries"><BookingsBar height={210} /></ChartCard><ChartCard title="Customer growth" subtitle="New and returning riders"><GrowthChart /></ChartCard><ChartCard title="Complaint categories" subtitle="Support ticket mix"><ComplaintsPie /></ChartCard></div>
      <div className="grid-3" style={{ marginTop: 14 }}><ChartCard title="Battery health" subtitle="Fleet charge distribution"><BatteryChart height={200} /></ChartCard><ChartCard title="Delivery performance" subtitle="On-time handovers"><PerformanceChart /></ChartCard><ChartCard title="Maintenance costs" subtitle="Workshop spend trend"><MaintenanceChart /></ChartCard></div>
      <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Operational KPIs</h3><p>Auto-calculated from demonstration data</p></div><span className="chip"><Sparkles size={11} /> Updated now</span></div><div className="card-body"><div className="grid-3">
        {[{ label: "Available fleet", value: `${db.bikes.filter((b) => b.status === "Available").length} bikes`, bar: 72 }, { label: "Booking completion", value: `${Math.round((db.bookings.filter((b) => b.status === "Completed").length / db.bookings.length) * 100)}%`, bar: 68 }, { label: "KYC coverage", value: `${Math.round((db.customers.filter((c) => c.kycStatus === "Verified").length / db.customers.length) * 100)}%`, bar: 58 }, { label: "Complaint resolution", value: `${Math.round((db.complaints.filter((c) => c.status === "Resolved").length / db.complaints.length) * 100)}%`, bar: 63 }, { label: "Low-stock items", value: `${db.parts.filter((p) => p.stock < p.reorder).length} parts`, bar: 30 }, { label: "Rider online rate", value: `${Math.round((db.riders.filter((r) => r.status !== "Offline").length / db.riders.length) * 100)}%`, bar: 75 }].map((k) => <div key={k.label}><div className="split-label"><span>{k.label}</span><b>{k.value}</b></div><div className="data-bar"><i style={{ width: `${k.bar}%` }} /></div></div>)}
      </div></div></div>
      <div className="grid-2" style={{ marginTop: 14 }}><ChartCard title="Payment mix" subtitle="Rental, membership and deposits"><BookingsBar data={weeklyBookings} height={220} /></ChartCard><ChartCard title="Hub stock health" subtitle="Swap availability across the network"><div className="card-body" style={{ padding: 0 }}>{db.hubs.map((h) => <div key={h.id} style={{ marginBottom: 8 }}><div className="split-label"><span>{h.name}</span><b>{h.swapAvailable}/{h.batteryStock}</b></div><ProgressBar value={(h.swapAvailable / Math.max(1, h.batteryStock)) * 100} tone={h.swapAvailable < 5 ? "red" : "green"} /></div>)}</div></ChartCard></div>
      <div style={{ marginTop: 14 }}><DemoNotice /></div>
    </>
  );
}
