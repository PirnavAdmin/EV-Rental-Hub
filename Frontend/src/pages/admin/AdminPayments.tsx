import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock3, Download, FileText, Loader2, RefreshCcw, ShieldCheck, Truck, Wallet, X } from "lucide-react";
import { ChartCard, PerformanceChart, RevenueChart } from "../../components/charts";
import { DataTable, EmptyState, Modal, PageHeader, SearchInput, StatCard, StatusBadge, Tabs } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { PaymentConfirmation } from "./PaymentConfirmation";
import { RefundConfirmation } from "./RefundConfirmation";
import { canMarkPaid, canRefund } from "./usePaymentAction";
import { adminPaymentStatuses, type AdminBooking } from "../../services/adminApi";
import type { Payment } from "../../data/seed";
import { bookingMoney as money } from "../../utils/bookingMetrics";
import { depositTotal, paymentMetrics } from "../../utils/paymentMetrics";

interface PaymentRow extends Payment {
  booking?: AdminBooking;
}

function downloadStatement(rows: PaymentRow[]) {
  const cell = (v: string | number) => {
    const value = typeof v === "string" && /^\s*[=+@-]/.test(v) ? "'" + v : String(v);
    return '"' + value.replace(/"/g, '""') + '"';
  };
  const lines = [
    ["Payment ID","Booking ID","Customer","Type","Method","Date","Status","Amount (INR)"],
    ...rows.map(p => [p.id,p.bookingId,p.customer,p.type,p.method,p.date,p.status,p.amount]),
  ].map(row => row.map(cell).join(","));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF",lines.join("\r\n")], {type:"text/csv;charset=utf-8"}));
  link.download = "evhub-payments.csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function PaymentDetails({ payment:p, close, confirm }: {
  payment: PaymentRow;
  close: () => void;
  confirm: (action: "paid" | "refund") => void;
}) {
  const b = p.booking;
  return <Modal open onClose={close} title="Payment details" subtitle={p.id} size="lg" icon={Wallet}
    footer={<>
      <button className="btn btn-primary" disabled={!canMarkPaid(p)} onClick={()=>confirm("paid")}>Mark as Paid</button>
      <button className="btn btn-danger" disabled={!canRefund(p)} onClick={()=>confirm("refund")}>Refund Payment</button>
      <button className="btn btn-ghost" onClick={close}>Close</button>
    </>}>
    <div className="grid-2" style={{overflowWrap:"anywhere"}}>
      <div className="detail-list">
        {Object.entries({
          "Payment ID":p.id, "Payment date":p.date, Type:p.type, Method:p.method, Status:p.status,
          "Total payment amount":money(p.amount),
          ...(p.status.startsWith("Refund") ? {"Refund status":p.status} : {}),
        }).map(([label,value]) => <div key={label}><span>{label}</span><b>{value || "—"}</b></div>)}
      </div>
      <div className="detail-list">
        {Object.entries({
          Customer:p.customer || b?.customerName, "Booking ID":p.bookingId,
          ...(b ? {"Customer ID":b.customerId, Bike:b.bikeName, "Bike ID":b.bikeId, Plan:b.plan,
            Start:b.start, End:b.end, "Booking status":b.status, "Booking amount":money(b.amount),
            "Security deposit":money(b.deposit),
            ...(b.driverCharge != null ? {"Driver charge (included)":money(b.driverCharge)} : {})} : {}),
        }).map(([label,value]) => <div key={label}><span>{label}</span><b>{value || "—"}</b></div>)}
      </div>
    </div>
  </Modal>;
}

export function AdminPayments() {
  const { db, adminPayments, adminBookings, refreshAdminData, session } = useApp();
  const [query, search] = useState("");
  const [tab, changeTab] = useState("All");
  const [method, setMethod] = useState("");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("Newest");
  const [selected, select] = useState("");
  const [confirmation, setConfirmation] = useState<{ action: "paid" | "refund"; payment: PaymentRow }>();
  // The provider already starts a request at sign-in. Refresh on subsequent page visits.
  const refreshOnEntry = useRef(!adminPayments.loading);
  useEffect(() => {
    if (!refreshOnEntry.current || session?.role !== "admin") return;
    refreshOnEntry.current = false;
    void refreshAdminData();
  }, [refreshAdminData, session?.role]);
  if (session?.role !== "admin") return <p role="alert">Administrator access is required.</p>;

  const {loading,error,updatedAt} = adminPayments;
  const rows = db.payments;
  const bookingsReady = !adminBookings.loading && !adminBookings.error;
  const bookings = new Map((bookingsReady ? db.bookings : []).map(b => [b.id,b]));
  const term = query.trim().toLowerCase();
  const methods = [...new Set(rows.map(p => p.method))].sort();
  const types = [...new Set(rows.map(p => p.type))].sort();
  const online = (p: Payment) => p.method !== "Cash" && p.method !== "Other";
  const filtered: PaymentRow[] = rows.map(p => ({...p,booking:bookings.get(p.bookingId)})).filter(p =>
    (tab === "All" || tab === p.status) && (!category || p.type === category) &&
    (!method || (method === "online" ? online(p) : method === p.method)) &&
    (!from || p.date >= from) && (!to || (!!p.date && p.date <= to)) &&
    [p.id,p.bookingId,p.customer,p.booking?.customerName,p.booking?.customerId,p.booking?.bikeName,p.method,p.type]
      .join(" ").toLowerCase().includes(term)
  ).sort((a,b) => {
    if (sort === "Highest amount") return b.amount - a.amount;
    if (sort === "Lowest amount") return a.amount - b.amount;
    if (sort === "Customer") return a.customer.localeCompare(b.customer);
    if (!a.date || !b.date) return Number(!!b.date)-Number(!!a.date);
    return (sort === "Newest" ? -1 : 1) * (a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  });
  const stats = paymentMetrics(rows);
  const view = filtered.find(p => p.id === selected);
  const Confirmation = confirmation?.action === "refund" ? RefundConfirmation : PaymentConfirmation;
  const reset = () => { search(""); changeTab("All"); setCategory(""); setMethod(""); setFrom(""); setTo(""); setSort("Newest"); };
  return <>
    <PageHeader eyebrow="Revenue & operations" title="Payment management" subtitle="Summary and charts cover all transactions. Filters apply to the table and statement."
      actions={<div className="row" style={{flexWrap:"wrap"}}>
        <button className="btn btn-ghost" disabled={loading || !!error || !filtered.length} onClick={() => downloadStatement(filtered)}>
          <Download size={14}/> Export statement
        </button>
        <button className="btn btn-primary" disabled={loading} onClick={() => { select(""); void refreshAdminData(); }}>
          <RefreshCcw size={14}/>{error ? "Retry" : "Refresh Payments"}
        </button>
      </div>}/>
    {loading ? <div className="card card-body" role="status"><Loader2 className="spin" size={16}/> Loading payments…</div>
      : error ? <div className="card card-body" role="alert">{error}</div>
      : !rows.length ? <EmptyState title="No payments" message="The server returned no payment records." icon={Wallet}/>
      : <>
        <div className="stat-grid">
          <StatCard label="Total revenue" value={money(stats.gross)} icon={Wallet} accent="green" hint="Gross paid transactions"/>
          <StatCard label="Total transactions" value={rows.length} icon={FileText}/>
          <StatCard label="Successful payments" value={stats.count("Paid")} icon={CheckCircle2} accent="green"/>
          <StatCard label="Pending payments" value={stats.count("Pending")} icon={Clock3}/>
          <StatCard label="Failed payments" value={stats.count("Failed")} icon={X} accent="red"/>
          <StatCard label="Outstanding payments" value={money(stats.outstanding)} icon={Clock3} accent="red" hint="Pending amounts"/>
          <StatCard label="Security deposits" value={bookingsReady ? money(depositTotal(rows,bookings)) : "—"} icon={ShieldCheck} hint="Identifiable paid deposits"/>
          <StatCard label="Payments marked refunded" value={stats.count("Refunded")} icon={RefreshCcw} accent="blue" hint="Payment records"/>
          {stats.driver != null && <StatCard label="Driver payments" value={money(stats.driver)} icon={Truck}/>}
        </div>
        <p className="info-strip">Gross revenue follows the backend total for paid transactions. It can include deposits. Booking amounts and driver charges are never added again.</p>
        {adminBookings.error && <p role="status">Linked booking details are unavailable. Refresh payments to retry.</p>}
        <div className="grid-2" style={{marginBlock:14}}>
          {!!stats.monthly.length && <ChartCard title="Monthly revenue" subtitle="Paid transactions by payment month"><RevenueChart compact data={stats.monthly}/></ChartCard>}
          <ChartCard title="Payment status" subtitle="Transactions by status"><PerformanceChart label="Transactions" series={stats.statuses}/></ChartCard>
          <ChartCard title="Payment methods" subtitle="Transactions by method"><PerformanceChart label="Transactions" series={stats.methods}/></ChartCard>
          {!!stats.daily.length && <ChartCard title="Daily transactions" subtitle="Most recent 14 transaction dates"><PerformanceChart label="Transactions" series={stats.daily.slice(-14)}/></ChartCard>}
          {!!stats.outstandingByMethod.length && <ChartCard title="Outstanding payments" subtitle="Pending amount by method"><PerformanceChart label="Pending (INR)" series={stats.outstandingByMethod}/></ChartCard>}
        </div>
        <div className="row" style={{justifyContent:"space-between", flexWrap:"wrap", marginBottom:10}}>
          <h3>Transactions ({filtered.length})</h3>
          {updatedAt && <small className="muted">Last refreshed {new Date(updatedAt).toLocaleTimeString("en-IN")}</small>}
        </div>
        <Tabs active={tab} onChange={changeTab} tabs={["All",...adminPaymentStatuses.filter(s => !s.startsWith("Refund ") || stats.count(s))].map(id =>
          ({id,label:id === "All" ? "All payments" : id,count:id === "All" ? rows.length : stats.count(id)}))}/>
        <div className="toolbar" style={{flexWrap:"wrap", marginTop:12}}>
          <SearchInput value={query} onChange={search} placeholder="Search payments, customers or bikes"/>
          <select aria-label="Payment method" value={method} onChange={e=>setMethod(e.target.value)}>
            <option value="">All methods</option>
            {rows.some(online) && <option value="online">Online payments</option>}
            {methods.map(m=><option key={m} value={m}>{m}</option>)}
          </select>
          <select aria-label="Payment type" value={category} onChange={e=>setCategory(e.target.value)}>
            <option value="">All types</option>{types.map(t=><option key={t}>{t}</option>)}
          </select>
          <label>From <input type="date" max={to} value={from} onChange={e=>setFrom(e.target.value)}/></label>
          <label>To <input type="date" min={from} value={to} onChange={e=>setTo(e.target.value)}/></label>
          <select aria-label="Sort payments" value={sort} onChange={e=>setSort(e.target.value)}>
            {["Newest","Oldest","Highest amount","Lowest amount","Customer"].map(s=><option key={s}>{s}</option>)}
          </select>
          <button className="btn btn-ghost" onClick={reset}>Clear filters</button>
        </div>
        {to && from > to && <p role="alert">Choose an end date on or after the start date.</p>}
        <DataTable key={JSON.stringify([query,tab,method,category,from,to,sort])} rows={filtered}
          empty={<EmptyState title="No matching payments" message="Try another search or filter."/>} columns={[
            {key:"id",label:"Payment ID",render:p=><strong>{p.id}</strong>},
            {key:"actions",label:"Actions",render:p=><button className="btn btn-ghost btn-sm" aria-label={"View payment details for " + p.id} onClick={()=>select(p.id)}>View details</button>},
            {key:"customer",label:"Customer",render:p=><>{p.customer || p.booking?.customerName || "—"}<div>{p.booking?.customerId}</div></>},
            {key:"booking",label:"Booking / bike",render:p=><>{p.bookingId || "—"}<div>{p.booking?.bikeName}</div></>},
            {key:"amount",label:"Payment amount",render:p=><b>{money(p.amount)}</b>},
            {key:"status",label:"Status",render:p=><StatusBadge status={p.status}/>},
            {key:"type",label:"Type",render:p=>p.type},
            {key:"method",label:"Method",render:p=>p.method},
            {key:"date",label:"Payment date",render:p=>p.date || "—"},
            {key:"deposit",label:"Booking deposit",render:p=>money(p.booking?.deposit)},
            {key:"refund",label:"Refund status",render:p=>p.status.startsWith("Refund") ? <StatusBadge status={p.status}/> : "-"},
          ]}/>
        {view && !confirmation && <PaymentDetails key={view.id} payment={view} close={()=>select("")}
          confirm={action=>setConfirmation({ action, payment:view })}/>}
      </>}
    {confirmation && <Confirmation payment={confirmation.payment}
      customer={confirmation.payment.customer || confirmation.payment.booking?.customerName}
      cancellationCharge={confirmation.payment.booking?.cancellationCharge}
      onBack={()=>setConfirmation(undefined)}
      onFinish={()=>{setConfirmation(undefined); select("");}}/>}
  </>;
}
