import { AssignedDriverDetails, DriverSelection } from "../../components/DriverSelection";
import { money, total, useCustomerPayments } from "../../context/CustomerPaymentsContext";
import { PaymentDetailsLink, rentalDays, rentalDuration, PaymentTrend, downloadSummary } from "./paymentSummary";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  RefreshCcw, BatteryCharging, Bike as BikeIcon, CalendarDays, CheckCircle2, Clock3, Download, FileText,
  Headphones, MapPin, Navigation, Plus, RotateCcw, Route as RouteIcon, ShieldCheck,
  Truck, Wallet, X,
} from "lucide-react";
import { formatDate, useApp } from "../../context/AppContext";
import { BikeImage, BookingModal, measure, useRentalFleet } from "../../components/bikes";
import MapView from "../../components/MapView";
import { BatteryRing, ConfirmModal, DataTable, EmptyState, Modal, PageHeader, SearchInput, StatCard, StatusBadge, Tabs } from "../../components/ui";
import { ChartCard, MonthlyBookingChart } from "../../components/charts";
import { ExploreBikesEmbedded } from "../public/Bikes";
import { ApiError } from "../../services/adminApi";
import { getCustomerBookingById, type CustomerBookingDetails, cancelCustomerBooking, eligibleRental, rentalTotal, type BillingBooking } from "../../services/customerApi";
import type { CustomerBike as Bike } from "../../services/customerApi";

export function BrowseBikesDashboard() {
  return (
    <>
      <PageHeader eyebrow="Fleet catalogue" title="Browse electric bikes" subtitle="Live fleet availability. Compare, review and reserve in a few clicks." actions={<Link to="/bikes" className="btn btn-ghost btn-sm"><RouteIcon size={14} /> Full catalogue</Link>} />
      <ExploreBikesEmbedded />
      <div className="demo-notice compact" style={{ marginTop: 14 }}><ShieldCheck size={13} /><span>Availability and pricing are checked again before booking.</span></div>
    </>
  );
}

const unavailable = "Unavailable";
const showDate = (date: string | null) => date ? formatDate(date) : unavailable;
const totalDue = (row: BillingBooking) => row.amount === 0 && row.deposit === 0 ? 0 : rentalTotal(row);

function BookingState({ history = false }: { history?: boolean }) {
  const { bookings, loading, error, refresh } = useCustomerPayments();
  if (error) return <div className="form-error boxed" role="alert">
    {bookings && "Payment history unavailable. "}{error} <button className="btn btn-ghost btn-sm" onClick={refresh}>Retry</button>
  </div>;
  if (!loading) return null;
  return bookings ? <p role="status">Loading payment history...</p> :
    <div className="skeleton-grid" role="status">
      <span className="skeleton-loader">{history ? "Loading booking history..." : "Loading bookings..."}</span>
      {[1, 2, 3].map(i => <div key={i} className="skeleton-card" />)}
    </div>;
}

function InvoiceModal({ id, bikes, onClose }: { id: string; bikes: Bike[]; onClose: () => void }) {
  const { session, toast, logout } = useApp();
  const customerId = session?.role === "customer" ? session.userId : null;
  const [booking, setBooking] = useState<CustomerBookingDetails | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!customerId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const refresh = () => {
      controller.abort();
      setBooking(null);
      setError("");
      setRevision(n => n + 1);
    };
    window.addEventListener("customer-billing-updated", refresh);
    const timer = window.setTimeout(() => {
      controller.abort();
      setError("Booking details timed out. Please retry.");
    }, 20000);
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const result = await getCustomerBookingById(id, signal);
        if (signal.aborted) return;
        if (result.customerId !== customerId) throw new ApiError(403, "Booking access denied.");
        setBooking(result);
      } catch (err) {
        if (signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) logout();
        const message = err instanceof Error ? err.message : "Booking details are unavailable.";
        setError(message);
        toast("warning", "Could not load booking", message);
      } finally {
        clearTimeout(timer);
      }
    });
    return () => {
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("customer-billing-updated", refresh);
    };
  }, [id, customerId, revision, logout, toast]);

  const { bookingPayments, complete, loading, error: billingError } = useCustomerPayments();
  if (!customerId) return null;
  if (!booking || booking.customerId !== customerId) return <Modal open onClose={onClose} title={"Booking " + id} size="md" icon={FileText}
    footer={<>
      <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
      {error && <button type="button" className="btn btn-primary" onClick={() => { setError(""); setRevision(n => n + 1); }}>Retry</button>}
    </>}>
    {error ? <div className="form-error boxed" role="alert">{error}</div> :
      <div role="status"><RefreshCcw className="spin" size={16}/> Loading booking details...</div>}
  </Modal>;
  const bike = bikes.find(item => item.id === booking.bikeId);
  const payments = bookingPayments(booking.id);
  const details = [
    ["Customer", booking.customerName], ["Customer ID", booking.customerId], ["Bike", booking.bikeName], ["Bike ID", booking.bikeId],
    ["Brand and model", bike && [bike.brand, bike.model].filter(Boolean).join(" ")],
    ["Registration", bike?.regNo], ["Booked on", showDate(booking.createdAt)],
    ["Pickup", showDate(booking.start)], ["Return", showDate(booking.end)], ["Duration", rentalDuration(booking)],
    ["Plan", booking.plan], ["Fulfilment", booking.fulfilment], ["Location", booking.address], ["Hub", booking.hubId],
    ["Driver required", booking.withDriver == null ? null : booking.withDriver ? "Yes" : "No"],
    ["Driver", [booking.driverName, booking.driverId].filter(Boolean).join(" ") || "No driver assigned"],
    ["Driver charge", money(booking.driverCharge)], ["Rental amount", money(booking.amount)],
    ["Security deposit", money(booking.deposit)], ["Total incl. deposit", money(totalDue(booking))],
  ];
  return <Modal open onClose={onClose} title={"Booking " + booking.id} subtitle="Booking details and verified payment history" size="md" icon={FileText}
    footer={<button className="btn btn-ghost" disabled={!complete || !payments.length} onClick={() => downloadSummary(payments)}>
      <Download size={14} /> Download payment summary
    </button>}>
    <div style={{ height: 130, overflow: "hidden" }}>
      <BikeImage src={booking.bikeImage || bike?.image || ""} alt={booking.bikeName ?? "Bike"}/>
    </div>
    <div className="detail-list" style={{ overflowWrap: "anywhere" }}>
      <div><span>Booking status</span><StatusBadge status={booking.status ?? unavailable} /></div>
      <div><span>Payment status</span><StatusBadge status={booking.paymentStatus ?? unavailable} /></div>
      <AssignedDriverDetails id={booking.driverId}/>
      {details.map(([label, value]) => <div key={label}><span>{label}</span><b>{value || unavailable}</b></div>)}
    </div>
    {payments.map(p => <div className="between" key={p.id}><span>{p.id} {p.method}</span><StatusBadge status={p.status ?? unavailable} /><b>{money(p.amount)}</b><PaymentDetailsLink id={p.id}/></div>)}
    {!payments.length && <p>{loading ? "Loading payment history..." : billingError || "No verified payment records available."}</p>}
    <p className="muted tiny">The download is a personal summary. Official invoices, receipts and feedback submission are unavailable.</p>
    <div className="row" style={{ flexWrap: "wrap" }}>
      <Link className="btn btn-ghost btn-sm" to="/customer/payments" state={payments.length === 1 ? { paymentId: payments[0].id } : undefined}>{payments.length === 1 ? "View payment details" : "View payments"}</Link>
      <Link className="btn btn-ghost btn-sm" to="/customer/support">Contact support</Link>
      <button className="btn btn-ghost btn-sm" disabled>Download invoice</button>
      <button className="btn btn-ghost btn-sm" disabled>Download receipt</button>
      <button className="btn btn-ghost btn-sm" disabled>Submit feedback</button>
    </div>
  </Modal>;
}

export function CustomerBookings() {
  return <BookingList history={false} />;
}

export function CustomerHistory() {
  return <BookingList history />;
}

function BookingList({ history }: { history: boolean }) {
  const { logout, toast, session } = useApp();
  const { bookings, ledger, loading, refresh, setCheckout, pendingAmount } = useCustomerPayments();
  const { bikes } = useRentalFleet();
  const fleet = useMemo(() => new Map(bikes.map(b => [b.id, b])), [bikes]);
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [payment, setPayment] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [rebook, setRebook] = useState<Bike | null>(null);
  const invalidRange = !!from && !!until && from > until;
  const [oldest, setOldest] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const linkedId: unknown = location.state?.detailsId;
  const [invoice, setInvoice] = useState("");
  useEffect(() => {
    if (typeof linkedId === "string" && linkedId.trim()) {
      setInvoice(linkedId.trim());
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [linkedId, navigate, location.pathname, location.search]);
  const [cancelId, setCancelId] = useState("");
  const [busy, setBusy] = useState(false);
  const cancellation = useRef<AbortController | null>(null);
  useEffect(() => () => { cancellation.current?.abort(); cancellation.current = null; }, []);
  const past = ["Completed", "Cancelled"];
  const rows = bookings ?? [];
  const counts = (status: string) => status === "All" ? rows.length : rows.filter(b => b.status === status).length;
  const statuses = history ? [...new Set(rows.flatMap(b => b.status ? [b.status] : []))] : ["Active", "Upcoming", "Pending", ...past];
  const paymentStatuses = [...new Set(rows.flatMap(b => b.paymentStatus ? [b.paymentStatus] : []))];
  const completed = rows.filter(b => b.status === "Completed");
  const days = completed.map(rentalDays);
  const classified = rows.every(b => b.status);
  const expenses = classified && completed.every(b => b.amount != null && b.amount >= 0)
    ? completed.length ? total(completed) : 0 : null;
  const daysTotal = classified && !days.includes(null) ? days.reduce<number>((n, d) => n + (d ?? 0), 0) : null;
  const refunds = ledger?.payments.filter(p => p.status === "Refunded") ?? [];
  const refundCount = ledger?.complete && ledger.payments.every(p => p.status) ? refunds.length : null;

  const search = query.trim().toLowerCase();
  const shown = rows.filter(b => {
    const bike = fleet.get(b.bikeId ?? "");
    if (payment && b.paymentStatus !== payment) return false;
    if (from && (!b.createdAt || b.createdAt < from)) return false;
    if (until && (!b.createdAt || b.createdAt > until)) return false;
    return (tab === "All" || b.status === tab) && [b.id, b.bikeName, b.bikeId, bike?.name, bike?.regNo]
      .some(value => value?.toLowerCase().includes(search));
  }).sort((a, b) => {
    if (!a.createdAt || !b.createdAt) return Number(!!b.createdAt) - Number(!!a.createdAt);
    return (oldest ? 1 : -1) * (a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  });
  const months = new Map<string, number>();
  if (history) for (const row of rows) {
    const month = row.start?.slice(0, 7);
    if (month) months.set(month, (months.get(month) ?? 0) + 1);
  }

  async function cancel() {
    const row = rows.find(b => b.id === cancelId);
    if (!row || row.customerId !== session?.userId || row.status !== "Upcoming" || cancellation.current) return;
    const controller = new AbortController();
    cancellation.current = controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    setBusy(true);
    try {
      await cancelCustomerBooking(row, controller.signal);
      if (cancellation.current) toast("success", "Booking cancelled", row.id);
      window.dispatchEvent(new Event("customer-fleet-changed"));
    } catch (error) {
      if (!cancellation.current) return;
      if (error instanceof ApiError && error.status === 401) logout();
      toast("warning", "Check booking status", controller.signal.aborted ? "Cancellation timed out." :
        error instanceof Error ? error.message : "Cancellation could not be verified.");
    } finally {
      clearTimeout(timer);
      if (cancellation.current) {
        cancellation.current = null;
        setBusy(false);
        refresh();
        window.dispatchEvent(new Event("customer-billing-updated"));
      }
    }
  }

  return <>
    <PageHeader eyebrow="Rentals" title={history ? "Booking history" : "My bookings"}
      subtitle={history ? "Review your booking history and payment records." : "Manage your rentals and review payment status."}
      actions={<div className="row" style={{ flexWrap: "wrap" }}>
        <button className="btn btn-ghost btn-sm" disabled={loading || busy} onClick={refresh}><RefreshCcw size={14} /> {history ? "Refresh history" : "Refresh bookings"}</button>
        <Link to="/customer/browse" className="btn btn-primary btn-sm"><Plus size={14} /> New booking</Link>
      </div>} />
    <BookingState history={history} />
    {bookings && <>
      <div className="stat-grid">
        <StatCard label={history ? "Past bookings" : "Total bookings"} value={rows.length} icon={CalendarDays} onClick={() => setTab("All")} />
        {!history && <>
          <StatCard label="Active now" value={counts("Active")} icon={BikeIcon} accent="green" onClick={() => setTab("Active")} />
          <StatCard label="Upcoming" value={counts("Upcoming")} icon={Clock3} accent="blue" onClick={() => setTab("Upcoming")} />
          <StatCard label="Pending bookings" value={counts("Pending")} icon={Clock3} onClick={() => setTab("Pending")} />
        </>}
        <StatCard label="Completed" value={counts("Completed")} icon={CheckCircle2} accent="green" onClick={() => setTab("Completed")} />
        <StatCard label="Cancelled" value={counts("Cancelled")} icon={X} accent="red" onClick={() => setTab("Cancelled")} />
        {history && <>
          <StatCard label="Total rental expenses" value={money(expenses)} hint="Completed rentals excluding deposits" icon={Wallet} />
          <StatCard label="Payments marked refunded" value={refundCount ?? "-"} hint="Payment records" icon={RotateCcw} accent="blue" />
          <StatCard label="Total rental days" value={daysTotal ?? unavailable} hint="Completed rental periods" icon={Clock3} accent="green" />
        </>}
        {!history && <StatCard label="Pending payments" value={money(pendingAmount)} icon={Wallet} accent="red" />}
      </div>
      {history && rows.length > 0 && <div className="grid-2">
        <ChartCard title="Rental payments" subtitle="Verified rental payments for these bookings"><PaymentTrend rentalOnly /></ChartCard>
        <ChartCard title="Ride frequency" subtitle="Past bookings by start month">
          {months.size ? <MonthlyBookingChart data={[...months].sort().map(([month, value]) => ({ month, value }))} height={190} /> : <p>No dated bookings.</p>}
        </ChartCard>
      </div>}
      <div className="toolbar" style={{ flexWrap: "wrap" }}>
        <div style={{ maxWidth: "100%", overflowX: "auto" }}>
          <Tabs active={tab} onChange={setTab} tabs={["All", ...statuses].map(id => ({ id, label: id === "All" ? "All bookings" : id, count: counts(id) }))} />
        </div>
        <SearchInput value={query} onChange={setQuery} placeholder="Booking ID, bike or registration" />
        {history && <>
          <label className="field"><span className="field-label">Payment status</span>
            <select value={payment} onChange={e => setPayment(e.target.value)}>
              <option value="">All payments</option>
              {payment && !paymentStatuses.includes(payment) && <option>{payment}</option>}
              {paymentStatuses.map(status => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label className="field"><span className="field-label">Booked from</span>
            <input type="date" value={from} max={until || undefined} onChange={e => setFrom(e.target.value)} />
          </label>
          <label className="field"><span className="field-label">Booked through</span>
            <input type="date" value={until} min={from || undefined} onChange={e => setUntil(e.target.value)} />
          </label>
        </>}
        <button className="btn btn-ghost btn-sm" onClick={() => setOldest(!oldest)}>{oldest ? "Oldest first" : "Newest first"}</button>
      </div>
      {invalidRange && <p role="alert" className="form-error">End date must be on or after the start date.</p>}
      {busy && <p role="status">Cancelling booking...</p>}
      <DataTable<BillingBooking> key={JSON.stringify([tab, query, oldest, payment, from, until])} rows={shown}
        empty={<EmptyState title={rows.length ? "No matching bookings" : history ? "No past bookings yet" : "No bookings found"}
          message={rows.length ? "Try a different search or filter." : history ? "Your booking history will appear here." : "Your rentals will appear here."}
          icon={BikeIcon} action={rows.length ? <button className="btn btn-ghost" onClick={() => { setTab("All"); setQuery(""); setPayment(""); setFrom(""); setUntil(""); }}>Clear filters</button> : undefined} />}
        columns={[
          { key: "bike", label: "Vehicle", render: b => {
            const bike = fleet.get(b.bikeId ?? "");
            const image = b.bikeImage || bike?.image;
            return <div className="table-cell-main"><span style={{ width: 45, height: 34, borderRadius: 6, overflow: "hidden", flexShrink: 0 }}>
              {image ? <BikeImage src={image} alt={b.bikeName ?? "Bike"} /> : <BikeIcon size={16} />}</span>
              <div><strong>{b.bikeName ?? bike?.name ?? b.bikeId}</strong><small>{b.id} {bike?.regNo}</small></div></div>;
          }},
          { key: "dates", label: "Rental period", render: b => <div>{history && <small className="muted tiny" style={{ display: "block" }}>Booked {showDate(b.createdAt)}</small>}{showDate(b.start)} - {showDate(b.end)}<small className="muted tiny" style={{ display: "block" }}>{b.plan} {b.fulfilment}</small></div> },
          { key: "amount", label: "Total", render: b => <><b>{money(totalDue(b))}</b><br /><span className="muted tiny">Deposit {money(b.deposit)}</span></> },
          { key: "status", label: "Booking", render: b => <StatusBadge status={b.status ?? unavailable} /> },
          { key: "payment", label: "Payment", render: b => <StatusBadge status={b.paymentStatus ?? unavailable} /> },
          { key: "actions", label: "Actions", render: b => <div className="table-actions">
            <button className="btn btn-ghost" onClick={() => setInvoice(b.id)}><FileText size={13} /> Details</button>
            {b.status === "Active" && <Link className="btn btn-ghost" to={"/customer/active?id=" + encodeURIComponent(b.id)}>Manage</Link>}
            {b.status === "Upcoming" && <button className="btn btn-ghost" disabled={busy || loading} onClick={() => setCancelId(b.id)}>Cancel</button>}
            {ledger && eligibleRental(b) && !ledger.blocked.has(b.id) && <button className="btn btn-primary" disabled={busy} onClick={() => setCheckout(b.id)}>Pay now</button>}
            {history && b.bikeId && <button className="btn btn-ghost" disabled={!fleet.has(b.bikeId)}
              onClick={() => setRebook(fleet.get(b.bikeId ?? "") ?? null)}><RotateCcw size={13} /> Book again</button>}
            {!history && b.bikeId && <Link to={"/bikes/" + encodeURIComponent(b.bikeId)} className="icon-btn" title="Rent again" aria-label="Rent again"><RotateCcw size={13} /></Link>}
          </div> },
        ]} />
      {invoice && <InvoiceModal key={invoice} id={invoice} bikes={bikes} onClose={() => setInvoice("")} />}
      <ConfirmModal open={!!cancelId} onClose={() => setCancelId("")} onConfirm={cancel} title="Cancel this booking?"
        message={"Cancel booking " + cancelId + "? Check payment history separately for any refund."} confirmLabel="Cancel booking" />
    </>}
    {rebook && <BookingModal bike={rebook} fleet={bikes} open onClose={() => setRebook(null)} />}
  </>;
}

export function CustomerActiveRental() {
  const { bookings, ledger, loading, refresh, bookingPaid, setCheckout } = useCustomerPayments();
  const { bikes } = useRentalFleet();
  const [params, setParams] = useSearchParams();
  const [details, setDetails] = useState(false);
  const active = bookings?.filter(row => row.status === "Active") ?? [];
  const booking = active.find(row => row.id === params.get("id")) ?? active[0];
  const bike = bikes.find(b => b.id === booking?.bikeId);
  const image = booking?.bikeImage || bike?.image;
  const daysLeft = booking?.end ? Math.max(0, Math.ceil((Date.parse(booking.end) - Date.now()) / 86400000)) : null;
  return <>
    <PageHeader eyebrow="Rentals" title="Active rental" subtitle="Your current electric bike and handover details."
      actions={<button className="btn btn-ghost btn-sm" disabled={loading} onClick={refresh}><RefreshCcw size={14} /> Refresh bookings</button>} />
    <BookingState />
    {bookings && !booking && <div className="card"><EmptyState title="No active rentals" message="Your active rentals will appear here." icon={BikeIcon}
      action={<Link to="/customer/browse" className="btn btn-primary">Browse bikes</Link>} /></div>}
    {active.length > 1 && <Tabs active={booking.id} onChange={id => setParams({ id })} tabs={active.map(b => ({ id: b.id, label: b.id }))} />}
    {booking && <div className="grid-main-side">
      <div>
        <div className="active-rental-card">
          <div className="between" style={{ position: "relative", zIndex: 1 }}><div className="eyebrow">On the road</div><StatusBadge status={booking.status ?? unavailable} /></div>
          <div className="rental-main">
            <div>
              <h3>{booking.bikeName ?? bike?.name ?? booking.bikeId}</h3>
              <div className="rental-meta"><span>{bike?.regNo ?? booking.bikeId}</span><span>{booking.hubId}</span></div>
              <div className="rental-stats">
                <div><small>Battery</small><b>{bike?.battery != null ? bike.battery + "%" : unavailable}</b></div>
                <div><small>Days left</small><b>{daysLeft ?? unavailable}</b></div>
                <div><small>Plan</small><b>{booking.plan ?? unavailable}</b></div>
              </div>
              <div className="rental-actions">
                <button className="btn btn-ghost" onClick={() => setDetails(true)}>Details</button>
                <Link to="/customer/support" className="btn btn-ghost"><Headphones size={14} /> Contact support</Link>
              </div>
            </div>
            <div className="rental-visual">{image && <BikeImage src={image} alt={booking.bikeName ?? "Bike"} />}</div>
          </div>
        </div>
        <div className="grid-2" style={{ marginTop: 14 }}>
          <div className="card"><div className="card-head"><h3>Rental driver</h3><Truck size={16} /></div>
            <div className="card-body">
              <p>{booking.withDriver === false ? "Without driver" : booking.driverName ?? booking.driverId ?? unavailable}</p>
              <Link className="btn btn-ghost btn-sm" to="/customer/tracking">View available drivers</Link>
            </div>
          </div>
          <div className="card"><div className="card-head"><h3>Rental details</h3></div><div className="card-body">
            <div className="detail-list">
              <div><span>Booking ID</span><b>{booking.id}</b></div>
              <div><span>Duration</span><b>{rentalDuration(booking)}</b></div>
              <div><span>Fulfilment</span><b>{booking.fulfilment}</b></div>
              <div><span>Hub</span><b>{booking.hubId ?? unavailable}</b></div>
              <div><span>Payment</span><StatusBadge status={booking.paymentStatus ?? unavailable} /></div>
            </div>
            <p className="muted tiny">{booking.address}</p>
            {booking.otp && <div className="otp-banner"><div><small>Handover OTP</small><b>{booking.otp}</b></div></div>}
          </div></div>
        </div>
        <div className="card" style={{ marginTop: 14 }}><div className="card-head"><h3>Rental timeline</h3></div><div className="card-body">
          <div className="detail-list">
            <div><span>Booked on</span><b>{showDate(booking.createdAt)}</b></div>
            <div><span>Pickup</span><b>{showDate(booking.start)}</b></div>
            <div><span>Scheduled return</span><b>{showDate(booking.end)}</b></div>
          </div>
        </div></div>
      </div>
      <div className="stack">
        <div className="card"><div className="card-head"><h3>Battery status</h3><BatteryCharging size={16} /></div><div className="card-body">
          {bike?.battery != null ? <BatteryRing value={bike.battery} /> : <p>Battery data unavailable.</p>}
          {bike?.health != null && <p>Battery health {bike.health}%</p>}
          <Link to="/customer/hubs" className="btn btn-green btn-block btn-sm">Find battery hubs</Link>
        </div></div>
        <div className="card"><div className="card-head"><h3>Rental charges</h3></div><div className="card-body">
          <div className="bs-lines">
            <div><span>Rental amount</span><b>{money(booking.amount)}</b></div>
            <div><span>Security deposit</span><b>{money(booking.deposit)}</b></div>
            <div><span>Total incl. deposit</span><b>{money(totalDue(booking))}</b></div>
            <div className="total"><span>Total paid</span><b>{money(bookingPaid(booking.id))}</b></div>
          </div>
          {ledger && eligibleRental(booking) && !ledger.blocked.has(booking.id) &&
            <button className="btn btn-primary btn-block" onClick={() => setCheckout(booking.id)}>Pay now</button>}
          {ledger?.payments.filter(p => p.bookingId === booking.id).map(p =>
            <div className="between" key={p.id}><span>{p.id}</span><PaymentDetailsLink id={p.id}/></div>)}
          <Link to="/customer/payments" className="info-strip">View payments</Link>
        </div></div>
        <div className="card card-pad">
          <p className="muted small">Contact support for extensions, returns and pickup requests.</p>
          <div className="row" style={{ flexWrap: "wrap" }}>
            {["Extend rental", "Return bike", "Request pickup"].map(label => <button key={label} disabled className="btn btn-ghost btn-sm">{label}</button>)}
          </div>
        </div>
      </div>
      {details && <InvoiceModal key={booking.id} id={booking.id} bikes={bikes} onClose={() => setDetails(false)} />}
    </div>}
  </>;
}

export function CustomerTracking() {
  const { ledger } = useCustomerPayments();
  const assigned = [...(ledger?.bookings.values() ?? [])].filter(b => b.driverId && ["Active", "Upcoming"].includes(b.status ?? ""));
  return (
    <>
      <PageHeader eyebrow="Delivery tracking" title="Drivers & deliveries" subtitle="Choose a driver for a new rental. Live locations and arrival times are unavailable."
        actions={<Link className="btn btn-ghost btn-sm" to="/customer/requests"><Headphones size={14} /> Service requests</Link>} />
      {assigned.map(b => <div key={b.id} className="rider-profile-card">
        <div className="rider-top"><span className="avatar green"><Truck size={18} /></span>
          <div><h3>{b.driverName ?? b.driverId}</h3><p>Assigned · {b.driverId} · {b.fulfilment}</p></div>
          <AssignedDriverDetails id={b.driverId}/>
          <Link className="link-btn" to="/customer/bookings" state={{ detailsId: b.id }}>{b.id}</Link>
        </div>
      </div>)}
      <DriverSelection />
    </>
  );
}

export function CustomerHubs() {
  const { db, toast } = useApp();
  const { bikes, notice } = useRentalFleet();
  const [bikeId, setBikeId] = useState("");
  const markers = useMemo(() => db.hubs.map((h) => ({ id: h.id, lat: h.lat, lng: h.lng, title: h.name, subtitle: `${h.area} · ${h.swapAvailable} swap-ready`, type: "hub" as const, href: "/customer/hubs" })), [db.hubs]);
  return (
    <>
      <PageHeader eyebrow="Battery network" title="Battery swap hubs" subtitle="Find a charging or swap point near you. Reserve a fresh battery before your next trip." actions={<button className="btn btn-ghost btn-sm" onClick={() => toast("success", "Hub list exported", "7 demonstration hubs prepared for export.")}><Download size={13} /> Export list</button>} />
      <div className="card"><div className="card-body" style={{ padding: 10 }}><MapView markers={markers} height={330} /></div></div>
      <div className="hub-grid" style={{ marginTop: 14 }}>{db.hubs.map((h) => (
        <article className="hub-card" key={h.id}>
          <div className="hub-top"><span className="hub-mark"><BatteryCharging size={18} /></span><div><h3>{h.name}</h3><small>{h.id} · {h.area}</small></div><StatusBadge status={h.status} /></div>
          <p className="hub-address"><MapPin size={13} /> {h.address}</p>
          <div className="hub-metrics"><div><small>Charging</small><b>{h.chargingPoints}/{h.totalPoints}</b></div><div><small>Stock</small><b>{h.batteryStock}</b></div><div><small>Swap ready</small><b className="green">{h.swapAvailable}</b></div></div>
          <div className="hub-foot"><span className="hub-hours"><Clock3 size={11} /> {h.hours}</span><a className="btn btn-ghost" href={`https://www.openstreetmap.org/directions?to=${h.lat}%2C${h.lng}`} target="_blank" rel="noopener noreferrer">Directions <Navigation size={11} /></a></div>
        </article>
      ))}</div>
      <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Request a doorstep battery swap</h3><p>Doorstep dispatch is unavailable</p></div><BatteryCharging size={17} style={{ color: "var(--green)" }} /></div><div className="card-body"><div className="grid-2">
        <div>
          {notice}<label className="field"><span className="field-label">Your bike</span><select value={bikeId} onChange={(e) => setBikeId(e.target.value)}><option value="">Choose a bike</option>{bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo} · {measure(b.battery, "%")}</option>)}</select></label>
        </div>
        <div className="insight-strip" style={{ alignSelf: "start" }}><ShieldCheck size={15} /><span>Driver selection is currently supported only for new rental pickups and deliveries.</span></div>
      </div><Link className="btn btn-primary" style={{ marginTop: 11 }} to="/customer/tracking"><BatteryCharging size={15} /> View available drivers</Link></div></div>
    </>
  );
}
