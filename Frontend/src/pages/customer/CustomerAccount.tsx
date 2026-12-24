import Loyalty from "../Loyalty";
import SupportHub from "../SupportHub";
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
  Eye, RefreshCw, X, AlertTriangle, ArrowRight, Bell, Check, CheckCircle2, CreditCard,
  Download, FileCheck2, FileText, Headphones, LifeBuoy, LockKeyhole, Phone,
  Plus, RefreshCcw, Save, Send, ShieldCheck, Sparkles, Star, UploadCloud, User, Wallet, Zap,
} from "lucide-react";
import { formatDate, useApp } from "../../context/AppContext";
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
              {booking.bikeImage && <BikeImage className="payment-booking-preview" src={booking.bikeImage} alt={booking.bikeName ?? "Bike"}/>}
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
  return <Loyalty page="membership" />;
}

export function CustomerOffers() {
  return <Loyalty page="offers" />;
}

export function CustomerRewards() {
  return <Loyalty page="rewards" />;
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
  return <SupportHub initial="ticket" />;
}

export function CustomerComplaints() {
  return <SupportHub initial="complaint" />;
}

export function CustomerSupport() {
  return <SupportHub />;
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
          <div className="card card-pad"><h3><LifeBuoy size={16}/> Emergency contacts</h3><Link className="link-btn" to="/customer/safety"><Phone size={14}/> Manage trusted contacts and safety reports</Link></div>
          <div className="info-strip"><ShieldCheck size={15} /><span>Profile data is stored only in this browser under your `evhub_` local storage keys.</span></div>
          <DemoNotice compact />
        </aside>
      </div>
      <ConfirmModal open={resetOpen} onClose={() => setResetOpen(false)} onConfirm={resetDemo} title="Reset all demo data?" message="All changes you've made to bookings, payments, KYC, complaints and fleet will be restored to the seeded demonstration dataset." confirmLabel="Reset everything" />
      <ConfirmModal open={logoutOpen} onClose={() => setLogoutOpen(false)} onConfirm={() => { logout(); }} title="Sign out?" message="You'll return to the public site. Your demo data will remain stored in this browser." confirmLabel="Sign out" tone="primary" />
    </>
  );
}
