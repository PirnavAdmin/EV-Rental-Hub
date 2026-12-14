import { DriverSelection } from "../../components/DriverSelection";
import { money, useCustomerPayments } from "../../context/CustomerPaymentsContext";
import { PaymentTrend, downloadSummary } from "./paymentSummary";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarDays, CheckCircle2, Clock3, Download, FileText,
  Gauge, Headphones, MapPin, Navigation, Phone, Plus, RotateCcw, Route as RouteIcon, ShieldCheck, Sparkles, Timer,
  Truck, Wallet, X,
} from "lucide-react";
import { currency, formatDate, shortDate, useApp } from "../../context/AppContext";
import { BikeImage } from "../../components/bikes";
import MapView from "../../components/MapView";
import { BatteryRing, ConfirmModal, DataTable, EmptyState, Modal, PageHeader, StatusBadge, Tabs } from "../../components/ui";
import { ChartCard, BookingsBar } from "../../components/charts";
import { ExploreBikesEmbedded } from "../public/Bikes";
import { eligibleRental, type BillingBooking } from "../../services/customerApi";
import type { Booking } from "../../data/seed";

export function BrowseBikesDashboard() {
  return (
    <>
      <PageHeader eyebrow="Fleet catalogue" title="Browse electric bikes" subtitle="Available bikes from the Hyderabad demo fleet. Compare, review and reserve in a few clicks." actions={<Link to="/bikes" className="btn btn-ghost btn-sm"><RouteIcon size={14} /> Full catalogue</Link>} />
      <ExploreBikesEmbedded />
      <div className="demo-notice compact" style={{ marginTop: 14 }}><ShieldCheck size={13} /><span>Availability is derived from live local demo data. Reservations do not take payments.</span></div>
    </>
  );
}

function InvoiceModal({ booking, open, onClose }: { booking: { id: string } | null; open: boolean; onClose: () => void }) {
  const { bookingPayments, complete } = useCustomerPayments();
  if (!booking) return null;
  const payments = bookingPayments(booking.id);
  return (
    <Modal open={open} onClose={onClose} title={"Booking " + booking.id}
      subtitle="Official invoice unavailable. Personal summary only." size="md" icon={FileText}
      footer={<button className="btn btn-ghost" disabled={!complete || !payments.length} onClick={() => downloadSummary(payments)}>
        <Download size={14} /> Download summary
      </button>}>
      {payments.map(p => <div className="between" key={p.id}><span>{p.id}</span><StatusBadge status={p.status ?? "—"} /><b>{money(p.amount)}</b></div>)}
      {!payments.length && <p>No verified payment information available.</p>}
    </Modal>
  );
}

export function CustomerBookings() {
  const { db, session, cancelBooking, toast } = useApp();
  const { pendingAmount, bookingPayments, ledger, setCheckout } = useCustomerPayments();
  const local = db.bookings.filter(b => b.customerId === session?.userId && !ledger?.bookings.has(b.id));
  const bookings: (BillingBooking | Booking)[] = [...(ledger?.bookings.values() ?? []), ...local];
  const [tab, setTab] = useState("all");
  const [invoice, setInvoice] = useState<{ id: string } | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const navigate = useNavigate();
  const shown = tab === "all" ? bookings : bookings.filter((b) => b.status?.toLowerCase() === tab);
  const counts = (s: string) => s === "all" ? bookings.length : bookings.filter((b) => b.status?.toLowerCase() === s).length;

  return (
    <>
      <PageHeader eyebrow="Rentals" title="My bookings" subtitle="Manage active, upcoming and completed rentals." actions={<Link to="/customer/browse" className="btn btn-primary btn-sm"><Plus size={14} /> New booking</Link>} />
      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        <div className="stat-card"><span className="stat-icon"><CalendarDays size={16} /></span><div className="stat-copy"><span className="stat-label">Total bookings</span><b className="stat-value">{bookings.length}</b><span className="stat-foot"><span>All time</span></span></div></div>
        <div className="stat-card accent-green"><span className="stat-icon"><BikeIcon size={16} /></span><div className="stat-copy"><span className="stat-label">Active now</span><b className="stat-value">{counts("active")}</b><span className="stat-foot"><span>In progress</span></span></div></div>
        <div className="stat-card accent-blue"><span className="stat-icon"><Clock3 size={16} /></span><div className="stat-copy"><span className="stat-label">Upcoming</span><b className="stat-value">{counts("upcoming")}</b><span className="stat-foot"><span>Scheduled</span></span></div></div>
        <div className="stat-card accent-red"><span className="stat-icon"><Wallet size={16} /></span><div className="stat-copy"><span className="stat-label">Pending payment</span><b className="stat-value">{money(pendingAmount)}</b><span className="stat-foot"><span>Payment history</span></span></div></div>
      </div>
      <div className="toolbar">
        <Tabs active={tab} onChange={setTab} tabs={[{ id: "all", label: "All bookings", count: counts("all") }, { id: "active", label: "Active", count: counts("active") }, { id: "upcoming", label: "Upcoming", count: counts("upcoming") }, { id: "completed", label: "Completed", count: counts("completed") }, { id: "cancelled", label: "Cancelled", count: counts("cancelled") }]} />
        <button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Calendar sync simulated", "Your demo rental schedule has been prepared for export.")}><CalendarDays size={13} /> Export schedule</button>
      </div>
      <DataTable<Booking | BillingBooking>
        rows={shown}
        empty={<EmptyState title="No bookings in this view" message="Explore the fleet and your next electric ride will appear here." icon={BikeIcon} action={<Link to="/customer/browse" className="btn btn-primary btn-sm">Browse bikes</Link>} />}
        columns={[
          { key: "bike", label: "Vehicle", render: (b) => <div className="table-cell-main"><span style={{ width: 45, height: 34, borderRadius: 6, overflow: "hidden", flexShrink: 0 }}>{b.bikeImage ? <BikeImage src={b.bikeImage} alt={b.bikeName ?? "Bike"} /> : <BikeIcon size={16} />}</span><div><strong>{b.bikeName ?? b.bikeId}</strong><small>{b.id}{!ledger?.bookings.has(b.id) && " · Local demo"}</small></div></div> },
          { key: "dates", label: "Rental period", render: (b) => <div><strong style={{ fontSize: 10.5 }}>{b.start ? shortDate(b.start) : "—"} – {b.end ? shortDate(b.end) : "—"}</strong><small className="muted tiny" style={{ display: "block" }}>{b.plan} plan · {b.fulfilment}</small></div> },
          { key: "amount", label: "Amount", render: (b) => <><b>{money(b.amount)}</b><br /><span className="muted tiny">Deposit {money(b.deposit)}</span></> },
          { key: "status", label: "Status", render: (b) => <div className="stack" style={{ gap: 3 }}><StatusBadge status={b.status ?? "—"} />{bookingPayments(b.id).map(p => <StatusBadge key={p.id} status={p.status ?? "—"} />)}</div> },
          { key: "actions", label: "Actions", render: (b) => (
            <div className="table-actions">
              {b.status === "Active" && db.bookings.some(local => local.customerId === session?.userId && local.id === b.id) && <button className="btn btn-ghost" onClick={() => navigate("/customer/active")}>Manage</button>}
              {!ledger?.bookings.has(b.id) && b.status === "Upcoming" && <button className="btn btn-ghost" onClick={() => setCancelId(b.id)}>Cancel</button>}
              {ledger?.bookings.has(b.id) && eligibleRental(ledger.bookings.get(b.id)!) && <button className="btn btn-primary" onClick={() => setCheckout(b.id)}>Pay now</button>}
              <button className="icon-btn" onClick={() => setInvoice(b)} title="View invoice" aria-label="View invoice"><FileText size={13} /></button>
              <Link to={`/bikes/${b.bikeId}`} className="icon-btn" title="Rent again" aria-label="Rent again"><RotateCcw size={13} /></Link>
            </div>
          ) },
        ]}
      />
      <InvoiceModal booking={invoice} open={Boolean(invoice)} onClose={() => setInvoice(null)} />
      <ConfirmModal open={Boolean(cancelId)} onClose={() => setCancelId(null)} onConfirm={() => cancelId && cancelBooking(cancelId)} title="Cancel this booking?" message="Cancel the local reservation? This does not initiate a refund." confirmLabel="Cancel booking" />
      <div style={{ marginTop: 14 }}><div className="insight-strip"><ShieldCheck size={15} /><span>Only verified server bookings support payment requests. Local demo reservations cannot be charged.</span></div></div>
    </>
  );
}

export function CustomerActiveRental() {
  const { bookingPayments, bookingPaid, ledger, setCheckout } = useCustomerPayments();
  const { db, session, extendBooking, completeReturn, toast } = useApp();
  const booking = db.bookings.find((b) => b.customerId === session?.userId && b.status === "Active");
  const bike = db.bikes.find((b) => b.id === booking?.bikeId);
  const hub = db.hubs.find((h) => h.id === booking?.hubId);
  const [extendOpen, setExtendOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [days, setDays] = useState(2);
  const [returnDone, setReturnDone] = useState(false);

  if (!booking || !bike) {
    return (
      <>
        <PageHeader eyebrow="Rentals" title="Active rental" subtitle="Your current electric bike and handover details." />
        <div className="card"><EmptyState title="No active rentals" message="You don't have a bike checked out right now. Explore our available fleet to start your next ride." icon={BikeIcon} action={<Link to="/customer/browse" className="btn btn-primary btn-sm">Browse bikes <ArrowRight size={13} /></Link>} /></div>
      </>
    );
  }

  const daysLeft = Math.max(0, Math.ceil((new Date(booking.end).getTime() - Date.now()) / 86400000));

  return (
    <>
      <PageHeader eyebrow={`Active rental · ${booking.id}`} title={booking.bikeName} subtitle={`${bike.regNo} · ${bike.category} · ${booking.fulfilment}`} actions={<><button className="btn btn-ghost btn-sm" onClick={() => setExtendOpen(true)}><Plus size={14} /> Extend rental</button><button className="btn btn-primary btn-sm" onClick={() => setReturnOpen(true)}><RotateCcw size={14} /> Schedule return</button></>} />
      <div className="grid-main-side">
        <div>
          <div className="active-rental-card">
            <div className="between" style={{ position: "relative", zIndex: 1 }}><div className="eyebrow">On the road now</div><StatusBadge status="Active" /></div>
            <div className="rental-main">
              <div>
                <h3>{bike.name}</h3>
                <div className="rental-meta"><span>{bike.regNo}</span><span><MapPin size={10} /> {bike.area}</span><span><CalendarDays size={10} /> Due {formatDate(booking.end)}</span><span><BatteryCharging size={10} /> {bike.chargingTime} charge</span></div>
                <div className="rental-stats"><div><small>Battery</small><b style={{ color: "#4ade80" }}>{bike.battery}%</b></div><div><small>Range</small><b>{bike.range} km</b></div><div><small>Days left</small><b>{daysLeft} days</b></div><div><small>Odometer</small><b>{bike.odo.toLocaleString("en-IN")} km</b></div></div>
                <div className="rental-actions"><Link to="/customer/support" className="btn btn-ghost"><Headphones size={14} /> Report an issue</Link><Link to="/customer/hubs" className="btn btn-ghost"><BatteryCharging size={14} /> Find a swap hub</Link><Link className="btn btn-ghost" to="/customer/requests"><Phone size={14} /> Roadside help</Link></div>
              </div>
              <div className="rental-visual"><BikeImage src={bike.image} alt={bike.name} /><BatteryRing value={bike.battery} size={76} /></div>
            </div>
          </div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <div className="card"><div className="card-head"><h3>Rental driver</h3><Truck size={16} /></div>
              <div className="card-body">
                <p>{ledger?.bookings.get(booking.id)?.driverName ?? "No confirmed driver information"}</p>
                <Link className="btn btn-ghost btn-sm" to="/customer/tracking">View available drivers</Link>
              </div>
            </div>
            <div className="card"><div className="card-head"><div><h3>Rental details</h3><p>Handover and billing information</p></div><ShieldCheck size={16} className="muted" /></div><div className="card-body">
              <div className="detail-list">
                <div><span>Booking ID</span><b>{booking.id}</b></div>
                <div><span>Plan</span><b>{booking.plan}</b></div>
                <div><span>Period</span><b>{shortDate(booking.start)} – {shortDate(booking.end)}</b></div>
                <div><span>Fulfilment</span><b>{booking.fulfilment}</b></div>
                <div><span>Return hub</span><b>{hub?.name}</b></div>
                <div><span>Payment</span><StatusBadge status={bookingPayments(booking.id)[0]?.status ?? "Unavailable"} /></div>
              </div>
              <div className="otp-banner"><div><small>Return handover OTP</small><b>{booking.otp}</b></div><span className="status status-success"><i /> Demo code</span></div>
              <p className="muted tiny">{booking.address}</p>
            </div></div>
          </div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Rental timeline</h3><p>Every step in this demo is simulated</p></div><Timer size={15} className="muted" /></div><div className="card-body">
            {[{ title: "Booking confirmed", detail: `Rental · ${booking.id}`, time: formatDate(booking.createdAt), state: "done" }, { title: "KYC & licence verified", detail: "Customer documents checked in demo workflow", time: formatDate(booking.createdAt), state: "done" }, { title: `${booking.fulfilment} completed`, detail: "Bike handed over with charged battery and helmet", time: formatDate(booking.start), state: "done" }, { title: "Ride in progress", detail: `${bike.range} km estimated range · ${bike.battery}% battery`, time: "Today", state: "current" }, { title: "Return & inspection", detail: `Scheduled ${formatDate(booking.end)} at ${hub?.name}`, time: formatDate(booking.end), state: "" }].map((s) => (
              <div className={`timeline-item ${s.state}`} key={s.title}><span className="tl-dot" /><div className="tl-copy"><strong>{s.title}</strong><p>{s.detail}</p><small>{s.time}</small></div></div>
            ))}
          </div></div>
        </div>
        <div className="stack">
          <div className="card"><div className="card-head"><div><h3>Battery status</h3><p>{bike.name}</p></div><BatteryCharging size={16} style={{ color: "var(--green)" }} /></div><div className="card-body">
            <div className="row" style={{ justifyContent: "center", marginBottom: 10 }}><BatteryRing value={bike.battery} size={120} label="Live battery" /></div>
            <div className="detail-list"><div><span>Battery health</span><b>{bike.health}%</b></div><div><span>Estimated range</span><b>{bike.range} km</b></div><div><span>Charging time</span><b>{bike.chargingTime}</b></div><div><span>Removable pack</span><b>Yes</b></div></div>
            <Link to="/customer/hubs" className="btn btn-green btn-block btn-sm" style={{ marginTop: 10 }}><BatteryCharging size={14} /> Request battery swap</Link>
          </div></div>
          <div className="card"><div className="card-head"><div><h3>Rental charges</h3><p>Verified payment history</p></div><Wallet size={15} className="muted" /></div><div className="card-body">
            <div className="bs-lines">
              <div><span>Booking amount</span><b>{money(ledger?.bookings.get(booking.id)?.amount)}</b></div>
              <div><span>Booking deposit</span><b>{money(ledger?.bookings.get(booking.id)?.deposit)}</b></div>
              <div className="total"><span>Total paid</span><b>{money(bookingPaid(booking.id))}</b></div>
            </div>
            {ledger?.bookings.has(booking.id) && eligibleRental(ledger.bookings.get(booking.id)!) &&
              <button className="btn btn-primary btn-block" onClick={() => setCheckout(booking.id)}>Pay now</button>}
            <Link to="/customer/payments" className="info-strip">View payments</Link>
          </div></div>
          <div className="sos-card"><strong><ShieldCheck size={14} /> Safety on every ride</strong><p>Helmet, insurance and support included. SOS in the corner is a demonstration only.</p><button className="btn btn-danger btn-sm btn-block" onClick={() => toast("warning", "SOS demo", "This is a simulated emergency control. No services were contacted.")}>Open SOS demo</button></div>
        </div>
      </div>
      <Modal open={extendOpen} onClose={() => setExtendOpen(false)} title="Extend this rental" subtitle="Preview extra days. No payment will be taken." size="sm" icon={CalendarDays}
        footer={<><button className="btn btn-ghost" onClick={() => setExtendOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={() => { extendBooking(booking.id, days); setExtendOpen(false); }}>Extend by {days} days</button></>}>
        <label className="field"><span className="field-label">Additional days</span><input type="number" min={1} max={14} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value)))} /></label>
        <div className="bs-lines"><div><span>Extra rental</span><b>{currency(bike.daily * days)}</b></div><div><span>New return date</span><b>{formatDate(new Date(new Date(booking.end).getTime() + days * 86400000).toISOString().slice(0, 10))}</b></div><div className="total"><span>Estimated cost</span><b>{currency(bike.daily * days)}</b></div></div>
      </Modal>
      <ConfirmModal open={returnOpen && !returnDone} onClose={() => setReturnOpen(false)} onConfirm={() => { completeReturn(booking.id); setReturnDone(true); }} title="Schedule return now?" message={`Return ${bike.name} at ${hub?.name}. In a live deployment this would schedule a rider inspection and final billing.`} confirmLabel="Complete return" tone="primary" />
    </>
  );
}

export function CustomerHistory() {
  const { db, session } = useApp();
  const past = db.bookings.filter((b) => b.customerId === session?.userId && ["Completed", "Cancelled"].includes(b.status));
  const { paidAmount, bookingPaid } = useCustomerPayments();
  return (
    <>
      <PageHeader eyebrow="Rentals" title="Booking history" subtitle="Every past rental with invoices, distances and feedback status." actions={<Link to="/customer/feedback" className="btn btn-ghost btn-sm"><StarIcon /> Leave feedback</Link>} />
      <div className="stat-grid">
        {[{ label: "Completed rentals", value: past.filter((b) => b.status === "Completed").length, icon: CheckCircle2, accent: "green" as const }, { label: "Cancelled", value: past.filter((b) => b.status === "Cancelled").length, icon: X, accent: "red" as const }, { label: "Total paid", value: money(paidAmount), icon: Wallet, accent: "yellow" as const }, { label: "Distance ridden", value: `${(past.length * 84 + 42)} km`, icon: Gauge, accent: "blue" as const }].map((s) => (
          <div className={`stat-card accent-${s.accent}`} key={s.label}><span className="stat-icon"><s.icon size={16} /></span><div className="stat-copy"><span className="stat-label">{s.label}</span><b className="stat-value">{s.value}</b><span className="stat-foot"><span>{s.label === "Total paid" ? "Payment history" : "Demo records"}</span></span></div></div>
        ))}
      </div>
      <div className="grid-2">
        <ChartCard title="Rental payments" subtitle="Paid by month, including any bundled deposits"><PaymentTrend rentalOnly /></ChartCard>
        <ChartCard title="Ride frequency" subtitle="Bookings and deliveries by day"><BookingsBar height={190} /></ChartCard>
      </div>
      <div style={{ marginTop: 14 }}>
        <DataTable<Booking> rows={past} empty={<EmptyState title="No past bookings yet" message="Completed and cancelled rentals appear here." icon={Clock3} />}
          columns={[
            { key: "bike", label: "Vehicle", render: (b) => <div className="table-cell-main"><span style={{ width: 44, height: 33, borderRadius: 6, overflow: "hidden" }}><BikeImage src={b.bikeImage} alt={b.bikeName} /></span><div><strong>{b.bikeName}</strong><small>{b.id}</small></div></div> },
            { key: "period", label: "Dates", render: (b) => `${shortDate(b.start)} – ${shortDate(b.end)}` },
            { key: "plan", label: "Plan", render: (b) => <span className="mini-tag">{b.plan}</span> },
            { key: "amount", label: "Paid", render: (b) => money(bookingPaid(b.id)) },
            { key: "status", label: "Status", render: (b) => <StatusBadge status={b.status} /> },
            { key: "invoice", label: "Invoice", render: () => <button className="btn btn-ghost" disabled title="Official invoice unavailable"><Download size={12} /> Invoice</button> },
          ]} />
      </div>
      <div className="insight-strip" style={{ marginTop: 12 }}><ShieldCheck size={15} /><span>Official invoices are unavailable. Personal summaries are available under Payments.</span></div>
    </>
  );
}

function StarIcon() { return <Sparkles size={14} />; }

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
          <Link className="link-btn" to="/customer/bookings">{b.id}</Link>
        </div>
      </div>)}
      <DriverSelection />
    </>
  );
}

export function CustomerHubs() {
  const { db, toast } = useApp();
  const [bikeId, setBikeId] = useState(db.bikes.find((b) => b.status === "Rented")?.id || db.bikes[0].id);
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
          <label className="field"><span className="field-label">Your bike</span><select value={bikeId} onChange={(e) => setBikeId(e.target.value)}>{db.bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo} · {b.battery}%</option>)}</select></label>
        </div>
        <div className="insight-strip" style={{ alignSelf: "start" }}><ShieldCheck size={15} /><span>Driver selection is currently supported only for new rental pickups and deliveries.</span></div>
      </div><Link className="btn btn-primary" style={{ marginTop: 11 }} to="/customer/tracking"><BatteryCharging size={15} /> View available drivers</Link></div></div>
    </>
  );
}
