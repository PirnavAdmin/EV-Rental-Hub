import { TableSkeleton } from "../../components/ui";
import { ResetAccessButton } from "../auth/AuthControls";
import { AssignedDriverDetails } from "../../components/DriverSelection";
import { BikeImage, useRentalFleet } from "../../components/bikes";
import { PaymentCategoryChart } from "../../components/charts";
import { money, useCustomerPayments } from "../../context/CustomerPaymentsContext";
import { BookingBalance, rentalDuration, PaymentTrend, dateBounds, downloadSummary } from "./paymentSummary";
import {
  eligibleRental, getCustomerBookingById, getCustomerPaymentById, rentalTotal, updateCustomerPaymentStatus,
  validPaymentId, type CustomerPayment, type CustomerPaymentDetails,
} from "../../services/customerApi";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError, getAuthToken } from "../../services/adminApi";
import {
  Eye, RefreshCw, X, AlertTriangle, ArrowRight, BatteryCharging, Bell, Check, CheckCircle2, ChevronDown, CreditCard, Crown,
  Download, FileCheck2, FileText, Gift, Headphones, Info, LifeBuoy, LockKeyhole, Mail, MapPin, MessageSquare, Phone,
  Plus, RefreshCcw, Save, Send, ShieldCheck, Sparkles, Star, Truck, Gauge, UploadCloud, User, Wallet, Zap,
} from "lucide-react";
import { currency, formatDate, useApp } from "../../context/AppContext";
import { ConfirmModal, DataTable, SearchInput, DemoNotice, EmptyState, Field, Modal, PageHeader, StatusBadge, Tabs, Toggle } from "../../components/ui";

function useCustomer() {
  const { db, session } = useApp();
  const { profile } = useCustomerPayments();
  return {
    id: session?.userId ?? "", name: profile?.name ?? session?.name ?? "",
    phone: profile?.phone ?? session?.phone ?? "", email: profile?.email ?? session?.email ?? "",
    area: profile?.area ?? "", membership: profile?.membership ?? "", trips: profile?.trips ?? 0,
    joined: profile?.joined ?? "", kycStatus: profile?.kycStatus ?? "",
    documents: db.customers.find(c => c.id === session?.userId)?.documents ?? [],
  };
}

export function CustomerPayments() {
  const billing = useCustomerPayments();
  const { toast, logout, session } = useApp();
  const { rows, loading, error, updated, complete, ledger, paid, pending, classified, sum } = billing;
  const [tab, setTab] = useState("");
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("");
  const [category, setCategory] = useState("");
  const [range, setRange] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const linkedId: unknown = location.state?.paymentId;
  const [selected, setSelected] = useState(() => validPaymentId(linkedId) ? linkedId : "");
  const request = useRef<AbortController | null>(null);
  const [detail, setDetail] = useState<CustomerPaymentDetails | null>(null);
  const [detailError, setDetailError] = useState("");
  const [revision, setRevision] = useState(0);
  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState("");
  const [reportId, setReportId] = useState<string | null>(null);
  const payment = rows.find(p => p.id === selected);
  const bookingId = payment?.bookingId;
  const booking = bookingId ? ledger?.bookings.get(bookingId) : undefined;
  const owner = ledger?.customerName;
  const { syncPayment } = billing;
  const receipt = detail?.id === selected && (!detail.bookingId || detail.bookingId === bookingId) &&
    (!detail.customer || detail.customer === owner) ? detail : null;
  const confirmed = receipt?.status === "Paid" || receipt?.status === "Successful" || receipt?.status === "Refunded";
  const summaryRow: CustomerPayment | null = receipt ? { ...receipt, customer: receipt.customer ?? owner ?? "",
    bookingId: receipt.bookingId || bookingId || "" } : null;
  const openDetails = (id: string) => {
    if (mutation.current) return;
    checking.current = null;
    if (id && (!validPaymentId(id) || (id === selected && request.current))) return;
    request.current?.abort();
    request.current = null;
    if (linkedId && id !== linkedId) navigate(location.pathname, { replace: true, state: null });
    setDetail(null);
    setDetailError("");
    setPaymentError("");
    setReportId(null);
    setSelected(id);
    setRevision(n => n + 1);
  };

  const applyPayment = useCallback((row: CustomerPaymentDetails) => {
    if ((row.customer && row.customer !== owner) || (row.bookingId && row.bookingId !== bookingId)) {
      throw new Error("Payment ownership could not be verified.");
    }
    setDetail(row);
    if (row.customer && row.bookingId) syncPayment({ ...row, customer: row.customer, bookingId: row.bookingId });
  }, [bookingId, owner, syncPayment]);

  const mutation = useRef<AbortController | null>(null);
  const checking = useRef<CustomerPayment | null>(null);
  useEffect(() => () => { mutation.current?.abort(); }, []);
  useEffect(() => {
    if (validPaymentId(linkedId) && !mutation.current) {
      setSelected(linkedId);
      setPaymentError("");
      setReportId(null);
    }
  }, [linkedId, location.key]);

  const canReport = complete && session?.role === "customer" && booking && booking.customerId === session.userId &&
    eligibleRental(booking) && receipt?.type === "Rental" && payment?.type === "Rental" &&
    receipt.method && receipt.method === payment.method && receipt.amount === rentalTotal(booking) &&
    receipt?.status === "Pending" && payment?.status === "Pending" && receipt.customer === owner &&
    receipt.bookingId === bookingId && receipt.amount != null && receipt.amount === payment.amount;

  const handlePaymentStatusUpdate = async (id: string) => {
    if (mutation.current || request.current || !canReport || id !== selected || !validPaymentId(id)) return;
    const controller = new AbortController();
    mutation.current = controller;
    const token = getAuthToken();
    setUpdatingPaymentId(id);
    setPaymentError("");
    let sent = false;
    let acknowledged = false;
    const timer = window.setTimeout(() => controller.abort(), 20000);
    const submit = async () => {
      const [current, rental] = await Promise.all([
        getCustomerPaymentById(id, controller.signal),
        getCustomerBookingById(booking.id, controller.signal, session.userId),
      ]);
      controller.signal.throwIfAborted();
      if (token !== getAuthToken()) return;
      if (rental.customerId !== session.userId || !eligibleRental(rental) || rentalTotal(rental) !== receipt.amount) {
        billing.refresh();
        throw new Error("Booking details changed. Review the latest booking before continuing.");
      }
      if (current.status !== "Pending" || current.customer !== owner || current.bookingId !== bookingId ||
          current.type !== "Rental" || current.amount !== receipt.amount || current.method !== receipt.method) {
        applyPayment(current);
        throw new Error("Payment information changed. Review the latest details before continuing.");
      }
      sent = true;
      const response = await updateCustomerPaymentStatus(current.id, { status: "Failed" }, controller.signal);
      if (response && (response.customer !== owner || response.bookingId !== bookingId ||
          response.amount !== current.amount || response.type !== current.type || response.method !== current.method)) {
        throw new Error("Payment update did not match the selected record. Checking history.");
      }
      acknowledged = true;
    };
    try {
      if (navigator.locks) {
        await navigator.locks.request("evhub-customer-payment", { ifAvailable: true }, async lock => {
          if (!lock) throw new Error("Another payment operation is in progress.");
          await submit();
        });
      } else await submit();
    } catch (err) {
      if (token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to check the payment.");
        return;
      }
      const message = err instanceof Error ? err.message : "Unable to update payment status.";
      setPaymentError(message);
      toast("warning", "Payment update could not be confirmed", message);
    } finally {
      window.clearTimeout(timer);
      mutation.current = null;
      setUpdatingPaymentId(null);
      if (sent && token === getAuthToken()) {
        // Reconcile even after a lost response. Never repeat the PATCH.
        checking.current = acknowledged ? payment : null;
        setDetail(null);
        setDetailError("");
        window.dispatchEvent(new Event("customer-billing-updated"));
      }
    }
  };

  useEffect(() => {
    if (checking.current && !loading && (!payment || error)) {
      checking.current = null;
      toast("warning", "Update received", "Payment history could not confirm the latest status. Refresh before continuing.");
    }
  }, [payment, loading, error, toast]);

  useEffect(() => {
    setDetail(null);
    setDetailError("");
    if (!validPaymentId(selected) || !bookingId || !owner) return;
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    const start = window.setTimeout(async () => {
      const timeout = window.setTimeout(() => {
        if (!signal.aborted) setDetailError("Payment details timed out. Please retry.");
        controller.abort();
      }, 20000);
      try {
        const row = await getCustomerPaymentById(selected, signal);
        if (signal.aborted) return;
        applyPayment(row);
        const expected = checking.current;
        if (expected) {
          checking.current = null;
          if (row.id === expected.id && row.status === "Failed" && payment?.status === "Failed" &&
              row.customer === expected.customer && row.bookingId === expected.bookingId &&
              row.amount === expected.amount && payment.amount === expected.amount && row.method === expected.method)
            toast("success", "Payment status updated", "The payment is marked Failed.");
          else setPaymentError("Update received, but the latest payment does not confirm the change.");
        }
      } catch (err) {
        if (signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          logout();
          toast("warning", "Session expired", "Sign in again to view payment details.");
          return;
        }
        setDetailError(err instanceof TypeError ? "Could not connect. Check your network, CORS or the API tunnel."
          : err instanceof Error ? err.message : "Unable to retrieve payment details.");
      } finally {
        if (checking.current && request.current === controller) {
          checking.current = null;
          setPaymentError("Update received, but the latest details could not be loaded. Refresh before continuing.");
        }
        window.clearTimeout(timeout);
        if (request.current === controller) request.current = null;
      }
    }, 0);
    return () => {
      window.clearTimeout(start);
      controller.abort();
      if (request.current === controller) request.current = null;
    };
  }, [selected, bookingId, owner, revision, updated, applyPayment, logout, toast, payment?.status, payment?.amount]);
  const methods = [...new Set(rows.flatMap(p => p.method ? [p.method] : []))];
  const types = [...new Set(rows.flatMap(p => p.type ? [p.type] : []))];
  const statuses = [...new Set(rows.flatMap(p => p.status ? [p.status] : []))];
  const [start, end] = dateBounds(range, from, to);
  const invalidRange = Boolean(start && end && start > end);
  const search = query.trim().toLowerCase();
  const filtered = !complete ? rows : rows.filter(p =>
    (!tab || p.status === tab) && (!method || p.method === method) && (!category || p.type === category) &&
    (!start || (p.date && p.date >= start)) && (!end || (p.date && p.date <= end)) &&
    [p.id, p.bookingId].some(id => id.toLowerCase().includes(search)));
  const refunds = rows.filter(p => p.status === "Refunded");
  const breakdown = classified && rows.every(p => p.type && p.amount != null) ? types.map(type => ({
    type, paid: sum(paid.filter(p => p.type === type)), pending: sum(pending.filter(p => p.type === type)),
    refunded: sum(refunds.filter(p => p.type === type)),
  })).filter(item => item.paid != null || item.pending != null || item.refunded != null) : [];
  const failed = rows.filter(p => p.status === "Failed");
  const last = classified && paid.every(p => p.date) && paid[0]?.date !== paid[1]?.date ? paid[0] : undefined;
  const count = (list: typeof rows, label: string) => classified ? list.length + " " + label : "Unavailable";
  const cards = [
    { label: "Total paid", amount: billing.paidAmount, hint: count(paid, "successful"), icon: CheckCircle2, accent: "accent-green" },
    { label: "Pending amount", amount: billing.pendingAmount, hint: count(pending, "pending"), icon: AlertTriangle, accent: "accent-red" },
    { label: "Payments marked refunded", amount: null, display: classified ? String(refunds.length) : "-", hint: "Payment records", icon: Wallet, accent: "" },
    { label: "Last paid", amount: last?.amount, hint: last?.date ? formatDate(last.date) : "Unavailable", icon: CreditCard, accent: "accent-blue" },
  ];
  const refresh = () => {
    openDetails(""); setTab(""); setQuery(""); setMethod(""); setCategory(""); setRange("");
    billing.refresh();
  };
  const payable = new Set(ledger?.complete ? [...ledger.bookings.values()]
    .filter(b => eligibleRental(b) && !ledger.blocked.has(b.id)).map(b => b.id) : []);
  return (
    <>
      <PageHeader eyebrow="Billing" title="Payments & invoices"
        subtitle={updated ? "Last updated " + updated.toLocaleString("en-IN") : "Your payment history and booking charges"}
        actions={<>
          <button className="btn btn-primary btn-sm" disabled={loading || !payable.size} onClick={() => billing.setCheckout("")}>
            <CreditCard size={14} /> Pay now
          </button>
          <button className="btn btn-ghost btn-sm" disabled={loading} onClick={refresh}>
          <RefreshCcw size={14} className={loading ? "spin" : ""} /> {error ? "Retry" : "Refresh payments"}
          </button></>} />
      {error && <div className="form-error boxed" role="alert">{error} <Link to="/login" state={{ role: "customer" }}>Sign in</Link></div>}
      {ledger && !complete && <div className="info-strip" role="alert">Some records could not be verified. Only verified bookings are shown. Totals, filtering and export are unavailable.</div>}
      <div className="stat-grid" aria-busy={loading}>
        {cards.map(card => <div key={card.label} className={"stat-card " + card.accent}>
          <span className="stat-icon"><card.icon size={16} /></span>
          <div className="stat-copy"><span className="stat-label">{card.label}</span>
            {loading ? <span className="img-skeleton" style={{ position: "relative", display: "block", width: 84, height: 24 }} /> :
              <><b className="stat-value">{card.display ?? money(card.amount)}</b><span className="stat-foot">{card.hint}</span></>}
          </div>
        </div>)}
      </div>
      <div className="grid-main-side">
        <div style={{ minWidth: 0 }}>
          {complete && rows.length > 0 && <>
            <div className="toolbar">
              <Tabs active={tab} onChange={setTab} tabs={[{ id: "", label: "All", count: rows.length },
                ...statuses.map(status => ({ id: status, label: status, count: rows.filter(p => p.status === status).length }))]} />
              <button className="btn btn-ghost btn-sm" disabled={!filtered.length} onClick={() => downloadSummary(filtered)} title="Export filtered payment history as a personal CSV summary"><Download size={13} /> Statement</button>
            </div>
            <div className="toolbar">
              <SearchInput value={query} onChange={setQuery} placeholder="Payment or booking ID" />
              <select aria-label="Payment method" value={method} onChange={e => setMethod(e.target.value)}>
                <option value="">All methods</option>{methods.map(m => <option key={m}>{m}</option>)}
              </select>
              <select aria-label="Payment category" value={category} onChange={e => setCategory(e.target.value)}>
                <option value="">All categories</option>{types.map(t => <option key={t}>{t}</option>)}
              </select>
              <select aria-label="Payment date" value={range} onChange={e => setRange(e.target.value)}>
                <option value="">All dates</option><option value="1">Today</option><option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option><option value="month">This month</option>
                <option value="3m">Last 3 months</option><option value="6m">Last 6 months</option><option value="custom">Custom range</option>
              </select>
              {range === "custom" && <>
                <label>From <input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
                <label>To <input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
              </>}
            </div>
          </>}
          {invalidRange && <p role="alert">End date must be on or after the start date.</p>}
          {loading ? <TableSkeleton label="Loading payments..." /> : ledger &&
            <DataTable<CustomerPayment> key={JSON.stringify([tab, query, method, category, range, from, to])} rows={filtered}
              empty={<EmptyState title={rows.length ? "No matching payments" : complete ? "No payments yet" : "No verified payments"} message={rows.length ? "Try different filters." : "Payment records will appear here when available."} icon={Wallet} />}
              columns={[
                { key: "id", label: "Payment", render: p => <div><strong>{p.id}</strong><small className="muted tiny" style={{ display: "block" }}>{p.bookingId}</small></div> },
                { key: "type", label: "Type", render: p => <span className="mini-tag">{p.type ?? "—"}</span> },
                { key: "amount", label: "Amount", render: p => <b>{money(p.amount)}</b> },
                { key: "method", label: "Method", render: p => p.method ?? "—" },
                { key: "date", label: "Date", render: p => p.date ? formatDate(p.date) : "—" },
                { key: "status", label: "Status", render: p => p.status ? <StatusBadge status={p.status} /> : "—" },
                { key: "action", label: "Actions", render: p => <div className="table-actions">
                  {(p.status === "Pending" || (p.status === "Failed" && payable.has(p.bookingId))) && p.type === "Rental" &&
                    <button className="btn btn-primary" disabled={!!updatingPaymentId}
                      onClick={() => p.status === "Pending" ? openDetails(p.id) : billing.setCheckout(p.bookingId)}>
                      {p.status === "Pending" ? "Check status" : "Retry payment"}
                    </button>}
                  <button className="icon-btn" disabled={!validPaymentId(p.id) || (p.id === selected && !detailError && !receipt)} onClick={() => openDetails(p.id)} aria-label={"View Payment Details " + p.id} title="View Payment Details"><Eye size={14} /></button>
                </div> },
              ]} />}
          {ledger && <div className="card" style={{ marginTop: 14 }}>
            <div className="card-head"><h3>Paid by month</h3></div>
            <div className="card-body"><PaymentTrend /></div>
            {breakdown.length > 0 && <>
              <div className="card-head"><h3>Payments by category</h3></div>
              <div className="card-body"><PaymentCategoryChart data={breakdown} /></div>
            </>}
          </div>}
        </div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>Payment methods</h3><p>Used in payment history</p></div><LockKeyhole size={15} className="muted" /></div>
            <div className="card-body">
              {methods.map(m => <div className="task-card" key={m} style={{ marginBottom: 7 }}><div className="task-top"><span className="task-type-icon"><CreditCard size={14} /></span><strong>{m}</strong></div></div>)}
              <button className="btn btn-ghost btn-block btn-sm" disabled><Plus size={13} /> Add method unavailable</button>
            </div>
          </div>
          <div className="card"><div className="card-head"><h3>Billing summary</h3><Wallet size={15} className="muted" /></div>
            <div className="card-body"><div className="detail-list">
              <div><span>Failed payments</span><b>{classified ? failed.length : "—"}</b></div>
              {types.map(type => <div key={type}><span>{type} · paid</span><b>{money(rows.every(p => p.type) ? sum(paid.filter(p => p.type === type)) : null)}</b></div>)}
              <div><span>Outstanding balance</span><b>Unavailable</b></div>
              <div><span>Upcoming payment</span><b>Unavailable</b></div>
              <div><span>Next due date</span><b>Unavailable</b></div>
              <div><span>Deposits held</span><b>Unavailable</b></div>
            </div></div>
          </div>
          <div className="info-strip"><ShieldCheck size={15} /><span>Requests are recorded without transferring funds. Official invoices are unavailable. Statements are personal summaries.</span></div>
        </aside>
      </div>
      <Modal open={!!selected} onClose={() => openDetails("")} title="Payment details"
        subtitle="Personal summary only" size="lg" icon={FileText}
        footer={<>
          <button className="btn btn-ghost" disabled={!!updatingPaymentId} onClick={() => openDetails("")}><X size={14}/> Close</button>
          <button className="btn btn-primary" disabled={!!updatingPaymentId || (!receipt && !detailError && loading)} onClick={() => payment ? openDetails(selected) : billing.refresh()}>
            <RefreshCw size={14}/> {detailError || (!payment && !loading) ? "Retry" : "Refresh Details"}
          </button>
          {summaryRow && complete && confirmed && <button className="btn btn-ghost" onClick={() => downloadSummary([summaryRow])}>
            <Download size={14}/> Download summary
          </button>}
          {receipt && canReport &&
            <button className="btn btn-danger" disabled={updatingPaymentId !== null} onClick={() => setReportId(receipt.id)}>
              <RefreshCw size={14} className={updatingPaymentId ? "spin" : ""}/>
              {updatingPaymentId === receipt.id ? "Updating payment status..." : "Report failed payment"}
            </button>}
        </>}>
        {paymentError && <div role="alert" className="form-error boxed" style={{ marginBottom: 12 }}>
          <span>{paymentError}</span>
        </div>}
        {detailError || (!payment && !loading) ? <div role="alert" className="form-error boxed">
          <span>{detailError || error || "Payment details are unavailable."}</span>
        </div> : !receipt ? <div role="status" className="skeleton-loader">
          <RefreshCw size={16} className="spin"/> Loading payment details...
        </div> : <div className="grid-2" style={{overflowWrap:"anywhere"}}>
          <section className="card card-pad">
            <h3>Payment overview</h3>
            <div className="detail-list">
              <div><span>Payment ID</span><b>{receipt.id}</b></div>
              <div><span>Booking ID</span>{bookingId ? <Link className="link-btn" to="/customer/bookings" state={{ detailsId: bookingId }}>{bookingId} - View booking details</Link> : <b>Unavailable</b>}</div>
              <div><span>Customer</span><b>{receipt.customer ?? owner ?? "Unavailable"}</b></div>
              <div><span>Payment type</span><b>{receipt.type ?? "Unavailable"}</b></div>
              <div><span>Payment amount</span><b>{receipt.amount == null ? "Unavailable" : money(receipt.amount)}</b></div>
              <div><span>Payment status</span>{receipt.status ? <StatusBadge status={receipt.status}/> : <b>Unavailable</b>}</div>
            </div>
            <h3>Transaction information</h3>
            <div className="detail-list">
              <div><span>Payment method</span><b>{receipt.method ?? "Unavailable"}</b></div>
              <div><span>Payment date</span><b>{receipt.date ? formatDate(receipt.date) : "Unavailable"}</b></div>
            </div>
            <p className="muted tiny">The payment API does not return a transaction ID, transaction reference or last updated date.</p>
            {receipt.status === "Refunded" && <>
              <h3>Refund information</h3>
              <p className="info-strip">Marked refunded by the backend. Refund amount, date and reference are not returned by this API.</p>
            </>}
          </section>
          <section className="card card-pad">
            <h3>Associated booking</h3>
            {booking && <>
              {booking.bikeImage && <BikeImage src={booking.bikeImage} alt={booking.bikeName ?? "Bike"}/>}
              <div className="detail-list">
                {Object.entries({
                  "Booking ID": receipt.bookingId || bookingId,
                  "Bike name": booking.bikeName,
                  "Rental plan": booking.plan,
                  "Rental duration": rentalDuration(booking),
                  "Rental start": booking.start,
                  "Rental end": booking.end,
                  "Booking status": booking.status,
                  "Pickup location": booking.hubId,
                  "Delivery location": ["Home delivery", "Doorstep delivery"].includes(booking.fulfilment ?? "") ? booking.address : null,
                }).map(([label, value]) => value ? <div key={label}><span>{label}</span>
                  {label === "Booking status" ? <StatusBadge status={String(value)}/> :
                    label === "Rental start" || label === "Rental end" ? <b>{formatDate(String(value))}</b> : <b>{value}</b>}
                </div> : null)}
              </div>
              <h3>Booking charges</h3>
              <div className="detail-list">
                <div><span>Booking amount</span><b>{money(booking.amount)}</b></div>
                <div><span>Security deposit</span><b>{money(booking.deposit)}</b></div>
                <BookingBalance booking={booking}/>
                {booking.driverCharge != null && <div><span>Driver charges</span><b>{money(booking.driverCharge)}</b></div>}
                {booking.driverId && <AssignedDriverDetails id={booking.driverId}/>}
              </div>
              <p className="muted tiny">The payment API returns one payment amount and no amount breakdown. These booking figures come from your verified booking and may overlap. They are not added to the payment amount.</p>
            </>}
            {!booking && <>
              <p className="muted">No verified booking details for this payment.</p>
              <div className="detail-list">
                <div><span>Booking ID</span><b>{receipt.bookingId || "Unavailable"}</b></div>
              </div>
            </>}
          </section>
        </div>}
      </Modal>
      <ConfirmModal open={reportId !== null} onClose={() => setReportId(null)}
        onConfirm={() => { if (reportId) void handlePaymentStatusUpdate(reportId); }}
        title="Report a failed payment?"
        message={`Payment ${reportId ?? ""} will be marked Failed. Confirm only if your payment provider reported failure. This does not cancel a transfer or issue a refund.`}
        confirmLabel="Confirm failure" tone="danger" />
    </>
  );
}

export function CustomerMembership() {
  const { db, setMembership } = useApp();
  const customer = useCustomer();
  const [selected, setSelected] = useState<string | null>(null);
  const current = db.membershipPlans.find((m) => m.name === customer.membership);
  const { paid, sum, rows } = useCustomerPayments();
  const membershipPaid = rows.every(p => p.type) ? sum(paid.filter(p => p.type === "Membership")) : null;
  return (
    <>
      <PageHeader eyebrow="Membership" title="Ride more, pay less" subtitle="Membership discounts are applied automatically at checkout. Activation is simulated in this prototype." actions={<span className="chip chip-yellow"><Sparkles size={12} /> {current ? `${current.name} active` : "No active plan"}</span>} />
      <div className="membership-spotlight" style={{ marginBottom: 16 }}>
        <div className="between"><div><div className="eyebrow">Member benefits</div><h3>{current ? `You're on ${current.name}` : "Unlock the full rider experience"}</h3><p>{current ? `${current.discount} · ${current.perks[0]} is already applied to eligible bookings.` : "Save on every rental with priority swaps, free deliveries and dedicated support."}</p></div><div style={{ textAlign: "right" }}><div style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800 }}>{current ? currency(current.price) : "—"}<span style={{ fontSize: 11, fontWeight: 500 }}>{current ? ` / ${current.period}` : ""}</span></div>{current && <button className="btn btn-ghost btn-sm" onClick={() => { setMembership("None"); }}>Cancel plan</button>}</div></div>
      </div>
      <div className="member-grid">
        {db.membershipPlans.map((m) => (
          <article className={`member-card ${customer.membership === m.name ? "current" : ""}`} key={m.id}>
            {m.popular && <span className="member-badge">Most popular</span>}
            <h3>{m.name}</h3><p>{m.discount}</p>
            <div className="member-price"><b>{currency(m.price)}</b><span> / {m.period}</span></div>
            <ul className="member-perks">{m.perks.map((p) => <li key={p}><Check size={12} /> {p}</li>)}</ul>
            {customer.membership === m.name ? <button className="btn btn-secondary" disabled><CheckCircle2 size={14} /> Current plan</button> : <button className="btn btn-primary" onClick={() => setSelected(m.name)}>Activate {m.name}</button>}
          </article>
        ))}
      </div>
      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card"><div className="card-head"><div><h3>How membership savings work</h3><p>Demo calculation</p></div><Wallet size={16} className="muted" /></div><div className="card-body">
          <div className="detail-list"><div><span>Current plan</span><b>{customer.membership}</b></div><div><span>Membership payments</span><b>{money(membershipPaid)}</b></div><div><span>Average monthly rentals</span><b>{customer.trips} trips</b></div><div><span>Estimated monthly saving</span><b className="green-text">{currency(customer.membership === "None" ? 0 : 1280)}</b></div><div><span>Membership fee</span><b>{current ? currency(current.price) : "—"}</b></div><div><span>Net value</span><b className="green-text">{currency(customer.membership === "None" ? 0 : 681)}</b></div></div>
          <div className="demo-notice compact" style={{ marginTop: 10 }}><ShieldCheck size={13} /><span>Plan activation, renewal and cancellation are simulated and persist locally.</span></div>
        </div></div>
        <div className="card"><div className="card-head"><div><h3>Member perks</h3><p>Available across the network</p></div><Gift size={16} style={{ color: "var(--yellow-dark)" }} /></div><div className="card-body">
          {[{ icon: BatteryCharging, title: "Priority battery swaps", text: "Reserved packs at every hub." }, { icon: Truck, title: "Free doorstep delivery", text: "Included on eligible plans." }, { icon: Headphones, title: "Dedicated support", text: "Faster demo response times." }, { icon: ShieldCheck, title: "Free health checks", text: "Monthly inspection included." }].map((p) => <div className="activity-item" key={p.title}><span className="activity-icon yellow"><p.icon size={13} /></span><div className="activity-copy"><strong>{p.title}</strong><p>{p.text}</p></div><CheckCircle2 size={14} style={{ color: "var(--green)" }} /></div>)}
        </div></div>
      </div>
      <ConfirmModal open={Boolean(selected)} onClose={() => setSelected(null)} onConfirm={() => { if (selected) setMembership(selected); setSelected(null); }} title={`Activate ${selected}?`} message="This changes your local demo plan only. No payment will be taken." confirmLabel="Activate plan" tone="primary" />
      <DemoNotice />
    </>
  );
}

export function CustomerOffers() {
  return <>
    <PageHeader eyebrow="Savings" title="Offers & coupons" subtitle="Enter a promo code during booking to check eligibility." />
    <div className="card card-pad">
      <h3>Check a promo code</h3>
      <p className="muted">Choose a bike and rental dates, then apply your code. Review the discount in your booking estimate before paying.</p>
      <Link to="/pricing" className="btn btn-primary">View rental plans <ArrowRight size={14} /></Link>
    </div>
  </>;
}

export function CustomerRewards() {
  const { toast } = useApp();
  const customer = useCustomer();
  const [points, setPoints] = useState(customer.trips * 120 + 250);
  const [redeemed, setRedeemed] = useState<string[]>([]);
  const rewards = [
    { id: "R-1", title: "₹200 ride credit", cost: 500, icon: Wallet, detail: "Applied to your next rental." },
    { id: "R-2", title: "Free doorstep delivery", cost: 300, icon: Truck, detail: "One-way delivery on your next booking." },
    { id: "R-3", title: "500 extra kilometres", cost: 800, icon: Gauge, detail: "Extended fair-use range for 30 days." },
    { id: "R-4", title: "Ride+ month upgrade", cost: 1500, icon: Crown, detail: "One month of Ride+ benefits." },
    { id: "R-5", title: "Priority swap voucher", cost: 250, icon: BatteryCharging, detail: "Skip the queue at any hub." },
    { id: "R-6", title: "Helmet upgrade", cost: 400, icon: ShieldCheck, detail: "Premium helmet for one rental." },
  ];
  const redeem = (id: string, cost: number, title: string) => {
    if (points < cost) { toast("error", "Not enough points", "Keep riding to unlock this reward."); return; }
    setPoints((p) => p - cost); setRedeemed([...redeemed, id]);
    toast("success", "Reward redeemed", `${title} is ready in your demo wallet.`);
  };
  return (
    <>
      <PageHeader eyebrow="Loyalty" title="Rewards & wallet" subtitle="Earn points for every completed ride and redeem them against credits, swaps and extras." actions={<span className="chip chip-yellow"><Star size={12} fill="currentColor" /> {points.toLocaleString("en-IN")} points</span>} />
      <div className="stat-grid">
        {[{ label: "Available points", value: points.toLocaleString("en-IN"), icon: Star }, { label: "Lifetime points", value: (points + 2400).toLocaleString("en-IN"), icon: Gift }, { label: "Rider tier", value: customer.trips > 20 ? "Gold" : customer.trips > 10 ? "Silver" : "Bronze", icon: Crown }, { label: "Rewards redeemed", value: redeemed.length, icon: CheckCircle2 }].map((s, i) => (
          <div className={`stat-card ${i === 1 ? "accent-green" : i === 2 ? "accent-blue" : ""}`} key={s.label}><span className="stat-icon"><s.icon size={16} /></span><div className="stat-copy"><span className="stat-label">{s.label}</span><b className="stat-value">{s.value}</b><span className="stat-foot"><span>Demo wallet</span></span></div></div>
        ))}
      </div>
      <div className="grid-main-side">
        <div>
          <div className="card"><div className="card-head"><div><h3>Redeem your points</h3><p>Rewards are demonstration benefits</p></div><Gift size={16} style={{ color: "var(--yellow-dark)" }} /></div><div className="card-body"><div className="grid-2">
            {rewards.map((r) => { const isDone = redeemed.includes(r.id); return (
              <div className={`reward-card ${points < r.cost && !isDone ? "locked" : ""}`} key={r.id}>
                <span className="reward-icon"><r.icon size={17} /></span><strong>{r.title}</strong><small>{r.detail}</small>
                <div className="between" style={{ marginTop: 8 }}><span className="mini-tag">{r.cost} pts</span><button className="btn btn-primary btn-sm" disabled={isDone || points < r.cost} onClick={() => redeem(r.id, r.cost, r.title)}>{isDone ? <><Check size={12} /> Redeemed</> : "Redeem"}</button></div>
              </div>
            ); })}
          </div></div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Points activity</h3><p>How you earned this month</p></div><Star size={16} className="muted" /></div><div className="card-body">
            {[{ title: "Completed 5 rides", pts: "+600", date: "This month" }, { title: "Referred a friend", pts: "+250", date: "Last week" }, { title: "Rated a rental", pts: "+50", date: "Last week" }, { title: "Monthly streak bonus", pts: "+120", date: "1 Mar" }].map((a) => <div className="activity-item" key={a.title}><span className="activity-icon yellow"><Star size={13} /></span><div className="activity-copy"><strong>{a.title}</strong><small>{a.date}</small></div><b className="green-text" style={{ fontSize: 11 }}>{a.pts}</b></div>)}
          </div></div>
        </div>
        <div className="stack">
          <div className="membership-spotlight"><div className="eyebrow">Gold tier</div><h3>You're {Math.max(0, 8 - customer.trips)} rides from Platinum</h3><p>Complete rides to unlock a free monthly inspection, priority support and 15% off all plans.</p><div className="data-bar" style={{ background: "rgba(17,17,17,.15)", marginTop: 8 }}><i style={{ width: `${Math.min(100, customer.trips * 3.4)}%`, background: "#111" }} /></div></div>
          <div className="card"><div className="card-head"><div><h3>Refer & earn</h3><p>₹250 for you, ₹250 for them</p></div><Gift size={16} className="muted" /></div><div className="card-body"><div className="otp-ticket" style={{ margin: 0, maxWidth: "100%" }}><span>Your referral code</span><div style={{ marginBottom: 0 }}><b style={{ width: "auto", padding: "0 10px" }}>ROHAN250</b></div><small>Simulated referral reward.</small></div><button className="btn btn-ghost btn-sm btn-block" style={{ marginTop: 8 }} onClick={() => { navigator.clipboard?.writeText("ROHAN250"); toast("success", "Referral code copied", "Share ROHAN250 to earn demo points."); }}><Send size={13} /> Copy & share</button></div></div>
          <div className="info-strip"><Info size={15} /><span>Points, tiers and rewards are frontend demonstrations and have no monetary value.</span></div>
        </div>
      </div>
    </>
  );
}

export function CustomerKyc() {
  const { session, submitKyc } = useApp();
  const customer = useCustomer();
  const [docType, setDocType] = useState("Driving licence");
  const [fileName, setFileName] = useState("");
  const statusTone = customer.kycStatus === "Verified" ? "green" : customer.kycStatus === "Rejected" ? "red" : "";
  return (
    <>
      <PageHeader eyebrow="Verification" title="Documents & KYC" subtitle="A licence and government ID are required before riding. Uploads are stored as demonstration file names only." actions={<span className="chip"><ShieldCheck size={12} /> KYC {customer.kycStatus.toLowerCase()}</span>} />
      <div className={`kyc-banner ${statusTone}`}>
        <span>{customer.kycStatus === "Verified" ? <CheckCircle2 size={19} /> : customer.kycStatus === "Rejected" ? <AlertTriangle size={19} /> : <AlertTriangle size={19} />}</span>
        <div style={{ flex: 1 }}><h4>{customer.kycStatus === "Verified" ? "Your identity is verified" : customer.kycStatus === "Rejected" ? "Your documents need attention" : "Verification is pending"}</h4><p>{customer.kycStatus === "Verified" ? "You can book any bike in the demo fleet. Documents are marked verified by an admin." : "An admin reviews submissions in the demo KYC queue. Upload a clear demo licence to continue."}</p></div>
        <StatusBadge status={customer.kycStatus} />
      </div>
      <div className="grid-main-side">
        <div>
          <div className="card"><div className="card-head"><div><h3>Upload a demonstration document</h3><p>Do not upload real Aadhaar, PAN or personal identity documents</p></div><FileCheck2 size={17} className="muted" /></div><div className="card-body">
            <label className="field"><span className="field-label">Document type</span><select value={docType} onChange={(e) => setDocType(e.target.value)}><option>Driving licence</option><option>Government ID</option><option>Address proof</option><option>Delivery partner ID (optional)</option></select></label>
            <label className="upload-zone">
              <input type="file" accept="image/*,.pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) setFileName(f.name); }} />
              <UploadCloud size={23} /><strong>{fileName || "Choose a demo file or drop it here"}</strong><small>PNG, JPG or PDF · max 5 MB · never sent to a server</small>
            </label>
            <div className="row"><button className="btn btn-primary" disabled={!fileName} onClick={() => { submitKyc(docType, fileName); setFileName(""); }}><UploadCloud size={15} /> Submit for review</button><button className="btn btn-ghost" onClick={() => { submitKyc(docType, "demo-licence-front.pdf"); }}>Use demo sample</button></div>
            <div className="demo-notice" style={{ marginTop: 12 }}><ShieldCheck size={14} /><span>Prototype privacy: only the selected file's name is stored locally. Files are never uploaded, read or transmitted.</span></div>
          </div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Submitted documents</h3><p>{customer.documents.length} document(s) in your demo profile</p></div><span className="chip">{customer.kycStatus}</span></div><div className="card-body"><div className="doc-grid">
            {customer.documents.map((d) => <div className="doc-card" key={d.type + d.name}><span className="doc-icon"><FileText size={15} /></span><div><strong>{d.type}</strong><small>{d.name}</small><StatusBadge status={d.status} /></div></div>)}
            {!customer.documents.length && <EmptyState title="No documents yet" message="Upload a demo licence to start the verification workflow." icon={UploadCloud} />}
          </div></div></div>
        </div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>Profile verification</h3><p>{session?.name}</p></div><User size={15} className="muted" /></div><div className="card-body"><div className="detail-list"><div><span>Customer ID</span><b>{customer.id}</b></div><div><span>Phone</span><b>{customer.phone}</b></div><div><span>Email</span><b>{customer.email}</b></div><div><span>KYC status</span><StatusBadge status={customer.kycStatus} /></div><div><span>Submitted</span><b>{customer.documents.length} docs</b></div><div><span>Verified on</span><b>{customer.kycStatus === "Verified" ? formatDate(customer.joined) : "—"}</b></div></div></div></div>
          <div className="card"><div className="card-head"><div><h3>Why we verify</h3><p>Safer rides for everyone</p></div><ShieldCheck size={16} style={{ color: "var(--green)" }} /></div><div className="card-body">{["Ensure every rider holds a valid licence", "Enable insurance and deposit protection", "Unlock delivery and cargo rental plans", "Keep the shared fleet secure"].map((x) => <div className="metric-row" key={x}><span><Check size={13} style={{ color: "var(--green)" }} /> {x}</span></div>)}</div></div>
          <div className="info-strip"><Headphones size={15} /><span>Verification questions? Raise a support request and our demo operations team will review it.</span></div>
        </aside>
      </div>
    </>
  );
}

export function CustomerRequests() {
  return <SupportDraft title="Service requests" topic="request" />;
}

export function CustomerComplaints() {
  return <SupportDraft title="Complaints" topic="complaint" />;
}

function SupportDraft({title, topic}: {title: string; topic: string}) {
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  return <>
    <PageHeader eyebrow="Support" title={title} subtitle={"Online " + topic + " submission and history are currently unavailable."} />
    <div className="card card-pad">
      <Field label="Prepare a message for support" hint="This draft stays on this page. Leave out passwords, OTPs and payment details.">
        <textarea rows={5} value={draft} onChange={e => { setDraft(e.target.value); setNotice(""); }} />
      </Field>
      <div className="row">
        <button className="btn btn-primary" disabled={!draft.trim()} onClick={async () => {
          try { await navigator.clipboard.writeText(draft); setNotice("Copied. Send this message to support for follow-up."); }
          catch { setNotice("Select and copy your message manually."); }
        }}>Copy draft</button>
        <Link to="/customer/support" className="btn btn-ghost">Help &amp; support</Link>
        {topic === "request" && <Link to="/customer/tracking" className="link-btn">Bike Repair &amp; Service</Link>}
      </div>
      <p role="status">{notice}</p>
    </div>
  </>;
}

export function CustomerSupport() {
  const { toast } = useApp();
  const [tab, setTab] = useState("help");
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([{ from: "agent", text: "Hi! I'm the EV Hub demo assistant. Ask about rentals, batteries, payments or returns." }]);
  const [faq, setFaq] = useState<number | null>(0);
  const faqs = [
    { q: "How do I extend my rental?", a: "Open Active Rental and choose Extend rental. Extra days are billed at your bike's daily rate in the demo." },
    { q: "Where is the nearest battery hub?", a: "Battery hubs shows all seven Hyderabad locations on a map with live demo battery stock." },
    { q: "Can I cancel a booking?", a: "Upcoming bookings can be cancelled from My bookings. Check Payments for confirmed refunds." },
    { q: "How long does KYC take?", a: "An admin reviews the pending queue in the demo workflow. Approvals update your KYC status locally." },
  ];
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    const userMessage = message.trim();
    setMessages((m) => [...m, { from: "user", text: userMessage }]);
    setMessage("");
    window.setTimeout(() => setMessages((m) => [...m, { from: "agent", text: "Thanks! In this prototype the support agent is simulated. Please raise a complaint or request so the demo operations team can track it." }]), 500);
  };
  return (
    <>
      <PageHeader eyebrow="Help centre" title="Support & help" subtitle="Find answers, raise a request or talk to our demo support team. Support workflows and chats are simulated." actions={<span className="chip"><span className="status-beacon" /> Support online</span>} />
      <div className="toolbar"><Tabs active={tab} onChange={setTab} tabs={[{ id: "help", label: "Help centre" }, { id: "chat", label: "Live chat (demo)" }, { id: "contact", label: "Contact" }]} /></div>
      {tab === "help" && <>
        <div className="grid-3" style={{ marginBottom: 14 }}>{[{ icon: MessageSquare, title: "Prepare a complaint", text: "Vehicle, battery, payment or delivery issues.", to: "/customer/complaints" }, { icon: FileText, title: "Prepare a request", text: "Extensions, invoices, hub changes and swaps.", to: "/customer/requests" }, { icon: BatteryCharging, title: "Battery assistance", text: "Swap points, range and doorstep swaps.", to: "/customer/hubs" }].map((c) => <Link to={c.to} className="card card-pad" key={c.title}><span className="feature-icon" style={{ width: 34, height: 34 }}><c.icon size={16} /></span><strong style={{ fontSize: 12 }}>{c.title}</strong><p className="muted tiny" style={{ marginTop: 3 }}>{c.text}</p><span className="text-link" style={{ marginTop: 7, display: "inline-flex" }}>Open <ArrowRight size={11} /></span></Link>)}</div>
        <div className="grid-2">
          <div className="card"><div className="card-head"><div><h3>Frequently asked</h3><p>Rental, KYC, battery and returns</p></div><Headphones size={16} className="muted" /></div><div className="card-body">{faqs.map((f, i) => <div className={`faq-item ${faq === i ? "open" : ""}`} key={f.q}><button className="faq-q" onClick={() => setFaq(faq === i ? null : i)}>{f.q}<ChevronDown size={15} /></button>{faq === i && <div className="faq-a">{f.a}</div>}</div>)}</div></div>
          <div className="card"><div className="card-head"><div><h3>Contact the team</h3><p>Demo contact channels</p></div><Phone size={16} className="muted" /></div><div className="card-body"><div className="detail-list"><div><span><Phone size={12} /> Support line</span><b>+91 40 4850 1100</b></div><div><span><Mail size={12} /> Email</span><b>support@evrentalhub.in</b></div><div><span><MapPin size={12} /> Head office</span><b>Madhapur, Hyderabad</b></div><div><span><Headphones size={12} /> Hours</span><b>7 AM – 10 PM daily</b></div></div><div className="row" style={{ marginTop: 10 }}><button className="btn btn-primary btn-sm" onClick={() => toast("info", "Call simulation", "No call placed. This is a frontend prototype.")}><Phone size={13} /> Call support</button><Link to="/customer/complaints" className="btn btn-ghost btn-sm"><MessageSquare size={13} /> Prepare a complaint</Link></div><div className="sos-card" style={{ marginTop: 10 }}><strong><LifeBuoy size={14} /> Roadside emergency?</strong><p>Use the SOS control in the corner. It is a demonstration only and contacts no emergency services.</p></div></div></div>
        </div>
      </>}
      {tab === "chat" && (
        <div className="card"><div className="card-head"><div><h3>Demo support assistant</h3><p>Simulated responses · no human agent is online</p></div><span className="chip"><span className="status-beacon" /> Demo</span></div><div className="card-body" style={{ minHeight: 280 }}>
          <div className="stack" style={{ maxHeight: 320, overflowY: "auto" }}>
            {messages.map((m, i) => <div key={i} style={{ alignSelf: m.from === "user" ? "flex-end" : "flex-start", maxWidth: "84%", background: m.from === "user" ? "var(--yellow-soft)" : "var(--surface-2)", border: "1px solid var(--border)", borderRadius: m.from === "user" ? "11px 11px 3px 11px" : "11px 11px 11px 3px", padding: "8px 10px", fontSize: 11.5, lineHeight: 1.5 }}>{m.text}</div>)}
          </div>
          <form onSubmit={send} className="promo-row" style={{ marginTop: 12 }}><input className="input-control" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ask about your rental…" /><button className="btn btn-primary" type="submit"><Send size={14} /> Send</button></form>
          <div className="demo-hint"><ShieldCheck size={13} /> Do not share personal data. Chat responses are simulated and chat history is not persisted.</div>
        </div></div>
      )}
      {tab === "contact" && (
        <div className="grid-2">
          <div className="card card-pad"><div className="eyebrow">Head office</div><h3 style={{ marginBottom: 8 }}>Visit EV Rental Hub</h3><div className="detail-list"><div><span>Address</span><b>Plot 24, Ayyappa Society, Madhapur, Hyderabad 500081</b></div><div><span>Phone</span><b>+91 40 4850 1100</b></div><div><span>Email</span><b>support@evrentalhub.in</b></div><div><span>Hours</span><b>Mon–Sun · 7 AM – 10 PM</b></div></div><div className="info-strip" style={{ marginTop: 11 }}><Info size={15} /><span>Address and contact details are demonstration data. Use the hubs page for interactive OpenStreetMap directions.</span></div></div>
          <div className="card card-pad"><div className="eyebrow">Send a message</div><h3 style={{ marginBottom: 10 }}>We'll route it to the right team</h3><label className="field"><span className="field-label">Subject</span><input className="input-control" placeholder="How can we help?" /></label><label className="field"><span className="field-label">Message</span><textarea rows={4} placeholder="Describe your question. Do not include sensitive data." /></label><button className="btn btn-primary" onClick={() => toast("success", "Message simulated", "Your demo message has been logged. No email was sent.")}><Send size={14} /> Send demo message</button></div>
        </div>
      )}
      <div style={{ marginTop: 14 }}><DemoNotice /></div>
    </>
  );
}

export function CustomerNotifications() {
  const { pending, pendingAmount, classified } = useCustomerPayments();
  return (
    <>
      <PageHeader eyebrow="Inbox" title="Notifications" subtitle="Review updates from your account." />
      {classified && pending.length > 0 && <Link className="info-strip" to="/customer/payments"><Wallet size={15} />{pending.length} pending payment(s) · {money(pendingAmount)}</Link>}
      <div className="grid-side-main">
        <div className="card card-pad"><Link to="/customer" className="link-btn">View account updates</Link></div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>Preferences</h3><p>Demo reminder channels</p></div><Bell size={15} className="muted" /></div><div className="card-body">{[{ label: "Rental reminders", checked: true }, { label: "Payment alerts", checked: true }, { label: "Offers & rewards", checked: true }, { label: "SMS notifications", checked: false }].map((p) => <div className="pref-row" key={p.label}><div><strong>{p.label}</strong><small>Simulated preference</small></div><PrefToggle initial={p.checked} /></div>)}</div></div>
          <div className="info-strip"><ShieldCheck size={15} /><span>No real push notifications or SMS messages are sent in this prototype.</span></div>
        </aside>
      </div>
    </>
  );
}

function PrefToggle({ initial }: { initial: boolean }) {
  const [value, setValue] = useState(initial);
  return <Toggle checked={value} onChange={setValue} />;
}

export function CustomerFeedback() {
  const { bikes, notice } = useRentalFleet();
  const { toast } = useApp();
  const customer = useCustomer();
  const [rating, setRating] = useState(0);
  const [bikeId, setBikeId] = useState("");
  const [comments, setComments] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const feedbacks = [
    { name: "Rohan Mehta", bike: "Astrid Glide", rating: 5, text: "Battery still had 38% after a full day of meetings. Doorstep handover was effortless." },
    { name: "Rohan Mehta", bike: "AMO Jaunty", rating: 4, text: "Lovely light bike for Madhapur traffic. Would prefer a slightly softer seat." },
  ];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) { toast("error", "Add a rating", "Select at least one star before submitting."); return; }
    try {
      await navigator.clipboard.writeText(rating + "/5 for " + (bikes.find(b => b.id === bikeId)?.name || "my ride") + " - " + comments);
    } catch {
      toast("warning", "Copy unavailable", "Select and copy your feedback manually.");
      return;
    }
    setSubmitted(true); setComments(""); setRating(0);
  };
  return (
    <>
      <PageHeader eyebrow="Your voice" title="Feedback" subtitle="Rate your rentals and help us improve the fleet. Copy your feedback to share with support." />
      <div className="grid-main-side">
        <div className="card"><div className="card-head"><div><h3>Rate your latest ride</h3><p>{customer.name}'s feedback demo</p></div><Star size={16} style={{ color: "var(--yellow-dark)" }} /></div><div className="card-body">
          {submitted ? <div className="booking-success"><span className="success-badge"><CheckCircle2 size={28} /></span><h3>Feedback copied</h3><p>Send your copied feedback to support for review.</p><button className="btn btn-ghost btn-sm" onClick={() => setSubmitted(false)}>Rate another ride</button></div> : (
            <form onSubmit={submit}>
              <label className="field"><span className="field-label">Select bike</span>{notice}<select required value={bikeId} onChange={(e) => setBikeId(e.target.value)}><option value="">Choose a bike</option>{bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo}</option>)}</select></label>
              <div className="form-section-label">Overall rating</div>
              <div className="row" style={{ marginBottom: 12 }}>{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} onClick={() => setRating(n)} style={{ border: 0, background: "none", padding: 2, color: n <= rating ? "var(--yellow-dark)" : "var(--border)" }} aria-label={`${n} star rating`}><Star size={29} fill={n <= rating ? "currentColor" : "none"} /></button>)}<span className="muted small">{rating ? `${rating}/5` : "Tap to rate"}</span></div>
              <label className="field"><span className="field-label">What went well? What could improve?</span><textarea rows={4} value={comments} onChange={(e) => setComments(e.target.value)} placeholder="Battery, comfort, delivery, support…" /></label>
              <button className="btn btn-primary" type="submit"><Send size={14} /> Copy feedback</button>
              <span className="muted tiny" style={{ marginLeft: 8 }}>No online submission</span>
            </form>
          )}
        </div></div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>Recent rider feedback</h3><p>From the demo dataset</p></div><span className="chip">{feedbacks.length} reviews</span></div><div className="card-body">{feedbacks.map((f, i) => <div className="feedback-item" key={i}><div className="between"><strong>{f.bike}</strong><span className="review-stars">{[1, 2, 3, 4, 5].map((s) => <Star key={s} size={11} fill={s <= f.rating ? "currentColor" : "none"} />)}</span></div><p>“{f.text}”</p><small>{f.name} · Verified demo rental</small></div>)}</div></div>
          <div className="card"><div className="card-head"><div><h3>Rating breakdown</h3><p>Aggregate demonstration scores</p></div><Star size={15} className="muted" /></div><div className="card-body">{[["Battery reliability", 96], ["Vehicle comfort", 89], ["Delivery punctuality", 94], ["Support responsiveness", 91]].map(([label, value]) => <div key={label as string} style={{ marginBottom: 9 }}><div className="split-label"><span>{label}</span><b>{value}%</b></div><div className="data-bar"><i style={{ width: `${value}%` }} /></div></div>)}</div></div>
          <div className="insight-strip"><Sparkles size={15} /><span>Complete a review and earn 50 demo reward points on your next ride.</span></div>
        </aside>
      </div>
    </>
  );
}

export function CustomerProfile() {
  const { profile, loading, error, refresh } = useCustomerPayments();
  if (!profile) return <div className="card card-body">{loading ? "Loading profile..." : error || "Profile unavailable."}
    {!loading && <button className="btn btn-ghost" onClick={refresh}>Retry</button>}</div>;
  return <ProfileSettings />;
}

function ProfileSettings() {
  const { paidAmount } = useCustomerPayments();
  const { session, theme, toggleTheme, updateCustomer, resetDemo, logout, toast, canInstall, installApp } = useApp();
  const customer = useCustomer();
  const [form, setForm] = useState({ name: customer.name, email: customer.email, phone: customer.phone, area: customer.area });
  const [resetOpen, setResetOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [prefs, setPrefs] = useState({ ride: true, offers: true, whatsapp: false });
  return (
    <>
      <PageHeader eyebrow="Account" title="Profile & settings" subtitle="Manage your rider details, preferences, theme and demo data. Changes persist in your browser." actions={<button className="btn btn-ghost btn-sm" onClick={() => toast("success", "Profile export simulated", "A demo profile summary has been prepared.")}><Download size={13} /> Export data</button>} />
      <div className="grid-side-main">
        <div>
          <div className="card"><div className="card-head"><div><h3>Personal information</h3><p>This data is stored locally for the demo</p></div><User size={16} className="muted" /></div><div className="card-body">
            <div className="profile-block"><span className="avatar lg">{customer.name.split(" ").map((n) => n[0]).join("")}</span><div style={{ flex: 1 }}><h3>{customer.name}</h3><p>{customer.id} · Rider since {formatDate(customer.joined)}</p><div className="row"><StatusBadge status={customer.kycStatus} /><span className="mini-tag">{customer.membership} member</span><span className="mini-tag">{customer.trips} rides</span></div></div></div>
            <form onSubmit={(e) => { e.preventDefault(); updateCustomer(customer.id, form); }}>
              <div className="form-row">
                <Field label="Full name" required><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                <Field label="Phone number" required><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^\d\s]/g, "").slice(0, 12) })} /></Field>
              </div>
              <div className="form-row">
                <Field label="Email address"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
                <Field label="Home area"><select value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>{["Madhapur", "Hitech City", "Gachibowli", "Jubilee Hills", "Banjara Hills", "Kukatpally", "Secunderabad", "Financial District"].map((a) => <option key={a}>{a}</option>)}</select></Field>
              </div>
              <div className="row"><button className="btn btn-primary" type="submit"><Save size={14} /> Save changes</button><button className="btn btn-ghost" type="button" onClick={() => setForm({ name: customer.name, email: customer.email, phone: customer.phone, area: customer.area })}>Reset</button><span className="muted tiny">Stored locally · session {session?.role}</span></div>
            </form>
          </div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Rider preferences</h3><p>Notification and display settings</p></div><Sparkles size={16} className="muted" /></div><div className="card-body">
            <div className="pref-row"><div><strong>Dark theme</strong><small>Switch the dashboard appearance</small></div><button className="btn btn-ghost btn-sm" onClick={toggleTheme}>{theme === "dark" ? "Use light theme" : "Use dark theme"}</button></div>
            {[{ key: "ride" as const, label: "Ride reminders", desc: "Return dates and battery alerts" }, { key: "offers" as const, label: "Offers & rewards", desc: "Membership and coupon updates" }, { key: "whatsapp" as const, label: "WhatsApp updates", desc: "Simulated channel preference" }].map((p) => <div className="pref-row" key={p.key}><div><strong>{p.label}</strong><small>{p.desc}</small></div><Toggle checked={prefs[p.key]} onChange={(v) => setPrefs({ ...prefs, [p.key]: v })} /></div>)}
            <div className="pref-row"><div><strong>Install EV Hub app</strong><small>Add the PWA to your home screen</small></div><button className="btn btn-primary btn-sm" onClick={installApp}>{canInstall ? "Install now" : "How to install"}</button></div>
          </div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Security & access</h3><p>Account access</p></div><LockKeyhole size={16} className="muted" /></div><div className="card-body">
            <div className="detail-list"><div><span>Authentication</span><b>Email and password</b></div><div><span>Role</span><b style={{ textTransform: "capitalize" }}>{session?.role}</b></div><div><span>Session storage</span><b>Local browser only</b></div><div><span>Last login</span><b>Today (demo)</b></div></div>
            <div className="row" style={{ marginTop: 10 }}><ResetAccessButton className="btn btn-ghost btn-sm"><LockKeyhole size={13} /> Reset password</ResetAccessButton><button className="btn btn-ghost btn-sm" onClick={() => setLogoutOpen(true)}>Sign out</button></div>
          </div></div>
        </div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>Account summary</h3><p>Rider snapshot</p></div></div><div className="card-body"><div className="detail-list"><div><span>Membership</span><b>{customer.membership}</b></div><div><span>Total rides</span><b>{customer.trips}</b></div><div><span>Total paid</span><b>{money(paidAmount)}</b></div><div><span>KYC</span><StatusBadge status={customer.kycStatus} /></div><div><span>Reward points</span><b>{(customer.trips * 120 + 250).toLocaleString("en-IN")}</b></div></div><Link to="/customer/kyc" className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 10 }}>Manage documents <ArrowRight size={12} /></Link></div></div>
          <div className="card card-pad"><div className="between"><strong style={{ fontSize: 12 }}><Zap size={13} style={{ verticalAlign: "-2px", color: "var(--yellow-dark)" }} /> Demo controls</strong><span className="mini-tag">Local data</span></div><p className="muted tiny" style={{ margin: "5px 0 9px", lineHeight: 1.5 }}>Reset every booking, payment, KYC status and setting to the seeded demonstration state.</p><div className="reset-card"><strong><RefreshCcw size={13} /> Reset the demo</strong><p>This signs you out and restores the original fleet dataset. Your theme preference is also reset.</p><button className="btn btn-danger btn-sm btn-block" onClick={() => setResetOpen(true)}>Reset demo data</button></div></div>
          <div className="card"><div className="card-head"><div><h3>Emergency contact</h3><p>Used only in a future live SOS flow</p></div><Phone size={15} className="muted" /></div><div className="card-body"><p className="muted small">Madhapur residence · +91 98490 00000</p><div className="sos-card" style={{ marginTop: 8 }}><strong><LifeBuoy size={14} /> SOS simulation</strong><p>Emergency controls never contact real services in this prototype.</p></div></div></div>
          <div className="info-strip"><ShieldCheck size={15} /><span>Profile data is stored only in this browser under your `evhub_` local storage keys.</span></div>
          <DemoNotice compact />
        </aside>
      </div>
      <ConfirmModal open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={resetDemo} title="Reset all demo data?" message="All changes you've made to bookings, payments, KYC, complaints and fleet will be restored to the seeded demonstration dataset." confirmLabel="Reset everything" />
      <ConfirmModal open={logoutOpen} onClose={() => setLogoutOpen(false)} onConfirm={() => { logout(); }} title="Sign out?" message="You'll return to the public site. Your demo data will remain stored in this browser." confirmLabel="Sign out" tone="primary" />
    </>
  );
}
