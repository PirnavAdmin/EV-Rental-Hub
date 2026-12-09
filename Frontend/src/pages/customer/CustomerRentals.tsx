import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarDays, Check, CheckCircle2, Clock3, Download, FileText,
  Gauge, Headphones, KeyRound, MapPin, Navigation, Phone, Plus, RotateCcw, Route as RouteIcon, ShieldCheck, Sparkles, Star, Timer,
  Truck, Wallet, X,
} from "lucide-react";
import { currency, formatDate, shortDate, useApp } from "../../context/AppContext";
import { BikeImage } from "../../components/bikes";
import MapView from "../../components/MapView";
import { BatteryRing, ConfirmModal, DataTable, EmptyState, Modal, PageHeader, StatusBadge, Tabs } from "../../components/ui";
import { ChartCard, BookingsBar, RevenueChart } from "../../components/charts";
import { ExploreBikesEmbedded } from "../public/Bikes";
import type { Booking } from "../../data/seed";

export function BrowseBikesDashboard() {
  return (
    <>
      <PageHeader eyebrow="Fleet catalogue" title="Browse electric bikes" subtitle="Available bikes from the Hyderabad demo fleet. Compare, review and reserve in a few clicks." actions={<Link to="/bikes" className="btn btn-ghost btn-sm"><RouteIcon size={14} /> Full catalogue</Link>} />
      <ExploreBikesEmbedded />
      <div className="demo-notice compact" style={{ marginTop: 14 }}><ShieldCheck size={13} /><span>Availability is derived from live local demo data. Booking, OTP and payment steps are simulated.</span></div>
    </>
  );
}

function InvoiceModal({ booking, open, onClose }: { booking: Booking | null; open: boolean; onClose: () => void }) {
  const { toast } = useApp();
  if (!booking) return null;
  const base = Math.round(booking.amount / 1.18);
  return (
    <Modal open={open} onClose={onClose} title={`Invoice · ${booking.id}`} subtitle="Simulated tax invoice · no real payment" size="md" icon={FileText}
      footer={<><button className="btn btn-ghost" onClick={() => toast("success", "Invoice download simulated", `Invoice ${booking.id} prepared as a demo PDF.`)}><Download size={14} /> Download</button><button className="btn btn-primary" onClick={onClose}>Done</button></>}>
      <div className="between" style={{ marginBottom: 14 }}>
        <div><strong style={{ fontSize: 14 }}>EV Rental Hub</strong><p className="muted tiny">Madhapur, Hyderabad · GSTIN 36DEMO1234A</p></div>
        <StatusBadge status={booking.paymentStatus} />
      </div>
      <div className="bs-bike" style={{ background: "var(--surface-2)", padding: 10, borderRadius: 9 }}>
        <BikeImage src={booking.bikeImage} alt={booking.bikeName} />
        <div><strong>{booking.bikeName}</strong><small>{formatDate(booking.start)} – {formatDate(booking.end)} · {booking.plan} plan</small><span>{booking.customerName}</span></div>
      </div>
      <div className="bs-lines" style={{ marginTop: 12 }}>
        <div><span>Rental charges</span><b>{currency(base)}</b></div>
        <div><span>GST (18%) on rental</span><b>{currency(booking.amount - base)}</b></div>
        <div><span>Doorstep delivery</span><b>{booking.fulfilment === "Doorstep delivery" ? currency(149) : "Free"}</b></div>
        <div><span>Refundable deposit</span><b>{currency(booking.deposit)}</b></div>
        <div className="total"><span>Total invoice</span><b>{currency(booking.amount + booking.deposit)}</b></div>
      </div>
      <div className="demo-hint"><ShieldCheck size={13} /> This invoice is a visual demonstration. No monetary transaction has occurred.</div>
    </Modal>
  );
}

export function CustomerBookings() {
  const { db, session, cancelBooking, payBooking, toast } = useApp();
  const activeCustomer = db.customers.find((c) => c.id === session?.userId);
  const bookings = db.bookings.filter((b) => b.customerId === session?.userId || b.customerName === activeCustomer?.name);
  const [tab, setTab] = useState("all");
  const [invoice, setInvoice] = useState<Booking | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const navigate = useNavigate();
  const shown = tab === "all" ? bookings : bookings.filter((b) => b.status.toLowerCase() === tab);
  const counts = (s: string) => s === "all" ? bookings.length : bookings.filter((b) => b.status.toLowerCase() === s).length;

  return (
    <>
      <PageHeader eyebrow="Rentals" title="My bookings" subtitle="Manage active, upcoming and completed rentals. Cancellations and refunds are simulated end to end." actions={<Link to="/customer/browse" className="btn btn-primary btn-sm"><Plus size={14} /> New booking</Link>} />
      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        <div className="stat-card"><span className="stat-icon"><CalendarDays size={16} /></span><div className="stat-copy"><span className="stat-label">Total bookings</span><b className="stat-value">{bookings.length}</b><span className="stat-foot"><span>All time</span></span></div></div>
        <div className="stat-card accent-green"><span className="stat-icon"><BikeIcon size={16} /></span><div className="stat-copy"><span className="stat-label">Active now</span><b className="stat-value">{counts("active")}</b><span className="stat-foot"><span>In progress</span></span></div></div>
        <div className="stat-card accent-blue"><span className="stat-icon"><Clock3 size={16} /></span><div className="stat-copy"><span className="stat-label">Upcoming</span><b className="stat-value">{counts("upcoming")}</b><span className="stat-foot"><span>Scheduled</span></span></div></div>
        <div className="stat-card accent-red"><span className="stat-icon"><Wallet size={16} /></span><div className="stat-copy"><span className="stat-label">Pending payment</span><b className="stat-value">{currency(bookings.filter((b) => b.paymentStatus === "Pending").reduce((n, b) => n + b.amount, 0))}</b><span className="stat-foot"><span>Simulated</span></span></div></div>
      </div>
      <div className="toolbar">
        <Tabs active={tab} onChange={setTab} tabs={[{ id: "all", label: "All bookings", count: counts("all") }, { id: "active", label: "Active", count: counts("active") }, { id: "upcoming", label: "Upcoming", count: counts("upcoming") }, { id: "completed", label: "Completed", count: counts("completed") }, { id: "cancelled", label: "Cancelled", count: counts("cancelled") }]} />
        <button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Calendar sync simulated", "Your demo rental schedule has been prepared for export.")}><CalendarDays size={13} /> Export schedule</button>
      </div>
      <DataTable<Booking>
        rows={shown}
        empty={<EmptyState title="No bookings in this view" message="Explore the fleet and your next electric ride will appear here." icon={BikeIcon} action={<Link to="/customer/browse" className="btn btn-primary btn-sm">Browse bikes</Link>} />}
        columns={[
          { key: "bike", label: "Vehicle", render: (b) => <div className="table-cell-main"><span style={{ width: 45, height: 34, borderRadius: 6, overflow: "hidden", flexShrink: 0 }}><BikeImage src={b.bikeImage} alt={b.bikeName} /></span><div><strong>{b.bikeName}</strong><small>{b.id}</small></div></div> },
          { key: "dates", label: "Rental period", render: (b) => <div><strong style={{ fontSize: 10.5 }}>{shortDate(b.start)} – {shortDate(b.end)}</strong><small className="muted tiny" style={{ display: "block" }}>{b.plan} plan · {b.fulfilment}</small></div> },
          { key: "amount", label: "Amount", render: (b) => <><b>{currency(b.amount)}</b><br /><span className="muted tiny">Deposit {currency(b.deposit)}</span></> },
          { key: "status", label: "Status", render: (b) => <div className="stack" style={{ gap: 3 }}><StatusBadge status={b.status} /><StatusBadge status={b.paymentStatus} /></div> },
          { key: "actions", label: "Actions", render: (b) => (
            <div className="table-actions">
              {b.status === "Active" && <button className="btn btn-ghost" onClick={() => navigate("/customer/active")}>Manage</button>}
              {b.status === "Upcoming" && <button className="btn btn-ghost" onClick={() => setCancelId(b.id)}>Cancel</button>}
              {b.paymentStatus === "Pending" && <button className="btn btn-primary" onClick={() => payBooking(b.id)}>Pay now</button>}
              <button className="icon-btn" onClick={() => setInvoice(b)} title="View invoice" aria-label="View invoice"><FileText size={13} /></button>
              <Link to={`/bikes/${b.bikeId}`} className="icon-btn" title="Rent again" aria-label="Rent again"><RotateCcw size={13} /></Link>
            </div>
          ) },
        ]}
      />
      <InvoiceModal booking={invoice} open={Boolean(invoice)} onClose={() => setInvoice(null)} />
      <ConfirmModal open={Boolean(cancelId)} onClose={() => setCancelId(null)} onConfirm={() => cancelId && cancelBooking(cancelId)} title="Cancel this booking?" message="Your demo booking will be cancelled and the simulated payment marked for refund. Refunds typically take 5–7 working days in production." confirmLabel="Cancel booking" />
      <div style={{ marginTop: 14 }}><div className="insight-strip"><ShieldCheck size={15} /><span>Booking changes update your browser's local demo state immediately. Live ops, payments and SMS notifications are simulated.</span></div></div>
    </>
  );
}

export function CustomerActiveRental() {
  const { db, session, extendBooking, completeReturn, toast } = useApp();
  const booking = db.bookings.find((b) => (b.customerId === session?.userId || b.customerName === session?.name) && b.status === "Active");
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

  const route: [number, number][] = [[bike.lat, bike.lng], [bike.lat - 0.006, bike.lng - 0.003], [hub?.lat || bike.lat, hub?.lng || bike.lng]];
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
                <div className="rental-actions"><Link to="/customer/support" className="btn btn-ghost"><Headphones size={14} /> Report an issue</Link><Link to="/customer/hubs" className="btn btn-ghost"><BatteryCharging size={14} /> Find a swap hub</Link><button className="btn btn-ghost" onClick={() => toast("info", "Roadside assistance", "Demo assistance request logged. A technician would be dispatched in a live deployment.")}><Phone size={14} /> Roadside help</button></div>
              </div>
              <div className="rental-visual"><BikeImage src={bike.image} alt={bike.name} /><BatteryRing value={bike.battery} size={76} /></div>
            </div>
          </div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <div className="card"><div className="card-head"><div><h3>Live route & location</h3><p>Simulated GPS · returns near {hub?.area}</p></div><span className="chip"><Navigation size={11} /> Demo GPS</span></div><div className="card-body" style={{ padding: 10 }}><MapView markers={[
              { id: bike.id, lat: bike.lat, lng: bike.lng, title: bike.name, subtitle: `Your bike · ${bike.battery}% battery`, type: "rented" },
              ...(hub ? [{ id: hub.id, lat: hub.lat, lng: hub.lng, title: hub.name, subtitle: `Return hub · ${hub.swapAvailable} swaps ready`, type: "hub" as const }] : []),
            ]} route={route} height={235} /></div></div>
            <div className="card"><div className="card-head"><div><h3>Rental details</h3><p>Handover and billing information</p></div><ShieldCheck size={16} className="muted" /></div><div className="card-body">
              <div className="detail-list">
                <div><span>Booking ID</span><b>{booking.id}</b></div>
                <div><span>Plan</span><b>{booking.plan}</b></div>
                <div><span>Period</span><b>{shortDate(booking.start)} – {shortDate(booking.end)}</b></div>
                <div><span>Fulfilment</span><b>{booking.fulfilment}</b></div>
                <div><span>Return hub</span><b>{hub?.name}</b></div>
                <div><span>Payment</span><StatusBadge status={booking.paymentStatus} /></div>
              </div>
              <div className="otp-banner"><div><small>Return handover OTP</small><b>{booking.otp}</b></div><span className="status status-success"><i /> Demo code</span></div>
              <p className="muted tiny">{booking.address}</p>
            </div></div>
          </div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Rental timeline</h3><p>Every step in this demo is simulated</p></div><Timer size={15} className="muted" /></div><div className="card-body">
            {[{ title: "Booking confirmed", detail: `Payment of ${currency(booking.amount)} simulated · ${booking.id}`, time: formatDate(booking.createdAt), state: "done" }, { title: "KYC & licence verified", detail: "Customer documents checked in demo workflow", time: formatDate(booking.createdAt), state: "done" }, { title: `${booking.fulfilment} completed`, detail: "Bike handed over with charged battery and helmet", time: formatDate(booking.start), state: "done" }, { title: "Ride in progress", detail: `${bike.range} km estimated range · ${bike.battery}% battery`, time: "Today", state: "current" }, { title: "Return & inspection", detail: `Scheduled ${formatDate(booking.end)} at ${hub?.name}`, time: formatDate(booking.end), state: "" }].map((s) => (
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
          <div className="card"><div className="card-head"><div><h3>Rental charges</h3><p>Simulated billing</p></div><Wallet size={15} className="muted" /></div><div className="card-body">
            <div className="bs-lines"><div><span>Rental ({booking.plan})</span><b>{currency(booking.amount)}</b></div><div><span>Refundable deposit</span><b>{currency(booking.deposit)}</b></div><div><span>Late return fee</span><b>{currency(db.settings.lateFee)}/day</b></div><div className="total"><span>Total paid</span><b>{currency(booking.amount + booking.deposit)}</b></div></div>
            <div className="info-strip green" style={{ marginTop: 10 }}><CheckCircle2 size={14} /><span>{booking.paymentStatus === "Paid" ? "Payment complete (simulated)." : "Payment is pending — settle from the payments page."}</span></div>
          </div></div>
          <div className="sos-card"><strong><ShieldCheck size={14} /> Safety on every ride</strong><p>Helmet, insurance and support included. SOS in the corner is a demonstration only.</p><button className="btn btn-danger btn-sm btn-block" onClick={() => toast("warning", "SOS demo", "This is a simulated emergency control. No services were contacted.")}>Open SOS demo</button></div>
        </div>
      </div>
      <Modal open={extendOpen} onClose={() => setExtendOpen(false)} title="Extend this rental" subtitle="Additional days are added to your booking and a demo payment is recorded." size="sm" icon={CalendarDays}
        footer={<><button className="btn btn-ghost" onClick={() => setExtendOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={() => { extendBooking(booking.id, days); setExtendOpen(false); }}>Extend by {days} days</button></>}>
        <label className="field"><span className="field-label">Additional days</span><input type="number" min={1} max={14} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value)))} /></label>
        <div className="bs-lines"><div><span>Extra rental</span><b>{currency(bike.daily * days)}</b></div><div><span>New return date</span><b>{formatDate(new Date(new Date(booking.end).getTime() + days * 86400000).toISOString().slice(0, 10))}</b></div><div className="total"><span>Simulated payment</span><b>{currency(bike.daily * days)}</b></div></div>
      </Modal>
      <ConfirmModal open={returnOpen && !returnDone} onClose={() => setReturnOpen(false)} onConfirm={() => { completeReturn(booking.id); setReturnDone(true); }} title="Schedule return now?" message={`Return ${bike.name} at ${hub?.name}. In a live deployment this would schedule a rider inspection and final billing.`} confirmLabel="Complete return" tone="primary" />
    </>
  );
}

export function CustomerHistory() {
  const { db, session } = useApp();
  const past = db.bookings.filter((b) => (b.customerId === session?.userId || b.customerName === session?.name) && ["Completed", "Cancelled"].includes(b.status));
  const spend = past.filter((b) => b.status === "Completed").reduce((n, b) => n + b.amount, 0);
  return (
    <>
      <PageHeader eyebrow="Rentals" title="Booking history" subtitle="Every past rental with invoices, distances and feedback status." actions={<Link to="/customer/feedback" className="btn btn-ghost btn-sm"><StarIcon /> Leave feedback</Link>} />
      <div className="stat-grid">
        {[{ label: "Completed rentals", value: past.filter((b) => b.status === "Completed").length, icon: CheckCircle2, accent: "green" as const }, { label: "Cancelled", value: past.filter((b) => b.status === "Cancelled").length, icon: X, accent: "red" as const }, { label: "Total spend", value: currency(spend), icon: Wallet, accent: "yellow" as const }, { label: "Distance ridden", value: `${(past.length * 84 + 42)} km`, icon: Gauge, accent: "blue" as const }].map((s) => (
          <div className={`stat-card accent-${s.accent}`} key={s.label}><span className="stat-icon"><s.icon size={16} /></span><div className="stat-copy"><span className="stat-label">{s.label}</span><b className="stat-value">{s.value}</b><span className="stat-foot"><span>Demo records</span></span></div></div>
        ))}
      </div>
      <div className="grid-2">
        <ChartCard title="Historical rental spend" subtitle="Last six months · simulated"><RevenueChart compact /></ChartCard>
        <ChartCard title="Ride frequency" subtitle="Bookings and deliveries by day"><BookingsBar height={190} /></ChartCard>
      </div>
      <div style={{ marginTop: 14 }}>
        <DataTable<Booking> rows={past} empty={<EmptyState title="No past bookings yet" message="Completed and cancelled rentals appear here." icon={Clock3} />}
          columns={[
            { key: "bike", label: "Vehicle", render: (b) => <div className="table-cell-main"><span style={{ width: 44, height: 33, borderRadius: 6, overflow: "hidden" }}><BikeImage src={b.bikeImage} alt={b.bikeName} /></span><div><strong>{b.bikeName}</strong><small>{b.id}</small></div></div> },
            { key: "period", label: "Dates", render: (b) => `${shortDate(b.start)} – ${shortDate(b.end)}` },
            { key: "plan", label: "Plan", render: (b) => <span className="mini-tag">{b.plan}</span> },
            { key: "amount", label: "Amount", render: (b) => currency(b.amount) },
            { key: "status", label: "Status", render: (b) => <StatusBadge status={b.status} /> },
            { key: "invoice", label: "Invoice", render: () => <button className="btn btn-ghost" onClick={() => window.print()}><Download size={12} /> Invoice</button> },
          ]} />
      </div>
      <div className="insight-strip" style={{ marginTop: 12 }}><ShieldCheck size={15} /><span>Invoices and receipts are generated from demo data only. No financial information is stored.</span></div>
    </>
  );
}

function StarIcon() { return <Sparkles size={14} />; }

export function CustomerTracking() {
  const { db, session, toast } = useApp();
  const customerName = db.customers.find((c) => c.id === session?.userId)?.name || session?.name;
  const tasks = db.tasks.filter((t) => t.customer === customerName);
  const task = tasks.find((t) => t.status !== "Completed") || tasks[0] || db.tasks[0];
  const hub = db.hubs[2];
  const [otpOpen, setOtpOpen] = useState(false);
  const steps = ["Task assigned", "Rider accepted", "On the way", "At your door", "Handover complete"];
  const currentIndex = task?.status === "Completed" ? 4 : task?.status === "In progress" ? 2 : task?.status === "Accepted" ? 1 : 0;
  return (
    <>
      <PageHeader eyebrow="Live operations" title="Delivery tracking" subtitle="Follow your assigned delivery partner on a simulated map. GPS coordinates are demonstration values." actions={<button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Refreshed", "Demo tracking state refreshed from local data.")}><RotateCcw size={13} /> Refresh</button>} />
      {!task ? <div className="card"><EmptyState title="No active deliveries" message="Delivery and pickup tasks assigned to your bookings will appear here." icon={Truck} /></div> : (
        <div className="grid-main-side">
          <div>
            <div className="card" style={{ overflow: "visible" }}>
              <div className="card-head"><div><h3>{task.type} task · {task.id}</h3><p>{task.bikeName} · {task.time}</p></div><StatusBadge status={task.status} /></div>
              <div className="card-body" style={{ padding: 10 }}><MapView markers={[{ id: "hub", lat: hub.lat, lng: hub.lng, title: "Hitech City Transit Hub", subtitle: "Dispatch point", type: "hub" }, { id: "rider", lat: 17.436, lng: 78.382, title: "Assigned rider", subtitle: "Demo location · 2.4 km away", type: task.type === "Delivery" ? "rider" : "customer" }, { id: "you", lat: 17.429, lng: 78.373, title: "Your location", subtitle: "Narsingi, Hyderabad", type: "customer" }]} route={[[hub.lat, hub.lng], [17.436, 78.382], [17.429, 78.373]]} height={330} /></div>
              <div className="card-body" style={{ borderTop: "1px solid var(--border)" }}>
                <div className="tracking-steps">{steps.map((s, i) => <div key={s} className={`track-step ${i < currentIndex ? "done" : i === currentIndex ? "current" : ""}`}><span className="track-dot">{i < currentIndex ? <Check size={10} /> : i + 1}</span><small>{s}</small></div>)}</div>
                <div className="otp-banner"><div><small>Handover verification code</small><b>{task.otp}</b></div><div className="row"><span className="status status-warning"><i /> Simulation only</span><button className="btn btn-primary" onClick={() => setOtpOpen(true)}>View OTP</button></div></div>
                <div className="grid-3">
                  <div className="card card-pad"><small className="muted tiny">Assigned rider</small><strong style={{ display: "block", fontSize: 12 }}>{db.riders.find((r) => r.id === task.riderId)?.name}</strong><span className="muted tiny">Rider rating {db.riders.find((r) => r.id === task.riderId)?.rating}</span></div>
                  <div className="card card-pad"><small className="muted tiny">ETA</small><strong style={{ display: "block", fontSize: 12 }}>18–24 min</strong><span className="muted tiny">Traffic-adjusted demo</span></div>
                  <div className="card card-pad"><small className="muted tiny">Handover fee</small><strong style={{ display: "block", fontSize: 12 }}>{currency(task.amount)}</strong><span className="muted tiny">Included in payment</span></div>
                </div>
              </div>
            </div>
            <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Task timeline</h3><p>Simulated operational events</p></div><Timer size={15} className="muted" /></div><div className="card-body">
              {steps.map((s, i) => <div key={s} className={`timeline-item ${i < currentIndex ? "done" : i === currentIndex ? "current" : ""}`}><span className="tl-dot" /><div className="tl-copy"><strong>{s}</strong><p>{i <= currentIndex ? "Completed in demo workflow" : "Waiting for the next update"}</p><small>{i <= currentIndex ? task.time : "Pending"}</small></div></div>)}
            </div></div>
          </div>
          <div className="stack">
            <div className="rider-profile-card">
              <div className="rider-top"><span className="avatar green">{db.riders.find((r) => r.id === task.riderId)?.name.split(" ").map((n) => n[0]).join("")}</span><div><h3>{db.riders.find((r) => r.id === task.riderId)?.name}</h3><p>{db.riders.find((r) => r.id === task.riderId)?.zone} · delivery partner</p></div><span className="rider-rating"><Star size={11} /> {db.riders.find((r) => r.id === task.riderId)?.rating}</span></div>
              <div className="detail-list"><div><span>Vehicle</span><b>{task.bikeName}</b></div><div><span>Handover type</span><b>{task.type}</b></div><div><span>OTP</span><b>{task.otp}</b></div><div><span>Task status</span><StatusBadge status={task.status} /></div></div>
              <div className="row" style={{ marginTop: 10 }}><button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Call simulated", "Phone calls are disabled in this prototype.")}><Phone size={13} /> Call</button><Link to="/customer/support" className="btn btn-ghost btn-sm"><Headphones size={13} /> Support</Link></div>
            </div>
            <div className="card"><div className="card-body">
              <h3 style={{ fontSize: 13, marginBottom: 8 }}>Delivery address</h3>
              <p className="muted small" style={{ lineHeight: 1.6 }}>{task.address}</p>
              <div className="demo-notice" style={{ marginTop: 10 }}><MapPin size={14} /><span>Tracking, ETA and rider positions are simulated on OpenStreetMap. No live GPS data is used.</span></div>
              <Link to="/customer/active" className="btn btn-primary btn-block btn-sm" style={{ marginTop: 10 }}>Schedule return</Link>
            </div></div>
            <div className="info-strip"><Truck size={15} /><span>Need this delivery rescheduled? Raise a request and our demo operations team will update it.</span></div>
          </div>
        </div>
      )}
      <Modal open={otpOpen} onClose={() => setOtpOpen(false)} title="Handover OTP" subtitle="Share this only after receiving your bike" size="sm" icon={KeyRound} footer={<button className="btn btn-primary" onClick={() => setOtpOpen(false)}>Got it</button>}>
        <div className="otp-ticket"><span>Demo handover code</span><div>{task.otp.split("").map((d, i) => <b key={i}>{d}</b>)}</div><small>Valid for this simulated handover only.</small></div>
        <p className="muted small">Your delivery partner will enter this code to confirm handover in the demo workflow.</p>
      </Modal>
    </>
  );
}

export function CustomerHubs() {
  const { db, session, requestSwap, toast } = useApp();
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
      <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Request a doorstep battery swap</h3><p>A rider brings a verified pack to your location</p></div><BatteryCharging size={17} style={{ color: "var(--green)" }} /></div><div className="card-body"><div className="grid-2">
        <div>
          <label className="field"><span className="field-label">Your bike</span><select value={bikeId} onChange={(e) => setBikeId(e.target.value)}>{db.bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo} · {b.battery}%</option>)}</select></label>
          <div className="detail-list"><div><span>Swap fee</span><b>{currency(99)}</b></div><div><span>Estimated arrival</span><b>30–45 min</b></div><div><span>Rider payment</span><b>Simulated</b></div></div>
        </div>
        <div className="insight-strip" style={{ alignSelf: "start" }}><ShieldCheck size={15} /><span><b>Included in monthly plans.</b> Battery swaps are covered within fair-use limits. Doorstep delivery is simulated and rider assignment appears in the demo task board.</span></div>
      </div><button className="btn btn-primary" style={{ marginTop: 11 }} onClick={() => session ? requestSwap(bikeId, session.name) : toast("info", "Sign in required", "Sign in as a customer to request a swap.")}><BatteryCharging size={15} /> Request swap at my location</button></div></div>
    </>
  );
}
