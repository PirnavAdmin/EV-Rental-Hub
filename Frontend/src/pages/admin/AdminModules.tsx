import { AdminExportButton } from "./AdminReports";
import { imageUrl } from "../../utils/bikeImage";
import { analyticsCollections, analyticsCounts, analyticsPeriod, repairCosts } from "../../utils/dashboardDataMapper";
import { average, fleetMetrics, lowBattery, markerType, percent } from "../../utils/fleet";
import { paymentMetrics } from "../../utils/paymentMetrics";
import { bookingMetrics, bookingMoney } from "../../utils/bookingMetrics";
import { validFleetLocation, type AdminFleetMapRecord, type AdminAnalytics as AnalyticsData, type AdminRepair, type AdminInspection, type AdminBatteryOverview, type AdminTask, type AdminTaskStatus, adminTaskStatuses, isRiderDutyStatus, riderDutyStatuses, type RiderDutyStatus, type CreateAdminRiderRequest, type AdminRider, ApiError, adminApi, adminAttendanceStatuses, createAdminAttendance, getAdminAttendance, getAdminCustomerById, getAdminKyc, getAuthToken, isAdminAttendanceStatus, type CreateAdminAttendanceRequest, type CreateAdminCustomerRequest, type UpdateAdminCustomerRequest } from "../../services/adminApi";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  AlertTriangle, BatteryCharging, Bike as BikeIcon, CalendarCheck, Check, CheckCircle2, ChevronLeft, ChevronRight,
  ClipboardCheck, ClipboardList, Clock3, Download, FileCheck2, FileText, Gauge, Info, MapPin,
  Loader2, Minus, Package, PackageMinus, PackagePlus, Plus, RefreshCcw, Save, ShieldCheck, RefreshCw, Star,
  Truck, User, Users, Wallet, Wrench, X, Zap,
} from "lucide-react";
import { currency, formatDate, useApp } from "../../context/AppContext";
import { DataTable, EmptyState, Field, Modal, PageHeader, ProgressBar, SearchInput, StatCard, StatusBadge, Tabs } from "../../components/ui";
import MapView, { type MapMarker } from "../../components/MapView";
import { PaymentCategoryChart, BatteryChart, ChartCard, ComplaintsPie, FleetDonut, GrowthChart, MaintenanceChart, PerformanceChart, RevenueChart, MonthlyBookingChart } from "../../components/charts";
import type { Booking, Customer, Part, Payment } from "../../data/seed";
import { repairStages, type CreateInventoryRequest } from "../../services/adminApi";

export { AdminBikes } from "./AdminBikes";
import { ChargeBike } from "./ChargeBike";

function fleetMapError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.message.includes("ERR_NGROK_")) return error.message;
    const messages: Record<number, string> = {
      400: "Invalid fleet type or area.", 401: "Sign in again to view fleet locations.",
      403: "Access to fleet locations denied.", 404: "Fleet map endpoint unavailable.",
      500: "Fleet map service error. Please retry.",
    };
    return (messages[error.status] ?? "Fleet map unavailable.") + " (" + error.status + ")";
  }
  if (error instanceof TypeError) return "Cannot reach the fleet map. Check the network, CORS or API tunnel.";
  if (error instanceof Error && error.name === "TimeoutError") return "Fleet map request timed out.";
  return error instanceof Error ? error.message : "Fleet map unavailable.";
}

export function AdminFleetMap() {
  const { db, adminRiders, adminFleet, adminBootstrap, session, logout, toast } = useApp();
  const [type, setType] = useState("all");
  const [area, setArea] = useState("All");
  const [search, setSearch] = useState("");
  const [reset, setReset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [snapshot, setSnapshot] = useState<{ key: string; rows: AdminFleetMapRecord[]; time: number }>();
  const owner = session?.role === "admin" ? session.userId : undefined;
  const key = JSON.stringify([owner, type, area]);
  const current = snapshot?.key === key ? snapshot : undefined;
  const refresh = useRef<() => void>(() => {});
  const refreshBikes = adminFleet.refresh;

  useEffect(() => {
    if (!owner) return;
    const token = getAuthToken();
    const controller = new AbortController();
    const active = () => !controller.signal.aborted && token === getAuthToken();
    let pending = false;
    let dirty = false;
    const load = async (reloadBikes = false) => {
      if (!active() || pending) return;
      pending = true;
      setLoading(true);
      setError("");
      try {
        do {
          dirty = false;
          const rows = await adminApi.getAdminFleetMap(type, area, controller.signal);
          if (!active()) return;
          if (!dirty && reloadBikes && type !== "hubs") {
            await refreshBikes();
            reloadBikes = false;
          }
          if (active() && !dirty) setSnapshot({ key, rows, time: Date.now() });
        } while (dirty && active());
      } catch (e) {
        if (!active()) return;
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setSnapshot(undefined);
        if (e instanceof ApiError && e.status === 401) {
          logout();
          toast("warning", "Session expired", fleetMapError(e));
        } else setError(fleetMapError(e));
      } finally {
        pending = false;
        if (active()) setLoading(false);
      }
    };
    const invalidate = () => {
      if (pending) dirty = true;
      else void load();
    };
    refresh.current = () => void load(true);
    setError("");
    setLoading(true);
    const start = window.setTimeout(() => void load(), 0);
    window.addEventListener("admin-fleet-map-invalidated", invalidate);
    const fleet = typeof BroadcastChannel === "function" ? new BroadcastChannel("evhub-fleet") : null;
    const bookings = typeof BroadcastChannel === "function" ? new BroadcastChannel("evhub-bookings") : null;
    if (fleet) fleet.onmessage = e => { if (e.data === "refresh") invalidate(); };
    if (bookings) bookings.onmessage = e => { if (["returned", "cancelled"].includes(e.data)) invalidate(); };
    return () => {
      window.clearTimeout(start);
      controller.abort();
      window.removeEventListener("admin-fleet-map-invalidated", invalidate);
      fleet?.close();
      bookings?.close();
    };
  }, [owner, key, type, area, refreshBikes, logout, toast]);

  const bikes = adminFleet.rows;
  const hubs = db.hubs;
  const areas = [...new Set([...bikes, ...hubs].map(row => row.area).filter(a => a && a !== "All"))].sort();
  if (area !== "All" && !areas.includes(area)) areas.push(area);
  const markers = useMemo(() => {
    const result: MapMarker[] = [];
    const byId = new Map(bikes.map(b => [b.id, b]));
    const hubById = new Map(hubs.map(h => [h.id, h]));
    const availableByHub = new Map<string, number>();
    for (const b of bikes) {
      if (b.status === "Available" && b.hubId) availableByHub.set(b.hubId, (availableByHub.get(b.hubId) ?? 0) + 1);
    }
    const query = search.toLowerCase().trim();
    for (const row of current?.rows ?? []) {
      if (type === "hubs" && row.type !== "hub") continue;
      if (type === "bikes" && (row.type === "hub" || row.type === "maintenance")) continue;
      if (type === "attention" && row.type !== "maintenance") continue;
      if (row.type === "hub") {
        const h = hubById.get(row.id);
        if (area !== "All" && h?.area !== area) continue;
        if (query && ![row.title, row.id, h?.area, h?.address].some(s => s?.toLowerCase().includes(query))) continue;
        result.push({
          id: "hub:" + row.id, lat: row.lat, lng: row.lng, title: row.title || h?.name || row.id,
          type: "hub", subtitle: h?.area || row.subtitle, href: "#/admin/hubs", linkLabel: "View Hub Details",
          details: [
            "Hub ID: " + row.id, h?.address || "", h?.status || "", h?.hours || "",
            h ? "Swap-ready batteries: " + h.swapAvailable + " / " + h.batteryStock : "",
            h ? "Active charging slots: " + h.chargingPoints + " / " + h.totalPoints : "",
            !adminFleet.loading && !adminFleet.error ? "Available bikes: " + (availableByHub.get(row.id) ?? 0) : "",
            row.lat + ", " + row.lng,
          ].filter(Boolean),
        });
        continue;
      }

      // GetFleetMap offsets bike coordinates and labels reserved bikes as rented.
      // Use its selection, but only plot the unshifted bike record with the same ID.
      const b = byId.get(row.id);
      if (!b || (type === "bikes" && b.status === "Maintenance") || !validFleetLocation(b) || (area !== "All" && b.area !== area)) continue;
      if (query && ![b.id,b.name,b.regNo,b.brand,b.model,b.area,b.status].some(s => s.toLowerCase().includes(query))) continue;
      result.push({
        id: "bike:" + b.id, lat: b.lat, lng: b.lng, title: b.name || row.title || b.id, type: markerType(b),
        subtitle: [b.status, b.area, b.regNo].filter(Boolean).join(" \u00b7 "),
        href: "#/admin/bikes?q=" + encodeURIComponent(b.id), linkLabel: "View Bike Details",
        image: imageUrl(b.image, b.name),
        details: [
          "Bike ID: " + b.id, [b.brand,b.model].filter(Boolean).join(" "),
          Number.isFinite(b.battery) ? "Battery: " + percent(b.battery) : "",
          Number.isFinite(b.health) ? "Health: " + percent(b.health) : "",
          Number.isFinite(b.range) ? "Range: " + b.range + " km" : "",
          b.hubId ? "Hub: " + (hubById.get(b.hubId)?.name || b.hubId) : "",
          b.lat + ", " + b.lng,
        ].filter(Boolean),
      });
    }
    return result;
  }, [current, bikes, hubs, type, area, search, adminFleet.loading, adminFleet.error]);

  const ready = !adminFleet.loading && !adminFleet.error;
  const counts = fleetMetrics(bikes);
  const statuses = ready && bikes.every(b => b.status !== "Unknown");
  const hubsReady = adminBootstrap.initialized && !adminBootstrap.missing.includes("hubs") &&
    hubs.every(h => ["open","active","busy","closed","inactive","offline"].includes(h.status.toLowerCase()));
  const waiting = !current && loading;
  const locating = current && type !== "hubs" && adminFleet.loading && !bikes.length;
  return <>
    <PageHeader eyebrow="Fleet operations" title="Interactive fleet map"
      subtitle="Recorded bike and hub locations. The server provides no GPS update times."
      actions={<>
        <button className="btn btn-ghost btn-sm" onClick={() => setReset(n => n + 1)}><MapPin size={14}/> Reset view</button>
        <button className="btn btn-primary btn-sm" disabled={loading || adminFleet.loading} onClick={() => refresh.current()}>
          <RefreshCw size={14} className={loading ? "spin" : ""}/> {loading && current ? "Refreshing map..." : "Refresh Map"}
        </button>
      </>}/>
    <div className="toolbar fleet-map-filters">
      <div className="toolbar-left">
        <select aria-label="Fleet type" value={type} onChange={e => setType(e.target.value)}>
          <option value="all">All markers</option><option value="bikes">Bikes (excludes maintenance)</option>
          <option value="hubs">Battery hubs</option><option value="attention">Needs attention</option>
        </select>
        <select aria-label="Operating area" value={area} onChange={e => setArea(e.target.value)}>
          <option value="All">All areas</option>{areas.map(a => <option key={a}>{a}</option>)}
        </select>
        <SearchInput value={search} onChange={setSearch} placeholder="Bike, registration, status or hub"/>
      </div>
      {current && <span className="muted tiny">{markers.length} matching markers</span>}
    </div>
    {error && <div className="info-strip" role="alert"><AlertTriangle size={15}/>
      {current && "Previously loaded locations may be outdated. "}{error}
      <button className="btn btn-ghost btn-sm" disabled={loading} onClick={() => refresh.current()}>Retry</button>
    </div>}
    {adminFleet.error && type !== "hubs" && <div role="alert" className="info-strip"><AlertTriangle size={15}/>
      Bike locations may be unavailable or outdated. {adminFleet.error}</div>}
    {(waiting || locating) && <div className="skeleton-loader" role="status"><Loader2 size={16} className="spin"/> Loading recorded locations...</div>}
    {current && <>
      <div className="info-strip" role="status"><ShieldCheck size={14}/>
        Last successful map request {new Date(current.time).toLocaleString("en-IN")}.
        {loading && " Refreshing locations..."}
        {!locating && !markers.length && (search || type !== "all" || area !== "All" ? " No matching locations." : " No valid locations available.")}
      </div>
      <div className="card"><div className="card-body" style={{padding:10}}>
        <MapView markers={markers} fleetView className="admin-fleet-map" resetView={reset} height="clamp(340px, 60vh, 540px)" zoom={12}/>
      </div></div>
    </>}
    <h3>Fleet-wide totals</h3>
    <div className="stat-grid">
      {waiting ? Array.from({length: 9}, (_, i) => <div key={i} className="skeleton-card"/>) : [
        {label:"Total fleet",value:ready ? bikes.length : null,icon:BikeIcon},
        {label:"Available bikes",value:statuses ? counts.available : null,icon:CheckCircle2},
        {label:"Rented bikes",value:statuses ? counts.rented : null,icon:BikeIcon},
        {label:"Reserved bikes",value:statuses ? counts.reserved : null,icon:CalendarCheck},
        {label:"Maintenance bikes",value:statuses ? counts.maintenance : null,icon:Wrench},
        {label:"Low battery bikes",value:ready && bikes.every(b => Number.isFinite(b.battery)) ? counts.low : null,icon:BatteryCharging},
        {label:"Active hubs",value:hubsReady ? hubs.filter(h => ["open","busy","active"].includes(h.status.toLowerCase())).length : null,icon:MapPin},
        {label:"Active delivery persons",value:onlineCount(adminRiders),icon:Truck},
        {label:"Bikes with valid locations",value:ready ? bikes.filter(validFleetLocation).length : null,icon:MapPin},
      ].map(s => <StatCard key={s.label} label={s.label} value={s.value ?? "\u2014"} icon={s.icon}/>)}
    </div>
    <div className="insight-strip"><Info size={15}/>Map filters only affect markers. Generated rider locations are excluded. Map tiles require internet access.</div>
  </>;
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
  const { db, updateAdminCustomer, addCustomer, refreshAdminData, adminRequests, adminCustomers, adminBookings, adminPayments, session, logout, toast } = useApp();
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
    if (adminPayments.loading || adminPayments.error || adminBookings.loading || adminBookings.error || db.bookings.some(b => !b?.id || !b.customerId || !b.status)) return;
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
  }, [all, db.bookings, db.payments, adminPayments, adminBookings]);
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
            <details><summary>View bookings ({details.bookings.length})</summary>{details.bookings.map(b => <p key={b.id}>{b.id} / {b.bikeName} / {b.start} - {b.end} / {b.status} / {b.amount == null ? "-" : displaySpend(b.amount)} / {b.paymentStatus}</p>)}</details>
            <div className="detail-list"><div><span>Paid booking payments</span><b>{bookingPaymentAmount(details.payments, "Paid")}</b></div>
              <div><span>Pending booking payments</span><b>{bookingPaymentAmount(details.payments, "Pending")}</b></div></div>
            <details><summary>View booking payments ({details.payments.length})</summary>{details.payments.map(p => <p key={p.id}>{p.date} / {p.bookingId} / {p.method} / {displaySpend(p.amount)} / {p.status}</p>)}</details>
            {uniqueName ? <><details><summary>View complaints (name matches)</summary>{db.complaints.filter(c => c?.customer === view.name).map(c => <p key={c.id}>{c.subject} / {c.status}</p>)}</details>
            <details><summary>Service requests (name matches)</summary>{adminRequests.loading ? "Loading requests..." : adminRequests.error || db.requests.filter(r => r?.customer === view.name).map(r => <p key={r.id}>{r.type} / {r.status}</p>)}</details></> : <p>Cannot identify complaints or requests by name.</p>}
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
  const {adminTasks,db} = useApp();
  const bikes = new Map(db.bookings.map(b=>[b.id,b.bikeId]));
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
  const { adminTasks,adminRiders,db } = useApp();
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
  const bikes = new Map(db.bookings.map(b=>[b.id,b.bikeId]));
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

function SwapTaskAction({ onCreated }: { onCreated?: () => void }) {
  const { db, adminFleet, adminRiders, adminTasks } = useApp();
  const [open, setOpen] = useState(false);
  const [bikeId, setBikeId] = useState("");
  const [edits, setEdits] = useState<{ customer?: string; phone?: string; address?: string }>({});
  const [error, setError] = useState("");
  const bookings = bikeId ? db.bookings.filter(b => b.bikeId === bikeId && b.status === "Active") : [];
  const booking = bookings.length === 1 ? bookings[0] : undefined;
  const linked = bikeId && !bookings.length ? db.customers.filter(c => c.bikeId === bikeId) : [];
  const customer = booking ? db.customers.find(c => c.id === booking.customerId)
    : linked.length === 1 ? linked[0] : undefined;
  const saving = adminTasks.saving;
  const reset = () => {
    setOpen(false);
    setBikeId("");
    setEdits({});
    setError("");
  };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const phone = text("phone").replace(/[\s()-]/g, "").replace(/^\+91/, "");
    if (text("phone") && !/^[6-9]\d{9}$/.test(phone)) {
      setError("Enter a 10-digit Indian mobile number starting with 6 to 9, or leave it blank.");
      return;
    }
    setError("");
    const created = await adminTasks.createSwap({
      bikeId, customer: text("customer"), phone, address: text("address"),
      riderId: text("riderId"), notes: text("notes"),
    });
    if (created) {
      reset();
      onCreated?.();
    } else setError("Creation was not confirmed. Check the task list before submitting again.");
  }

  return <>
    <button className="btn btn-primary btn-sm" disabled={saving} onClick={() => setOpen(true)}>
      <Plus size={13} /> Create swap task
    </button>
    <Modal open={open} title="Create swap task" icon={BatteryCharging} onClose={() => { if (!saving) reset(); }}
      footer={<>
        <button className="btn btn-ghost" disabled={saving} onClick={reset}>Cancel</button>
        <button className="btn btn-primary" form="swap-task" type="submit"
          disabled={saving || !bikeId || adminFleet.loading || adminRiders.loading}>
          {saving ? <><Loader2 size={15} className="spin" /> Creating swap task...</> : "Assign swap"}
        </button>
      </>}>
      <form id="swap-task" onSubmit={submit} aria-busy={saving}>
        <fieldset disabled={saving} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <Field label="Bike" required>
            <select name="bikeId" required value={bikeId} onChange={e => {
              setBikeId(e.target.value);
              setEdits({});
              setError("");
            }}>
              <option value="">{adminFleet.loading ? "Loading bikes..." : adminFleet.rows.length ? "Select bike" : "No bikes available"}</option>
              {adminFleet.rows.map(b => <option key={b.id} value={b.id}>{b.id} {b.name}</option>)}
            </select>
          </Field>
          {adminFleet.error && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void adminFleet.refresh()}>Retry loading bikes</button>}
          <Field label="Delivery person">
            <select name="riderId" defaultValue="">
              <option value="">{adminRiders.loading ? "Loading riders..." : "Assign automatically"}</option>
              {adminRiders.rows.map(r => <option key={r.id} value={r.id}>{r.id} {r.name} {r.status}</option>)}
            </select>
          </Field>
          {adminRiders.error && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void adminRiders.refresh()}>Retry loading riders</button>}
          <div className="form-row">
            <Field label="Customer">
              <input name="customer" maxLength={100} value={edits.customer ?? (booking?.customerName || customer?.name || "")}
                onChange={e => setEdits({ ...edits, customer: e.target.value })} />
            </Field>
            <Field label="Phone">
              <input type="tel" name="phone" maxLength={20} value={edits.phone ?? (booking?.customerPhone || customer?.phone || "")}
                onChange={e => setEdits({ ...edits, phone: e.target.value })} />
            </Field>
          </div>
          <Field label="Address">
            <input name="address" maxLength={250} value={edits.address ?? booking?.address ?? ""}
              onChange={e => setEdits({ ...edits, address: e.target.value })} />
          </Field>
          <Field label="Notes"><textarea name="notes" rows={3} maxLength={300} /></Field>
        </fieldset>
        {error && <p role="alert" className="form-error boxed">{error}</p>}
      </form>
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
            "Rental bookings":db.bookings.filter(b=>b.driverId===selected.id).map(b=>b.id).join(", "),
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

export { AdminBookings } from "./AdminBookings";

export { AdminPayments } from "./AdminPayments";

export { AdminMemberships } from "./AdminMemberships";

export { AdminOffers } from "./AdminOffers";

export { AdminHubs } from "./AdminHubs";

function batteryError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return "The server rejected the battery overview request.";
      case 401: return "Your administrator session has expired. Sign in again.";
      case 403: return "You do not have permission to view battery records.";
      case 404: return "The battery overview endpoint was not found.";
    }
    if (err.status >= 500) return "The battery service is unavailable. Try again shortly.";
  }
  if (err instanceof TypeError) return "Cannot reach the battery service. Check your connection.";
  if (err instanceof Error && err.name === "TimeoutError") return "The battery request timed out.";
  return err instanceof Error ? err.message : "Could not load battery records.";
}

export function AdminBattery() {
  const linkedTasks = useLinkedTasks();
  const { session } = useApp();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("id");
  const [chargeId, setChargeId] = useState("");
  const [chargingId, setChargingId] = useState("");
  const chargeRequested = useRef(false);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<AdminBatteryOverview | null>(null);
  const [error, setError] = useState("");
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();
    setData(null);
    setError("");
    adminApi.getAdminBattery(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (token !== getAuthToken()) setError("Session changed. Refresh battery records.");
      else setData(result);
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(batteryError(err));
    });
    return () => controller.abort();
  }, [revision, session?.userId]);

  const loading = !data && !error;
  const header = (
    <PageHeader eyebrow="Fleet operations" title="Battery management"
      subtitle="Monitor reported charge, battery health and swap stock." actions={<>
        {data && <span className="chip"><BatteryCharging size={12} /> {data.swapReadyPacks} packs ready</span>}
        <button className="btn btn-ghost btn-sm" onClick={refresh} disabled={loading || !!chargeId}>
          <RefreshCcw size={14} className={loading ? "spin" : ""} /> Refresh
        </button>
      </>} />
  );
  if (error) return <>{header}
    <div className="card card-pad hub-error-panel" role="alert">
      <div className="row"><AlertTriangle size={18} /> {error}</div>
      <button className="btn btn-primary btn-sm" onClick={refresh}><RefreshCcw size={14} /> Retry</button>
    </div>
  </>;
  if (!data) return <>{header}
    <div aria-busy="true">
      <div className="skeleton-loader" role="status"><Loader2 size={18} className="spin" /> Loading battery records...</div>
      <div className="stat-grid">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton-card" />)}</div>
      <div className="grid-main-side"><div className="skeleton-card" /><div className="skeleton-card" /></div>
    </div>
  </>;

  const { bikes, hubs, swapTasksCount, completedSwapsCount } = data;
  const charging = bikes.find(b => b.id === chargeId);
  const query = search.trim().toLowerCase();
  const visible = bikes.filter(b => {
    if (filter === "low" && !(b.battery < lowBattery)) return false;
    if (filter === "health" && !(b.health < 80)) return false;
    return !query || [b.id, b.name, b.regNo, b.hubId, b.area, b.status].some(v => v.toLowerCase().includes(query));
  });
  if (sort === "battery" || sort === "health") {
    visible.sort((a, b) => {
      const first = a[sort], second = b[sort];
      return (Number.isFinite(first) ? first : Infinity) - (Number.isFinite(second) ? second : Infinity);
    });
  } else visible.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));

  return (
    <>
      {header}
      <div className="stat-grid">
        <StatCard label="Average fleet battery" value={percent(data.averageBattery)} icon={BatteryCharging} accent="green"
          hint={bikes.filter(b => b.battery === 100).length + " fully charged bikes"} />
        <StatCard label="Low battery bikes" value={data.lowBatteryCount} icon={AlertTriangle} accent="red" />
        <StatCard label="Battery health avg" value={percent(data.averageHealth)} icon={Gauge} />
        <StatCard label="Swap-ready packs" value={data.swapReadyPacks} icon={Zap} accent="blue"
          hint={hubs.length ? hubs.reduce((sum, h) => sum + h.batteryStock, 0) + " packs in hub stock" : undefined} />
      </div>
      <div className="grid-main-side">
        <div>
          <div className="toolbar">
            <Tabs active={filter} onChange={setFilter} tabs={[
              { id: "all", label: "All vehicles", count: bikes.length },
              { id: "low", label: "Low charge", count: data.lowBatteryCount },
              { id: "health", label: "Health flagged", count: bikes.filter(b => b.health < 80).length },
            ]} />
            <SearchInput value={search} onChange={setSearch} placeholder="Search bikes, hubs or status" />
            <select aria-label="Sort battery records" value={sort} onChange={e => setSort(e.target.value)}>
              <option value="id">Bike ID</option>
              <option value="battery">Lowest charge</option>
              <option value="health">Lowest health</option>
            </select>
          </div>
          <DataTable key={JSON.stringify([filter, query, sort])} rows={visible}
            empty={<EmptyState icon={BatteryCharging} title={bikes.length ? "No matching bikes" : "No battery records available"}
              message={bikes.length ? "Change your search or filter." : "Refresh to check for new readings."} />}
            columns={[
              { key: "tasks", label: "Linked tasks", render: b => linkedTasks(b.id, true) },
              { key: "bike", label: "Vehicle", render: b => <div><strong>{b.name}</strong>
                <small className="muted tiny" style={{ display: "block" }}>{[b.id, b.regNo].filter(Boolean).join(" \u00b7 ")}</small></div> },
              { key: "charge", label: "Charge", render: b => !Number.isFinite(b.battery) ? "\u2014" :
                <div style={{ width: 100 }}><ProgressBar value={b.battery} tone={b.battery < lowBattery ? "red" : "green"} />
                  <span className="muted tiny">{percent(b.battery)}{Number.isFinite(b.range) && " \u00b7 " + b.range + " km"}</span></div> },
              { key: "health", label: "Health", render: b => !Number.isFinite(b.health) ? "\u2014" :
                <div style={{ width: 68 }}><ProgressBar value={b.health} tone={b.health < 80 ? "red" : "green"} />{percent(b.health)}</div> },
              { key: "hub", label: "Hub", render: b => [b.hubId, b.area].filter(Boolean).join(" \u00b7 ") || "\u2014" },
              { key: "status", label: "Bike status", render: b => <StatusBadge status={b.status} /> },
              { key: "action", label: "", render: (b) => <button className="btn btn-ghost" disabled={!Number.isFinite(b.battery) || b.battery >= 100 || chargeId === b.id || chargingId === b.id} onClick={() => setChargeId(b.id)}><BatteryCharging size={14} /> {chargingId === b.id ? "Processing charge request..." : b.battery >= 100 ? "Charged" : "Charge Bike"}</button> },
            ]} />
          <div className="grid-2" style={{ marginTop: 14 }}>
            <ChartCard title="Battery distribution" subtitle="Reported charge levels">
              {bikes.some(b => Number.isFinite(b.battery)) ? <BatteryChart data={fleetMetrics(bikes).ranges} /> :
                <p className="muted">No charge readings available.</p>}
            </ChartCard>
            <ChartCard title="Swap requests" subtitle="Completed swaps across all requests">
              {swapTasksCount ? <ProgressBar value={100 * completedSwapsCount / swapTasksCount}
                label={completedSwapsCount + " of " + swapTasksCount + " completed"} /> :
                <p className="muted">No swap requests available.</p>}
            </ChartCard>
          </div>
        </div>
        <aside className="stack">
          <div className="card">
            <div className="card-head"><div><h3>Hub battery stock</h3><p>Swap-ready packs by hub</p></div></div>
            <div className="card-body">
              {!hubs.length && <p className="muted">No hub stock available.</p>}
              {hubs.map(h => <div key={h.id} style={{ marginBottom: 9 }}>
                <div className="split-label"><span>{h.area || h.name || h.id}</span><b>{h.swapAvailable} / {h.batteryStock}</b></div>
                {h.batteryStock > 0 && <ProgressBar value={100 * h.swapAvailable / h.batteryStock} tone={h.swapAvailable < 4 ? "red" : "green"} />}
              </div>)}
            </div>
          </div>
          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 7 }}>Battery operations</h3>
            <div className="detail-list">
              <div><span>Swap requests</span><b>{swapTasksCount}</b></div>
              <div><span>Completed swaps</span><b>{completedSwapsCount}</b></div>
              <div><span>Low-stock hubs</span><b className="red-text">{data.lowStockHubsCount}</b></div>
            </div>
            <SwapTaskAction onCreated={refresh} />
          </div>
          <div className="info-strip"><Info size={15} /><span>Charge and health are reported per bike. Stock counts cover packs held at hubs.</span></div>
        </aside>
      </div>
      {charging && <ChargeBike key={charging.id} bike={charging} onBusyChange={busy => {
        if (busy) chargeRequested.current = true;
        setChargingId(busy ? charging.id : "");
      }} close={() => {
        setChargeId("");
        setChargingId("");
        if (chargeRequested.current) refresh();
        chargeRequested.current = false;
      }} />}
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

function inspectionError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return "The server rejected the inspection request.";
      case 401: return "Your administrator session has expired. Sign in again.";
      case 403: return "You do not have permission to view inspections.";
      case 404: return "The inspection service was not found.";
    }
    if (err.status >= 500) return "The inspection service is unavailable. Try again shortly.";
  }
  if (err instanceof TypeError) return "Cannot reach the inspection service. Check your connection.";
  if (err instanceof Error && err.name === "TimeoutError") return "The inspection request timed out.";
  return err instanceof Error ? err.message : "Could not load inspections.";
}

function inspectionDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    ? formatDate(value) : value || "Not provided";
}

function createInspectionError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return err.message || "Check the inspection fields and try again.";
      case 401: return "Your administrator session expired. Sign in again.";
      case 403: return "You do not have permission to create inspections.";
      case 404: return "The selected bike was not found. Choose another bike.";
      case 409: return err.message || "This inspection conflicts with an existing record.";
    }
    if (err.status >= 500) return "The server could not confirm creation. Check inspections before retrying.";
    return err.message;
  }
  if (err instanceof Error && err.name === "TimeoutError") return "Request timed out. Check inspections before retrying.";
  return "Could not confirm creation. Check your connection and the inspection list before retrying.";
}

export function AdminInspections() {
  const { session, adminFleet, adminRiders, toast, syncAdminSection } = useApp();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const submitting = useRef(false);
  const [rows, setRows] = useState<AdminInspection[] | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const refresh = () => setRevision(value => value + 1);
  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();
    setRows(null);
    setError("");
    setSelectedId("");
    adminApi.getAdminInspections(controller.signal).then(records => {
      if (controller.signal.aborted) return;
      if (token !== getAuthToken()) setError("Session changed. Refresh inspections.");
      else {
        setRows(records);
        syncAdminSection("inspections", records);
      }
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(inspectionError(err));
    });
    return () => controller.abort();
  }, [session?.userId, revision, syncAdminSection]);

  const fleet = useMemo(() => new Map(adminFleet.rows.map(b => [b.id, b])), [adminFleet.rows]);
  const records = rows ?? [];
  const statuses = [...new Set(records.map(i => i.status).filter(Boolean))].sort();
  const inspectors = [...new Set([session?.name, ...adminRiders.rows.map(r => r.name)].filter(Boolean))];
  const closeCreate = () => {
    if (submitting.current) return;
    setOpen(false);
    setCreateError("");
  };
  const createInspection = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const bikeId = text("bikeId");
    const score = Number(text("score"));
    const result = text("status");
    if (!fleet.has(bikeId)) return setCreateError("Select a bike from the fleet.");
    if (!text("score") || !Number.isInteger(score) || score < 0 || score > 100) {
      return setCreateError("Enter a whole number from 0 to 100.");
    }
    if (!text("notes")) return setCreateError("Enter inspection notes.");
    if (result && !statuses.includes(result)) return setCreateError("Select a listed inspection status.");
    const token = getAuthToken();
    submitting.current = true;
    setCreating(true);
    setCreateError("");
    try {
      const id = await adminApi.addInspection({
        bikeId, score, notes: text("notes"), status: result, inspector: text("inspector"),
      });
      if (token !== getAuthToken()) {
        setCreateError("Session changed. Check the inspection list before submitting again.");
        return;
      }
      setOpen(false);
      toast("success", "Inspection created successfully.", id ? "Inspection ID " + id : undefined);
      refresh();
    } catch (err) {
      setCreateError(createInspectionError(err));
    } finally {
      submitting.current = false;
      setCreating(false);
    }
  };
  const activeStatus = statuses.includes(status) ? status : "";
  const count = (result: string) => records.filter(i => i.status.toLowerCase() === result).length;
  const query = search.trim().toLowerCase();
  const visible = records.filter(i =>
    (!activeStatus || i.status === activeStatus) && (!date || i.date.slice(0, 10) === date) &&
    (!query || [i.id, i.bikeId, i.bikeName, i.inspector, fleet.get(i.bikeId)?.regNo ?? ""]
      .some(value => value.toLowerCase().includes(query))));
  const selected = records.find(i => i.id === selectedId);
  const loading = !rows && !error;
  const maintenance = new Set(records.filter(i => fleet.get(i.bikeId)?.status === "Maintenance").map(i => i.bikeId));
  const fleetMatched = !adminFleet.loading && !adminFleet.error &&
    records.every(i => fleet.has(i.bikeId) && fleet.get(i.bikeId)?.status !== "Unknown");
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Inspection management" subtitle="Review field inspection scores and schedule pre-rental checks." actions={<>
        <button className="btn btn-ghost btn-sm" disabled={loading} onClick={refresh}>
          <RefreshCcw size={14} className={loading ? "spin" : ""} /> Refresh
        </button>
        <button className="btn btn-primary btn-sm" disabled={creating} onClick={() => setOpen(true)}><Plus size={14} /> New inspection</button>
      </>} />
      {loading && <div aria-busy="true">
        <div className="skeleton-loader" role="status"><Loader2 size={18} className="spin" /> Loading inspections...</div>
        <div className="stat-grid">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton-card" />)}</div>
        <div className="skeleton-card" />
      </div>}
      {error && <div className="card card-pad hub-error-panel" role="alert">
        <div className="row"><AlertTriangle size={18} /> {error}</div>
        <button className="btn btn-primary btn-sm" onClick={refresh}><RefreshCcw size={14} /> Retry</button>
      </div>}
      {rows && <>
        <div className="stat-grid stat-grid-5">
          <StatCard label="Total inspections" value={records.length} icon={ClipboardList} />
          <StatCard label="Passed" value={count("passed")} icon={CheckCircle2} accent="green" />
          <StatCard label="Needs attention" value={count("needs attention")} icon={AlertTriangle} />
          <StatCard label="Failed" value={count("failed")} icon={X} accent="red" />
          <StatCard label="Bikes in maintenance" value={fleetMatched ? maintenance.size : "—"} icon={Wrench}
            hint="Current fleet status of inspected bikes" accent="blue" />
          {count("pending") > 0 && <StatCard label="Pending" value={count("pending")} icon={Clock3} />}
          {count("completed") > 0 && <StatCard label="Completed" value={count("completed")} icon={ClipboardCheck} accent="green" />}
        </div>
        <div className="toolbar">
          <div className="toolbar-left">
            <SearchInput value={search} onChange={setSearch} placeholder="Inspection, bike, registration or inspector" />
            <select aria-label="Inspection status" value={activeStatus} onChange={e => setStatus(e.target.value)}>
              <option value="">All results</option>
              {statuses.map(value => <option key={value}>{value}</option>)}
            </select>
            <input type="date" className="input-control" style={{ width: "auto" }} aria-label="Inspection date" value={date} onChange={e => setDate(e.target.value)} />
            {(search || activeStatus || date) && <button className="btn btn-ghost btn-sm"
              onClick={() => { setSearch(""); setStatus(""); setDate(""); }}>Clear filters</button>}
          </div>
          <span className="muted tiny">{visible.length} of {records.length} inspections</span>
        </div>
        <DataTable<AdminInspection> key={JSON.stringify([query, activeStatus, date])} rows={visible}
          empty={<EmptyState icon={ClipboardCheck} title={records.length ? "No matching inspections" : "No inspections available"}
            message={records.length ? "Change your search or clear the filters." : "Refresh to check for new inspections."} />}
          columns={[
            { key: "id", label: "Inspection", render: i => <div><strong style={{ fontSize: 10.5 }}>{i.id}</strong>
              <small className="muted tiny" style={{ display: "block" }}>{inspectionDate(i.date)}</small></div> },
            { key: "bike", label: "Vehicle", render: i => <div><strong style={{ fontSize: 10.5 }}>{i.bikeName}</strong>
              <small className="muted tiny" style={{ display: "block" }}>{[i.bikeId, fleet.get(i.bikeId)?.regNo].filter(Boolean).join(" / ")}</small></div> },
            { key: "inspector", label: "Inspector", render: i => i.inspector || "Not provided" },
            { key: "score", label: "Score", render: (i) => <div className="row" style={{ gap: 6 }}><span className={`inspection-score ${i.score < 80 ? "warn" : ""}`} style={{ width: 30, height: 30, fontSize: 9 }}>{i.score}</span><span className="muted tiny">/100</span></div> },
            { key: "notes", label: "Notes", render: i => <span className="muted tiny" style={{ maxWidth: 270, display: "block", overflowWrap: "anywhere" }}>{i.notes}</span> },
            { key: "status", label: "Result", render: i => <StatusBadge status={i.status || "Unknown"} /> },
            { key: "details", label: "", render: i => <button className="btn btn-ghost btn-sm" onClick={() => setSelectedId(i.id)}>
              <ClipboardCheck size={14} /> View Details</button> },
          ]} />
      </>}
      {selected && <Modal open title="Inspection details" subtitle={selected.id} icon={ClipboardCheck}
        onClose={() => setSelectedId("")}>
        <div className="detail-list">
          <div><span>Bike ID</span><b>{selected.bikeId}</b></div>
          <div><span>Bike name</span><b>{selected.bikeName || "Not provided"}</b></div>
          <div><span>Registration</span><b>{fleet.get(selected.bikeId)?.regNo || "Not provided"}</b></div>
          <div><span>Inspector</span><b>{selected.inspector || "Not provided"}</b></div>
          <div><span>Inspection date</span><b>{inspectionDate(selected.date)}</b></div>
          <div><span>Score</span><b>{selected.score}/100</b></div>
          <div><span>Result</span><StatusBadge status={selected.status || "Unknown"} /></div>
        </div>
        <h4>Inspector notes</h4>
        <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{selected.notes || "No notes provided."}</p>
        <p className="muted tiny">Individual checklist results are unavailable for this inspection.</p>
      </Modal>}
      <Modal open={open} onClose={closeCreate} title="Create Inspection" size="md" icon={ClipboardCheck}
        footer={<>
          <button className="btn btn-ghost" disabled={creating} onClick={closeCreate}>Cancel</button>
          <button className="btn btn-primary" type="submit" form="create-inspection"
            disabled={creating || adminFleet.loading || !adminFleet.rows.length}>
            {creating ? <><Loader2 size={15} className="spin" /> Creating inspection...</> : "Create Inspection"}
          </button>
        </>}>
        <form id="create-inspection" onSubmit={createInspection} aria-busy={creating}>
          <fieldset disabled={creating} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <Field label="Select Bike" required>
              <select name="bikeId" required defaultValue="">
                <option value="" disabled>{adminFleet.loading ? "Loading bikes..." : adminFleet.rows.length ? "Select a bike" : "No bikes available"}</option>
                {adminFleet.rows.map(b => <option key={b.id} value={b.id}>
                  {[b.id, b.name, b.regNo, b.status !== "Unknown" && b.status].filter(Boolean).join(" / ")}
                </option>)}
              </select>
            </Field>
            {!adminFleet.loading && (adminFleet.error || !adminFleet.rows.length) &&
              <div className="row">
                <span className="form-error">{adminFleet.error || "No bikes available."}</span>
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => void adminFleet.refresh()}>Refresh bikes</button>
              </div>}
            <div className="form-row">
              <Field label="Inspection Score" required>
                <input name="score" type="number" required min={0} max={100} step={1} placeholder="0 to 100" />
              </Field>
              <Field label="Inspection Status">
                <select name="status" defaultValue="">
                  <option value="">Automatic from score</option>
                  {statuses.map(value => <option key={value}>{value}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Inspector Name">
              <input name="inspector" list="inspection-staff" maxLength={100} defaultValue={session?.name ?? ""}
                placeholder="Use signed-in administrator" />
              <datalist id="inspection-staff">
                {inspectors.map(name => <option key={name} value={name} />)}
              </datalist>
            </Field>
            <Field label="Inspection Notes" required>
              <textarea name="notes" rows={3} required maxLength={500} placeholder="Record findings and any repairs needed" />
            </Field>
          </fieldset>
          {createError && <p role="alert" className="form-error boxed">{createError}</p>}
        </form>
      </Modal>
    </>
  );
}

const repairPageSize = 16;
const repairMoney = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });

function repairError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return "The server rejected the repairs request.";
      case 401: return "Administrator session expired. Sign in again.";
      case 403: return "You do not have permission to view repairs.";
      case 404: return "The repairs endpoint was not found.";
    }
    if (err.status >= 500) return "The repair service is unavailable. Try again shortly.";
  }
  if (err instanceof TypeError) return "Cannot reach the repair service. Check your connection.";
  if (err instanceof Error && err.name === "TimeoutError") return "The repairs request timed out.";
  return err instanceof Error ? err.message : "Could not load repairs.";
}

function createRepairError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return err.message || "Check the repair details and try again.";
      case 401: return "Your administrator session expired. Sign in again.";
      case 403: return "You do not have permission to create repairs.";
      case 404: return "The selected bike was not found. Choose another bike.";
      case 409: return err.message || "This repair conflicts with an existing record.";
    }
    if (err.status >= 500) return "The server could not confirm creation. Check the repair list before retrying.";
    return err.message;
  }
  if (err instanceof Error && err.name === "TimeoutError") return "Request timed out. Check the repair list before retrying.";
  return "Could not confirm creation. Check your connection and the repair list before retrying.";
}

function repairStatusError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return err.message || "Select a valid repair status.";
      case 401: return "Your administrator session expired. Sign in again.";
      case 403: return "You do not have permission to update repair status.";
      case 404: return "Repair not found. Refresh the repair list.";
      case 409: return "The repair update conflicts with another change. Refresh repairs before retrying.";
    }
    if (err.status >= 500) return "The server could not confirm the update. Refresh repairs before retrying.";
  }
  if (err instanceof TypeError) return "Cannot reach the repair service. Check your connection and refresh repairs.";
  if (err instanceof Error && err.name === "TimeoutError") return "Update timed out. Refresh repairs before retrying.";
  return err instanceof Error ? err.message : "Could not update repair status.";
}

export function AdminRepairs() {
  const { session, adminFleet, adminRiders, adminTasks, toast, syncAdminSection } = useApp();
  const [editing, setEditing] = useState<AdminRepair | null>(null);
  const [draftStatus, setDraftStatus] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState("");
  const updateLock = useRef(false);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const submitting = useRef(false);
  const [records, setRecords] = useState<AdminRepair[] | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(1);

  // Keep the board in sync with fleet refreshes.
  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();
    setRecords(null);
    setError("");
    adminApi.getAdminRepairs(controller.signal).then(rows => {
      if (controller.signal.aborted) return;
      if (token !== getAuthToken()) setError("Session changed. Refresh repairs.");
      else {
        setRecords(rows);
        syncAdminSection("repairs", rows);
      }
    }).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(repairError(err));
    });
    return () => controller.abort();
  }, [session?.userId, revision, adminFleet.revision, syncAdminSection]);

  const refresh = () => setRevision(value => value + 1);
  const loading = !records && !error;
  const rows = records ?? [];
  const fleet = useMemo(() => new Map(adminFleet.rows.map(b => [b.id, b])), [adminFleet.rows]);
  const stages = [...new Set([...repairStages, ...rows.map(r => r.status)])];
  const priorities = [...new Set(rows.map(r => r.severity).filter(Boolean))].sort();
  const closeCreate = () => {
    if (submitting.current) return;
    setCreateError("");
    setOpen(false);
  };
  async function createRepair(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const bikeId = text("bikeId");
    const issue = text("issue");
    const priority = text("severity");
    const cost = Number(text("cost"));
    const assigned = text("assigned");
    if (!fleet.has(bikeId)) return setCreateError("Select a bike from the fleet.");
    if (issue.length < 4 || issue.length > 300) return setCreateError("Describe the issue in 4 to 300 characters.");
    if (!priority || priority.length > 20) return setCreateError("Enter a severity of up to 20 characters.");
    if (!text("cost") || !Number.isFinite(cost) || cost < 0 || cost > 99999999.99 || Number(cost.toFixed(2)) !== cost) {
      return setCreateError("Enter a cost from ₹0 to ₹99,999,999.99 with up to two decimal places.");
    }
    if (assigned && !adminRiders.rows.some(r => r.name.trim() === assigned)) {
      return setCreateError("Choose a listed delivery person or use the default workshop.");
    }
    const token = getAuthToken();
    submitting.current = true;
    setCreating(true);
    setCreateError("");
    try {
      const result = await adminApi.addRepair({
        bikeId, issue, cost, assigned,
        severity: priorities.find(p => p.toLowerCase() === priority.toLowerCase()) ?? priority,
      });
      if (token !== getAuthToken()) {
        setCreateError("Session changed. Check the repair list before submitting again.");
        return;
      }
      setOpen(false);
      toast("success", "Repair record created successfully.", [result.id, result.status].filter(Boolean).join(" / "));
      refresh();
      if (assigned) void adminTasks.refresh();
    } catch (err) {
      setCreateError(createRepairError(err));
    } finally {
      submitting.current = false;
      setCreating(false);
    }
  }
  const query = search.trim().toLowerCase();
  const matches = rows.filter(r =>
    (!status || r.status === status) && (!severity || r.severity === severity) &&
    (!date || r.date.slice(0, 10) === date) &&
    (!query || [r.id, r.bikeId, r.bikeName, r.assigned, r.issue, fleet.get(r.bikeId)?.regNo ?? ""]
      .some(value => value.toLowerCase().includes(query))));
  const pages = Math.max(1, Math.ceil(matches.length / repairPageSize));
  const current = Math.min(page, pages);
  const visible = matches.slice((current - 1) * repairPageSize, current * repairPageSize);
  const selected = editing ?? rows.find(r => r.id === selectedId);
  const bike = selected && fleet.get(selected.bikeId);
  const nextStatus = repairStages.find(value => value === draftStatus);
  const changed = !!editing && !!nextStatus && nextStatus !== editing.status;
  function editStatus(repair: AdminRepair) {
    setSelectedId("");
    setEditing(repair);
    setDraftStatus(repair.status);
    setConfirming(false);
    setUpdateError("");
  }
  function closeRepair() {
    if (updateLock.current) return;
    setEditing(null);
    setSelectedId("");
    setConfirming(false);
    setUpdateError("");
  }
  async function confirmStatus() {
    if (!editing || !confirming || !changed || !nextStatus || updateLock.current) return;
    const token = getAuthToken();
    updateLock.current = true;
    setUpdating(true);
    setUpdateError("");
    try {
      await adminApi.updateRepairStatus(editing.id, { status: nextStatus });
      if (token !== getAuthToken()) {
        setUpdateError("Session changed. Refresh repairs to check the current status.");
        return;
      }
      setEditing(null);
      toast("success", "Repair status updated successfully.");
      refresh();
      if (editing.assigned) void adminTasks.refresh();
    } catch (err) {
      setUpdateError(repairStatusError(err));
    } finally {
      updateLock.current = false;
      setUpdating(false);
      setConfirming(false);
    }
  }
  const count = (stage: string) => rows.filter(r => r.status === stage).length;
  const { totalPaise, spend } = repairCosts(rows);

  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Repair management"
        subtitle="Review repair details and update workshop progress from report to resolution." actions={<>
          <button className="btn btn-ghost btn-sm" disabled={loading} onClick={refresh}>
            <RefreshCcw size={14} className={loading ? "spin" : ""} /> Refresh
          </button>
          <button className="btn btn-primary btn-sm" disabled={creating} onClick={() => setOpen(true)}><Plus size={14} /> Log repair</button>
        </>} />
      {loading && <div aria-busy="true">
        <div className="skeleton-loader" role="status"><Loader2 size={18} className="spin" /> Loading repairs...</div>
        <div className="grid-3">{Array.from({ length: 6 }, (_, i) => <div className="skeleton-card" key={i} />)}</div>
      </div>}
      {error && <div className="card card-pad hub-error-panel" role="alert">
        <div className="row"><AlertTriangle size={18} /> {error}</div>
        <button className="btn btn-primary btn-sm" onClick={refresh}><RefreshCcw size={14} /> Retry</button>
      </div>}
      {records && <>
        <div className="grid-3" style={{ marginBottom: 14 }}>
          <StatCard label="Total repairs" value={rows.length} icon={Wrench} />
          <StatCard label="Pending" value={count("Reported")} icon={Clock3} hint="Reported" />
          <StatCard label="In progress" value={count("In repair") + count("Quality check")} icon={Gauge} accent="blue" hint="In repair or quality check" />
          <StatCard label="Completed" value={count("Resolved")} icon={CheckCircle2} accent="green" />
          <StatCard label="High priority" value={rows.filter(r => r.severity === "High").length} icon={AlertTriangle} accent="red" />
          <StatCard label="Total repair cost" value={repairMoney.format(totalPaise / 100)} icon={Wallet} hint="Recorded costs across all stages" />
        </div>
        <div className="toolbar">
          <div className="toolbar-left">
            <SearchInput value={search} onChange={value => { setSearch(value); setPage(1); }} placeholder="Repair, bike, registration or assignee" />
            <select aria-label="Repair status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              {[...new Set([...stages, status])].filter(Boolean).map(s => <option key={s}>{s}</option>)}
            </select>
            <select aria-label="Repair priority" value={severity} onChange={e => { setSeverity(e.target.value); setPage(1); }}>
              <option value="">All priorities</option>
              {[...new Set([...priorities, severity])].filter(Boolean).map(s => <option key={s}>{s}</option>)}
            </select>
            <input type="date" aria-label="Repair date" className="input-control" style={{ width: "auto" }} value={date}
              onChange={e => { setDate(e.target.value); setPage(1); }} />
            {(search || status || severity || date) && <button className="btn btn-ghost btn-sm" onClick={() => {
              setSearch(""); setStatus(""); setSeverity(""); setDate(""); setPage(1);
            }}>Clear filters</button>}
          </div>
          <span className="muted tiny">{matches.length} of {rows.length} repairs</span>
        </div>
        {!matches.length ? <EmptyState icon={Wrench} title={rows.length ? "No matching repairs" : "No repairs available"}
          message={rows.length ? "Change your search or clear the filters." : "Refresh to check for new repair records."} /> :
          <div className="kanban">{stages.map(stage => {
            const cards = visible.filter(r => r.status === stage);
            return <div className="kanban-col" key={stage}>
              <div className="kanban-col-head">{stage}<span>{cards.length}</span></div>
              {cards.map(r => <div className="kanban-card" key={r.id} style={{ overflowWrap: "anywhere" }}
                onClick={() => setSelectedId(r.id)}>
                <div className="between"><strong>{r.bikeName || r.bikeId}</strong><StatusBadge status={r.severity || "Unknown"} /></div>
                <p>{[r.bikeId, fleet.get(r.bikeId)?.regNo].filter(Boolean).join(" / ")}</p>
                <p>{r.issue}</p>
                <p>{[r.assigned, r.date].filter(Boolean).join(" / ")}</p>
                <div className="row"><span>{r.id}</span><span>{repairMoney.format(r.cost)}</span></div>
                <div className="row">
                  <button className="text-link" onClick={e => { e.stopPropagation(); setSelectedId(r.id); }}>View Details</button>
                  <button className="text-link" disabled={updating} onClick={e => { e.stopPropagation(); editStatus(r); }}>
                    <Wrench size={12} /> Update Status
                  </button>
                </div>
              </div>)}
            </div>;
          })}</div>}
        {pages > 1 && <div className="table-pagination">
          <span>Page {current} of {pages}</span>
          <div>
            <button className="icon-btn" aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={16} /></button>
            <button className="icon-btn" aria-label="Next page" disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={16} /></button>
          </div>
        </div>}
        {!!rows.length && <div className="grid-2" style={{ marginTop: 14 }}>
          <ChartCard title="Maintenance costs" subtitle="Recorded repair costs by month">
            {spend.length ? <MaintenanceChart data={spend} /> : <p className="muted">No dated repair costs available.</p>}
          </ChartCard>
          <ChartCard title="Repair workload" subtitle="Repairs by current status">
            <PerformanceChart label="Repairs" series={stages.map(day => ({ day, value: count(day) }))} />
          </ChartCard>
        </div>}
      </>}
      {selected && <Modal open title={confirming ? "Confirm status update" : editing ? "Update Repair Status" : "Repair details"}
        subtitle={selected.id} icon={Wrench} onClose={closeRepair}
        footer={editing ? <>
          <button className="btn btn-ghost" disabled={updating} onClick={confirming ? () => setConfirming(false) : closeRepair}>
            {confirming ? "Back" : "Cancel"}
          </button>
          {confirming ? (
            <button className="btn btn-primary" disabled={updating || !changed} onClick={confirmStatus}>
              {updating ? <><Loader2 size={15} className="spin" /> Updating repair status...</> : "Confirm Update"}
            </button>
          ) : (
            <button className="btn btn-primary" disabled={!changed || updating} onClick={() => setConfirming(true)}>
              <Save size={15} /> Update Status
            </button>
          )}
        </> : <button className="btn btn-primary" onClick={() => editStatus(selected)}><Wrench size={15} /> Update Status</button>}>
        <div className="detail-list" style={{ overflowWrap: "anywhere" }}>
          <div><span>Bike ID</span><b>{selected.bikeId}</b></div>
          <div><span>Bike name</span><b>{selected.bikeName || "Not provided"}</b></div>
          <div><span>Registration</span><b>{bike?.regNo || "Not provided"}</b></div>
          <div><span>Current bike hub</span><b>{bike?.hubId || "Not provided"}</b></div>
          <div><span>Assigned to</span><b>{selected.assigned || "Not provided"}</b></div>
          <div><span>Priority</span><StatusBadge status={selected.severity || "Unknown"} /></div>
          <div><span>Status</span><StatusBadge status={selected.status} /></div>
          <div><span>Repair date</span><b>{selected.date || "Not provided"}</b></div>
          <div><span>Recorded cost</span><b>{repairMoney.format(selected.cost)}</b></div>
        </div>
        <h4>Problem description</h4>
        <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{selected.issue || "Not provided"}</p>
        {editing && (confirming ? (
          <div className="info-strip" role="alert">
            <AlertTriangle size={16} />
            <span>Change repair {editing.id} from <strong>{editing.status}</strong> to <strong>{nextStatus}</strong>?</span>
          </div>
        ) : (
          <Field label="New repair status" required>
            <select value={nextStatus ?? ""} onChange={e => { setDraftStatus(e.target.value); setUpdateError(""); }}>
              {!nextStatus && <option value="" disabled>Select a status</option>}
              {repairStages.map(value => <option key={value}>{value}</option>)}
            </select>
          </Field>
        ))}
        {updateError && <p role="alert" className="form-error boxed">{updateError}</p>}
      </Modal>}
      <Modal open={open} onClose={closeCreate} title="Create Repair" icon={Wrench} size="md"
        footer={<>
          <button className="btn btn-ghost" disabled={creating} onClick={closeCreate}>Cancel</button>
          <button className="btn btn-primary" type="submit" form="create-repair"
            disabled={creating || adminFleet.loading || !adminFleet.rows.length}>
            {creating ? <><Loader2 size={15} className="spin" /> Creating repair record...</> : "Create Repair"}
          </button>
        </>}>
        <form id="create-repair" onSubmit={createRepair} aria-busy={creating}>
          <fieldset disabled={creating} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <Field label="Select Bike" required>
              <select name="bikeId" required defaultValue="">
                <option disabled value="">{adminFleet.loading ? "Loading bikes..." : "Select a bike"}</option>
                {adminFleet.rows.map(b => <option key={b.id} value={b.id}>
                  {[b.id, b.name, b.regNo, b.status !== "Unknown" && b.status].filter(Boolean).join(" / ")}
                </option>)}
              </select>
            </Field>
            {!adminFleet.loading && (adminFleet.error || !adminFleet.rows.length) &&
              <div className="row">
                <span className="form-error">{adminFleet.error || "No bikes available."}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void adminFleet.refresh()}>Refresh bikes</button>
              </div>}
            <Field label="Repair Issue Description" required>
              <textarea name="issue" rows={3} required minLength={4} maxLength={300} placeholder="Describe the fault and required repair" />
            </Field>
            <div className="form-row">
              <Field label="Repair Severity" required>
                <input name="severity" list="repair-severities" required maxLength={20} placeholder="Select or enter severity" />
                <datalist id="repair-severities">
                  {priorities.map(value => <option key={value} value={value} />)}
                </datalist>
              </Field>
              <Field label="Repair Cost (₹)" required>
                <input name="cost" type="number" inputMode="decimal" min={0} max={99999999.99} step="0.01" required />
              </Field>
            </div>
            <Field label="Assigned Technician or Delivery Person" hint="Leave the default selected to use the bike's hub workshop.">
              <select name="assigned" defaultValue="">
                <option value="">Default hub workshop</option>
                {adminRiders.rows.filter(r => r.name.trim()).map(r => (
                  <option key={r.id} value={r.name.trim()}>{r.name} / {r.id}</option>
                ))}
              </select>
            </Field>
            {adminRiders.loading && <span role="status" className="muted tiny">Loading personnel...</span>}
            {adminRiders.error && <button type="button" className="btn btn-ghost btn-sm"
              onClick={() => void adminRiders.refresh()}>Retry loading personnel</button>}
          </fieldset>
          {createError && <p role="alert" className="form-error boxed">{createError}</p>}
        </form>
      </Modal>
    </>
  );
}

function inventoryError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return "The inventory request was rejected. Check the selected filter.";
      case 401: return "Your administrator session expired. Sign in again.";
      case 403: return "You do not have permission to view inventory.";
      case 404: return "The inventory service was not found.";
    }
    if (err.status >= 500) return "The inventory service is unavailable. Try again shortly.";
  }
  if (err instanceof TypeError) return "Cannot reach the inventory service. Check your connection.";
  if (err instanceof Error && err.name === "TimeoutError") return "The inventory request timed out.";
  return err instanceof Error ? err.message : "Could not load inventory.";
}

const inventoryMoney = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
const stockValuePaise = (part: Part) => part.stock * Math.round(part.price * 100);
const belowReorder = (part: Part) => part.stock < part.reorder;
const stockStatus = (part: Part) => part.stock === 0 ? "Out of stock" : belowReorder(part) ? "Low stock" : "In stock";

function inventoryInput(data: FormData): CreateInventoryRequest {
  const text = (key: keyof CreateInventoryRequest) => String(data.get(key) ?? "").trim();
  const name = text("name");
  const category = text("category");
  const sku = text("sku").toUpperCase();
  const supplier = text("supplier");
  if (!name || name.length > 120) throw new Error("Enter an item name of up to 120 characters.");
  if (!category || category.length > 60) throw new Error("Enter a category of up to 60 characters.");
  if (!sku || sku.length > 40) throw new Error("Enter a SKU of up to 40 characters.");
  if (supplier.length > 120) throw new Error("Supplier names can have up to 120 characters.");
  const quantity = (key: "stock" | "reorder") => {
    const raw = text(key);
    const value = Number(raw);
    if (!raw || !Number.isInteger(value) || value < 0 || value > 2147483647) {
      throw new Error("Stock and reorder level must be whole numbers from 0 to 2,147,483,647.");
    }
    return value;
  };
  const price = Number(text("price"));
  if (!text("price") || !Number.isFinite(price) || price < 0 || price > 99999999.99 || Number(price.toFixed(2)) !== price) {
    throw new Error("Enter a unit price from ₹0 to ₹9,99,99,999.99 with up to two decimal places.");
  }
  return { name, category, sku, stock: quantity("stock"), reorder: quantity("reorder"), price, supplier };
}

function inventoryCreateError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return err.message || "Check the inventory details and try again.";
      case 401: return "Your administrator session expired. Sign in again.";
      case 403: return "You do not have permission to add inventory.";
      case 404: return "The inventory service was not found.";
      case 409: return "A spare part with this SKU already exists. Enter a different SKU.";
    }
    if (err.status >= 500) return "The server could not confirm creation. Check inventory before retrying.";
  }
  if (err instanceof TypeError) return "Cannot reach the inventory service. Check your connection and inventory before retrying.";
  if (err instanceof Error && err.name === "TimeoutError") return "Request timed out. Check inventory before retrying.";
  return err instanceof Error ? err.message : "Could not create the inventory item.";
}

type StockAdjustment = {
  part: Part;
  operation: "add" | "remove" | "restock";
  quantity: string;
  step: "edit" | "confirm" | "saving" | "verify";
  error: string;
};

function stockAdjustmentError(err: unknown) {
  if (err instanceof ApiError) {
    if (err.message.trim()) return err.message;
    switch (err.status) {
      case 400: return err.message || "Check the adjustment quantity.";
      case 401: return "Administrator session expired. Sign in again.";
      case 403: return "You do not have permission to adjust inventory.";
      case 404: return "The selected inventory item was not found.";
      case 409: return "The adjustment conflicts with the current inventory. Review stock before continuing.";
    }
    if (err.status >= 500) return "The server could not confirm the stock update.";
  }
  if (err instanceof TypeError) return "Cannot reach the service. Check the connection, CORS settings and ngrok tunnel. The stock update may have been applied.";
  if (err instanceof Error && err.name === "TimeoutError") return "The request timed out. The update may have been applied.";
  return err instanceof Error && err.message ? err.message : "The stock update could not be confirmed.";
}

function stockPreview(part: Part, remove: boolean, raw: string) {
  const quantity = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(quantity) || quantity <= 0) return null;
  const delta = remove ? -quantity : quantity;
  const expected = part.stock + delta;
  return expected < 0 || expected > 2147483647 ? null : { quantity, delta, expected };
}

export function AdminInventory() {
  const { session, toast, syncAdminSection } = useApp();
  const restockNeedsRefresh = useRef(false);
  const [adjustment, setAdjustment] = useState<StockAdjustment | null>(null);
  const stockLock = useRef(false);
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const submitting = useRef(false);
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [revision, setRevision] = useState(0);
  const [inventory, setInventory] = useState<{ all: Part[]; listed: Part[] } | null>(null);
  const [error, setError] = useState("");
  const refresh = () => setRevision(value => value + 1);
  const loading = !inventory && !error;

  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();
    setInventory(null);
    setError("");
    setSelectedId("");
    // Only the server selects the low-stock list. Totals always use a full snapshot.
    const allRequest = adminApi.getAdminInventory(false, controller.signal).then(all => {
      if (!controller.signal.aborted && token === getAuthToken() && session?.role === "admin") {
        syncAdminSection("parts", all);
      }
      return all;
    });
    const listRequest = lowOnly ? adminApi.getAdminInventory(true, controller.signal) : allRequest;
    Promise.all([allRequest, listRequest]).then(([all, listed]) => {
      if (controller.signal.aborted) return;
      if (token !== getAuthToken()) throw new Error("Session changed. Refresh inventory.");
      restockNeedsRefresh.current = false;
      setInventory({ all, listed });
    }).catch((err: unknown) => {
      if (controller.signal.aborted) return;
      const message = err instanceof ApiError && err.message ? err.message : inventoryError(err);
      setError(restockNeedsRefresh.current
        ? "Restock succeeded, but inventory refresh failed. Retry only the refresh. " + message
        : message);
    });
    return () => controller.abort();
  }, [session?.userId, session?.role, lowOnly, revision, syncAdminSection]);

  const all = inventory?.all ?? [];
  const listed = inventory?.listed ?? [];
  const low = all.filter(belowReorder);
  const lowIds = new Set(low.map(p => p.id));
  const inconsistent = lowOnly && (listed.length !== low.length ||
    listed.some(p => !lowIds.has(p.id) || !belowReorder(p)));
  const healthy = all.filter(part => stockStatus(part) === "In stock").length;
  const totalPaise = all.reduce((sum, part) => sum + stockValuePaise(part), 0);
  const categories = [...new Set(all.map(part => part.category).filter(Boolean))].sort();
  function closeInventoryForm() {
    if (submitting.current) return;
    setOpen(false);
    setCreateError("");
  }
  async function createInventory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const token = getAuthToken();
    submitting.current = true;
    setCreateError("");
    try {
      const request = inventoryInput(new FormData(event.currentTarget));
      setCreating(true);
      const id = await adminApi.addPart(request);
      if (token !== getAuthToken()) {
        setCreateError("Session changed. Refresh inventory before submitting again.");
        return;
      }
      setOpen(false);
      toast("success", "Inventory item created successfully.", id ? "Inventory ID " + id : undefined);
      refresh();
    } catch (err) {
      setCreateError(inventoryCreateError(err));
    } finally {
      submitting.current = false;
      setCreating(false);
    }
  }
  const query = search.trim().toLowerCase();
  const parts = listed.filter(part =>
    (!category || part.category === category) && (!status || stockStatus(part) === status) &&
    (!query || [part.id, part.name, part.sku, part.category].some(value => value.toLowerCase().includes(query))));
  const selected = adjustment?.part ?? listed.find(part => part.id === selectedId);
  const removing = adjustment?.operation === "remove";
  const restocking = adjustment?.operation === "restock";
  const savingStock = adjustment?.step === "saving";
  const verifying = adjustment?.step === "verify";
  const preview = adjustment && stockPreview(adjustment.part, removing, adjustment.quantity);
  const maxQuantity = adjustment ? (removing ? adjustment.part.stock : 2147483647 - adjustment.part.stock) : 0;
  const quantityError = adjustment && !preview && (restocking || adjustment.quantity)
    ? maxQuantity === 0 ? "No additional units can be stored."
      : removing && Number(adjustment.quantity) > maxQuantity ? "You cannot remove more units than are available."
      : "Enter a whole number from 1 to " + maxQuantity.toLocaleString("en-IN") + "."
    : undefined;
  function changeQuantity(quantity: string) {
    if (adjustment?.step === "edit") setAdjustment({ ...adjustment, quantity, error: "" });
  }
  const verified = verifying ? all.find(p => p.id === adjustment.part.id) : undefined;
  function startAdjustment(part: Part, operation: StockAdjustment["operation"]) {
    if (stockLock.current) return;
    setSelectedId("");
    setAdjustment({ part, operation, quantity: operation === "restock" ? "10" : "", step: "edit", error: "" });
  }
  function closePart() {
    if (stockLock.current) return;
    setSelectedId("");
    setAdjustment(null);
  }
  async function confirmStock() {
    if (!adjustment || adjustment.step !== "confirm" || !preview || stockLock.current) return;
    const token = getAuthToken();
    stockLock.current = true;
    setAdjustment({ ...adjustment, step: "saving" });
    try {
      if (adjustment.operation === "restock") {
        await adminApi.restockInventory(adjustment.part.id, preview.quantity);
      } else {
        await adminApi.adjustPartStock(adjustment.part.id, { delta: preview.delta });
      }
      if (token !== getAuthToken()) throw new Error("Session changed.");
      restockNeedsRefresh.current = restocking;
      setAdjustment(null);
      toast("success", restocking ? "Inventory restocked successfully." : "Inventory stock updated successfully.");
      refresh();
    } catch (err) {
      // Neither stock operation is idempotent. Verify the server count before another submission.
      const verify = !(err instanceof ApiError && [400, 401, 403].includes(err.status));
      setAdjustment({ ...adjustment, step: verify ? "verify" : "edit", error: stockAdjustmentError(err) });
      if (verify) {
        setInventory(null);
        refresh();
      }
    } finally {
      stockLock.current = false;
    }
  }
  const clearFilters = () => { setSearch(""); setCategory(""); setStatus(""); };
  const selectInventory = (onlyLow: boolean) => {
    setLowOnly(onlyLow);
    setStatus("");
    if (onlyLow === lowOnly) refresh();
  };
  return (
    <>
      <PageHeader eyebrow="Fleet operations" title="Spare parts inventory" subtitle="Stock levels and reorder thresholds." actions={<>
        <button className="btn btn-ghost btn-sm" disabled={loading} onClick={refresh}>
          <RefreshCcw size={14} className={loading ? "spin" : ""} /> Refresh
        </button>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Add part</button>
      </>} />
      <div className="toolbar">
        <Tabs active={lowOnly ? "low" : "all"} onChange={value => selectInventory(value === "low")}
          tabs={[{ id: "all", label: "All Inventory" }, { id: "low", label: "Low Stock Only" }]} />
      </div>
      {loading && <div aria-busy="true">
        <div className="skeleton-loader" role="status"><Loader2 size={18} className="spin" /> Loading inventory...</div>
        <div className="stat-grid stat-grid-5">{Array.from({ length: 5 }, (_, i) => <div className="skeleton-card" key={i} />)}</div>
        <div className="skeleton-card" />
      </div>}
      {error && <div className="card card-pad hub-error-panel" role="alert">
        <div className="row"><AlertTriangle size={18} /> {error}</div>
        <button className="btn btn-primary btn-sm" onClick={refresh}><RefreshCcw size={14} /> Retry</button>
      </div>}
      {inventory && <>
        <div className="stat-grid stat-grid-5">
          <StatCard label="Total SKUs" value={all.length} icon={Package} />
          <StatCard label="Units in stock" value={all.reduce((sum, p) => sum + p.stock, 0)} icon={ClipboardCheck} accent="green" />
          <StatCard label="Low stock" value={low.length} hint="Below reorder level" icon={AlertTriangle} />
          <StatCard label="Out of stock" value={all.filter(p => p.stock === 0).length} icon={X} accent="red" />
          <StatCard label="Inventory value" value={inventoryMoney.format(totalPaise / 100)} icon={Wallet} />
        </div>
        <div className="toolbar">
          <div className="toolbar-left">
            <SearchInput value={search} onChange={setSearch} placeholder="Name, inventory ID, SKU or category" />
            <select aria-label="Filter by category" value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {category && !categories.includes(category) && <option>{category}</option>}
              {categories.map(value => <option key={value}>{value}</option>)}
            </select>
            <select aria-label="Filter by stock status" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All stock statuses</option>
              {!lowOnly && <option>In stock</option>}
              <option>Low stock</option>
              <option>Out of stock</option>
            </select>
            {(search || status || category) && <button className="btn btn-ghost btn-sm" onClick={clearFilters}>Clear filters</button>}
          </div>
          <span className="muted tiny">{parts.length} of {listed.length} parts</span>
        </div>
        {inconsistent && <div className="info-strip" role="alert"><AlertTriangle size={15} />
          The low-stock response differs from the full inventory snapshot. Refresh to check for stock changes.
        </div>}
        <DataTable<Part> rows={parts} key={JSON.stringify([query, category, status])}
          empty={<EmptyState icon={Package}
            title={listed.length ? "No matching parts" : lowOnly ? "No low-stock items found" : "No inventory items available"}
            message={listed.length ? "Change your search or clear the filters." : "Refresh to check for inventory changes."} />}
          columns={[
            { key: "part", label: "Part", render: p => <div className="table-cell-main">
              <span className="task-type-icon" style={{ width: 27, height: 27 }}><Package size={13} /></span>
              <div><strong>{p.name || p.id}</strong><small>{[p.id, p.sku, p.category].filter(Boolean).join(" / ")}</small></div>
            </div> },
            { key: "stock", label: "Stock", render: p => <div className="stepper-sm">
              <button disabled={!p.stock || savingStock} onClick={() => startAdjustment(p, "remove")} aria-label={"Remove stock from " + p.name}><PackageMinus size={15} /></button>
              <span>{p.stock}</span>
              <button disabled={savingStock} onClick={() => startAdjustment(p, "add")} aria-label={"Add stock to " + p.name}><PackagePlus size={15} /></button>
            </div> },
            { key: "reorder", label: "Reorder at", render: p => p.reorder },
            { key: "status", label: "Status", render: p => <StatusBadge status={stockStatus(p)} /> },
            { key: "price", label: "Unit price", render: p => inventoryMoney.format(p.price) },
            { key: "value", label: "Stock value", render: p => inventoryMoney.format(stockValuePaise(p) / 100) },
            { key: "supplier", label: "Supplier", render: p => p.supplier || "Not provided" },
            { key: "details", label: "", render: p => <button className="btn btn-ghost btn-sm" onClick={() => setSelectedId(p.id)}>View Details</button> },
            { key: "action", label: "Stock adjustment", render: p => <div className="table-actions">
              <button className="btn btn-ghost" disabled={savingStock} onClick={() => startAdjustment(p, "add")}>Update Stock</button>
              <button className="btn btn-primary btn-sm" disabled={savingStock} onClick={() => startAdjustment(p, "restock")}>
                <PackagePlus size={14} /> Restock
              </button>
            </div> },
          ]} />
        <div className="grid-3" style={{ marginTop: 14 }}>
          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 7 }}>Inventory health</h3>
            <div className="inventory-summary">
              <span><Package size={12} /> SKUs <b>{all.length}</b></span>
              <span><AlertTriangle size={12} /> Low <b>{low.length}</b></span>
              <span><CheckCircle2 size={12} /> Healthy <b>{healthy}</b></span>
            </div>
            {!!all.length && <ProgressBar value={100 * healthy / all.length} />}
          </div>
          <div className="info-strip"><Info size={15} /><span>Totals cover all inventory. Low stock includes items with zero units when their reorder level is above zero.</span></div>
          <div className="card card-pad">
            <h3 style={{ fontSize: 13, marginBottom: 7 }}>Low-stock alerts</h3>
            {!low.length && <span className="muted tiny">No low-stock items found</span>}
            {low.slice(0, 4).map(p => <div className="metric-row" key={p.id}>
              <span><Package size={12} /> {p.name || p.id}</span><b className="red-text">{p.stock}</b>
            </div>)}
          </div>
        </div>
      </>}
      {selected && <Modal open title={!adjustment ? selected.name || "Part details" : verifying ? "Verify stock"
        : restocking ? (adjustment.step === "edit" ? "Restock Inventory" : "Confirm restock")
        : adjustment.step === "edit" ? "Stock adjustment" : "Confirm stock adjustment"}
        subtitle={selected.id} icon={adjustment ? removing ? PackageMinus : PackagePlus : Package} onClose={closePart}
        footer={adjustment ? <>
          <button className="btn btn-ghost" disabled={savingStock} onClick={adjustment.step === "confirm"
            ? () => setAdjustment({ ...adjustment, step: "edit" }) : closePart}>
            {adjustment.step === "confirm" ? "Back" : verifying ? "Close" : "Cancel"}
          </button>
          {verifying ? <>
            <button className="btn btn-ghost" disabled={loading} onClick={refresh}><RefreshCcw size={14} /> Refresh stock</button>
            {verified && <button className="btn btn-primary" onClick={() => setAdjustment({
              ...adjustment, part: verified, step: "edit", error: "",
            })}>Review adjustment</button>}
          </> : adjustment.step === "edit" ? (
            <button className="btn btn-primary" disabled={!preview} onClick={() => setAdjustment({ ...adjustment, step: "confirm", error: "" })}>
              {restocking ? "Review restock" : "Review changes"}
            </button>
          ) : (
            <button className="btn btn-primary" disabled={savingStock || !preview} onClick={confirmStock}>
              {savingStock ? <><Loader2 size={15} className="spin" />
                {restocking ? "Restocking inventory..." : "Updating inventory stock..."}</>
                : restocking ? "Confirm Restock" : "Confirm Update"}
            </button>
          )}
        </> : <>
          <button className="btn btn-ghost" onClick={() => startAdjustment(selected, "add")}>Update Stock</button>
          <button className="btn btn-primary" onClick={() => startAdjustment(selected, "restock")}><PackagePlus size={15} /> Restock</button>
        </>}>
        <div className="detail-list" style={{ overflowWrap: "anywhere" }}>
          {adjustment && <div><span>Item name</span><b>{selected.name || "Not provided"}</b></div>}
          <div><span>Part number (SKU)</span><b>{selected.sku || "Not provided"}</b></div>
          <div><span>Category</span><b>{selected.category || "Not provided"}</b></div>
          <div><span>{verifying ? "Stock before request" : "Available stock"}</span><b>{selected.stock}</b></div>
          <div><span>Reorder level</span><b>{selected.reorder}</b></div>
          <div><span>Stock status</span><StatusBadge status={stockStatus(selected)} /></div>
          <div><span>Unit price</span><b>{inventoryMoney.format(selected.price)}</b></div>
          <div><span>Total stock value</span><b>{inventoryMoney.format(stockValuePaise(selected) / 100)}</b></div>
          <div><span>Supplier</span><b>{selected.supplier || "Not provided"}</b></div>
        </div>
        {adjustment && <div className="stack" style={{ marginTop: 14 }} aria-busy={savingStock}>
          {adjustment.step === "edit" && <>
            {!restocking && <div className="row">
              <button className={removing ? "btn btn-ghost" : "btn btn-primary"} aria-pressed={!removing}
                onClick={() => setAdjustment({ ...adjustment, operation: "add", error: "" })}>
                <PackagePlus size={15} /> Add Stock
              </button>
              <button className={removing ? "btn btn-primary" : "btn btn-ghost"} aria-pressed={removing}
                disabled={!selected.stock} onClick={() => setAdjustment({ ...adjustment, operation: "remove", error: "" })}>
                <PackageMinus size={15} /> Remove Stock
              </button>
            </div>}
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {restocking && <button className="btn btn-ghost" aria-label="Decrease restock quantity"
                disabled={!maxQuantity || Number(adjustment.quantity) <= 1}
                onClick={() => changeQuantity(String(Math.min(maxQuantity, Math.ceil(Number(adjustment.quantity)) - 1)))}>
                <Minus size={16} />
              </button>}
              <div style={{ flex: 1, minWidth: 0 }}>
                <Field label={restocking ? "Restock Quantity" : "Quantity"} required error={quantityError}>
                  <input type="number" inputMode="numeric" min={1} step={1} required max={maxQuantity}
                    aria-invalid={!!quantityError} value={adjustment.quantity} onChange={e => changeQuantity(e.target.value)} />
                </Field>
              </div>
              {restocking && <button className="btn btn-ghost" aria-label="Increase restock quantity"
                disabled={!maxQuantity || Number(adjustment.quantity) >= maxQuantity}
                onClick={() => changeQuantity(String(Math.max(1, Math.floor(Number(adjustment.quantity)) + 1)))}>
                <Plus size={16} />
              </button>}
            </div>
          </>}
          {preview && <div className="info-strip" aria-live="polite">
            {removing ? <PackageMinus size={16} /> : <PackagePlus size={16} />}
            {restocking ? <span>
              Restock quantity <strong>{preview.quantity}</strong><br />
              Estimated stock after restocking <strong>{preview.expected}</strong><br />
              Estimated restock cost <strong>{inventoryMoney.format(preview.quantity * Math.round(selected.price * 100) / 100)}</strong>
              <br /><small>Estimates only. Restocking does not create a payment or purchase order.</small>
            </span> : <span>{removing ? "Remove" : "Add"} {preview.quantity} units. Expected stock <strong>{preview.expected}</strong></span>}
          </div>}
          {adjustment.error && <p role="alert" className="form-error boxed">{adjustment.error}</p>}
          {verifying && <div role="status">
            {loading ? "Refreshing inventory..." : error || (verified
              ? <>Latest stock <strong>{verified.stock}</strong>. Check whether the change was applied before making another adjustment.</>
              : "This item was not found in the refreshed inventory.")}
          </div>}
        </div>}
      </Modal>}
      <Modal open={open} onClose={closeInventoryForm} title="Add Inventory" size="md" icon={Package}
        footer={<>
          <button className="btn btn-ghost" disabled={creating} onClick={closeInventoryForm}>Cancel</button>
          <button className="btn btn-primary" type="submit" form="create-inventory" disabled={creating}>
            {creating ? <><Loader2 size={15} className="spin" /> Creating inventory item...</> : <><Save size={14} /> Add Inventory</>}
          </button>
        </>}>
        <form id="create-inventory" onSubmit={createInventory} aria-busy={creating}>
          <fieldset disabled={creating} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            <div className="form-row">
              <Field label="Item Name" required>
                <input name="name" required maxLength={120} autoFocus />
              </Field>
              <Field label="SKU (Stock Keeping Unit)" required>
                <input name="sku" required maxLength={40} style={{ textTransform: "uppercase" }} />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Category" required>
                <input name="category" list="inventory-categories" placeholder="Select or enter category" required maxLength={60} />
                <datalist id="inventory-categories">
                  {categories.map(value => <option key={value} value={value} />)}
                </datalist>
              </Field>
              <Field label="Supplier Name">
                <input name="supplier" maxLength={120} placeholder="Use default supplier" />
              </Field>
            </div>
            <div className="form-row">
              <Field label="Stock Quantity" required>
                <input name="stock" type="number" inputMode="numeric" min={0} step={1} max={2147483647} required />
              </Field>
              <Field label="Reorder Level" required>
                <input name="reorder" type="number" inputMode="numeric" min={0} step={1} max={2147483647} required />
              </Field>
            </div>
            <Field label="Unit Price (₹)" required>
              <input name="price" type="number" inputMode="decimal" min={0} max={99999999.99} step="0.01" required />
            </Field>
          </fieldset>
          {createError && <p className="form-error boxed" role="alert">{createError}</p>}
        </form>
      </Modal>
    </>
  );
}

export { AdminComplaints } from "./AdminComplaints";

export { AdminRequests } from "./AdminRequests";

export { AdminReports } from "./AdminReports";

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
  const { rows, loading, error, refresh } = adminAttendance;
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
  useEffect(() => setPage(1), [query,date,sort,tab,rows]);

  const busy = loading;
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
    {id:"Late",label:"Late"}, {id:"Half Day",label:"Half Day"}, {id:"Leave",label:"On Leave"}
  ];
  const statusKey = (s:string) => s === "On Leave" ? "Leave" : s;
  const todayRows = rows.filter(a=>a.date===today);
  const countToday = (...values:string[]) => rows.some(a=>!a.date) ? "-"
    : todayRows.filter(a=>values.includes(statusKey(a.status))).length;
  const days = [...new Set(rows.map(a=>a.date).filter(Boolean))].sort().slice(-7);
  const term = query.trim().toLowerCase();
  const filtered = rows.filter(a=>{
    const r = team.get(a.rider);
    return (tab==="all" || (tab==="today" && a.date===today) || statusKey(a.status)===tab)
      && (!date || date===a.date)
      && [a.id,a.rider,r?.id,r?.zone,a.status].join(" ").toLowerCase().includes(term);
  }).sort((a,b)=>{
    if (sort==="Rider") return a.rider.localeCompare(b.rider);
    if (!a.date || !b.date) return Number(!!b.date)-Number(!!a.date);
    return (sort==="Newest"?-1:1)*a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
  });
  const pages = Math.max(1,Math.ceil(filtered.length/8));
  const current = Math.min(page,pages);
  const hours = rows.every(a=>a.hours!==null)
    ? rows.reduce((total,a)=>total+a.hours!,0).toLocaleString("en-IN",{maximumFractionDigits:2}) : "-";
  return <>
    <PageHeader eyebrow="People" title="Attendance" subtitle="Delivery team shift logs and hours. Today uses UTC."
      actions={<div className="row">
        <button className="btn btn-ghost" disabled={busy} onClick={()=>void refresh()}>
          <RefreshCcw size={14}/>{error?"Retry":"Refresh attendance"}
        </button>
        <button className="btn btn-primary" disabled={!ridersReady} title={adminRiders.loading ? "Loading delivery persons..." : adminRiders.error ? "Delivery persons unavailable" : !ridersReady ? "No delivery persons available" : undefined} onClick={openAdd}>
          <Plus size={14}/> Add attendance
        </button>
      </div>}/>
    {adminRiders.error && <div className="info-strip" role="alert">
      <span>{adminRiders.error}</span>
      <button className="btn btn-ghost" onClick={()=>void adminRiders.refresh()}>Retry riders</button>
    </div>}
    {busy ? <div className="card card-body" aria-busy="true">
      <p role="status"><Loader2 size={14} className="spin"/> Loading attendance...</p>
      {[1,2,3,4,5].map(i=><div key={i} style={{position:"relative",height:44,overflow:"hidden",marginTop:8}}><span className="img-skeleton"/></div>)}
    </div> : error ? <div className="card card-body" role="alert">{error}</div> : <>
      <div className="stat-grid">
        <StatCard label="Total delivery persons" icon={Users} value={adminRiders.loading || adminRiders.error ? "-" : adminRiders.rows.length}/>
        <StatCard label="Present today (incl. late)" icon={CheckCircle2} accent="green" value={countToday("Present","Late")}/>
        <StatCard label="Absent today" icon={User} accent="red" value={countToday("Absent")}/>
        <StatCard label="Late check-in today" icon={Clock3} value={countToday("Late")}/>
        <StatCard label="On leave today" icon={CalendarCheck} value={countToday("Leave")}/>
        <StatCard label="Total working hours" icon={Clock3} accent="blue" value={hours}/>
      </div>
      <div className="stack">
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
            {!!filtered.length && <div className="table-scroll" tabIndex={0} role="region" aria-label="Attendance records">
              <table className="data-table">
                <thead><tr>
                  {["Attendance ID","Rider name","Rider ID","Date","Check-in","Check-out","Working hours","Status"].map(label=>
                    <th key={label} scope="col">{label}</th>)}
                </tr></thead>
                <tbody>{filtered.slice((current-1)*8,current*8).map((a,i)=>
                  <tr key={a.id || i}>
                    <td>{a.id || "-"}</td><td>{a.rider}</td><td>{team.get(a.rider)?.id || "-"}</td>
                    <td>{a.date || "-"}</td><td>{a.checkIn || "-"}</td><td>{a.checkOut || "-"}</td>
                    <td>{a.hours ?? "-"}</td><td><StatusBadge status={statusKey(a.status)==="Leave" ? "On Leave" : a.status}/></td>
                  </tr>)}</tbody>
              </table>
            </div>}
            {!filtered.length && <EmptyState title={rows.length?"No matching attendance":"No attendance records"}
              message={rows.length?"Try another filter.":"No shifts were returned for this period."} icon={CalendarCheck}/>}
            {pages>1 && <div className="row">
              <button className="btn btn-ghost" disabled={current===1} onClick={()=>setPage(current-1)}>Previous</button>
              <span>Page {current} of {pages}</span>
              <button className="btn btn-ghost" disabled={current===pages} onClick={()=>setPage(current+1)}>Next</button>
            </div>}
          </div>
        </div>
        <div className="grid-main-side">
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

export { AdminNotifications } from "./AdminNotifications";

export { AdminSettings } from "./AdminSettings";

const analyticsRanges = [{ value: "6m", label: "Last 6 months" }];

function analyticsError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.message.includes("ERR_NGROK_")) return error.message;
    const messages: Record<number, string> = {
      400: "Invalid analytics date range.", 401: "Sign in again to view analytics.",
      403: "Administrator access required.", 404: "Analytics endpoint unavailable.",
      500: "Analytics service error. Please retry.",
    };
    return (messages[error.status] ?? "Unable to load analytics.") + " (" + error.status + ")";
  }
  if (error instanceof TypeError) return "Cannot reach analytics. Check the network, CORS or API tunnel.";
  if (error instanceof Error && error.name === "TimeoutError") return "Analytics request timed out.";
  return error instanceof Error ? error.message : "Analytics unavailable.";
}

export function AdminAnalytics() {
  const { db, session, logout, toast, adminBootstrap, adminBookings, adminCustomers, adminPayments, adminRiders, adminFleet, adminTasks, adminAttendance } = useApp();
  const [range, setRange] = useState("6m");
  const [snapshot, setSnapshot] = useState<{ data: AnalyticsData; time: number; owner: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const owner = session?.role === "admin" ? session.userId : undefined;
  const current = snapshot?.data.range === range && snapshot.owner === owner ? snapshot : undefined;
  const data = current?.data;
  const refresh = useRef<() => void>(() => {});
  useEffect(() => {
    if (!owner) return;
    const token = getAuthToken();
    let mounted = true;
    let pending = false;
    const active = () => mounted && token === getAuthToken();
    const load = async () => {
      if (pending || !active()) return;
      pending = true;
      setLoading(true);
      setError("");
      try {
        const response = await adminApi.getAdminAnalytics(range);
        if (active()) setSnapshot({ data: response, time: Date.now(), owner });
      } catch (e) {
        if (!active()) return;
        if (e instanceof ApiError && e.status === 401) {
          logout();
          toast("warning", "Session expired", analyticsError(e));
        } else setError(analyticsError(e));
      } finally {
        pending = false;
        if (active()) setLoading(false);
      }
    };
    refresh.current = load;
    window.addEventListener("admin-analytics-invalidated", load);
    void load();
    return () => {
      mounted = false;
      window.removeEventListener("admin-analytics-invalidated", load);
    };
  }, [owner, range, logout, toast]);

  function exportAnalytics() {
    if (!current) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(current.data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "analytics-" + range + ".json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const header = <PageHeader eyebrow="Command centre" title="Analytics & insights"
    subtitle="Current operations, all-time totals and trends from dated records."
    actions={<>
      <select aria-label="Analytics range" value={range} onChange={e => setRange(e.target.value)}
        style={{ minHeight: 36, borderRadius: 8, border: "1px solid var(--border)", background: "var(--surface)", color: "inherit", fontSize: 11, padding: "0 8px" }}>
        {analyticsRanges.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <button className="btn btn-ghost btn-sm" disabled={loading} onClick={() => refresh.current()}>
        <RefreshCw size={14} className={loading ? "spin" : ""}/> {loading ? "Refreshing analytics..." : "Refresh Analytics"}
      </button>
      <AdminExportButton/>
      <button className="btn btn-primary btn-sm" disabled={!data} onClick={exportAnalytics}><Download size={13}/> Analytics JSON</button>
    </>} />;
  const warning = error && <div className="info-strip" role="alert">
    <AlertTriangle size={16}/> {data && "Showing the last successful analytics. Values may be outdated. "}{error}
    <button className="btn btn-ghost btn-sm" onClick={() => refresh.current()}>Retry</button>
  </div>;
  if (!data) return <>{header}{warning}{loading && <div aria-busy="true">
    <div role="status" className="skeleton-loader"><Loader2 size={16} className="spin"/> Loading analytics and charts...</div>
    <div className="stat-grid">{Array.from({length: 8}, (_, i) => <div className="skeleton-card" key={i}/>)}</div>
    <div className="grid-main-side"><div className="skeleton-card"/><div className="skeleton-card"/></div>
  </div>}</>;

  const period = analyticsPeriod(new Date(current.time));
  const ready = adminBootstrap.initialized;
  const bookings = ready && !adminBookings.error && !adminBookings.loading ? db.bookings : null;
  const customers = ready && !adminCustomers.error && !adminCustomers.loading ? db.customers : null;
  const payments = ready && !adminPayments.error && !adminPayments.loading ? db.payments : null;
  const repairs = ready && !adminBootstrap.missing.includes("repairs") ? db.repairs : null;
  const riders = ready && !adminRiders.error && !adminRiders.loading ? adminRiders.rows : null;
  const bikes = ready && !adminFleet.error && !adminFleet.loading ? db.bikes : null;
  const datedBookings = bookings?.filter(b => period.includes(b.createdAt)) ?? [];
  const registrations = customers?.filter(c => period.includes(c.joined));
  const datedPayments = payments?.filter(p => period.includes(p.date)) ?? [];
  const paid = paymentMetrics(datedPayments);
  const collections = analyticsCollections(datedPayments);
  const trend = bookingMetrics(datedBookings).trend;
  const costs = repairCosts(repairs?.filter(r => period.includes(r.date)) ?? []);
  const breakdown = data.fleetBreakdown ?? [];
  const fleetCount = (name: string) => breakdown.find(item => item.name === name)?.value;
  const rented = fleetCount("Rented"), reserved = fleetCount("Reserved");
  const completeFleet = data.fleetCount != null && breakdown.reduce((n, item) => n + item.value, 0) === data.fleetCount;
  const usage = completeFleet && data.fleetCount && rented != null && reserved != null
    ? percent(Math.round((rented + reserved) * 100 / data.fleetCount)) : "\u2014";
  const fleetColors: Record<string, string> = { Available: "#16a34a", Rented: "#2563eb", Reserved: "#f59e0b", Maintenance: "#dc2626" };
  const distribution = breakdown.filter(item => item.value > 0).map(item => ({ ...item, color: fleetColors[item.name] ?? "#64748b" }));
  const status = analyticsCounts(datedBookings.map(b => b.status));
  const bookingCount = (name: string) => bookings?.every(b => b.status) ? bookings.filter(b => b.status === name).length : null;
  const gaps = Object.values(data).some(v => v == null) || !bookings || !payments || !customers || !repairs ||
    bookings.some(b => !period.valid(b.createdAt)) || customers.some(c => !period.valid(c.joined)) ||
    payments.some(p => p.status === "Paid" && !period.valid(p.date)) || repairs.some(r => !period.valid(r.date));
  const empty = <p className="muted">No records available.</p>;
  const missing = "\u2014";
  const performance = (labels: string[]) => analyticsCounts(labels).slice(0, 8).map(({name, value}) => ({day: name, value}));
  const tasks = ready && !adminTasks.loading && !adminTasks.error ? adminTasks.rows : null;
  const deliveries = tasks?.every(t => t.type && t.status) ? tasks.filter(t => t.type === "Delivery") : null;
  const attendance = ready && !adminAttendance.loading && !adminAttendance.error
    ? adminAttendance.rows.filter(row => period.includes(row.date)) : [];
  const stock = ready && !adminBootstrap.missing.includes("parts")
    ? db.parts.reduce((sum, part) => sum + stockValuePaise(part), 0) / 100 : null;
  const hubNames = new Map(db.hubs.map(h => [h.id, h.name]));
  const byHub = (id: string) => hubNames.get(id) || id;
  const paidType = (type: string) => bookingMoney(paid.categories.find(p => p.day === type)?.value);
  const comparison = paid.monthly.flatMap(p => {
    const repairs = costs.spend.find(r => r.month === p.month);
    return repairs ? [{ ...p, cost: repairs.cost }] : [];
  });
  const kpis = [
    { label: "Booking completion", value: data.bookingCompletionRate },
    { label: "KYC coverage", value: data.kycCoverageRate },
    { label: "Complaint resolution", value: data.complaintResolutionRate },
    { label: "Rider online rate", value: data.riderOnlineRate },
  ];
  return <>
    {header}{warning}
    <div role="status" className="info-strip"><Info size={15}/>
      Last successful analytics refresh {new Date(current.time).toLocaleString("en-IN")}.
      The server returns all-time totals and current rates. Dated charts cover {period.start} to {period.end}.
    </div>
    {adminBootstrap.loading ? <div role="status"><Loader2 className="spin" size={14}/> Loading supporting records...</div>
      : gaps && <div className="info-strip" role="status">Some data is unavailable. Trends include only records with valid dates.</div>}
    <div className="stat-grid">
      <StatCard label="Total revenue" value={bookingMoney(data.grossRevenue)} hint="Gross paid collections" icon={Wallet}/>
      <StatCard label="Fleet utilisation" value={usage} hint="Rented or reserved" icon={Truck} accent="green"/>
      <StatCard label="Average rental value" value={bookingMoney(data.averageRentalValue)} hint="Gross divided by all payments" icon={CalendarCheck} accent="blue"/>
      <StatCard label="Outstanding payments" value={bookingMoney(payments ? paymentMetrics(payments).outstanding : null)} icon={Wallet} accent="dark"/>
      {[
        ["Total bookings", bookings?.length], ["Active bookings", bookingCount("Active")],
        ["Completed bookings", bookingCount("Completed")], ["Cancelled bookings", bookingCount("Cancelled")],
        ["Upcoming bookings", bookingCount("Upcoming")], ["Total customers", customers?.length],
        ["Delivery persons", riders?.length], ["Low stock items", data.lowStockCount],
      ].map(([label, value]) => <StatCard key={label} label={String(label)} value={value ?? missing} icon={ClipboardList}/>)}
    </div>
    <div className="card" style={{marginBottom: 14}}>
      <div className="card-head"><h3>Operational KPIs</h3></div>
      <div className="card-body grid-3">
        {kpis.map(k => <div key={k.label}><div className="split-label"><span>{k.label}</span><b>{k.value == null ? missing : percent(k.value)}</b></div>
          {k.value != null && <ProgressBar value={k.value}/>}</div>)}
        {[["Total fleet",data.fleetCount], ...breakdown.filter(item => item.name !== "Available").map(item => [item.name,item.value])].map(([label,value]) =>
          <div className="split-label" key={label}><span>{label}</span><b>{value ?? missing}</b></div>)}
        <div className="split-label"><span>Available fleet</span><b>{data.availableFleet ?? fleetCount("Available") ?? missing}</b></div>
        <div className="split-label"><span>Average battery health</span><b>{bikes ? average(bikes,"health") : missing}</b></div>
      </div>
    </div>
    <TaskSummary/>
    <div className="stat-grid">
      <StatCard icon={Users} label="Active customers" value={customers?.every(c => c.status) ? customers.filter(c => c.status === "Active").length : missing}/>
      <StatCard icon={Package} label="Inventory value" value={bookingMoney(stock)}/>
      <StatCard icon={Truck} label="Completed deliveries" value={deliveries?.filter(t => t.status === "Completed").length ?? missing}/>
      <StatCard icon={Truck} label="Pending deliveries" value={deliveries?.filter(t => t.status === "Pending").length ?? missing}/>
    </div>
    <h3>Last six months</h3>
    <p className="muted small">Payment types reflect recorded transactions. Rentals can include deposits and driver charges. Collections are gross, before refund adjustments.</p>
    <div className="stat-grid">
      <StatCard icon={Wallet} label="Rental payments" value={paidType("Rental")}/>
      <StatCard icon={Wallet} label="Membership payments" value={paidType("Membership")}/>
      <StatCard icon={Wrench} label="Maintenance expenses" value={bookingMoney(costs.spend.length ? costs.totalPaise / 100 : null)}/>
      <StatCard icon={Users} label="New customers" value={customers?.every(c => period.valid(c.joined)) ? registrations?.length : missing}/>
    </div>
    <div className="grid-main-side">
      <ChartCard title="Monthly revenue" subtitle="Gross paid transactions including any deposits">
        {paid.monthly.length ? <RevenueChart line compact data={paid.monthly} label="Paid (INR)"/> : empty}
      </ChartCard>
      <ChartCard title="Fleet utilisation" subtitle="Current status distribution">
        {completeFleet && distribution.length ? <div className="donut-center"><FleetDonut data={distribution}/>
          <div className="donut-center-label"><b>{usage}</b><small>Utilised</small></div></div> : empty}
      </ChartCard>
    </div>
    <div className="grid-3" style={{marginTop: 14}}>
      <ChartCard title="Bookings" subtitle="By month created">{trend.length ? <MonthlyBookingChart data={trend}/> : empty}</ChartCard>
      <ChartCard title="Customer growth" subtitle="New registrations by month">{registrations?.length ? <GrowthChart area customers={registrations}/> : empty}</ChartCard>
      <ChartCard title="Complaint categories" subtitle="All support tickets">{data.complaintMix?.length ? <ComplaintsPie groups={data.complaintMix}/> : empty}</ChartCard>
      <ChartCard title="Battery charge" subtitle="Current fleet charge distribution">{data.batteryDistribution?.some(b => b.bikes) ? <BatteryChart data={data.batteryDistribution} height={200}/> : empty}</ChartCard>
      <ChartCard title="Delivery performance" subtitle="Completed tasks by rider">
        <PerformanceChart label="Tasks done" series={riders?.flatMap(r => r.tasksDone == null ? [] : [{day:r.name || r.id, value:r.tasksDone}]) ?? []}/>
      </ChartCard>
      <ChartCard title="Maintenance costs" subtitle="Recorded repair expenses by month">{costs.spend.length ? <MaintenanceChart data={costs.spend}/> : empty}</ChartCard>
      <ChartCard title="Booking status" subtitle="Bookings created in the period">{status.length ? <ComplaintsPie solid groups={status}/> : empty}</ChartCard>
      <ChartCard title="Popular rental plans" subtitle="By bookings created"><PerformanceChart label="Bookings" series={performance(datedBookings.map(b => b.plan))}/></ChartCard>
      <ChartCard title="Most rented bikes" subtitle="Completed rentals created in the period"><PerformanceChart label="Completed" series={performance(datedBookings.filter(b => b.status === "Completed").map(b => b.bikeName))}/></ChartCard>
    </div>
    <div className="grid-2" style={{marginTop: 14}}>
      <ChartCard title="Weekly revenue" subtitle="Gross collections by week starting Monday">
        {collections.weekly.length ? <RevenueChart line compact data={collections.weekly} label="Paid (INR)"/> : empty}
      </ChartCard>
      <ChartCard title="Payment mix" subtitle="Paid amounts by recorded type, including bundled charges">
        {collections.stacked.length ? <PaymentCategoryChart stacked={collections.stacked}/> : empty}
      </ChartCard>
      <ChartCard title="Hub stock health" subtitle="Current swap availability">
        {ready && db.hubs.length ? db.hubs.map(h => <div key={h.id} style={{marginBottom: 8}}>
          <div className="split-label"><span>{h.name}</span><b>{h.swapAvailable}/{h.batteryStock}</b></div>
          {h.batteryStock > 0 && <ProgressBar value={h.swapAvailable * 100 / h.batteryStock}/>}
        </div>) : empty}
      </ChartCard>
      <ChartCard title="Bookings by hub" subtitle="Bookings created in the period">
        <PerformanceChart label="Bookings" series={performance(datedBookings.map(b => byHub(b.hubId)))}/>
      </ChartCard>
    </div>
    <div className="grid-3" style={{marginTop: 14}}>
      {[
        {title: "Membership distribution", subtitle: "Current customer plans", label: "Customers", rows: customers?.map(c => c.membership)},
        {title: "Customer locations", subtitle: "Current areas by customer count", label: "Customers", rows: customers?.map(c => c.area)},
        {title: "Fleet by hub", subtitle: "Current assigned bikes", label: "Bikes", rows: bikes?.map(b => byHub(b.hubId))},
        {title: "Attendance", subtitle: "Recorded days in the period", label: "Records", rows: attendance.map(a => a.status)},
        {title: "Maintenance frequency", subtitle: "Repair records by bike in the period", label: "Repairs", rows: repairs?.filter(r => period.includes(r.date)).map(r => r.bikeId)},
        {title: "Battery swap tasks", subtitle: "Current task status", label: "Tasks", rows: tasks?.filter(t => t.type === "Swap").map(t => t.status)},
      ].map(group => <ChartCard key={group.title} title={group.title} subtitle={group.subtitle}>
        <PerformanceChart label={group.label} series={performance(group.rows ?? [])}/>
      </ChartCard>)}
    </div>
    {comparison.length > 0 && <ChartCard title="Collections and maintenance expenses" subtitle="Months with both records. Maintenance covers recorded repairs only.">
      <RevenueChart line data={comparison} label="Paid (INR)" compareCosts/>
    </ChartCard>}
  </>;
}
