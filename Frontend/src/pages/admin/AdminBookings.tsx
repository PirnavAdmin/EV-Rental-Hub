import { BikeImage } from "../../components/AdminBikeImage";
import { ReturnConfirmation, canReturnBooking } from "./ReturnConfirmation";
import { CancellationConfirmation, canCancelBooking } from "./CancellationConfirmation";
import { SettlementConfirmation, settlementBlock } from "./SettlementConfirmation";
import { useEffect, useState } from "react";
import { CalendarCheck, FileText, Loader2, RefreshCcw, Wallet } from "lucide-react";
import { DataTable, EmptyState, Modal, PageHeader, SearchInput, StatCard, StatusBadge, Tabs } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { adminApi, ApiError, getAuthToken, type AdminBooking } from "../../services/adminApi";
import { bookingMetrics, bookingMoney, unpaid } from "../../utils/bookingMetrics";

const statuses = ["Active", "Upcoming", "Pending", "Completed", "Cancelled"];
const missing = "—";
const list = (items: (string | undefined)[]) => [...new Set(items.filter(Boolean))].join(", ");
type Action = "Cancel" | "Return";

function duration(b: AdminBooking) {
  const diff = Date.parse(b.end) - Date.parse(b.start);
  if (!Number.isFinite(diff) || diff < 0) return missing;
  if (!diff) return "Same day";
  if (diff === 86400000) return "1 day";
  return diff % 86400000 === 0 ? diff / 86400000 + " days" : +(diff / 3600000).toFixed(2) + " hours";
}

function group<T>(rows: T[], key: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    if (!id) continue;
    const values = groups.get(id);
    if (values) values.push(row);
    else groups.set(id, [row]);
  }
  return groups;
}

export function AdminBookings() {
  const { session, db, adminBookings, adminCustomers, adminTasks, adminRiders, refreshAdminData } = useApp();
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [driver, setDriver] = useState("");
  const [payment, setPayment] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("Newest");
  const [selected, select] = useState("");
  const enrich = useBookingLinks();
  if (session?.role !== "admin") return <p role="alert">Administrator access is required.</p>;
  const { loading, error } = adminBookings;
  const metrics = bookingMetrics(db.bookings);
  const term = query.trim().toLowerCase();
  const rows = db.bookings.map(enrich);
  const filtered = rows.filter(b => {
    const date = b.start.slice(0,10);
    return (tab === "All" || b.status === tab)
      && (!driver || b.withDriver === (driver === "With"))
      && (!payment || (payment === "Paid" ? b.paymentStatus === "Paid" : unpaid(b)))
      && (!from || date >= from) && (!to || (!!date && date <= to))
      && [b.id,b.customerName,b.customerId,b.phone,b.bikeId,b.bikeName,b.driverName,b.driverId,b.delivery,b.hubId,b.pickup,b.address,b.method]
        .join(" ").toLowerCase().includes(term);
  }).sort((a,b) => {
    if (sort === "Customer") return a.customerName.localeCompare(b.customerName);
    if (sort === "Amount") return (b.amount ?? -1) - (a.amount ?? -1);
    if (sort === "Start date") return a.start.localeCompare(b.start);
    return (sort === "Oldest" ? 1 : -1) * (a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  });
  const close = () => select("");
  const reload = () => Promise.all([refreshAdminData(), adminTasks.refresh(), adminRiders.refresh()]);
  return <>
    <PageHeader eyebrow="Revenue & operations" title="Booking management" subtitle="Review rentals, fulfilment and payments."
      actions={<button className="btn btn-primary" disabled={loading || !!selected} onClick={() => { close(); void reload(); }}>
        <RefreshCcw size={15}/>{error ? "Retry" : "Refresh Bookings"}</button>}/>
    {loading ? <div className="card card-body" role="status"><Loader2 className="spin" size={16}/> Loading bookings...</div>
      : error ? <div className="card card-body" role="alert">{error}</div>
      : !rows.length ? <EmptyState title="No bookings" message="The server returned no bookings." icon={CalendarCheck}/>
      : <>
        <div className="stat-grid">
          <StatCard label="Total bookings" value={rows.length} icon={CalendarCheck}/>
          {statuses.map(s => <StatCard key={s} label={s + " bookings"} value={metrics.count(s)} icon={CalendarCheck}/>)}
          <StatCard label="Total booking revenue" value={bookingMoney(metrics.revenue)} icon={Wallet} accent="green" hint="Paid rentals, excluding deposits"/>
          <StatCard label="Outstanding payments" value={bookingMoney(metrics.outstanding)} icon={Wallet} accent="red" hint="Unpaid rentals, excluding cancellations"/>
        </div>
        {(adminCustomers.error || adminTasks.error || adminRiders.error || (!adminCustomers.loading && !adminCustomers.related)) &&
          <p role="status" className="info-strip">Some linked details are unavailable. Refresh bookings to retry.</p>}
        <Tabs active={tab} onChange={setTab} tabs={["All",...statuses].map(id => ({id,label:id === "All" ? "All bookings" : id}))}/>
        <div className="toolbar" style={{flexWrap:"wrap",marginTop:12}}>
          <SearchInput value={query} onChange={setQuery} placeholder="Search bookings, customers or bikes"/>
          <select aria-label="Driver" value={driver} onChange={e=>setDriver(e.target.value)}>
            <option value="">All drivers</option><option value="With">With driver</option><option value="Without">Without driver</option>
          </select>
          <select aria-label="Payment" value={payment} onChange={e=>setPayment(e.target.value)}>
            <option value="">All payments</option><option>Paid</option><option>Unpaid</option>
          </select>
          <label>Start from <input type="date" max={to} value={from} onChange={e=>setFrom(e.target.value)}/></label>
          <label>Through <input type="date" min={from} value={to} onChange={e=>setTo(e.target.value)}/></label>
          <select aria-label="Sort bookings" value={sort} onChange={e=>setSort(e.target.value)}>
            <option>Newest</option><option>Oldest</option><option>Start date</option><option>Customer</option><option>Amount</option>
          </select>
          <button className="btn btn-ghost" onClick={()=>{setQuery("");setFrom("");setTo("");setDriver("");setPayment("");setTab("All");}}>Clear filters</button>
        </div>
        {to && from > to && <p role="alert">Choose an end date on or after the start date.</p>}
        <DataTable key={JSON.stringify([tab,query,driver,payment,from,to,sort])} rows={filtered}
          empty={<EmptyState title="No matching bookings" message="Try another search or filter."/>} columns={[
            {key:"id",label:"Booking",render:b=><><strong>{b.id}</strong><div><button className="btn btn-ghost btn-sm" onClick={()=>select(b.id)}><FileText size={13}/>View details</button></div></>},
            {key:"status",label:"Status",render:b=><StatusBadge status={b.status || missing}/>},
            {key:"customer",label:"Customer",render:b=><><strong>{b.customerName || missing}</strong><div>{b.customerId || missing}</div>{b.phone || missing}</>},
            {key:"bike",label:"Bike",render:b=><><BikeImage key={b.bikeImage} path={b.bikeImage} name={b.bikeName ?? undefined}/>{b.bikeName || missing}<div>{b.bikeId || missing}</div></>},
            {key:"dates",label:"Rental period",render:b=><>{b.start || missing} to {b.end || missing}<div>{b.plan || missing}</div></>},
            {key:"amount",label:"Booking amount",render:b=><><b>{bookingMoney(b.amount)}</b><div>Deposit {bookingMoney(b.deposit)}</div></>},
            {key:"payment",label:"Payment",render:b=><><StatusBadge status={b.paymentStatus || missing}/><div>{b.method || missing}</div></>},
            {key:"fulfilment",label:"Fulfilment",render:b=><>{b.fulfilment || missing}<div>Hub {b.hubId || missing}</div>Pickup {b.pickup || missing}<div>Address {b.address || missing}</div></>},
            {key:"driver",label:"Rental driver",render:b=><>{b.withDriver===false ? "Without driver" : b.driverName || missing}<div>{b.employment || missing}</div>{bookingMoney(b.driverCharge)}</>},
            {key:"tasks",label:"Delivery person / tasks",render:b=><>{b.delivery || missing}{b.linked.map(t=><div key={t.id}>{t.id} {t.status}</div>)}</>},
          ]}/>
      </>}
    {selected && <BookingDetails key={selected} id={selected} enrich={enrich} onClose={close}/>}
  </>;
}

function useBookingLinks() {
  const { db, adminTasks, adminRiders } = useApp();
  const customers = new Map(db.customers.map(c => [c.id, c]));
  const bikes = new Map(db.bikes.map(b => [b.id, b]));
  const hubs = new Map(db.hubs.map(h => [h.id, h]));
  const riders = new Map(adminRiders.rows.map(r => [r.id, r]));
  const tasks = group(adminTasks.rows, t => t.bookingId);
  const payments = group(db.payments, p => p.bookingId);

  function enrich(b: AdminBooking) {
    const customer = customers.get(b.customerId);
    const hub = hubs.get(b.hubId);
    const bike = bikes.get(b.bikeId);
    const assigned = riders.get(b.driverId || "");
    const linked = tasks.get(b.id) ?? [];
    const transactions = payments.get(b.id) ?? [];
    const delivery = list(linked.map(t => {
      const rider = riders.get(t.riderId);
      return t.riderId && [rider?.name, t.riderId, rider?.employmentType].filter(Boolean).join(" / ");
    }));
    return { ...b, customerName: b.customerName || customer?.name || "", phone: b.customerPhone || customer?.phone,
      bikeName: b.bikeName || bike?.name || "", bikeImage: b.bikeImage || bike?.image || "",
      hub: list([b.hubId, hub?.name, hub?.address]), pickup: b.pickupLocation || list([hub?.name, hub?.address]), delivery,
      driverName: b.driverName || assigned?.name || b.driverId, employment: b.driverEmploymentType || assigned?.employmentType,
      method: b.paymentMethod || list(transactions.map(p => p.method)), transactions, linked };
  }
  return enrich;
}

function detailError(err: unknown) {
  if (err instanceof ApiError) {
    if (err.message.includes("ERR_NGROK_3200")) return "The API tunnel is offline (ERR_NGROK_3200).";
    if (err.status === 400) return "Invalid booking ID.";
    if (err.status === 403) return "Administrator access is required to view this booking.";
    if (err.status === 404) return "Booking not found. Refresh the booking list or retry.";
    if (err.status >= 500) return "The booking service is unavailable. Please retry.";
  }
  if (err instanceof TypeError) return "Cannot reach the booking service. Check your network, CORS settings or tunnel.";
  if (err instanceof Error && err.name === "TimeoutError") return "The booking request timed out.";
  return "Could not verify the booking details. Please retry.";
}

function BookingDetails({id, enrich, onClose}: {
  id: string;
  enrich: ReturnType<typeof useBookingLinks>;
  onClose: () => void;
}) {
  const { logout, toast, adminPayments } = useApp();
  const [record, setRecord] = useState<AdminBooking>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [action, setAction] = useState<Action>();
  const [settling, setSettling] = useState(false);
  const close = onClose;

  useEffect(() => {
    const controller = new AbortController();
    const token = getAuthToken();
    const current = () => !controller.signal.aborted && token === getAuthToken();
    adminApi.getAdminBookingById(id, controller.signal).then(data => {
      if (current()) setRecord(data);
    }).catch(err => {
      if (!current()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view booking details.");
        return;
      }
      setError(detailError(err));
    });
    return () => controller.abort();
  }, [id, attempt, logout, toast]);

  const view = record && enrich(record);
  if (!view) return <Modal open onClose={close} title={"Booking " + id} icon={CalendarCheck}>
    {error ? <div role="alert">
      <p>{error}</p>
      <button className="btn btn-primary" onClick={() => { setError(""); retry(n => n+1); }}>Retry</button>
    </div> : <p role="status"><Loader2 className="spin" size={16}/> Loading booking details...</p>}
  </Modal>;
  if (action && record) {
    const Confirmation = action === "Return" ? ReturnConfirmation : CancellationConfirmation;
    return <Confirmation booking={record}
    customer={view.customerName} bike={view.bikeName} onBack={() => setAction(undefined)}
    onVerified={latest => {
      setAction(undefined);
      if (latest) setRecord(latest);
      else onClose();
    }}/>;
  }
  if (settling) return <SettlementConfirmation booking={record!} customer={view.customerName}
    bike={view.bikeName} duration={duration(view)} onCancel={() => setSettling(false)}
    onVerified={latest => {
      setSettling(false);
      if (latest) setRecord(latest);
      else onClose();
    }}/>;
  return <Modal open onClose={close} size="lg" title={"Booking " + view.id} subtitle={view.status || missing} icon={CalendarCheck}
  footer={<div className="row" style={{flexWrap:"wrap"}}>
        {!settlementBlock(view, view.transactions) &&
          <button className="btn btn-primary" onClick={()=>setSettling(true)}>Settle Booking</button>}
        <button className="btn btn-ghost" disabled={!canCancelBooking(view)}
          onClick={()=>setAction("Cancel")}>Cancel Booking</button>
        <button className="btn btn-green" disabled={!canReturnBooking(view)} onClick={()=>setAction("Return")}>Complete Return</button>
    <button className="btn btn-ghost" onClick={close}>Close</button>
  </div>}>
  <BikeImage large key={view.bikeImage} path={view.bikeImage} name={view.bikeName ?? undefined}/>
  {adminPayments.loading && <p role="status">Refreshing linked payments…</p>}
  {adminPayments.error && <p className="info-strip" role="alert">
    Linked payments could not be verified. Close this dialog and refresh bookings to check again.
  </p>}
  <div className="grid-2" style={{overflowWrap:"anywhere"}}>
    {Object.entries({
      Customer: { "Customer ID":view.customerId, Name:view.customerName, Phone:view.phone, "Delivery address":view.address },
      Bike: { "Bike ID":view.bikeId, Name:view.bikeName, Plan:view.plan, Hub:view.hub, Pickup:view.pickup },
      Rental: { "Booking ID":view.id, Status:view.status, Created:view.createdAt, Start:view.start, End:view.end,
        Duration:duration(view), Fulfilment:view.fulfilment },
      "Delivery and driver": { "Delivery person":view.delivery,
        "Driver option":view.withDriver == null ? missing : view.withDriver ? "With driver" : "Without driver",
        "Rental driver":list([view.driverName,view.driverId]), "Employment type":view.employment },
      Payment: { "Booking amount":bookingMoney(view.amount), "Security deposit":bookingMoney(view.deposit),
        "Driver charge (included)":bookingMoney(view.driverCharge), Method:view.method, Status:view.paymentStatus },
    }).map(([title,fields]) => <section key={title} style={{minWidth:0}}>
      <h4>{title}</h4>
      <div className="detail-list">
        {Object.entries(fields).map(([key,value]) => <div key={key}><span>{key}</span><b>{value || missing}</b></div>)}
      </div>
    </section>)}
  </div>
  {view.transactions.map(p=><div className="metric-row" key={p.id}><span>{p.id} · {p.type} · {p.method}</span><b>{bookingMoney(p.amount)} · {p.status}</b></div>)}
</Modal>;
}
