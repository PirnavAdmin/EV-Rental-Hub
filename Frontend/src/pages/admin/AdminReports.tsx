import { fleetMetrics } from "../../utils/fleet";
import { paymentMetrics } from "../../utils/paymentMetrics";
import { useEffect, useRef, useState } from "react";
import { Download, FileText, Gauge, Loader2, Package, RefreshCcw, Truck, Users, Wallet } from "lucide-react";
import { bookingMetrics } from "../../utils/bookingMetrics";
import { ChartCard, MonthlyBookingChart, PerformanceChart, RevenueChart } from "../../components/charts";
import { DataTable, EmptyState, Modal, PageHeader, SearchInput, StatCard } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { adminApi, ApiError, getAuthToken, type AdminReport } from "../../services/adminApi";
import { downloadReports, type ReportFormat } from "./reportExport";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function AdminExportButton() {
  const { session, logout, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, [session?.userId, session?.role]);

  if (session?.role !== "admin") return null;
  const cancel = () => {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setOpen(false);
    setError("");
  };
  const confirm = async () => {
    if (pending.current) return;
    const token = getAuthToken();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    try {
      const { blob, filename } = await adminApi.exportAdminData(controller.signal);
      if (controller.signal.aborted || token !== getAuthToken()) return;
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      try {
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setOpen(false);
      toast("success", "Administrative export", "Export download started successfully.");
    } catch (e) {
      if (controller.signal.aborted || token !== getAuthToken()) return;
      if (e instanceof ApiError && e.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to export administrative data.");
        return;
      }
      setError(e instanceof TypeError ? "Export interrupted. Check your connection, CORS settings or API tunnel."
        : e instanceof Error && e.name === "TimeoutError" ? "The export timed out. Please retry."
        : e instanceof Error ? e.message : "Export failed. Please retry.");
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  };

  return <>
    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setOpen(true)}>
      {busy ? <><Loader2 size={14} className="spin"/> Preparing export...</> : <><Download size={14}/> Export Data</>}
    </button>
    <Modal open={open} onClose={cancel} title="Export Administrative Data" size="sm" icon={Download}
      footer={<>
        <button type="button" className="btn btn-ghost" onClick={cancel}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={confirm}>
          {busy ? <><Loader2 size={14} className="spin"/> Preparing export...</> : "Confirm Export"}
        </button>
      </>}>
      <p>Download the available administrative data from EV Rental Hub. This export may contain sensitive records and includes data outside the current page filters. Store the file securely.</p>
      {error && <div className="info-strip" role="alert">{error}</div>}
    </Modal>
  </>;
}

export function AdminReports() {
  const { session, logout, toast, adminRiders, db, adminFleet, adminBookings, adminPayments } = useApp();
  const [rows, setRows] = useState<AdminReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  const [query, setQuery] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [category, setCategory] = useState("all");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (session?.role !== "admin") return;
    const controller = new AbortController();
    const token = getAuthToken();
    setLoading(true);
    setRows([]);
    setError("");
    adminApi.getAdminReports(controller.signal).then(data => {
      if (!controller.signal.aborted && token === getAuthToken()) setRows(data);
    }).catch(err => {
      if (controller.signal.aborted || token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view reports.");
        return;
      }
      setError(err instanceof ApiError && err.status === 403 ? "Administrator access is required."
        : err instanceof TypeError ? "Cannot reach reports. Check your connection, CORS settings and ngrok tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "The reports request timed out."
        : err instanceof Error ? err.message : "Unable to load reports.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [session?.role, session?.userId, revision, logout, toast]);

  if (session?.role !== "admin") return <p role="alert">Administrator access is required.</p>;
  const monthly = paymentMetrics(db.payments).monthly;
  const trend = bookingMetrics(db.bookings).trend;
  const term = query.trim().toLowerCase();
  const matches = rows.filter(r => (!start || r.date >= start) && (!end || r.date <= end)
    && (category === "all" || (category === "deliveries" ? r.deliveries : r.pickups) > 0)
    && [r.id, r.rider].some(value => value.toLowerCase().includes(term)));
  const total = (key: "deliveries" | "pickups" | "distance" | "earnings") =>
    matches.reduce((sum, row) => sum + row[key], 0);
  const byRider = new Map<string, { deliveries: number; earnings: number }>();
  for (const row of matches) {
    const entry = byRider.get(row.rider) ?? { deliveries: 0, earnings: 0 };
    entry.deliveries += row.deliveries;
    entry.earnings += row.earnings;
    byRider.set(row.rider, entry);
  }
  const series = (key: "deliveries" | "earnings") => Array.from(byRider, ([day, r]) => ({ day, value: r[key] }))
    .sort((a, b) => b.value - a.value).slice(0, 10);
  async function download(format: ReportFormat) {
    if (!getAuthToken()) return logout();
    setExporting(true);
    try {
      await downloadReports(matches, format);
    } catch {
      toast("error", "Export failed", "Could not create the " + format + " file. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return <>
    <PageHeader eyebrow="People" title="Work reports" subtitle="Daily rider shift summaries, distance and earnings."
      actions={<><AdminExportButton/><button className="btn btn-primary" disabled={loading} onClick={() => {refresh(n => n + 1); void adminFleet.refresh();}}>
        <RefreshCcw size={15}/>{error ? "Retry" : "Refresh Reports"}
      </button></>}/>
    {loading ? <div className="card card-body" role="status"><Loader2 className="spin" size={16}/> Loading reports...</div>
      : error ? <div className="card card-body" role="alert">{error}</div>
      : !rows.length ? <EmptyState title="No work reports" message="No rider reports were returned." icon={FileText}/>
      : <>
        <div className="card card-body" style={{marginBottom:14}}>
          <div className="toolbar" style={{flexWrap:"wrap"}}>
            <SearchInput value={query} onChange={setQuery} placeholder="Search rider or report ID"/>
            <label>From <input type="date" max={end} value={start} onChange={e => setStart(e.target.value)}/></label>
            <label>To <input type="date" min={start} value={end} onChange={e => setEnd(e.target.value)}/></label>
            <select aria-label="Report category" value={category} onChange={e => setCategory(e.target.value)}>
              <option value="all">All rider reports</option>
              <option value="deliveries">Shifts with deliveries</option>
              <option value="pickups">Shifts with pickups</option>
            </select>
            <button className="btn btn-ghost" onClick={() => { setStart(""); setEnd(""); setQuery(""); setCategory("all"); }}>Clear filters</button>
          </div>
          {end && start > end && <p role="alert">Choose an end date on or after the start date.</p>}
          <div className="row" style={{flexWrap:"wrap"}}>
            <span>{matches.length} matching reports</span>
            {(["CSV", "Excel", "PDF"] as const).map(format =>
              <button key={format} className="btn btn-ghost btn-sm" disabled={!matches.length || exporting} onClick={() => void download(format)}>
                <Download size={14}/>{format}
              </button>)}
          </div>
        </div>
        {!matches.length ? <EmptyState title="No matching reports" message="Change the filters or search term." icon={FileText}/> : <>
          <div className="stat-grid">
            <StatCard label="Reports" value={matches.length} icon={FileText}/>
            <StatCard label="Deliveries" value={total("deliveries")} icon={Truck} accent="green"/>
            <StatCard label="Pickups" value={total("pickups")} icon={Package}/>
            <StatCard label="Distance" value={total("distance") + " km"} icon={Gauge} accent="blue"/>
            <StatCard label="Rider earnings" value={money.format(total("earnings"))} icon={Wallet}/>
            {!adminRiders.loading && !adminRiders.error &&
              <StatCard label="Total delivery persons" value={adminRiders.rows.length} icon={Users} hint="Entire roster"/>}
          </div>
          <div className="grid-2" style={{marginBottom:14}}>
            <ChartCard title="Rider earnings" subtitle="Top 10 by rider name, in INR">
              <PerformanceChart label="Earnings (INR)" series={series("earnings")}/>
            </ChartCard>
            <ChartCard title="Delivery volume" subtitle="Top 10 by rider name">
              <PerformanceChart label="Deliveries" series={series("deliveries")}/>
            </ChartCard>
          </div>
          <DataTable key={JSON.stringify([query,start,end,category])} rows={matches} columns={[
            {key:"rider",label:"Rider",render:r => <div><strong>{r.rider}</strong><br/><small>{r.id}</small></div>},
            {key:"date",label:"Date",render:r => r.date},
            {key:"deliveries",label:"Deliveries",render:r => r.deliveries},
            {key:"pickups",label:"Pickups",render:r => r.pickups},
            {key:"distance",label:"Distance",render:r => r.distance + " km"},
            {key:"rating",label:"Rating",render:r => r.rating + " / 5"},
            {key:"earnings",label:"Earnings",render:r => money.format(r.earnings)},
          ]}/>
        </>}
      </>}
    {!adminFleet.loading && !adminFleet.error && <div className="card card-pad" style={{marginBlock:14}}>
      <h3>Current fleet</h3><p className="muted">{db.bikes.length} bikes · {fleetMetrics(db.bikes).utilization} rented or reserved · Independent of shift filters</p>
    </div>}
    {!adminPayments.loading && !adminPayments.error && monthly.length > 0 && <ChartCard title="Monthly revenue" subtitle="All paid transactions by payment month, independent of shift filters"><RevenueChart compact data={monthly}/></ChartCard>}
    {!adminBookings.loading && !adminBookings.error && trend.length > 0 && <ChartCard title="Booking trend" subtitle="All bookings by creation month, independent of shift filters"><MonthlyBookingChart data={trend}/></ChartCard>}
  </>;
}
