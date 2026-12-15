import { type AdminTask, type AdminTaskStatus, adminTaskStatuses, isRiderDutyStatus, riderDutyStatuses, type RiderDutyStatus, type CreateAdminRiderRequest, type AdminRider, ApiError, adminApi, adminAttendanceStatuses, createAdminAttendance, getAdminAttendance, getAdminCustomerById, getAdminKyc, getAuthToken, isAdminAttendanceStatus, type CreateAdminAttendanceRequest, type CreateAdminCustomerRequest, type UpdateAdminCustomerRequest } from "../../services/adminApi";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarCheck, Check, CheckCircle2,
  ClipboardCheck, ClipboardList, Clock3, Download, FileCheck2, FileText, Gauge, Info, MapPin, MessageSquare,
  Loader2, Package, Plus, RefreshCcw, Save, Settings as SettingsIcon, ShieldCheck, Sparkles, Star, Tag, Trash2,
  Truck, User, Users, Wallet, Wrench, X, Zap,
} from "lucide-react";
import { currency, formatDate, useApp } from "../../context/AppContext";
import { ConfirmModal, DataTable, DemoNotice, EmptyState, Field, Modal, NotificationList, PageHeader, ProgressBar, SearchInput, StatCard, StatusBadge, Tabs, Toggle } from "../../components/ui";
import MapView from "../../components/MapView";
import { BatteryChart, BookingsBar, ChartCard, ComplaintsPie, FleetDonut, GrowthChart, MaintenanceChart, PerformanceChart, RevenueChart, weeklyBookings } from "../../components/charts";
import type { Bike, Booking, Customer, Inspection, Offer, Part, Payment, Repair } from "../../data/seed";

const blankBike = (): Bike => ({
  id: "", name: "", brand: "", model: "", category: "Standard", regNo: "", battery: 100, range: 100, health: 100,
  hourly: 80, daily: 399, weekly: 2394, monthly: 8778, deposit: 1500, area: "Madhapur", hubId: "HUB-01",
  status: "Available", odo: 0, chargingTime: "3.5 hrs", topSpeed: 55, load: "150 kg", rating: 4.5, reviews: 0,
  image: "/images/bike-amber.jpg", color: "White", year: 2026, features: ["Removable battery", "GPS enabled"], lat: 17.4483, lng: 78.3915,
});

export function AdminBikes() {
  const linkedTasks = useLinkedTasks();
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
        { key:"tasks", label:"Linked tasks", render:b=>linkedTasks(b.id,true) },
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
  const { db, adminRiders } = useApp();
  const [type, setType] = useState("all");
  const [area, setArea] = useState("All");
  const markers = useMemo(() => {
    const list: any[] = [];
    if (type === "all" || type === "hubs") db.hubs.forEach((h) => list.push({ id: h.id, lat: h.lat, lng: h.lng, title: h.name, subtitle: `${h.area} · ${h.swapAvailable} swap packs`, type: "hub", href: "/admin/hubs" }));
    if (type === "all" || type === "bikes") db.bikes.filter((b) => (area === "All" || b.area === area) && b.status !== "Maintenance").forEach((b) => list.push({ id: b.id, lat: b.lat + (Number(b.id.slice(-1)) * 0.0006), lng: b.lng - (Number(b.id.slice(-1)) * 0.0005), title: b.name, subtitle: `${b.status} · ${b.area} · ${b.battery}%`, type: b.status === "Available" ? "available" : "rented", href: `/bikes/${b.id}` }));
    if (type === "all" || type === "attention") db.bikes.filter((b) => b.battery < 70 || b.status === "Maintenance").forEach((b) => list.push({ id: `att-${b.id}`, lat: b.lat - 0.002, lng: b.lng + 0.002, title: b.name, subtitle: `Attention · ${b.battery}% battery · ${b.status}`, type: "maintenance" }));
    return list;
  }, [db, type, area]);
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Interactive fleet map" subtitle="Demo positions for hubs, available bikes, rented vehicles and vehicles needing attention." actions={<span className="chip"><ShieldCheck size={12} /> OpenStreetMap · demo data</span>} />
      <div className="toolbar"><div className="toolbar-left"><Tabs active={type} onChange={setType} tabs={[{ id: "all", label: "All markers" }, { id: "hubs", label: "Battery hubs" }, { id: "bikes", label: "Bikes" }, { id: "attention", label: "Needs attention" }]} /><select value={area} onChange={(e) => setArea(e.target.value)}><option value="All">All areas</option>{[...new Set(db.bikes.map((b) => b.area))].map((a) => <option key={a}>{a}</option>)}</select></div><span className="muted tiny">{markers.length} markers</span></div>
      <div className="card"><div className="card-body" style={{ padding: 10 }}><MapView markers={markers} height={480} zoom={12} /></div></div>
      <div className="grid-4" style={{ marginTop: 14 }}>
        {[{ label: "Battery hubs", value: db.hubs.length, icon: BatteryCharging }, { label: "Available bikes", value: db.bikes.filter((b) => b.status === "Available").length, icon: BikeIcon }, { label: "Active riders", value: onlineCount(adminRiders) ?? "-", icon: Truck }, { label: "Vehicles flagged", value: db.bikes.filter((b) => b.battery < 70 || b.status === "Maintenance").length, icon: AlertTriangle }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} />)}
      </div>
      <div className="insight-strip" style={{ marginTop: 14 }}><MapPin size={15} /><span>Markers are offset slightly for demonstration clarity. Map tiles are loaded from OpenStreetMap and may require internet access; local demo data remains available offline.</span></div>
    </>
  );
}

function CustomerLoadState({ kyc }: { kyc?: { error?: string; retry: () => void } }) {
  const { adminCustomers, refreshAdminData } = useApp();
  const error = kyc ? kyc.error : adminCustomers.error;
  return <div className="card card-body" aria-busy={!error}>
    {error ? <div role="alert"><p>{error}</p><button className="btn btn-primary btn-sm" onClick={kyc ? kyc.retry : () => void refreshAdminData()}>Retry</button></div>
      : <><span role="status">Loading {kyc ? "KYC records" : "customers"}...</span>{Array.from({ length: 6 }, (_, i) =>
        <div key={i} style={{ position: "relative", height: 38, marginTop: 10, overflow: "hidden", borderRadius: 6 }}>
          <div className="img-skeleton" />
        </div>)}</>}
  </div>;
}

const displaySpend = (amount: number) => Number.isFinite(amount) ? currency(amount) : "-";
function bookingPaymentAmount(rows: Payment[] | undefined, status: "Paid" | "Pending") {
  if (!rows?.length || rows.some(p => !p.status || !Number.isFinite(p.amount))) return "-";
  const matches = rows.filter(p => p.status === status);
  if (!matches.length) return "-";
  const paise = matches.reduce((sum, p) => sum + Math.round(p.amount * 100), 0);
  return Number.isSafeInteger(paise) ? (paise / 100).toLocaleString("en-IN", { style: "currency", currency: "INR" }) : "-";
}
const customerFilters = { status: "Account", kycStatus: "KYC", membership: "Membership", area: "Location" };
type FilterKey = keyof typeof customerFilters;

type CustomerEditor = CreateAdminCustomerRequest & { id: string; status?: string; membership?: string };
type CustomerErrors = Partial<Record<keyof CustomerEditor | "form", string>>;

function mobileDigits(input: string) {
  return input.replace(/[\s()-]/g, "").replace(/^(?:\+?91)(?=\d{10}$)/, "");
}

function validateCustomer(input: CustomerEditor, customers: Customer[]) {
  const errors: CustomerErrors = {};
  const { name, phone, email, area, id } = input;
  if (!name) errors.name = "Enter the full name.";
  else if (!/\p{L}/u.test(name) || name.length > 100) errors.name = "Enter a name containing letters, up to 100 characters.";
  if (!id) {
    if (!phone) errors.phone = "Enter a mobile number.";
    else if (!/^[6-9]\d{9}$/.test(phone)) errors.phone = "Enter a 10-digit Indian mobile number starting with 6 to 9.";
    else if (customers.some(c => mobileDigits(c.phone) === phone)) errors.phone = "This mobile number already exists.";
  }
  if (!email) errors.email = "Enter an email address.";
  else if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  else if (customers.some(c => c.id !== id && c.email.toLowerCase() === email.toLowerCase())) errors.email = "This email address already exists.";
  if (area && (area.length > 80 || !/[\p{L}\p{N}]/u.test(area))) errors.area = "Enter a location of up to 80 characters.";
  return errors;
}

function useKycConfirmation(openDetailId: string, refreshQueue?: () => void) {
  const { session, adminCustomers, approveKyc, logout, toast } = useApp();
  const [decision, setDecision] = useState<{ customer: Customer; approve: boolean }>();
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);

  function ask(customer: Customer, approve: boolean) {
    if (session?.role !== "admin" || customer.kycStatus !== "Pending" || adminCustomers.saving || inFlight.current) return;
    setDecision({ customer, approve });
  }

  function cancel() {
    if (!inFlight.current) setDecision(undefined);
  }

  async function confirm() {
    if (!decision || session?.role !== "admin" || inFlight.current) return;
    const { customer, approve } = decision;
    const token = getAuthToken();
    const expected = approve ? "Verified" : "Rejected";
    inFlight.current = true;
    setSubmitting(true);
    try {
      const confirmed = await approveKyc(customer.id, approve);
      if (!confirmed || token !== getAuthToken()) return;
      // The mounted queue and open detail modal each own their own refresh.
      refreshQueue?.();
      const checks: Promise<boolean>[] = [];
      if (!refreshQueue) {
        checks.push(getAdminKyc().then(rows => rows.some(c => c.id === customer.id && c.kycStatus === expected)));
      }
      if (openDetailId !== customer.id) {
        checks.push(getAdminCustomerById(customer.id).then(row => row.kycStatus === expected));
      }
      const results = await Promise.allSettled(checks);
      if (token !== getAuthToken()) return;
      if (results.some(r => r.status === "rejected" && r.reason instanceof ApiError && r.reason.status === 401)) {
        logout();
        toast("warning", "Session expired", "Sign in again to check the saved decision.");
      } else if (results.some(r => r.status === "rejected" || !r.value)) {
        toast("warning", "KYC saved", "Could not verify the refreshed records. Refresh before making another decision.");
      }
    } finally {
      inFlight.current = false;
      setSubmitting(false);
      setDecision(undefined);
    }
  }

  const customer = decision?.customer;
  const dialog = <Modal open={!!decision} onClose={cancel} size="sm" icon={ShieldCheck}
    title={decision?.approve ? "Approve KYC?" : "Reject KYC?"}
    footer={<>
      <button className="btn btn-ghost" disabled={submitting} onClick={cancel}>Cancel</button>
      <button className={decision?.approve ? "btn btn-primary" : "btn btn-danger"} disabled={submitting || adminCustomers.saving}
        onClick={() => void confirm()}>
        {submitting ? <><Loader2 size={14} className="spin" /> Saving decision...</> : decision?.approve ? "Confirm approval" : "Confirm rejection"}
      </button>
    </>}>
    {customer && <div style={{ overflowWrap: "anywhere" }} aria-busy={submitting}>
      <strong>{customer.name} ({customer.id})</strong>
      <p className="modal-message">This will mark the customer and all associated documents as {decision?.approve ? "Verified" : "Rejected"}.</p>
      {customer.documents.map((doc, i) => <div className="row" key={i}>
        <FileText size={14} /> {doc.type || "Document"} {doc.name} <StatusBadge status={doc.status || "-"} />
      </div>)}
      {!customer.documents.length && <p>No document details were returned for this customer.</p>}
    </div>}
  </Modal>;
  return { ask, dialog, open: !!decision, submitting };
}

export function AdminCustomers() {
  const { db, updateAdminCustomer, addCustomer, refreshAdminData, adminCustomers, session, logout, toast } = useApp();
  const { loading, error, related, saving } = adminCustomers;
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [filters, setFilters] = useState<Partial<Record<FilterKey, string>>>({});
  const [sort, setSort] = useState("newest");
  const location = useLocation();
  const [viewId, setViewId] = useState<string>(() => location.state?.kycCustomerId || "");
  const verification = useKycConfirmation(viewId);
  const [editing, setEditing] = useState(false);
  const [reloadRequired, setReloadRequired] = useState(false);
  const [editor, setEditor] = useState<CustomerEditor>();
  const [errors, setErrors] = useState<CustomerErrors>({});
  const [createdPhone, setCreatedPhone] = useState("");
  const all = db.customers;
  const plans = [...new Set(["None", ...db.membershipPlans.map(plan => plan.name).filter(name => typeof name === "string" && name.trim())])];
  const selected = all.find(c => c.id === viewId);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ source: Customer; customer?: Customer; error?: string }>();
  // A refreshed list replaces the source row, including after a KYC decision.
  const view = result && result.source === selected ? result.customer : undefined;
  const detailError = result && result.source === selected ? result.error : undefined;
  function selectCustomer(id: string) {
    setResult(undefined);
    setViewId(id);
  }

  useEffect(() => {
    if (!selected || loading || error || session?.role !== "admin") return;
    const controller = new AbortController();
    const token = getAuthToken();
    const current = () => !controller.signal.aborted && token === getAuthToken();
    getAdminCustomerById(selected.id, controller.signal).then(customer => {
      if (!current()) return;
      setResult({ source: selected, customer });
      if (editing) {
        const { id, name, phone, email, area, status, membership } = customer;
        setEditor({ id, name, phone, email, area, status, membership });
      }
    }).catch(err => {
      if (!current()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view customers.");
        return;
      }
      const message = err instanceof TypeError ? "Cannot reach the backend. Check the network, CORS or ngrok tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "Customer request timed out."
        : err instanceof ApiError && err.status === 404 && !err.message.includes("ERR_NGROK_") ? "Customer not found."
        : err instanceof ApiError && err.status === 403 ? "Access denied for this customer."
        : err instanceof Error ? err.message : "Unable to load customer details.";
      setResult({ source: selected, error: message });
    });
    return () => controller.abort();
  }, [selected, attempt, loading, error, editing, session, logout, toast]);
  const keys = Object.keys(customerFilters) as FilterKey[];
  const query = search.trim().toLowerCase();
  const customers = all.filter(c => {
    if (tab === "pending" && c.kycStatus !== "Pending") return false;
    if (tab === "blocked" && c.status !== "Blocked") return false;
    if (tab === "active" && c.status !== "Active") return false;
    return keys.every(k => !filters[k] || c[k] === filters[k]) &&
      ([c.name, c.id, c.email, c.area].some(v => v.toLowerCase().includes(query)) ||
        c.phone.replace(/\s/g, "").includes(query.replace(/\s/g, "")));
  }).sort((a, b) => !a.joined || !b.joined ? Number(!!b.joined) - Number(!!a.joined)
    : a.joined.localeCompare(b.joined) * (sort === "newest" ? -1 : 1)
      || Number(b.phone === createdPhone) - Number(a.phone === createdPhone));

  const records = useMemo(() => {
    if (!related || db.bookings.some(b => !b?.id || !b.customerId || !b.status)) return;
    const byCustomer = new Map(all.map(c => [c.id, { bookings: [] as Booking[], payments: [] as Payment[] }]));
    const owners = new Map<string, string>();
    for (const b of db.bookings) {
      if (owners.has(b.id)) return;
      owners.set(b.id, b.customerId);
      byCustomer.get(b.customerId)?.bookings.push(b);
    }
    const payments = new Set<string>();
    for (const p of db.payments) {
      if (!p?.id || payments.has(p.id)) return;
      payments.add(p.id);
      const id = owners.get(p?.bookingId);
      if (id) byCustomer.get(id)?.payments.push(p);
    }
    return byCustomer;
  }, [all, db.bookings, db.payments, related]);
  const details = records?.get(viewId);
  const uniqueName = view?.name && selected?.name === view.name && all.filter(c => c.name.toLowerCase() === view.name.toLowerCase()).length === 1;
  const count = (field: FilterKey, value: string) => all.every(c => c[field]) ? all.filter(c => c[field] === value).length : undefined;
  const month = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" }).slice(0, 7);
  const cards = [
    { label: "Total customers", value: all.length, icon: Users },
    { label: "Active", value: count("status", "Active"), icon: User },
    { label: "KYC verified", value: count("kycStatus", "Verified"), icon: ShieldCheck, accent: "green" },
    { label: "KYC pending", value: count("kycStatus", "Pending"), icon: FileCheck2 },
    { label: "Blocked", value: count("status", "Blocked"), icon: AlertTriangle, accent: "red" },
    { label: "New this month", value: all.every(c => c.joined) ? all.filter(c => c.joined.startsWith(month)).length : undefined, icon: CalendarCheck },
    { label: "With active rentals", value: records && [...records.values()].filter(r => r.bookings.some(b => b.status === "Active")).length, icon: BikeIcon },
    { label: "Pending booking payments", value: records && db.bookings.every(b => b.paymentStatus)
      ? [...records.values()].filter(r => r.bookings.some(b => b.paymentStatus === "Pending")).length : undefined, icon: Wallet },
  ] as const;
  function closeEditor() {
    setEditor(undefined);
    setEditing(false);
    setReloadRequired(false);
    selectCustomer("");
  }

  function openEditor(c?: Customer) {
    setErrors({});
    setReloadRequired(false);
    setEditing(!!c);
    selectCustomer(c?.id || "");
    setEditor(c ? undefined : { id: "", name: "", email: "", area: "", phone: "" });
  }

  function reloadEditor() {
    setResult(undefined);
    setEditor(undefined);
    setErrors({});
    setReloadRequired(false);
    setAttempt(n => n + 1);
  }

  async function toggleStatus(customer: Customer) {
    try {
      await updateAdminCustomer(customer.id, { status: customer.status === "Blocked" ? "Active" : "Blocked" });
    } catch (err) {
      toast("error", "Customer update failed", err instanceof Error ? err.message : "Refresh customers.");
      void refreshAdminData();
    }
  }

  function changeField(key: keyof CreateAdminCustomerRequest | "status" | "membership", value: string) {
    if (!editor) return;
    setEditor({ ...editor, [key]: value });
    setErrors(current => ({ ...current, [key]: undefined, form: undefined }));
  }

  async function submitCustomer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving || loading || error || reloadRequired) return;
    const id = editor.id;
    const name = editor.name.trim();
    const email = editor.email.trim();
    const area = editor.area.trim();
    const phone = mobileDigits(editor.phone);
    const issues = validateCustomer({ id, name, email, phone, area }, all);
    const patch: UpdateAdminCustomerRequest = {};
    if (id) {
      if (!view || id !== view.id) return;
      if (name !== view.name) patch.name = name;
      if (email !== view.email) patch.email = email;
      if (area !== view.area) {
        if (!area) issues.area = "The backend cannot clear an existing area. Enter a location.";
        else patch.area = area;
      }
      if (editor.status !== view.status) {
        if (editor.status === "Active" || editor.status === "Blocked") patch.status = editor.status;
        else issues.status = "Choose a valid account status.";
      }
      if (editor.membership !== view.membership) {
        if (!editor.membership || !plans.includes(editor.membership)) issues.membership = "Choose a valid plan.";
        else patch.membership = editor.membership;
      }
      if (!Object.keys(patch).length && !Object.keys(issues).length) issues.form = "Change a field before saving.";
    }
    if (editor.area && !area) issues.area = "Enter an area or leave it blank.";
    if (!event.currentTarget.querySelector<HTMLInputElement>('[name="email"]')?.validity.valid && !issues.email)
      issues.email = "Enter a valid email address.";
    setErrors(issues);
    if (Object.keys(issues).length) return;
    try {
      const ok = id ? await updateAdminCustomer(id, patch) : await addCustomer({ name, phone, email, area });
      if (!ok) return;
      if (!id) {
        setSearch("");
        setTab("all");
        setFilters({});
        setSort("newest");
        setCreatedPhone(phone);
      }
      closeEditor();
    } catch (err) {
      if (id && !(err instanceof ApiError)) setReloadRequired(true);
      const message = err instanceof Error ? err.message : "Unable to save the customer.";
      if (id && !(err instanceof ApiError)) setErrors({ form: message });
      else if (/phone|mobile/i.test(message)) setErrors({ phone: message });
      else if (/e-?mail/i.test(message)) setErrors({ email: message });
      else setErrors({ form: message });
    }
  }
  return <>
    {verification.dialog}
    <PageHeader eyebrow="People" title="Customer management" subtitle="Review riders, KYC state, membership and account access." actions={<>
      <button className="btn btn-ghost btn-sm" disabled={loading || saving} onClick={() => void refreshAdminData()}><RefreshCcw size={14} /> Refresh customers</button>
      <button className="btn btn-primary btn-sm" disabled={loading || saving || !!error} onClick={() => openEditor()}><Plus size={14} /> Add customer</button>
    </>} />
    {loading || error ? <CustomerLoadState /> : <>
      <div className="stat-grid">{cards.map(s => <StatCard key={s.label} label={s.label} value={s.value ?? "-"} icon={s.icon} accent={"accent" in s ? s.accent : "yellow"} />)}</div>
      <div className="toolbar"><div className="toolbar-left" style={{ flexWrap: "wrap" }}>
        <SearchInput value={search} onChange={setSearch} placeholder="Name, phone, email or ID" />
        <Tabs active={tab} onChange={setTab} tabs={[{ id: "all", label: "All", count: all.length }, { id: "active", label: "Active", count: count("status","Active") }, { id: "pending", label: "KYC pending", count: count("kycStatus","Pending") }, { id: "blocked", label: "Blocked", count: count("status","Blocked") }]} />
        {keys.map(k => <select className="btn btn-ghost btn-sm" key={k} aria-label={customerFilters[k]} value={filters[k] || ""} onChange={e => setFilters({ ...filters, [k]: e.target.value })}>
          <option value="">{customerFilters[k]}</option>{[...new Set(all.map(c => c[k]).filter(Boolean))].sort().map(v => <option key={v}>{v}</option>)}
        </select>)}
        <select className="btn btn-ghost btn-sm" aria-label="Registration date" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        </select>
      </div></div>
      <DataTable<Customer> key={JSON.stringify([search, tab, filters, sort, createdPhone])} rows={customers}
        empty={<EmptyState title={all.length ? "No matching customers" : "No customers found"} message={all.length ? "Try changing your search or filters." : "Refresh after a customer registers."} />} columns={[
        { key: "customer", label: "Customer", render: c => <div className="table-cell-main"><span className="avatar">{c.name.split(" ").map(n => n[0]).join("").slice(0,2)}</span><div><strong>{c.name || "-"}</strong><small>{c.id} / {c.area || "-"}</small></div></div> },
        { key: "contact", label: "Contact", render: c => <div>{c.phone || "-"}<small style={{display:"block"}}>{c.email || "-"}</small></div> },
        { key: "joined", label: "Joined", render: c => c.joined ? formatDate(c.joined) : "-" },
        { key: "membership", label: "Membership", render: c => <span className="mini-tag">{c.membership || "-"}</span> },
        { key: "trips", label: "Rides / spend", render: c => <div>{Number.isFinite(c.trips) ? c.trips : "-"} rides<small style={{display:"block"}}>{displaySpend(c.spend)}</small></div> },
        { key: "bookings", label: "Bookings / active", render: c => { const rows = records?.get(c.id)?.bookings; return rows ? rows.length + " / " + rows.filter(b => b.status === "Active").length : "-"; } },
        { key: "payments", label: "Booking payments", render: c => {
          const rows = records?.get(c.id)?.payments;
          return <div>Paid {bookingPaymentAmount(rows, "Paid")}<small style={{display:"block"}}>Pending {bookingPaymentAmount(rows, "Pending")}</small></div>;
        } },
        { key: "kyc", label: "KYC", render: c => <StatusBadge status={c.kycStatus || "-"} /> },
        { key: "status", label: "Account", render: c => <StatusBadge status={c.status || "-"} /> },
        { key: "actions", label: "Actions", render: c => <div className="table-actions">
          <button className="btn btn-ghost" onClick={() => selectCustomer(c.id)}>View</button>
          <button className="btn btn-ghost" disabled={saving} onClick={() => openEditor(c)}>Edit</button>
          {c.kycStatus === "Pending" && <button disabled={saving} className="btn btn-primary" onClick={() => verification.ask(c, true)}>Approve KYC</button>}
          {["Active","Blocked"].includes(c.status) && <button disabled={saving} className="icon-btn" onClick={() => void toggleStatus(c)} title={c.status === "Blocked" ? "Unblock" : "Block"} aria-label="Toggle account access">{c.status === "Blocked" ? <Check size={12} /> : <X size={12} />}</button>}
        </div> },
      ]} />
      <Modal open={!!selected && !editing && !verification.open} onClose={() => selectCustomer("")} title={view?.name || "Customer details"} subtitle={viewId} size="md" icon={User}
        footer={<><button className="btn btn-ghost" onClick={() => selectCustomer("")}>Back to customers</button>
          {detailError && <button className="btn btn-primary" onClick={() => { setResult(undefined); setAttempt(n => n + 1); }}><RefreshCcw size={14} /> Retry</button>}
          {view?.kycStatus === "Pending" && <button className="btn btn-primary" disabled={saving} onClick={() => verification.ask(view, true)}>Approve KYC</button>}</>}>
        {detailError && <div role="alert" className="form-error boxed" style={{overflowWrap:"anywhere"}}>{detailError}</div>}
        {!view && !detailError && <div role="status" className="row"><Loader2 size={16} className="spin" /> Loading customer details...</div>}
        {view && <>
          <div className="profile-block" style={{overflowWrap:"anywhere"}}><span className="avatar lg">{view.name.slice(0,1)}</span><div><h3>{view.name || "-"}</h3><p>{view.email || "-"} / {view.phone || "-"}</p><div className="row"><StatusBadge status={view.kycStatus || "-"} /><span className="mini-tag">{view.membership || "-"}</span><StatusBadge status={view.status || "-"} /></div></div></div>
          <div className="detail-list"><div><span>Home area</span><b>{view.area || "-"}</b></div><div><span>Joined</span><b>{view.joined ? formatDate(view.joined) : "-"}</b></div><div><span>Total rides</span><b>{Number.isFinite(view.trips) ? view.trips : "-"}</b></div><div><span>Lifetime spend</span><b>{displaySpend(view.spend)}</b></div></div>
          <div className="doc-grid">{view.documents.map((d,i) => <div className="doc-card" key={i}><FileText size={14} /><div><strong>{d.type}</strong><small>{d.name}</small><StatusBadge status={d.status} /></div></div>)}</div>
          {details ? <div style={{overflowWrap:"anywhere"}}>
            <div className="detail-list">
              <div><span>Active rentals</span><b>{details.bookings.filter(b => b.status === "Active").length}</b></div>
              <div><span>Completed rentals</span><b>{details.bookings.filter(b => b.status === "Completed").length}</b></div>
            </div>
            <details><summary>View bookings ({details.bookings.length})</summary>{details.bookings.map(b => <p key={b.id}>{b.id} / {b.bikeName} / {b.start} - {b.end} / {b.status} / {displaySpend(b.amount)} / {b.paymentStatus}</p>)}</details>
            <div className="detail-list"><div><span>Paid booking payments</span><b>{bookingPaymentAmount(details.payments, "Paid")}</b></div>
              <div><span>Pending booking payments</span><b>{bookingPaymentAmount(details.payments, "Pending")}</b></div></div>
            <details><summary>View booking payments ({details.payments.length})</summary>{details.payments.map(p => <p key={p.id}>{p.date} / {p.bookingId} / {p.method} / {displaySpend(p.amount)} / {p.status}</p>)}</details>
            {uniqueName ? <><details><summary>View complaints (name matches)</summary>{db.complaints.filter(c => c?.customer === view.name).map(c => <p key={c.id}>{c.subject} / {c.status}</p>)}</details>
            <details><summary>Service requests (name matches)</summary>{db.requests.filter(r => r?.customer === view.name).map(r => <p key={r.id}>{r.type} / {r.status}</p>)}</details></> : <p>Cannot identify complaints or requests by name.</p>}
          </div> : <p>Related records unavailable. Refresh customers to retry.</p>}
        </>}
      </Modal>
    </>}
    <Modal open={editing || !!editor} onClose={() => { if (!saving) closeEditor(); }} title={editing ? "Edit customer" : "Add customer"} subtitle={editing ? viewId : undefined} size="md" icon={Users}>
      {editing && !editor && (detailError ? <>
        <p role="alert" className="form-error boxed">{detailError}</p>
        <button className="btn btn-ghost" onClick={closeEditor}>Cancel</button>
        <button className="btn btn-primary" onClick={reloadEditor}>Retry</button>
      </> : <div role="status" className="row"><Loader2 size={16} className="spin" /> Loading customer details...</div>)}
      {editor && <form noValidate onSubmit={submitCustomer} aria-busy={saving}>
        <fieldset disabled={saving} style={{border:0, padding:0, margin:0, minWidth:0}}>
          <div className="form-row">
            <Field label="Full name" required error={errors.name}>
              <input name="name" autoComplete="off" required maxLength={100} aria-invalid={!!errors.name} value={editor.name} onChange={e => changeField("name", e.target.value)} />
            </Field>
            <Field label="Mobile number" required error={errors.phone}>
              <input name="phone" type="tel" required disabled={!!editor.id} aria-invalid={!!errors.phone} value={editor.phone} onChange={e => changeField("phone", e.target.value)} />
            </Field>
          </div>
          <div className="form-row">
            <Field label="Email address" required error={errors.email}>
              <input name="email" required type="email" maxLength={150} aria-invalid={!!errors.email} value={editor.email} onChange={e => changeField("email", e.target.value)} />
            </Field>
            <Field label="Area / Location" error={errors.area} hint={editor.id ? undefined : "Optional. Defaults to Madhapur."}>
              <input name="area" maxLength={80} aria-invalid={!!errors.area} value={editor.area} onChange={e => changeField("area", e.target.value)} />
            </Field>
          </div>
          {editing && <div className="form-row">
            <Field label="Account status" error={errors.status}>
              <select name="status" value={editor.status} onChange={e => changeField("status", e.target.value)}>
                {!["Active","Blocked"].includes(editor.status || "") && <option disabled value={editor.status || ""}>{editor.status || "Choose status"}</option>}
                <option>Active</option><option>Blocked</option>
              </select>
            </Field>
            <Field label="Membership plan" error={errors.membership} hint={!related ? "Plan list unavailable. Current plan preserved." : undefined}>
              <select name="membership" disabled={!related} value={editor.membership} onChange={e => changeField("membership", e.target.value)}>
                {!plans.includes(editor.membership || "") && <option disabled value={editor.membership || ""}>{editor.membership || "Choose plan"}</option>}
                {plans.map(plan => <option key={plan}>{plan}</option>)}
              </select>
            </Field>
          </div>}
          {(errors.form || error) && <p role="alert" className="form-error boxed" style={{overflowWrap:"anywhere"}}>{errors.form || error}</p>}
          <div className="row" style={{justifyContent:"flex-end",marginTop:14}}>
            <button type="button" className="btn btn-ghost" onClick={closeEditor}>Cancel</button>
            {reloadRequired && <button type="button" className="btn btn-ghost" onClick={reloadEditor}>Reload customer</button>}
            {error && <button type="button" className="btn btn-ghost" disabled={loading} onClick={() => void refreshAdminData()}>Refresh customers</button>}
            <button type="submit" className="btn btn-primary" disabled={saving || loading || !!error || reloadRequired || (editing && !view)}>
              {saving ? <><Loader2 size={14} className="spin" /> Saving...</> : <><Save size={14} /> {editor.id ? "Save changes" : "Add customer"}</>}
            </button>
          </div>
        </fieldset>
      </form>}
    </Modal>
  </>;
}

function onlineCount({ rows, loading, error }: { rows: AdminRider[]; loading: boolean; error?: string }) {
  return !loading && !error && rows.every(r => ["Online","On task","Offline"].includes(r.status))
    ? rows.filter(r => r.status !== "Offline").length : null;
}

const riderAmount = (value: number | null) => value == null ? "-" :
  value.toLocaleString("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
const availability = (r: AdminRider) => r.isAvailable == null ? "" : r.isAvailable ? "Available" : "Unavailable";
const blankRider: CreateAdminRiderRequest = { name: "", phone: "", zone: "", vehicle: "" };

type RiderErrors = Partial<Record<keyof CreateAdminRiderRequest | "form", string>>;
const hyderabadAreas = ["Madhapur", "Hitech City", "Gachibowli", "Financial District",
  "Kukatpally", "Jubilee Hills", "Banjara Hills", "Secunderabad"];

function useLinkedTasks() {
  const {adminTasks,adminCustomers,db} = useApp();
  const bikes = new Map((adminCustomers.related ? db.bookings : []).map(b=>[b.id,b.bikeId]));
  return (id:string, byBike=false)=>adminTasks.rows.filter(t=>t.bookingId && (byBike ? bikes.get(t.bookingId) : t.bookingId)===id)
    .map(t=>[t.id,t.status].join(" ")).join(", ") || "-";
}

function TaskSummary() {
  const { adminTasks: {rows,loading,error} } = useApp();
  if (loading || error) return <p role="status">{error || "Loading tasks..."}</p>;
  const statuses = new Set<string>(adminTaskStatuses);
  rows.forEach(t=>{if(t.status) statuses.add(t.status);});
  const complete = rows.every(t=>t.status);
  const counts = [
    {label:"Total tasks",value:rows.length},
    {label:"Assigned tasks",value:rows.filter(t=>t.riderId).length},
    ...Array.from(statuses,status=>({label:status+" tasks",value:complete ? rows.filter(t=>t.status===status).length : "-"}))
  ];
  return <div className="stat-grid">{counts.map(c=><StatCard key={c.label} {...c} icon={ClipboardList}/>)}</div>;
}

function AdminTaskAllocation({onRider}:{onRider:(id:string)=>void}) {
  const { adminTasks,adminRiders,adminCustomers,db } = useApp();
  const {rows,loading,error,saving,refresh} = adminTasks;
  const [query,setQuery] = useState("");
  const [filters,setFilters] = useState<Record<string,string>>({});
  const [date,setDate] = useState("");
  const [sort,setSort] = useState("ID");
  const [view,setView] = useState("");
  const [next,setNext] = useState<AdminTaskStatus | "">("");
  const [confirming,setConfirming] = useState(false);
  const selected = rows.find(t=>t.id===view);
  async function confirmUpdate() {
    if (!selected || !next || saving || !confirming) return;
    if (await adminTasks.update(selected.id,next)) setView("");
    setConfirming(false);
  }
  useEffect(()=>{if (loading) { setConfirming(false); setView(""); setNext(""); }},[loading]);
  const names = new Map(adminRiders.rows.map(r=>[r.id,r.name]));
  const bikes = new Map((adminCustomers.related ? db.bookings : []).map(b=>[b.id,b.bikeId]));
  const bikeId = (t:AdminTask)=>bikes.get(t.bookingId);
  const fields = ["type","status","riderId"] as const;
  const searchTerm = query.trim().toLowerCase();
  const filtered = rows.filter(t=>fields.every(k=>!filters[k] || t[k]===filters[k])
    && (!date || t.updatedAt.startsWith(date))
    && [t.id,t.customer,t.address,t.notes,t.type,t.bikeName,bikeId(t),t.bookingId,t.riderId,names.get(t.riderId)].join(" ").toLowerCase().includes(searchTerm));
  if (sort==="ID") filtered.sort((a,b)=>b.id.localeCompare(a.id, "en", {numeric:true}));
  else filtered.sort((a,b)=>!a.updatedAt || !b.updatedAt ? Number(!!b.updatedAt)-Number(!!a.updatedAt)
    : (Date.parse(b.updatedAt)-Date.parse(a.updatedAt))*(sort==="Newest"?1:-1));
  return <>
    <div className="toolbar"><h3 style={{fontSize:13}}>Field task allocation</h3>
      <button className="btn btn-ghost" disabled={loading || saving} onClick={()=>void refresh()}><RefreshCcw size={14}/>{error?"Retry":"Refresh tasks"}</button>
      <SwapTaskAction/>
    </div>
    {loading ? <div className="card card-body" aria-busy="true"><p role="status">Loading tasks...</p>
      {[1,2,3,4].map(i=><div key={i} style={{position:"relative",height:44,marginTop:8,overflow:"hidden"}}><span className="img-skeleton"/></div>)}</div>
    : error ? <p role="alert">{error}</p> : <>
      <TaskSummary/>
      <div className="toolbar"><div className="toolbar-left" style={{flexWrap:"wrap"}}>
        <SearchInput value={query} onChange={setQuery} placeholder="Search task, rider, bike or booking"/>
        {fields.map(k=><select className="input" style={{width:"auto",maxWidth:"100%"}} aria-label={"Task "+k} key={k} value={filters[k]||""}
          onChange={e=>setFilters({...filters,[k]:e.target.value})}>
          <option value="">All {k==="riderId"?"riders":k==="type"?"types":"statuses"}</option>
          {[...new Set(rows.map(t=>t[k]).filter(Boolean))].sort().map(v=><option key={v} value={v}>{k==="riderId" ? [names.get(v),v].join(" ") : v}</option>)}
        </select>)}
        <label>Updated (UTC) <input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
        <select aria-label="Task sort" value={sort} onChange={e=>setSort(e.target.value)}>
          <option value="ID">Task ID descending</option><option value="Newest">Updated newest</option><option value="Oldest">Updated oldest</option>
        </select>
      </div></div>
      <DataTable key={JSON.stringify([query,filters,date,sort])} rows={filtered} pageSize={6}
        empty={<EmptyState title={rows.length?"No matching tasks":"No tasks available"} message={rows.length?"Try another search or filter.":"Refresh to check for new tasks."}/>}
        columns={[
          {key:"id",label:"Task",render:t=><div className="table-cell-main"><div><strong>{t.id} {t.type}</strong><small>{t.customer}</small></div></div>},
          {key:"rider",label:"Rider",render:t=><div className="table-cell-main"><div>
            <strong>{names.get(t.riderId)||t.riderId||"-"}</strong>
            {names.get(t.riderId) && <small>{t.riderId}</small>}
          </div></div>},
          {key:"booking",label:"Booking ID",render:t=>t.bookingId||"-"},
          {key:"location",label:"Location",render:t=><span style={{display:"block",maxWidth:180,whiteSpace:"normal",overflowWrap:"anywhere"}}>{t.address||"-"}</span>},
          {key:"notes",label:"Notes",render:t=><span style={{display:"block",maxWidth:170,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.notes||"-"}</span>},
          {key:"bike",label:"Vehicle",render:t=>[bikeId(t),t.bikeName].join(" ").trim()||"-"},
          {key:"time",label:"Scheduled",render:t=>t.time||"-"},
          {key:"amount",label:"Fee",render:t=>riderAmount(t.amount)},
          {key:"status",label:"Status",render:t=>t.status?<StatusBadge status={t.status}/>:"-"},
          {key:"actions",label:"Actions",render:t=><>
            <button className="btn btn-ghost" onClick={()=>{setView(t.id);setNext("");setConfirming(false);}}>View task</button>
            <button className="btn btn-ghost" disabled={!names.has(t.riderId)} onClick={()=>onRider(t.riderId)}>Rider details</button>
          </>}
        ]}/>
    </>}
    <Modal open={!!selected} title={confirming ? "Confirm task status" : "Task "+view}
      onClose={()=>{if (!saving) { if (confirming) setConfirming(false); else setView(""); }}}
      footer={confirming ? <>
        <button className="btn btn-ghost" disabled={saving} onClick={()=>setConfirming(false)}>Cancel</button>
        <button className="btn btn-primary" disabled={saving} onClick={confirmUpdate}>
          {saving ? <><Loader2 className="spin" size={14}/> Updating...</> : "Confirm update"}
        </button>
      </> : <button className="btn btn-primary" disabled={!next || saving || next===selected?.status}
        onClick={()=>setConfirming(true)}>Update task status</button>}>
      {confirming && selected ? <p>Change task <strong>{selected.id}</strong> from <strong>{selected.status || "unknown"}</strong> to <strong>{next}</strong>?</p>
      : selected && <div className="detail-list" style={{overflowWrap:"anywhere"}}>
        {Object.entries({Type:selected.type,Customer:selected.customer,Location:selected.address,Booking:selected.bookingId,
          Bike:bikeId(selected),Vehicle:selected.bikeName,Rider:names.get(selected.riderId),"Rider ID":selected.riderId,
          Scheduled:selected.time,Updated:selected.updatedAt,Notes:selected.notes,Fee:riderAmount(selected.amount),Status:selected.status})
          .map(([k,v])=>v?<div key={k}><span>{k}</span><b>{v}</b></div>:null)}
        <label>New status <select aria-label="New task status" disabled={saving} value={next} onChange={e=>setNext(e.target.value as AdminTaskStatus)}>
          <option value="">Choose status</option>{adminTaskStatuses.map(v=><option disabled={v===selected.status} key={v}>{v}</option>)}
        </select></label>
      </div>}
    </Modal>
  </>;
}

function SwapTaskAction() {
  const { db, adminCustomers, adminRiders, adminTasks } = useApp();
  const [open,setOpen] = useState(false);
  const [bike,setBike] = useState("");
  const [rider,setRider] = useState("");
  const ready = adminCustomers.related && db.bikes.some(b=>b.id===bike) && adminRiders.rows.some(r=>r.id===rider);
  return <>
    <button className="btn btn-primary btn-sm" disabled={!adminCustomers.related || !db.bikes.length || !adminRiders.rows.length || adminTasks.saving}
      onClick={()=>{setBike(""); setRider(""); setOpen(true);}}><Plus size={13}/> Create swap task</button>
    <Modal open={open} title="Create swap task" onClose={()=>{if (!adminTasks.saving) setOpen(false);}}
      footer={<button className="btn btn-primary" disabled={!ready || adminTasks.saving} onClick={async()=>{
        if(await adminTasks.createSwap(bike,rider)) setOpen(false);
      }}>{adminTasks.saving ? "Saving..." : "Assign swap"}</button>}>
      <label>Bike<select className="input" name="bikeId" value={bike} onChange={e=>setBike(e.target.value)}>
        <option value="">Select bike</option>{db.bikes.map(b=><option key={b.id} value={b.id}>{b.id} {b.name}</option>)}
      </select></label>
      <label>Rider<select className="input" name="riderId" value={rider} onChange={e=>setRider(e.target.value)}>
        <option value="">Select rider</option>{adminRiders.rows.map(r=><option key={r.id} value={r.id}>{r.id} {r.name} {r.status}</option>)}
      </select></label>
    </Modal>
  </>;
}

export function AdminDelivery() {
  const { db, inviteRider, changeRiderStatus, adminTasks, adminRiders, adminCustomers, refreshAdminData } = useApp();
  const { rows: riders, loading, error, saving, refresh } = adminRiders;
  const [view, setView] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [statusChange, setStatusChange] = useState<{ rider: AdminRider; next: RiderDutyStatus; confirming: boolean }>();
  const [riderForm, setRiderForm] = useState(blankRider);
  const [riderErrors, setRiderErrors] = useState<RiderErrors>({});
  const [createdPhone, setCreatedPhone] = useState("");
  const zones = [...new Set([...hyderabadAreas, ...riders.map(r => r.zone), ...db.hubs.map(h => h.area)]
    .filter(z => typeof z === "string" && !!z.trim() && z.trim().length <= 80).map(z => z.trim()))].sort();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string,string>>({});
  const [sort, setSort] = useState("ID");
  const [page, setPage] = useState(1);
  const [layout, setLayout] = useState("Cards");
  const selected = riders.find(r => r.id === view);
  const tasks = adminTasks.rows;
  const tasksReady = !adminTasks.loading && !adminTasks.error && tasks.every(t => t.status && t.type);
  const allocation = <AdminTaskAllocation onRider={setView}/>;
  const assignments = tasks.filter(t => t.riderId === view);
  const completed = tasks.filter(t => t.type === "Delivery" && t.status === "Completed");
  const filterFields: Record<string, (r: AdminRider) => string> = {
    Availability: availability, Duty: r => r.status, Employment: r => r.employmentType, Zone: r => r.zone,
  };
  const query = search.trim().toLowerCase();
  const matches = riders.filter(r =>
    Object.entries(filterFields).every(([key, get]) => !filters[key] || get(r) === filters[key]) &&
    ([r.name, r.id, r.email].some(v => v.toLowerCase().includes(query)) ||
      r.phone.replace(/\s/g, "").includes(query.replace(/\s/g, "")))
  ).sort((a,b) => {
    if (sort === "Newest" && createdPhone && a.joined === b.joined) {
      return Number(b.phone === createdPhone) - Number(a.phone === createdPhone);
    }
    if (sort === "Name") return a.name.localeCompare(b.name);
    if (sort === "ID") return a.id.localeCompare(b.id, "en", {numeric:true});
    if (!a.joined || !b.joined) return Number(!!b.joined) - Number(!!a.joined);
    return a.joined.localeCompare(b.joined) * (sort === "Newest" ? -1 : 1);
  });
  const pages = Math.max(1, Math.ceil(matches.length / 8));
  const current = Math.min(page, pages);
  function reload() {
    setView(null);
    setPage(1);
    setFilters({});
    setSearch("");
    void refresh();
    if (!error || (!adminCustomers.related && !adminCustomers.loading)) void refreshAdminData();
  }
  function closeInvite() {
    if (saving) return;
    setInviteOpen(false);
    setRiderForm(blankRider);
    setRiderErrors({});
  }

  function changeRider(field: keyof CreateAdminRiderRequest, value: string) {
    setRiderForm(prev => ({ ...prev, [field]: value }));
    setRiderErrors(prev => ({ ...prev, [field]: undefined, form: undefined }));
  }

  async function submitRider(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading || error) return;
    const name = riderForm.name.trim();
    const phone = mobileDigits(riderForm.phone);
    const zone = riderForm.zone.trim();
    const vehicle = riderForm.vehicle.trim();
    const issues: RiderErrors = {};
    if (!name) issues.name = "Enter the rider's full name.";
    else if (name.length > 100 || !/\p{L}/u.test(name) || /\d/.test(name))
      issues.name = "Enter a name with letters and no digits, up to 100 characters.";
    if (!phone) issues.phone = "Enter a mobile number.";
    else if (!/^[6-9]\d{9}$/.test(phone)) issues.phone = "Enter a 10-digit Indian mobile number starting with 6 to 9.";
    else if (riders.some(r => mobileDigits(r.phone) === phone)) issues.phone = "A rider with this phone number already exists.";
    if (!zones.includes(zone)) issues.zone = "Select an assigned zone.";
    if (riderForm.vehicle && (vehicle.length > 100 || !/\p{L}/u.test(vehicle)))
      issues.vehicle = "Enter a vehicle type with letters, up to 100 characters, or leave it blank.";
    setRiderErrors(issues);
    if (Object.keys(issues).length) return;
    try {
      if (!await inviteRider({ name, phone, zone, vehicle })) return;
      setCreatedPhone(phone);
      setRiderForm(blankRider);
      setInviteOpen(false);
      setPage(1);
      setFilters({});
      setSearch("");
      setSort("Newest");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Rider creation was not confirmed.";
      if (err instanceof ApiError && (err.status === 409 || /phone|mobile/i.test(message))) setRiderErrors({phone:message});
      else if (err instanceof ApiError && /zone/i.test(message)) setRiderErrors({zone:message});
      else if (err instanceof ApiError && /vehicle/i.test(message)) setRiderErrors({vehicle:message});
      else if (err instanceof ApiError && /name/i.test(message)) setRiderErrors({name:message});
      else setRiderErrors({form:message});
    }
  }

  const pending = statusChange?.confirming && riders.includes(statusChange.rider) ? statusChange : undefined;

  function cancelStatusChange() {
    if (!saving) setStatusChange(undefined);
  }

  async function confirmStatusChange() {
    if (!pending || saving) return;
    await changeRiderStatus(pending.rider.id, pending.next);
    setStatusChange(undefined);
  }

  const actions = (r: AdminRider) => {
    const draft = statusChange?.rider === r ? statusChange : undefined;
    return <div className="table-actions" style={{flexWrap:"wrap",gap:6}}>
      {isRiderDutyStatus(r.status) && <>
        <select className="btn btn-ghost btn-sm" aria-label={"Rider status for " + r.id}
          value={draft?.next ?? r.status} disabled={saving || !!pending}
          onChange={e => {
            const next = e.target.value;
            setStatusChange(isRiderDutyStatus(next) && next !== r.status ? { rider:r, next, confirming:false } : undefined);
          }}>
          {riderDutyStatuses.map(status => <option key={status}>{status}</option>)}
        </select>
        <button className="btn btn-ghost" disabled={!draft || saving || !!pending}
          onClick={() => draft && setStatusChange({ ...draft, confirming:true })}>Update status</button>
      </>}
      <button className="btn btn-primary" onClick={() => setView(r.id)}>View tasks</button>
    </div>;
  };
  const team = riders.every(r => r.employmentType);
  const knownDuty = onlineCount(adminRiders);
  const stats = [
    {label:"Delivery partners",value:riders.length,icon:Truck},
    {label:"Online or on task",value:knownDuty,icon:Zap},
    {label:"Available",value:riders.every(r => r.isAvailable != null) ? riders.filter(r => r.isAvailable).length : null,icon:CheckCircle2},
    {label:"On task",value:knownDuty == null ? null : riders.filter(r => r.status === "On task").length,icon:ClipboardCheck},
    {label:"Offline",value:knownDuty == null ? null : riders.length-knownDuty,icon:Clock3},
    {label:"Full-time",value:team ? riders.filter(r => r.employmentType === "Full-time").length : null,icon:Users},
    {label:"Part-time",value:team ? riders.filter(r => r.employmentType === "Part-time").length : null,icon:Users},
    {label:"Completed deliveries",value:tasksReady ? completed.length : null,icon:Truck},
    {label:"Pending tasks",value:tasksReady ? tasks.filter(t => t.status === "Pending").length : null,icon:ClipboardList},
    {label:"Tasks in progress",value:tasksReady ? tasks.filter(t => ["Accepted","In progress"].includes(t.status)).length : null,icon:ClipboardCheck},
    {label:"Avg. rating",value:riders.length && riders.every(r => r.rating != null) ? (riders.reduce((n,r) => n + r.rating!,0)/riders.length).toFixed(1) : null,icon:Star},
  ];
  const header = <PageHeader eyebrow="People" title="Delivery team" subtitle="Field workforce, availability and duty status." actions={<>
    <button className="btn btn-ghost btn-sm" disabled={saving || loading} onClick={reload}><RefreshCcw size={14}/> Refresh riders</button>
    <button className="btn btn-primary btn-sm" disabled={saving || loading || !!error} onClick={() => setInviteOpen(true)}><Plus size={14}/> Add rider</button>
  </>} />;
  if (loading || error) return <>{header}<div className="card card-body" aria-busy={loading}>
    {error ? <div role="alert"><p>{error}</p><button className="btn btn-primary btn-sm" onClick={reload}>Retry</button></div>
      : <><p role="status"><Loader2 size={14} className="spin"/> Loading riders...</p>
        {Array.from({length:6},(_,i) => <div key={i} style={{position:"relative",height:42,marginTop:10,overflow:"hidden",borderRadius:6}}><span className="img-skeleton"/></div>)}</>}
  </div>{allocation}</>;
  return <>
    {header}
    <Modal open={!!pending} onClose={cancelStatusChange} title="Update rider status?" size="sm" icon={Truck}
      footer={<>
        <button className="btn btn-ghost" disabled={saving} onClick={cancelStatusChange}>Cancel</button>
        <button className="btn btn-primary" disabled={saving} onClick={() => void confirmStatusChange()}>
          {saving ? <><Loader2 size={14} className="spin" /> Updating...</> : "Confirm update"}
        </button>
      </>}>
      {pending && <div aria-busy={saving} style={{overflowWrap:"anywhere"}}>
        <strong>{pending.rider.name} ({pending.rider.id})</strong>
        <p className="modal-message">Change duty status from <b>{pending.rider.status}</b> to <b>{pending.next}</b>?</p>
        <small className="muted">Availability and assigned tasks stay unchanged.</small>
      </div>}
    </Modal>
    <div className="stat-grid">{stats.map(s => <StatCard key={s.label} label={s.label} value={s.value ?? "-"} icon={s.icon} accent={s.label === "Available" ? "green" : s.icon === ClipboardCheck ? "blue" : "yellow"} />)}</div>
    <div className="toolbar"><div className="toolbar-left" style={{flexWrap:"wrap",maxWidth:"100%"}}>
      <SearchInput value={search} onChange={v => { setSearch(v); setPage(1); }} placeholder="Rider ID, name or mobile" />
      {Object.entries(filterFields).map(([key,get]) => {
        const options = [...new Set(riders.map(get).filter(Boolean))].sort();
        return options.length ? <select key={key} aria-label={key} className="btn btn-ghost btn-sm" value={filters[key] || ""}
          onChange={e => { setFilters({...filters,[key]:e.target.value}); setPage(1); }}>
          <option value="">{key}</option>{options.map(v => <option key={v}>{v}</option>)}
        </select> : null;
      })}
      <select aria-label="Sort riders" className="btn btn-ghost btn-sm" value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}>
        {["ID","Name","Newest","Oldest"].map(v => <option key={v}>{v}</option>)}
      </select>
      <Tabs active={layout} onChange={setLayout} tabs={[{id:"Cards",label:"Cards"},{id:"Table",label:"Table"}]} />
    </div></div>
    {!matches.length ? <EmptyState title={riders.length ? "No matching riders" : "No riders found"} message={riders.length ? "Change your search or filters." : "Refresh after a delivery partner registers."} /> :
      layout === "Table" ? <DataTable<AdminRider> key={JSON.stringify([filters,search,sort])} rows={matches} columns={[
        {key:"rider",label:"Rider",render:r => <button className="link-btn" onClick={() => setView(r.id)}>{r.name || "-"} / {r.id}</button>},
        {key:"contact",label:"Contact",render:r => <div>{r.phone || "-"}<br/>{r.email || "-"}</div>},
        {key:"zone",label:"Zone / vehicle",render:r => <div>{r.zone || "-"}<br/>{r.vehicle || "-"}</div>},
        {key:"employment",label:"Employment / daily charge",render:r => <div>{r.employmentType || "-"}<br/>{riderAmount(r.dailyCharge)}</div>},
        {key:"license",label:"Licence",render:r => r.maskedLicense || "-"},
        {key:"duty",label:"Duty / availability",render:r => <div><StatusBadge status={r.status || "-"}/><br/>{availability(r) || "-"}</div>},
        {key:"tasks",label:"Assigned / delivered",render:r => tasksReady ? tasks.filter(t => t.riderId===r.id).length + " / " + completed.filter(t => t.riderId===r.id).length : "-"},
        {key:"joined",label:"Joined",render:r => r.joined ? formatDate(r.joined) : "-"},
        {key:"actions",label:"Actions",render:actions},
      ]}/> : <>
      <div className="grid-2" style={{ marginBottom: 14 }}>{matches.slice((current-1)*8,current*8).map(r =>
        <div className="card" key={r.id} style={{minWidth:0,overflowWrap:"anywhere"}}><div className="card-body">
          <div className="rider-top"><span className="avatar green">{r.name.split(" ").map(n => n[0]).join("").slice(0,2)}</span>
            <div><h3>{r.name || "-"}</h3><p>{[r.id,r.zone,r.vehicle].filter(Boolean).join(" / ")}</p></div>
            <span className="rider-rating"><Star size={11}/> {r.rating ?? "-"}</span></div>
          <div className="grid-3" style={{marginBottom:8}}>
            <div><small className="muted tiny">Tasks done</small><b style={{display:"block"}}>{r.tasksDone ?? "-"}</b></div>
            <div><small className="muted tiny">Today</small><b style={{display:"block"}}>{r.deliveriesToday ?? "-"}</b></div>
            <div><small className="muted tiny">Earnings</small><b style={{display:"block"}}>{riderAmount(r.earningsToday)}</b></div>
          </div>
          <p className="muted tiny">{[r.employmentType,availability(r),r.dailyCharge != null ? riderAmount(r.dailyCharge)+" / day" : ""].filter(Boolean).join(" / ")}</p>
          <div className="between" style={{flexWrap:"wrap",gap:6}}><StatusBadge status={r.status || "-"}/>
            <button className="link-btn" onClick={() => setView(r.id)}>View details</button>{actions(r)}</div>
        </div></div>)}</div>
      {pages>1 && <div className="table-pagination"><span>Page {current} of {pages}</span><div>
        <button disabled={current===1} onClick={() => setPage(current-1)}>Previous</button>
        <button disabled={current===pages} onClick={() => setPage(current+1)}>Next</button>
      </div></div>}
    </>}
    {allocation}
      <Modal open={!!selected} onClose={() => setView(null)} title={selected?.name || "Rider details"} subtitle={view || ""} size="md" icon={Truck} footer={<button className="btn btn-primary" onClick={() => setView(null)}>Close</button>}>
        {selected && <div className="detail-list" style={{overflowWrap:"anywhere"}}>
          {Object.entries({"Mobile":selected.phone,"Email":selected.email,"Zone":selected.zone,"Vehicle":selected.vehicle,
            "Employment":selected.employmentType,"Daily charge":riderAmount(selected.dailyCharge),"Licence":selected.maskedLicense,
            "Duty":selected.status,"Availability":availability(selected),"Joined":selected.joined ? formatDate(selected.joined) : "",
            "Tasks done":selected.tasksDone,"Completed deliveries":tasksReady ? completed.filter(t => t.riderId===view).length : null,
            "Today's deliveries":selected.deliveriesToday,"Today's earnings":riderAmount(selected.earningsToday),"Rating":selected.rating})
            .map(([key,value]) => <div key={key}><span>{key}</span><b>{value === "" || value == null ? "-" : value}</b></div>)}
        </div>}
        <div className="row"><Link className="link-btn" to="/admin/attendance">View attendance</Link><Link className="link-btn" to="/admin/reports">Work reports</Link></div>
        <h3>Rider tasks</h3>
        {!tasksReady ? <p>Tasks unavailable.</p> : !assignments.length && <p>No assigned tasks.</p>}
        <div className="task-list">{assignments.map((t) => <div className="task-card" key={t.id}><div className="task-top"><span className="task-type-icon"><ClipboardCheck size={13} /></span><div><strong>{t.type} · {t.bikeName}</strong><small>{t.customer} · {t.address}</small></div><StatusBadge status={t.status} /></div><div className="task-meta"><span><Clock3 size={10} /> {t.time}</span><span><Wallet size={10} /> {riderAmount(t.amount)}</span></div></div>)}</div>
      </Modal>
      <Modal open={inviteOpen} onClose={closeInvite} title="Add delivery partner" subtitle="Create a rider record" size="md" icon={Truck}
        footer={<>
          <button type="button" className="btn btn-ghost" disabled={saving} onClick={closeInvite}>Cancel</button>
          <button type="submit" form="admin-add-rider" className="btn btn-primary" disabled={saving || loading || !!error}>
            {saving ? <><Loader2 size={14} className="spin"/> Adding rider...</> : <><Save size={14}/> Add rider</>}
          </button>
        </>}>
        <form id="admin-add-rider" onSubmit={submitRider} noValidate aria-busy={saving}>
          <fieldset disabled={saving} style={{border:0, padding:0, margin:0, minWidth:0}}>
            <div className="form-row">
              <Field label="Full name" required error={riderErrors.name}>
                <input name="name" required maxLength={100} autoComplete="off" aria-invalid={!!riderErrors.name}
                  value={riderForm.name} onChange={e => changeRider("name",e.target.value)} />
              </Field>
              <Field label="Mobile number" required error={riderErrors.phone}>
                <input name="phone" type="tel" required autoComplete="off" aria-invalid={!!riderErrors.phone}
                  value={riderForm.phone} onChange={e => changeRider("phone",e.target.value)} />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Assigned zone" required error={riderErrors.zone}>
                <select name="zone" required value={riderForm.zone} aria-invalid={!!riderErrors.zone} onChange={e => changeRider("zone",e.target.value)}>
                  <option value="">Select zone</option>{zones.map(z => <option key={z}>{z}</option>)}
                </select>
              </Field>
              <Field label="Vehicle type" error={riderErrors.vehicle} hint="Optional. Leave blank for the backend default.">
                <input name="vehicle" maxLength={100} aria-invalid={!!riderErrors.vehicle} value={riderForm.vehicle}
                  onChange={e => changeRider("vehicle",e.target.value)} />
              </Field>
            </div>
            {riderErrors.form && <p role="alert" className="form-error boxed" style={{overflowWrap:"anywhere"}}>{riderErrors.form}</p>}
          </fieldset>
        </form>
      </Modal>
    </>;
}

export function AdminBookings() {
  const linkedTasks = useLinkedTasks();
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
        { key:"tasks", label:"Linked tasks", render:b=>linkedTasks(b.id,false) },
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
        {view && <><div className="bs-bike"><span style={{ width: 90, height: 60, borderRadius: 7, overflow: "hidden" }}><img src={view.bikeImage} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /></span><div><strong>{view.bikeName}</strong><small>{view.customerName} · {view.plan}</small><span>{currency(view.amount)}</span></div></div><div className="detail-list"><div><span>Booking status</span><StatusBadge status={view.status} /></div><div><span>Payment</span><StatusBadge status={view.paymentStatus} /></div><div><span>Rental period</span><b>{formatDate(view.start)} – {formatDate(view.end)}</b></div><div><span>Handover</span><b>{view.fulfilment}</b></div><div><span>Hub</span><b>{db.hubs.find((h) => h.id === view.hubId)?.name}</b></div><div><span>Address</span><b style={{ maxWidth: 220 }}>{view.address}</b></div></div></>}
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
  const { db, assignMembership, adminCustomers } = useApp();
  if (adminCustomers.loading || adminCustomers.error) return <CustomerLoadState />;
  const activeMembers = db.customers.filter((c) => c.membership && c.membership !== "None");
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
        { key: "trips", label: "Rides", render: (c) => Number.isFinite(c.trips) ? c.trips : "-" },
        { key: "spend", label: "Spend", render: (c) => displaySpend(c.spend) },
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
  const linkedTasks = useLinkedTasks();
  const { db, chargeBike, adminTasks } = useApp();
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
        { key:"tasks", label:"Linked tasks", render:b=>linkedTasks(b.id,true) },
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
          <div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 7 }}>Battery operations</h3><div className="detail-list"><div><span>Swap requests</span><b>{adminTasks.loading || adminTasks.error || adminTasks.rows.some(t=>!t.type || !t.status) ? '-' : adminTasks.rows.filter((t) => t.type === "Swap").length}</b></div><div><span>Completed swaps</span><b>{adminTasks.loading || adminTasks.error || adminTasks.rows.some(t=>!t.type || !t.status) ? '-' : adminTasks.rows.filter((t) => t.type === "Swap" && t.status === "Completed").length}</b></div><div><span>Low-stock hubs</span><b className="red-text">{db.hubs.filter((h) => h.swapAvailable < 4).length}</b></div></div><SwapTaskAction/></div>
          <div className="info-strip"><ShieldCheck size={15} /><span>Battery readings, health and hub stock are simulated. No connected vehicle telemetry is used.</span></div>
        </aside>
      </div>
    </>
  );
}

export function AdminKyc() {
  const { session, adminCustomers, syncAdminKyc, logout, toast } = useApp();
  const [filter, setFilter] = useState("Pending");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [revision, setRevision] = useState(0);
  const [records, setRecords] = useState<Customer[]>();
  const [error, setError] = useState<string>();
  const [documentsId, setDocumentsId] = useState("");
  const verification = useKycConfirmation("", refresh);
  const busy = adminCustomers.saving || verification.submitting;

  function refresh() {
    setDocumentsId("");
    setRecords(undefined);
    setError(undefined);
    setRevision(n => n + 1);
  }

  useEffect(() => {
    if (session?.role !== "admin") return;
    const controller = new AbortController();
    const token = getAuthToken();
    const current = () => !controller.signal.aborted && token === getAuthToken();
    const start = window.setTimeout(async () => {
      try {
        const rows = await getAdminKyc(AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]));
        if (current()) setRecords(rows);
      } catch (err) {
        if (!current()) return;
        if (err instanceof ApiError && err.status === 401) {
          logout();
          toast("warning", "Session expired", "Sign in again to review KYC.");
          return;
        }
        setError(err instanceof TypeError ? "Could not connect. Check your network, CORS or ngrok tunnel."
          : err instanceof Error && err.name === "TimeoutError" ? "KYC request timed out."
          : err instanceof ApiError && err.status === 403 ? "Access denied. Administrator access is required."
          : err instanceof ApiError && err.message.includes("ERR_NGROK_") ? err.message
          : err instanceof ApiError && err.status === 429 ? "Too many requests. Please try again later."
          : "KYC records are unavailable. Please retry.");
      }
    }, 0);
    return () => { clearTimeout(start); controller.abort(); };
  }, [session, logout, toast, revision]);

  useEffect(() => {
    if (records && !adminCustomers.loading && !busy) syncAdminKyc(records);
  }, [records, adminCustomers.loading, busy, syncAdminKyc]);

  const header = <PageHeader eyebrow="People" title="KYC review" subtitle="Review customer documents and verify KYC status."
    actions={<button className="btn btn-ghost btn-sm" disabled={busy || (!records && !error)} onClick={refresh}><RefreshCcw size={14} /> Refresh KYC</button>} />;
  if (!records) return <>{header}<CustomerLoadState kyc={{ error, retry: refresh }} /></>;

  const statuses = [...new Set(["Pending", "Verified", "Rejected", ...records.map(c => c.kycStatus).filter(Boolean)])];
  const types = [...new Set(records.flatMap(c => c.documents.map(d => d.type).filter(Boolean)))].sort();
  const complete = records.every(c => c.kycStatus);
  const count = (status: string) => complete ? records.filter(c => c.kycStatus === status).length : undefined;
  const query = search.trim().toLowerCase();
  const rows = records.filter(c => (filter === "all" || c.kycStatus === filter)
    && (!type || c.documents.some(d => d.type === type))
    && [c.id, c.name, c.email, c.phone].some(value => value.toLowerCase().includes(query)));
  const preview = rows.filter(c => c.kycStatus === "Pending").slice(0, 2);
  const selected = records.find(c => c.id === documentsId);
  const documents = (c: Customer) => <div className="doc-grid">
    {c.documents.map((d, i) => <div className="doc-card" key={i}>
      <span className="doc-icon"><FileText size={13} /></span>
      <div><strong>{d.type || "Document"}</strong>{d.name && <small>{d.name}</small>}<StatusBadge status={d.status || "-"} /></div>
    </div>)}
    {!c.documents.length && <span className="muted tiny">No document details returned.</span>}
  </div>;
  const decisions = (c: Customer) => c.kycStatus === "Pending" && <>
    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => verification.ask(c, false)}><X size={12} /> Reject</button>
    <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => verification.ask(c, true)}>
      <Check size={12} /> Approve KYC
    </button>
  </>;
  return <>
    {header}
    {verification.dialog}
    <div className="stat-grid">
      <StatCard label="Customer KYC records" value={records.length} icon={Users} />
      <StatCard label="Pending verification" value={count("Pending") ?? "-"} icon={Clock3} />
      <StatCard label="Verified" value={count("Verified") ?? "-"} icon={ShieldCheck} accent="green" />
      <StatCard label="Rejected" value={count("Rejected") ?? "-"} icon={AlertTriangle} accent="red" />
    </div>
    <div className="toolbar"><div className="toolbar-left" style={{flexWrap:"wrap", maxWidth:"100%"}}>
      <SearchInput value={search} onChange={setSearch} placeholder="Customer ID, name, email or phone" />
      <select aria-label="Document type" className="btn btn-ghost btn-sm" value={type} onChange={e => setType(e.target.value)}>
        <option value="">All documents</option>{types.map(t => <option key={t}>{t}</option>)}
      </select>
      <Tabs active={filter} onChange={setFilter} tabs={[...statuses.map(status => ({id:status, label:status, count:count(status)})), {id:"all",label:"All",count:records.length}]} />
    </div></div>
    {!!preview.length && <div className="grid-2" style={{marginBottom:14}}>{preview.map(c =>
      <div className="review-card" key={c.id} style={{overflowWrap:"anywhere",minWidth:0}}>
        <div className="review-card-head"><div className="row"><span className="avatar">{c.name.split(" ").map(n => n[0]).join("").slice(0,2)}</span>
          <div><h3>{c.name || "-"}</h3><p>{c.id} / {c.area || "-"}</p></div></div><StatusBadge status={c.kycStatus} /></div>
        {documents(c)}
        <div className="review-card-foot row" style={{justifyContent:"space-between",flexWrap:"wrap"}}><span className="muted tiny">{c.phone} / {c.email}</span><div className="row">{decisions(c)}</div></div>
      </div>)}</div>}
    <DataTable<Customer> rows={rows} key={JSON.stringify([filter,type,search])}
      empty={<EmptyState title={!records.length ? "No KYC records" : search || type ? "No matching customers" : "No records for this status"}
        message={records.length ? "Change your search or select All." : "Refresh to check for new records."} icon={ShieldCheck} />}
      columns={[
        {key:"customer",label:"Customer",render:c => <div className="table-cell-main"><span className="avatar">{c.name.slice(0,1)}</span><div><strong>{c.name || "-"}</strong><small>{c.id}</small></div></div>},
        {key:"contact",label:"Contact",render:c => <div>{c.phone || "-"}<small style={{display:"block"}}>{c.email || "-"}</small></div>},
        {key:"area",label:"Area",render:c => c.area || "-"},
        {key:"docs",label:"Documents",render:c => c.documents.length ? c.documents.map((d,i) => <div key={i}>{d.type || "-"} <StatusBadge status={d.status || "-"} /></div>) : "-"},
        {key:"status",label:"KYC status",render:c => <StatusBadge status={c.kycStatus || "-"} />},
        {key:"action",label:"Actions",render:c => <div className="table-actions" style={{flexWrap:"wrap"}}>
          <Link className="btn btn-ghost" to="/admin/customers" state={{kycCustomerId:c.id}}>View customer</Link>
          {!!c.documents.length && <button className="btn btn-ghost" onClick={() => setDocumentsId(c.id)}>View documents</button>}
          {decisions(c)}
        </div>},
      ]} />
    <Modal open={!!selected} onClose={() => setDocumentsId("")} title="Document details" subtitle={selected?.id} icon={FileCheck2}>
      {selected && documents(selected)}
      <p className="muted tiny">Only document metadata is available. Original files cannot be viewed here.</p>
    </Modal>
  </>;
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
  const { db, adminRiders, adminCustomers } = useApp();
  const team = adminRiders.rows;
  if (!adminCustomers.related) return <p role="status">Work reports unavailable.</p>;
  return (
    <>
      <PageHeader eyebrow="People" title="Work reports" subtitle="Daily rider shift summaries, distance and earnings." />
      <TaskSummary/>
      <div className="stat-grid">
        {[{ label: "Reports", value: db.reports.length, icon: FileText }, { label: "Deliveries", value: db.reports.reduce((n, r) => n + r.deliveries, 0), icon: Truck, accent: "green" }, { label: "Distance", value: `${db.reports.reduce((n, r) => n + r.distance, 0)} km`, icon: Gauge, accent: "blue" }, { label: "Rider earnings", value: currency(db.reports.reduce((n, r) => n + r.earnings, 0)), icon: Wallet, accent: "yellow" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={(s.accent || "yellow") as any} />)}
      </div>
      <div className="grid-2" style={{ marginBottom: 14 }}><ChartCard title="Daily earnings" subtitle="Today's earnings by rider"><PerformanceChart label="Earnings" series={team.flatMap(r => r.earningsToday == null ? [] : [{day:r.name || r.id,value:r.earningsToday}])} /></ChartCard>
      <ChartCard title="Delivery volume" subtitle="Today's deliveries by rider"><PerformanceChart label="Deliveries" series={team.flatMap(r => r.deliveriesToday == null ? [] : [{day:r.name || r.id,value:r.deliveriesToday}])} /></ChartCard></div>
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

const localToday = () => new Date().toLocaleDateString("sv-SE");
const attendanceTimeToMinutes = (value: string) => {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  return h > 23 || min > 59 ? null : h * 60 + min;
};
const toBackendAttendanceTime = (value: string) => {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m) return "";
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return "";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, "0")}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
};
const calcAttendanceHours = (checkIn: string, checkOut: string, status: string) => {
  if (status === "Absent" || status === "On Leave") return 0;
  const start = attendanceTimeToMinutes(checkIn);
  if (start == null) return null;
  if (!checkOut) return 0;
  const end = attendanceTimeToMinutes(checkOut);
  if (end == null || end === start) return null;
  const minutes = end > start ? end - start : end + 1440 - start;
  return Math.round((minutes / 60) * 100) / 100;
};

const blankAttendanceForm = () => ({
  rider: "", date: localToday(), checkIn: "", checkOut: "", status: "Present" as string,
});

function validateAttendanceForm(
  form: ReturnType<typeof blankAttendanceForm>, riders: AdminRider[], today: string,
) {
  const errors: Record<string, string> = {};
  if (!form.rider) errors.rider = "Select a delivery person.";
  else if (!riders.some(r => r.name === form.rider)) errors.rider = "Select a delivery person from the list.";
  if (!form.date) errors.date = "Attendance date is required.";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || !Number.isFinite(Date.parse(form.date))
      || new Date(form.date).toISOString().slice(0, 10) !== form.date) errors.date = "Enter a valid attendance date.";
  else if (form.date > today) errors.date = "Attendance date cannot be in the future.";
  if (!form.checkIn) errors.checkIn = "Check-in time is required.";
  else if (attendanceTimeToMinutes(form.checkIn) == null) errors.checkIn = "Enter a valid check-in time.";
  if (form.checkOut && attendanceTimeToMinutes(form.checkOut) == null) errors.checkOut = "Enter a valid check-out time.";
  else if (form.checkIn && form.checkOut && attendanceTimeToMinutes(form.checkIn) === attendanceTimeToMinutes(form.checkOut)) {
    errors.checkOut = "Check-out time must differ from check-in time.";
  }
  if (!isAdminAttendanceStatus(form.status)) errors.status = "Select a valid attendance status.";
  const hours = calcAttendanceHours(form.checkIn, form.checkOut, form.status);
  if (hours == null && !errors.checkOut) errors.hours = "Enter valid check-in and check-out times.";
  else if (hours != null && (hours < 0 || hours > 24 || !Number.isFinite(hours))) errors.hours = "Working hours must be between 0 and 24.";
  return errors;
}

export function AdminAttendance() {
  const { adminRiders, adminAttendance, toast, logout } = useApp();
  const { rows, loading, error, scope, refresh } = adminAttendance;
  const [tab,setTab] = useState("all");
  const [query,setQuery] = useState("");
  const [date,setDate] = useState("");
  const [sort,setSort] = useState("Newest");
  const [page,setPage] = useState(1);
  const [addOpen,setAddOpen] = useState(false);
  const [form,setForm] = useState(blankAttendanceForm);
  const [formErrors,setFormErrors] = useState<Record<string,string>>({});
  const [submitting,setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const target = tab === "today" ? "today" : "all";
  useEffect(() => {
    if (scope !== target) void refresh(target);
  }, [scope,target,refresh]);
  useEffect(() => setPage(1), [query,date,sort,tab,rows]);

  const busy = loading || scope !== target;
  const today = new Date().toISOString().slice(0,10);
  const ridersWithName = adminRiders.rows.filter(r => r.name);
  const ridersReady = !adminRiders.loading && !adminRiders.error && ridersWithName.length > 0;
  const previewHours = calcAttendanceHours(form.checkIn, form.checkOut, form.status);
  const setField = (key: keyof ReturnType<typeof blankAttendanceForm>, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setFormErrors(prev => {
      const next = { ...prev };
      delete next[key];
      delete next.submit;
      if (key === "rider" || key === "date") delete next.date;
      if (key === "checkIn" || key === "checkOut" || key === "status") { delete next.hours; delete next.checkOut; delete next.checkIn; }
      return next;
    });
  };
  const closeAdd = () => {
    if (submittingRef.current) return;
    setAddOpen(false);
    setFormErrors({});
  };
  const openAdd = () => {
    const next = blankAttendanceForm();
    next.date = localToday();
    setForm(next);
    setFormErrors({});
    setAddOpen(true);
  };
  const submitAttendance = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submittingRef.current) return;
    const next = validateAttendanceForm(form, ridersWithName, localToday());
    setFormErrors(next);
    if (Object.keys(next).length) return;
    const hours = calcAttendanceHours(form.checkIn, form.checkOut, form.status);
    if (hours == null) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const latest = await getAdminAttendance("all");
      if (latest.some(a => a.rider === form.rider && a.date === form.date)) {
        setFormErrors(prev => ({ ...prev, date: "Attendance already exists for this delivery person on this date." }));
        return;
      }
      const payload: CreateAdminAttendanceRequest = {
        rider: form.rider,
        date: form.date,
        checkIn: toBackendAttendanceTime(form.checkIn),
        checkOut: form.checkOut ? toBackendAttendanceTime(form.checkOut) : "",
        status: form.status,
        hours,
      };
      const saved = await createAdminAttendance(payload);
      toast("success", "Attendance recorded", `${saved.rider} · ${saved.date || form.date} · ${saved.hours ?? hours} hrs`);
      setAddOpen(false);
      setForm(blankAttendanceForm());
      setFormErrors({});
      void adminApi.getOverview().catch(() => undefined);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        toast("warning", "Session expired", "Sign in as an administrator to add attendance.");
        logout();
        return;
      }
      const message = err instanceof ApiError && err.status === 409
        ? "Attendance already exists for this delivery person on this date."
        : err instanceof ApiError && err.status === 403 ? "Administrator access is required to add attendance."
        : err instanceof TypeError ? "Cannot reach attendance. Check your network, CORS or ngrok tunnel."
        : err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")
          ? "Attendance request timed out. Refresh attendance before trying again."
        : err instanceof Error ? err.message : "Attendance could not be saved.";
      setFormErrors(prev => ({ ...prev, submit: message }));
      toast("error", "Attendance not saved", message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };
  const team = new Map<string,AdminRider | null>();
  for (const r of adminRiders.rows) {
    if (r.name) team.set(r.name,team.has(r.name) ? null : r);
  }
  const statuses = [
    {id:"Present",label:"Present"}, {id:"Absent",label:"Absent"},
    {id:"Late",label:"Late"}, {id:"Leave",label:"On Leave"}
  ];
  const statusKey = (s:string) => s === "On Leave" ? "Leave" : s;
  const todayRows = rows.filter(a=>a.date===today);
  const countToday = (...values:string[]) => rows.some(a=>!a.date) ? "-"
    : todayRows.filter(a=>values.includes(statusKey(a.status))).length;
  const days = [...new Set(rows.map(a=>a.date).filter(Boolean))].sort().slice(-7);
  const term = query.trim().toLowerCase();
  const filtered = rows.filter(a=>{
    const r = team.get(a.rider);
    return (tab==="all" || tab==="today" || statusKey(a.status)===tab)
      && (!date || date===a.date)
      && [a.id,a.rider,r?.id,r?.zone,a.status].join(" ").toLowerCase().includes(term);
  }).sort((a,b)=>{
    if (sort==="Rider") return a.rider.localeCompare(b.rider);
    if (!a.date || !b.date) return Number(!!b.date)-Number(!!a.date);
    return (sort==="Newest"?-1:1)*a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  });
  const pages = Math.max(1,Math.ceil(filtered.length/8));
  const current = Math.min(page,pages);
  const hours = rows.length && rows.every(a=>a.hours!==null)
    ? rows.reduce((total,a)=>total+a.hours!,0).toLocaleString("en-IN",{maximumFractionDigits:2}) : "-";
  return <>
    <PageHeader eyebrow="People" title="Attendance" subtitle="Delivery team shift logs and hours. Today uses UTC."
      actions={<div className="row">
        <button className="btn btn-ghost" disabled={busy} onClick={()=>void refresh(target)}>
          <RefreshCcw size={14}/>{error?"Retry":"Refresh attendance"}
        </button>
        <button className="btn btn-primary" disabled={!ridersReady} title={adminRiders.loading ? "Loading delivery persons..." : adminRiders.error ? "Delivery persons unavailable" : !ridersReady ? "No delivery persons available" : undefined} onClick={openAdd}>
          <Plus size={14}/> Add attendance
        </button>
      </div>}/>
    {busy ? <div className="card card-body" aria-busy="true">
      <p role="status"><Loader2 size={14} className="spin"/> Loading attendance...</p>
      {[1,2,3,4,5].map(i=><div key={i} style={{position:"relative",height:44,overflow:"hidden",marginTop:8}}><span className="img-skeleton"/></div>)}
    </div> : error ? <div className="card card-body" role="alert">{error}</div> : <>
      <div className="stat-grid">
        <StatCard label="Total delivery persons" icon={Users} value={adminRiders.loading || adminRiders.error ? "-" : adminRiders.rows.length}/>
        <StatCard label="Present today (incl. late)" icon={CheckCircle2} accent="green" value={countToday("Present","Late")}/>
        <StatCard label="Absent today" icon={User} accent="red" value={countToday("Absent")}/>
        <StatCard label="Late today" icon={Clock3} value={countToday("Late")}/>
        <StatCard label="On leave today" icon={CalendarCheck} value={countToday("Leave")}/>
        <StatCard label="Checked in" icon={Check} value={rows.filter(a=>a.checkIn).length}/>
        <StatCard label="Checked out" icon={Check} value={rows.filter(a=>a.checkOut).length}/>
        <StatCard label="Total working hours" icon={Clock3} accent="blue" value={hours}/>
      </div>
      <div className="grid-side-main">
        <div className="card" style={{minWidth:0}}>
          <div className="card-head" style={{flexWrap:"wrap",gap:8}}>
            <div><h3>Rider attendance</h3><p>{filtered.length} matching shifts</p></div>
            <Tabs active={tab} onChange={v=>{setTab(v);setDate("");}} tabs={[
              {id:"all",label:"All"},{id:"today",label:"Today"},...statuses
            ]}/>
          </div>
          <div className="card-body">
            <div className="toolbar" style={{flexWrap:"wrap"}}>
              <SearchInput value={query} onChange={setQuery} placeholder="Search attendance, rider or zone"/>
              {tab!=="today" && <input type="date" aria-label="Attendance date" value={date} onChange={e=>setDate(e.target.value)}/>}
              <select aria-label="Attendance sort" value={sort} onChange={e=>setSort(e.target.value)}>
                <option>Newest</option><option>Oldest</option><option>Rider</option>
              </select>
            </div>
            {filtered.slice((current-1)*8,current*8).map((a,i)=>{
              const rider = team.get(a.rider);
              return <div className="attendance-row" key={a.id || i} style={{overflowWrap:"anywhere"}}>
                <span className="avatar">{a.rider.split(/\s+/).map(n=>n[0]).join("").slice(0,2)}</span>
                <div><strong>{a.rider}</strong>
                  <small>{[a.id,rider?.id,rider?.zone].filter(Boolean).join(" / ")}</small>
                  <small>{a.date || "-"} / In {a.checkIn || "-"} / Out {a.checkOut || "-"}</small>
                </div>
                <div style={{textAlign:"right",flex:"0 1 auto"}}><StatusBadge status={a.status}/><small>{a.hours ?? "-"} hrs</small></div>
              </div>;
            })}
            {!filtered.length && <EmptyState title={rows.length?"No matching attendance":"No attendance records"}
              message={rows.length?"Try another filter.":"No shifts were returned for this period."} icon={CalendarCheck}/>}
            {pages>1 && <div className="row">
              <button className="btn btn-ghost" disabled={current===1} onClick={()=>setPage(current-1)}>Previous</button>
              <span>Page {current} of {pages}</span>
              <button className="btn btn-ghost" disabled={current===pages} onClick={()=>setPage(current+1)}>Next</button>
            </div>}
          </div>
        </div>
        <div className="stack">
          <div className="card card-pad"><h3 style={{fontSize:13,marginBottom:8}}>Team attendance today</h3>
            {adminRiders.error || (adminRiders.loading ? "Loading riders..." : adminRiders.rows.map(r=>{
              const shifts = team.get(r.name)===r ? todayRows.filter(a=>a.rider===r.name) : [];
              return <div className="metric-row" key={r.id}><span>{r.name || r.id}</span>
                {shifts.length ? shifts.map((a,i)=><StatusBadge key={a.id || i} status={a.status}/>) : "-"}</div>;
            }))}
          </div>
          {!!days.length && <ChartCard title="Attendance trend" subtitle="Present and late shifts per date">
            <PerformanceChart label="Present or late" series={days.map(day=>({day,value:rows.filter(a=>a.date===day && ["Present","Late"].includes(a.status)).length}))}/>
          </ChartCard>}
          <div className="info-strip"><Clock3 size={15}/><span>IDs and zones use unique rider name matches. Counts reflect recorded shifts.</span></div>
        </div>
      </div>
    </>}
    <Modal open={addOpen} onClose={closeAdd} title="Add attendance" subtitle="Create a shift record for a delivery person" size="md" icon={CalendarCheck}
      footer={<><button type="button" className="btn btn-ghost" disabled={submitting} onClick={closeAdd}>Cancel</button>
        <button type="submit" form="add-attendance-form" className="btn btn-primary" disabled={submitting || !ridersReady}>
          {submitting ? <><Loader2 size={14} className="spin"/> Saving...</> : <><Save size={14}/> Save attendance</>}
        </button></>}>
      <form id="add-attendance-form" onSubmit={submitAttendance} noValidate>
        {formErrors.submit && <div className="form-error" role="alert" style={{ marginBottom: 10 }}>{formErrors.submit}</div>}
        <Field label="Delivery person" required error={formErrors.rider} htmlFor="attendance-rider">
          <select id="attendance-rider" value={form.rider} onChange={e=>setField("rider",e.target.value)} aria-invalid={Boolean(formErrors.rider)}>
            <option value="">Select delivery person</option>
            {ridersWithName.map(r=><option key={r.id} value={r.name}>{r.name}{r.zone?` · ${r.zone}`:""} ({r.id})</option>)}
          </select>
        </Field>
        <div className="form-row">
          <Field label="Attendance date" required error={formErrors.date} htmlFor="attendance-date">
            <input id="attendance-date" type="date" max={localToday()} value={form.date} onChange={e=>setField("date",e.target.value)} aria-invalid={Boolean(formErrors.date)}/>
          </Field>
          <Field label="Attendance status" required error={formErrors.status} htmlFor="attendance-status">
            <select id="attendance-status" value={form.status} onChange={e=>setField("status",e.target.value)} aria-invalid={Boolean(formErrors.status)}>
              {adminAttendanceStatuses.map(s=><option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        </div>
        <div className="form-row">
          <Field label="Check-in time" required error={formErrors.checkIn} htmlFor="attendance-checkin">
            <input id="attendance-checkin" type="time" value={form.checkIn} onChange={e=>setField("checkIn",e.target.value)} aria-invalid={Boolean(formErrors.checkIn)}/>
          </Field>
          <Field label="Check-out time" error={formErrors.checkOut} hint="Optional. Leave empty if the shift is still open." htmlFor="attendance-checkout">
            <input id="attendance-checkout" type="time" value={form.checkOut} onChange={e=>setField("checkOut",e.target.value)} aria-invalid={Boolean(formErrors.checkOut)}/>
          </Field>
        </div>
        <Field label="Total working hours" error={formErrors.hours} hint="Calculated from check-in and check-out. Overnight shifts add 24 hours. No break deduction. Sent as a number." htmlFor="attendance-hours">
          <input id="attendance-hours" type="text" readOnly value={previewHours == null ? "" : String(previewHours)} placeholder="-" aria-readonly="true"/>
        </Field>
        <div className="info-strip"><Info size={14}/><span>Rider is sent as the selected delivery person name. Duplicate records for the same person and date are blocked.</span></div>
      </form>
    </Modal>
  </>;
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
          <div className="card"><div className="card-head"><div><h3>Demo accounts</h3><p>Role-based prototype access</p></div><ShieldCheck size={15} style={{ color: "var(--green)" }} /></div><div className="card-body">{db.admins.map((a) => <div className="upcoming-item" key={a.id}><span className="avatar dark">{a.name.split(" ").map((n) => n[0]).join("")}</span><div><strong>{a.name}</strong><small>{a.email} · {a.role}</small></div><span className="mini-tag">Admin</span></div>)}<div className="detail-list" style={{ marginTop: 8 }}><div><span>Customer demo</span><b>98490 12345</b></div><div><span>Delivery demo</span><b>98490 22334</b></div><div><span>Admin demo</span><b>98765 43211</b></div><div><span>Demo OTP</span><b>123456</b></div></div></div></div>
          <div className="card"><div className="card-head"><div><h3>Security & data</h3><p>Prototype safeguards</p></div><ShieldCheck size={15} className="muted" /></div><div className="card-body"><div className="info-strip green"><ShieldCheck size={15} /><span>No Aadhaar, banking, card or real KYC data is stored. All operational records are local demo data.</span></div><div className="setting-row"><div><strong>Service worker</strong><small>Offline shell cached on production builds</small></div><span className="mini-tag">PWA</span></div></div></div>
          <div className="info-strip"><Info size={15} /><span>Production recommendations: connect real authentication, a payments gateway with server-side validation, device telemetry and a privacy-reviewed KYC provider.</span></div>
        </aside>
      </div>
      <ConfirmModal open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={resetDemo} title="Reset the entire demo?" message="All modifications will be discarded and the seeded Hyderabad demonstration dataset restored. This cannot be undone." confirmLabel="Reset everything" />
    </>
  );
}

export function AdminAnalytics() {
  const { db, toast, adminCustomers, adminRiders } = useApp();
  const online = onlineCount(adminRiders);
  const onlineRate = online != null && adminRiders.rows.length ? Math.round(100*online/adminRiders.rows.length) : null;
  const paid = db.payments.filter((p) => p.status === "Paid").reduce((n, p) => n + p.amount, 0);
  const coverage = adminCustomers.loading || adminCustomers.error || !db.customers.length || db.customers.some(c => !c.kycStatus)
    ? null : Math.round(db.customers.filter(c => c.kycStatus === "Verified").length / db.customers.length * 100);
  return (
    <>
      <PageHeader eyebrow="Command centre" title="Analytics & insights" subtitle="A consolidated view of fleet, revenue, customers, payments and service quality." actions={<><select style={{ minHeight: 36, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", fontSize: 11, padding: "0 8px" }}><option>Last 6 months</option><option>This year</option><option>This month</option></select><button className="btn btn-primary btn-sm" onClick={() => toast("success", "Analytics exported", "Demo analytics data prepared for export.")}><Download size={13} /> Export</button></>} />
      <TaskSummary/>
      <div className="stat-grid">
        {[{ label: "Gross revenue", value: currency(paid), delta: "+12.4%", icon: Wallet, accent: "yellow" }, { label: "Fleet utilisation", value: "78%", delta: "+6.2%", icon: Truck, accent: "green" }, { label: "Avg. rental value", value: currency(paid / Math.max(1, db.payments.length)), delta: "+4.8%", icon: CalendarCheck, accent: "blue" }, { label: "Customer NPS", value: "72", delta: "+5", icon: Star, accent: "dark" }].map((s) => <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} accent={s.accent as any} delta={s.delta} />)}
      </div>
      <div className="grid-main-side"><ChartCard title="Revenue and target" subtitle="Monthly recurring rental revenue"><RevenueChart /></ChartCard><ChartCard title="Utilisation" subtitle="Fleet share earning today"><div className="donut-center"><FleetDonut /><div className="donut-center-label"><b>78%</b><small>Utilised</small></div></div></ChartCard></div>
      <div className="grid-3" style={{ marginTop: 14 }}><ChartCard title="Weekly bookings" subtitle="Bookings vs fulfilled deliveries"><BookingsBar height={210} /></ChartCard><ChartCard title="Customer growth" subtitle="Registrations by month"><GrowthChart customers={adminCustomers.error || adminCustomers.loading ? undefined : db.customers} /></ChartCard><ChartCard title="Complaint categories" subtitle="Support ticket mix"><ComplaintsPie /></ChartCard></div>
      <div className="grid-3" style={{ marginTop: 14 }}><ChartCard title="Battery health" subtitle="Fleet charge distribution"><BatteryChart height={200} /></ChartCard><ChartCard title="Delivery performance" subtitle="Completed tasks by rider"><PerformanceChart label="Tasks done" series={adminRiders.rows.flatMap(r => r.tasksDone == null ? [] : [{day:r.name || r.id,value:r.tasksDone}])} /></ChartCard><ChartCard title="Maintenance costs" subtitle="Workshop spend trend"><MaintenanceChart /></ChartCard></div>
      <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Operational KPIs</h3><p>Auto-calculated from demonstration data</p></div><span className="chip"><Sparkles size={11} /> Updated now</span></div><div className="card-body"><div className="grid-3">
        {[{ label: "Available fleet", value: `${db.bikes.filter((b) => b.status === "Available").length} bikes`, bar: 72 }, { label: "Booking completion", value: `${Math.round((db.bookings.filter((b) => b.status === "Completed").length / db.bookings.length) * 100)}%`, bar: 68 }, { label: "KYC coverage", value: coverage == null ? "-" : coverage + "%", bar: coverage ?? 0 }, { label: "Complaint resolution", value: `${Math.round((db.complaints.filter((c) => c.status === "Resolved").length / db.complaints.length) * 100)}%`, bar: 63 }, { label: "Low-stock items", value: `${db.parts.filter((p) => p.stock < p.reorder).length} parts`, bar: 30 }, { label: "Rider online rate", value: onlineRate == null ? "-" : onlineRate + "%", bar: onlineRate ?? 0 }].map((k) => <div key={k.label}><div className="split-label"><span>{k.label}</span><b>{k.value}</b></div><div className="data-bar"><i style={{ width: `${k.bar}%` }} /></div></div>)}
      </div></div></div>
      <div className="grid-2" style={{ marginTop: 14 }}><ChartCard title="Payment mix" subtitle="Rental, membership and deposits"><BookingsBar data={weeklyBookings} height={220} /></ChartCard><ChartCard title="Hub stock health" subtitle="Swap availability across the network"><div className="card-body" style={{ padding: 0 }}>{db.hubs.map((h) => <div key={h.id} style={{ marginBottom: 8 }}><div className="split-label"><span>{h.name}</span><b>{h.swapAvailable}/{h.batteryStock}</b></div><ProgressBar value={(h.swapAvailable / Math.max(1, h.batteryStock)) * 100} tone={h.swapAvailable < 5 ? "red" : "green"} /></div>)}</div></ChartCard></div>
      <div style={{ marginTop: 14 }}><DemoNotice /></div>
    </>
  );
}
