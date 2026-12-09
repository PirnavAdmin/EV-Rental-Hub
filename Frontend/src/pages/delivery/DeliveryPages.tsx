import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarCheck, Check, CheckCircle2, ClipboardCheck, ClipboardList,
  Clock3, Download, FileText, Gauge, MapPin, Package, Phone, Plus, RefreshCcw, Route,
  ShieldCheck, Star, Truck, User, Wallet, Wrench, Zap,
} from "lucide-react";
import { currency, formatDate, useApp } from "../../context/AppContext";
import { BatteryRing, DataTable, EmptyState, Modal, OtpModal, PageHeader, ProgressBar, SearchInput, StatusBadge, Tabs } from "../../components/ui";
import { BatteryChart, ChartCard, EarningChart, PerformanceChart } from "../../components/charts";
import { TaskActionButtons, useRider } from "./DeliveryOverview";
import type { Complaint, Task } from "../../data/seed";

function TaskWorkspace({ title, subtitle, types, eyebrow = "Field tasks" }: { title: string; subtitle: string; types?: Task["type"][]; eyebrow?: string }) {
  const { db, updateTask } = useApp();
  const rider = useRider();
  const [tab, setTab] = useState("open");
  const [search, setSearch] = useState("");
  const [otpTask, setOtpTask] = useState<Task | null>(null);
  const tasks = db.tasks.filter((t) => t.riderId === rider.id && (!types || types.includes(t.type)));
  const shown = tasks.filter((t) => {
    if (search && !`${t.id} ${t.customer} ${t.bikeName} ${t.address}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (tab === "open") return t.status !== "Completed";
    if (tab === "completed") return t.status === "Completed";
    return true;
  });
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} actions={<span className="chip"><span className="status-beacon" /> {rider.status}</span>} />
      <div className="toolbar">
        <div className="toolbar-left">
          <Tabs active={tab} onChange={setTab} tabs={[{ id: "open", label: "Open", count: tasks.filter((t) => t.status !== "Completed").length }, { id: "completed", label: "Completed", count: tasks.filter((t) => t.status === "Completed").length }, { id: "all", label: "All", count: tasks.length }]} />
          <SearchInput value={search} onChange={setSearch} placeholder="Search task, customer…" />
        </div>
        <span className="muted tiny">{shown.length} tasks · OTP handover enforced</span>
      </div>
      {shown.length ? <div className="grid-2">{shown.map((t) => (
        <div className="task-card" key={t.id}>
          <div className="task-top"><span className={`task-type-icon ${t.type === "Swap" ? "swap" : t.type === "Return" ? "return" : ""}`}>{t.type === "Swap" ? <BatteryCharging size={15} /> : t.type === "Delivery" ? <Truck size={15} /> : <Package size={15} />}</span><div><strong>{t.type} · {t.bikeName}</strong><small>{t.id} · {t.customer}</small></div><StatusBadge status={t.status} /></div>
          <div className="task-meta"><span><MapPin size={11} /> {t.address}</span><span><Clock3 size={11} /> {t.time}</span><span><Wallet size={11} /> {currency(t.amount)}</span></div>
          {t.notes && <p className="muted tiny" style={{ marginBottom: 8 }}>{t.notes}</p>}
          <div className="task-foot">
            <span className="muted tiny">{t.status === "Completed" ? <><Check size={11} /> Handover complete</> : <>OTP: <b>{t.otp}</b> · demo only</>}</span>
            <div className="row"><a href={`tel:${t.phone}`} className="btn btn-ghost" onClick={(e) => e.preventDefault()}><Phone size={11} /> Contact</a><TaskActionButtons task={t} onOtp={setOtpTask} /></div>
          </div>
        </div>
      ))}</div> : <div className="card"><EmptyState title="No tasks in this view" message="New assignments from the demo dispatch desk will appear here." icon={ClipboardCheck} action={<button className="btn btn-ghost btn-sm" onClick={() => setTab("all")}>Show all tasks</button>} /></div>}
      <div className="insight-strip" style={{ marginTop: 14 }}><ShieldCheck size={15} /><span>Task acceptance, routing and OTP-based completion are simulated and update local demo data. Contact the dispatch desk for real-world escalation.</span></div>
      <OtpModal open={Boolean(otpTask)} onClose={() => setOtpTask(null)} code={otpTask?.otp || "0000"} title="Complete with OTP" subtitle={`Ask ${otpTask?.customer || "the customer"} for the handover code.`} onVerify={() => otpTask && updateTask(otpTask.id, "Completed")} />
    </>
  );
}

export function DeliveryTasks() {
  return <TaskWorkspace title="Assigned tasks" subtitle="Accept, route and complete pickups, deliveries, returns and battery swaps." />;
}
export function DeliveryHandovers() {
  return <TaskWorkspace eyebrow="Pickups & delivery" title="Handover tasks" subtitle="Doorstep deliveries and hub pickups assigned to you, verified by OTP." types={["Delivery", "Pickup"]} />;
}
export function DeliveryReturns() {
  const { toast } = useApp();
  return (
    <>
      <TaskWorkspace eyebrow="Returns" title="Bike returns & pickups" subtitle="Return inspections, final billing and safe vehicle recovery." types={["Return", "Pickup"]} />
      <div className="grid-3" style={{ marginTop: 14 }}>
        {[{ icon: ClipboardList, title: "Inspection sheet", text: "Complete brake, tyre and battery checks before accepting a return." }, { icon: Wallet, title: "Final billing", text: "Late fees and damages are calculated in the demo billing flow." }, { icon: Route, title: "Return routing", text: "Route the bike to the customer's selected hub." }].map((x) => (
          <button className="card card-pad" key={x.title} style={{ textAlign: "left" }} onClick={() => toast("info", x.title, `${x.text} This is a simulated workflow.`)}><span className="feature-icon" style={{ width: 33, height: 33 }}><x.icon size={15} /></span><strong style={{ fontSize: 11.5 }}>{x.title}</strong><p className="muted tiny" style={{ marginTop: 2 }}>{x.text}</p></button>
        ))}
      </div>
    </>
  );
}

export function DeliveryCustomers() {
  const { db } = useApp();
  const rider = useRider();
  const tasks = db.tasks.filter((t) => t.riderId === rider.id);
  const names = [...new Set(tasks.map((t) => t.customer))];
  const customers = names.map((n) => db.customers.find((c) => c.name === n)).filter(Boolean);
  const [search, setSearch] = useState("");
  const shown = customers.filter((c) => c && `${c.name} ${c.phone} ${c.area}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <PageHeader eyebrow="Customer care" title="Customer details" subtitle="Contact and KYC status for customers on your current assignments. Use only for the active task." actions={<SearchInput value={search} onChange={setSearch} placeholder="Search customer…" />} />
      <div className="grid-3">
        {shown.map((c) => c && (
          <div className="card" key={c.id}><div className="card-body">
            <div className="rider-top"><span className="avatar">{c.name.split(" ").map((n) => n[0]).join("")}</span><div><h3>{c.name}</h3><p>{c.id} · {c.area}</p></div><StatusBadge status={c.kycStatus} /></div>
            <div className="detail-list"><div><span>Phone</span><b>{c.phone}</b></div><div><span>Email</span><b style={{ fontSize: 9.5 }}>{c.email}</b></div><div><span>Membership</span><b>{c.membership}</b></div><div><span>Assigned task</span><b>{tasks.find((t) => t.customer === c.name)?.type || "—"}</b></div></div>
            <div className="row" style={{ marginTop: 9 }}><a href={`tel:${c.phone}`} className="btn btn-ghost btn-sm" onClick={(e) => e.preventDefault()}><Phone size={12} /> Call (demo)</a><Link to="/delivery/tasks" className="btn btn-primary btn-sm">Open task</Link></div>
            <div className="demo-notice compact" style={{ marginTop: 9 }}><ShieldCheck size={12} /><span>Share only task-critical details. Full KYC is masked in the field app.</span></div>
          </div></div>
        ))}
        {!shown.length && <div className="card"><EmptyState title="No assigned customers" message="Customers linked to your tasks will appear here." icon={User} /></div>}
      </div>
    </>
  );
}

export function DeliveryCollections() {
  const { db, payBooking, toast } = useApp();
  const [collected, setCollected] = useState<string[]>([]);
  const pendingBookings = db.bookings.filter((b) => b.paymentStatus === "Pending");
  const payments = db.payments.filter((p) => p.status === "Pending" || collected.includes(p.id));
  const totalDue = payments.filter((p) => !collected.includes(p.id)).reduce((n, p) => n + p.amount, 0);
  const collectedToday = payments.filter((p) => collected.includes(p.id)).reduce((n, p) => n + p.amount, 0);
  const collect = (paymentId: string, bookingId: string) => {
    payBooking(bookingId); setCollected([...collected, paymentId]);
    toast("success", "Rent collected (simulated)", "The demo payment is marked paid and the task workflow updated.");
  };
  return (
    <>
      <PageHeader eyebrow="Field finance" title="Rent collection" subtitle="Collect outstanding rent during handover. Every transaction is a local simulation." actions={<button className="btn btn-ghost btn-sm" onClick={() => toast("success", "Collection report downloaded", "A demo field collection report has been prepared.")}><Download size={13} /> Export report</button>} />
      <div className="stat-grid">
        {[{ label: "Outstanding rent", value: currency(totalDue), icon: Wallet, accent: "red" }, { label: "Collected today", value: currency(collectedToday), icon: CheckCircle2, accent: "green" }, { label: "Pending collections", value: payments.filter((p) => !collected.includes(p.id)).length, icon: Clock3 }, { label: "Assigned pickups", value: db.tasks.filter((t) => t.type === "Pickup" && t.status !== "Completed").length, icon: Truck, accent: "blue" }].map((s) => (
          <div className={`stat-card ${s.accent ? `accent-${s.accent}` : ""}`} key={s.label}><span className="stat-icon"><s.icon size={16} /></span><div className="stat-copy"><span className="stat-label">{s.label}</span><b className="stat-value">{s.value}</b><span className="stat-foot"><span>Demo field ledger</span></span></div></div>
        ))}
      </div>
      <DataTable rows={payments} empty={<EmptyState title="No pending rent" message="All demo rent is collected. Outstanding handover payments will appear here." icon={Wallet} />}
        columns={[
          { key: "payment", label: "Payment", render: (p) => <div><strong style={{ fontSize: 10.5 }}>{p.id}</strong><small className="muted tiny" style={{ display: "block" }}>{p.bookingId}</small></div> },
          { key: "customer", label: "Customer", render: (p) => p.customer },
          { key: "amount", label: "Amount", render: (p) => <b>{currency(p.amount)}</b> },
          { key: "method", label: "Method", render: (p) => <span className="mini-tag">{p.method}</span> },
          { key: "status", label: "Status", render: (p) => <StatusBadge status={collected.includes(p.id) ? "Paid" : p.status} /> },
          { key: "action", label: "Collect", render: (p) => collected.includes(p.id) ? <span className="status status-success"><i />Collected</span> : <button className="btn btn-primary" onClick={() => collect(p.id, p.bookingId)}>Collect rent</button> },
        ]} />
      <div className="grid-2" style={{ marginTop: 14 }}>
        <div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 8 }}>Collection policy</h3><div className="detail-list"><div><span>Cash collection</span><b>Demo only</b></div><div><span>Digital payment</span><b>Preferred</b></div><div><span>Receipt</span><b>Generated locally</b></div><div><span>Booking sync</span><b>{pendingBookings.length} pending records</b></div></div></div>
        <div className="info-strip"><ShieldCheck size={15} /><span>Do not handle real cash or card details in this prototype. Collections mark demo bookings as paid in local storage.</span></div>
      </div>
    </>
  );
}

export function DeliveryInspections() {
  const { db, addInspection } = useApp();
  const rider = useRider();
  const [bikeId, setBikeId] = useState(db.bikes[0].id);
  const [score, setScore] = useState(92);
  const [notes, setNotes] = useState("");
  const [checks, setChecks] = useState<Record<string, boolean>>({ brakes: true, tyres: true, lights: true, battery: true, charger: false, cargo: true });
  const inspectionChecks = [{ key: "brakes", label: "Brakes & levers" }, { key: "tyres", label: "Tyres & pressure" }, { key: "lights", label: "Lights & indicators" }, { key: "battery", label: "Battery latch & health" }, { key: "charger", label: "Charger & cable" }, { key: "cargo", label: "Cargo box & mirrors" }];
  const status = score >= 85 && checks.brakes && checks.tyres ? "Passed" : score >= 60 ? "Needs attention" : "Failed";
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); addInspection({ bikeId, score, notes: notes || "Routine pre-handover inspection.", status });
    setNotes("");
  };
  return (
    <>
      <PageHeader eyebrow="Fleet care" title="Bike inspection" subtitle="Complete the pre- and post-rental checklist. Inspections are stored locally and visible to operations." actions={<span className="chip"><ClipboardList size={12} /> {db.inspections.filter((i) => i.inspector === rider.name).length} completed by you</span>} />
      <div className="grid-main-side">
        <div className="form-card">
          <h3>New inspection</h3><p>All checks should be completed while the vehicle is stationary.</p>
          <form onSubmit={submit}>
            <label className="field"><span className="field-label">Vehicle</span><select value={bikeId} onChange={(e) => setBikeId(e.target.value)}>{db.bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo} · {b.status}</option>)}</select></label>
            <div className="checklist">{inspectionChecks.map((c) => (
              <label className="checklist-row" key={c.key} style={{ cursor: "pointer" }}>
                <span><input type="checkbox" checked={checks[c.key]} onChange={(e) => setChecks({ ...checks, [c.key]: e.target.checked })} style={{ accentColor: "var(--yellow-dark)" }} /> {c.label}</span>
                {checks[c.key] ? <span className="status status-success"><Check size={10} /> Checked</span> : <span className="status status-warning"><AlertTriangle size={10} /> Review</span>}
              </label>
            ))}</div>
            <label className="field"><span className="field-label">Overall score — <b>{score}/100</b></span><div className="score-input"><input type="range" min={0} max={100} value={score} onChange={(e) => setScore(Number(e.target.value))} /><b>{score}</b></div></label>
            <label className="field"><span className="field-label">Inspector notes</span><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Damage, tyre pressure, missing accessories…" /></label>
            <div className="between"><StatusBadge status={status} /><button className="btn btn-primary" type="submit"><CheckCircle2 size={14} /> Submit inspection</button></div>
          </form>
        </div>
        <div className="stack">
          <div className="card"><div className="card-head"><div><h3>Recent inspections</h3><p>Demo inspection history</p></div><span className="chip">{db.inspections.length}</span></div><div className="card-body">{db.inspections.slice(0, 5).map((i) => (
            <div className="rental-item" key={i.id}><span className={`inspection-score ${i.status === "Needs attention" ? "warn" : i.status === "Failed" ? "bad" : ""}`} style={{ width: 34, height: 34, fontSize: 10 }}>{i.score}</span><div><strong>{i.bikeName}</strong><small>{i.id} · {i.inspector} · {formatDate(i.date)}</small></div><StatusBadge status={i.status} /></div>
          ))}</div></div>
          <div className="card"><div className="card-head"><div><h3>Inspection guide</h3><p>Before every handover</p></div><ShieldCheck size={15} style={{ color: "var(--green)" }} /></div><div className="card-body">{["Photograph all four sides in the demo workflow", "Test both brakes at walking speed", "Confirm battery latch is secure", "Check tyre pressure and tread", "Ensure charger and helmet are present"].map((x) => <div className="metric-row" key={x}><span><Check size={12} style={{ color: "var(--green)" }} /> {x}</span></div>)}</div></div>
          <div className="info-strip"><ClipboardCheck size={15} /><span>Inspection submissions are simulated and update the shared demo fleet state.</span></div>
        </div>
      </div>
    </>
  );
}

export function DeliveryPerformance() {
  const { db } = useApp();
  return (
    <>
      <PageHeader eyebrow="Fleet care" title="Bike performance" subtitle="Battery, odometer and health status for every demo vehicle in your zone." actions={<span className="chip"><Gauge size={12} /> {db.bikes.filter((b) => b.status === "Rented").length} vehicles on rent</span>} />
      <div className="grid-3" style={{ marginBottom: 14 }}>{db.bikes.slice(0, 3).map((b) => (
        <div className="card" key={b.id}><div className="card-body"><div className="between" style={{ marginBottom: 8 }}><div><strong style={{ fontSize: 12 }}>{b.name}</strong><p className="muted tiny">{b.regNo}</p></div><StatusBadge status={b.status} /></div><div className="between"><BatteryRing value={b.battery} size={72} /><div style={{ flex: 1, marginLeft: 14 }}><div className="split-label"><span>Health score</span><b>{b.health}%</b></div><ProgressBar value={b.health} /><div className="split-label" style={{ marginTop: 7 }}><span>Odometer</span><b>{b.odo.toLocaleString("en-IN")} km</b></div><ProgressBar value={Math.min(100, b.odo / 80)} tone="yellow" /></div></div></div></div>
      ))}</div>
      <div className="grid-2"><ChartCard title="Battery health distribution" subtitle="Fleet-wide demo distribution"><BatteryChart height={240} /></ChartCard><ChartCard title="Delivery performance" subtitle="On-time percentage by day"><PerformanceChart /></ChartCard></div>
      <div style={{ marginTop: 14 }}>
        <DataTable rows={db.bikes} columns={[
          { key: "bike", label: "Vehicle", render: (b) => <div className="table-cell-main"><span className="task-type-icon" style={{ width: 27, height: 27 }}><BikeIcon size={13} /></span><div><strong>{b.name}</strong><small>{b.regNo}</small></div></div> },
          { key: "battery", label: "Battery", render: (b) => <div style={{ minWidth: 90 }}><ProgressBar value={b.battery} tone={b.battery < 40 ? "red" : "green"} /><span className="muted tiny">{b.battery}% · health {b.health}%</span></div> },
          { key: "range", label: "Range", render: (b) => `${b.range} km` },
          { key: "odo", label: "Odometer", render: (b) => `${b.odo.toLocaleString("en-IN")} km` },
          { key: "status", label: "Status", render: (b) => <StatusBadge status={b.status} /> },
          { key: "action", label: "", render: (b) => <Link to={`/bikes/${b.id}`} className="btn btn-ghost">View details</Link> },
        ]} />
      </div>
    </>
  );
}

export function DeliveryBattery() {
  const { db, updateTask, toast } = useApp();
  const rider = useRider();
  const [otpTask, setOtpTask] = useState<Task | null>(null);
  const swaps = db.tasks.filter((t) => t.riderId === rider.id && t.type === "Swap");
  const low = db.bikes.filter((b) => b.battery < 70);
  return (
    <>
      <PageHeader eyebrow="Battery operations" title="Battery & swap requests" subtitle="Monitor fleet charge levels and complete assigned battery swaps with OTP verification." actions={<button className="btn btn-primary btn-sm" onClick={() => toast("success", "Swap stock requested", "The demo hub has reserved one additional 60V pack.")}><BatteryCharging size={14} /> Request hub stock</button>} />
      <div className="grid-3" style={{ marginBottom: 14 }}>
        {[{ label: "Swap requests", value: swaps.filter((t) => t.status !== "Completed").length, icon: BatteryCharging, accent: "yellow" }, { label: "Low battery bikes", value: low.length, icon: AlertTriangle, accent: "red" }, { label: "Hub packs available", value: db.hubs.reduce((n, h) => n + h.swapAvailable, 0), icon: Zap, accent: "green" }].map((s) => (
          <div className={`stat-card accent-${s.accent}`} key={s.label}><span className="stat-icon"><s.icon size={16} /></span><div className="stat-copy"><span className="stat-label">{s.label}</span><b className="stat-value">{s.value}</b><span className="stat-foot"><span>Demo fleet</span></span></div></div>
        ))}
      </div>
      <div className="grid-main-side">
        <div>
          <div className="card"><div className="card-head"><div><h3>Assigned swap requests</h3><p>Doorstep battery replacement tasks</p></div><span className="chip">{swaps.length} total</span></div><div className="card-body"><div className="task-list">
            {swaps.map((t) => (
              <div className="task-card" key={t.id}><div className="task-top"><span className="task-type-icon swap"><BatteryCharging size={14} /></span><div><strong>{t.bikeName}</strong><small>{t.customer} · {t.id}</small></div><StatusBadge status={t.status} /></div><div className="task-meta"><span><MapPin size={11} /> {t.address}</span><span><Clock3 size={11} /> {t.time}</span><span><Wallet size={11} /> {currency(t.amount)}</span></div><div className="task-foot"><span className="muted tiny">OTP: <b>{t.otp}</b></span><div className="row"><button className="btn btn-ghost" onClick={() => toast("info", "Fresh pack reserved", "A 60V demo pack is reserved at the nearest hub.")}>Reserve pack</button><TaskActionButtons task={t} onOtp={setOtpTask} /></div></div></div>
            ))}
            {!swaps.length && <div className="info-strip green"><CheckCircle2 size={15} /><span>No swap requests assigned right now.</span></div>}
          </div></div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Fleet battery monitor</h3><p>Charge levels across demo bikes</p></div><BatteryCharging size={16} className="muted" /></div><div className="card-body">
            {db.bikes.slice(0, 6).map((b) => <div className="rental-item" key={b.id}><span style={{ width: 34, height: 27, borderRadius: 5, overflow: "hidden" }}><BikeIcon size={13} /></span><div><strong>{b.name}</strong><small>{b.regNo} · {b.area}</small></div><div style={{ width: 100 }}><ProgressBar value={b.battery} tone={b.battery < 40 ? "red" : b.battery < 70 ? "yellow" : "green"} /></div><b style={{ fontSize: 10 }}>{b.battery}%</b></div>)}
          </div></div>
        </div>
        <div className="stack">
          <div className="card"><div className="card-head"><div><h3>Battery health</h3><p>Distribution across the fleet</p></div></div><div className="card-body"><BatteryChart height={200} /></div></div>
          <div className="card"><div className="card-head"><div><h3>Hub stock</h3><p>Swap-ready packs</p></div><Link to="/delivery/parts" className="link-btn">Parts</Link></div><div className="card-body">{db.hubs.map((h) => <div className="metric-row" key={h.id}><span><MapPin size={12} /> {h.area}</span><b className="green-text">{h.swapAvailable} / {h.batteryStock}</b></div>)}</div></div>
          <div className="card"><div className="card-body"><BatteryRing value={78} size={88} label="Avg fleet" /><p className="muted tiny" style={{ marginTop: 8 }}>Average demo fleet battery is 78%. Alert operations if a vehicle falls below 30% before a long task.</p></div></div>
          <div className="info-strip green"><ShieldCheck size={15} /><span>Swap completion requires the customer OTP in this demo. Pack health checks are simulated.</span></div>
        </div>
      </div>
      <OtpModal open={Boolean(otpTask)} onClose={() => setOtpTask(null)} code={otpTask?.otp || "0000"} title="Complete battery swap" subtitle="Verify the customer handover code to close this swap task." onVerify={() => otpTask && updateTask(otpTask.id, "Completed")} />
    </>
  );
}

export function DeliveryRepairs() {
  const { db, addRepair, updateRepair } = useApp();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ bikeId: db.bikes[0].id, issue: "", severity: "Low", cost: 500 });
  return (
    <>
      <PageHeader eyebrow="Fleet care" title="Repair reports" subtitle="Log vehicle faults, track workshop progress and update repair states." actions={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Log repair</button>} />
      <div className="kanban">
        {(["Reported", "In repair", "Quality check", "Resolved"] as const).map((state) => {
          const items = db.repairs.filter((r) => r.status === state);
          return (
            <div className="kanban-col" key={state}>
              <div className="kanban-col-head">{state} <span>{items.length}</span></div>
              {items.map((r) => (
                <div className="kanban-card" key={r.id} onClick={() => updateRepair(r.id, state === "Reported" ? "In repair" : state === "In repair" ? "Quality check" : state === "Quality check" ? "Resolved" : "Resolved")}>
                  <div className="between" style={{ marginBottom: 3 }}><strong>{r.bikeName}</strong><StatusBadge status={r.severity} /></div>
                  <p>{r.issue}</p>
                  <div className="row"><span>{r.id}</span><span>{currency(r.cost)}</span><b style={{ color: "var(--yellow-dark)" }}>{state === "Resolved" ? "Completed" : "Advance →"}</b></div>
                </div>
              ))}
              {!items.length && <p className="muted tiny" style={{ textAlign: "center", padding: "14px 0" }}>No repairs</p>}
            </div>
          );
        })}
      </div>
      <div className="grid-2" style={{ marginTop: 14 }}>
        <div className="card"><div className="card-head"><div><h3>Repair pipeline</h3><p>Click a card to advance its demo state</p></div><Wrench size={16} className="muted" /></div><div className="card-body"><div className="detail-list"><div><span>Open repairs</span><b>{db.repairs.filter((r) => r.status !== "Resolved").length}</b></div><div><span>High severity</span><b className="red-text">{db.repairs.filter((r) => r.severity === "High" && r.status !== "Resolved").length}</b></div><div><span>Estimated cost</span><b>{currency(db.repairs.filter((r) => r.status !== "Resolved").reduce((n, r) => n + r.cost, 0))}</b></div><div><span>Average turnaround</span><b>2.4 days</b></div></div></div></div>
        <div className="info-strip"><Wrench size={15} /><span>Repair state changes update the shared demo database and are visible to the admin maintenance team.</span></div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Log a repair" subtitle="Report a vehicle fault for workshop review" size="md" icon={Wrench}
        footer={<><button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={form.issue.length < 6} onClick={() => { addRepair(form); setOpen(false); setForm({ ...form, issue: "" }); }}>Submit repair</button></>}>
        <label className="field"><span className="field-label">Vehicle</span><select value={form.bikeId} onChange={(e) => setForm({ ...form, bikeId: e.target.value })}>{db.bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo}</option>)}</select></label>
        <label className="field"><span className="field-label">Issue description</span><textarea rows={3} value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} placeholder="Describe the fault and when it occurs." /></label>
        <div className="form-row"><label className="field"><span className="field-label">Severity</span><select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}><option>Low</option><option>Medium</option><option>High</option></select></label><label className="field"><span className="field-label">Estimated cost (₹)</span><input type="number" min={0} value={form.cost} onChange={(e) => setForm({ ...form, cost: Math.max(0, Number(e.target.value)) })} /></label></div>
      </Modal>
    </>
  );
}

export function DeliveryParts() {
  const { db, updatePartStock, toast } = useApp();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const parts = db.parts.filter((p) => {
    if (search && !`${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (tab === "low") return p.stock < p.reorder;
    return true;
  });
  return (
    <>
      <PageHeader eyebrow="Inventory" title="Spare parts" subtitle="Request parts for repairs and inspections. Stock cannot go below zero in this demo." actions={<span className="chip"><AlertTriangle size={12} /> {db.parts.filter((p) => p.stock < p.reorder).length} low-stock items</span>} />
      <div className="toolbar"><div className="toolbar-left"><Tabs active={tab} onChange={setTab} tabs={[{ id: "all", label: "All parts", count: db.parts.length }, { id: "low", label: "Low stock", count: db.parts.filter((p) => p.stock < p.reorder).length }]} /><SearchInput value={search} onChange={setSearch} placeholder="Search parts or SKU…" /></div><button className="btn btn-ghost btn-sm" onClick={() => toast("success", "Stock list exported", "Demo inventory export prepared.")}><Download size={13} /> Export</button></div>
      <DataTable rows={parts} columns={[
        { key: "part", label: "Part", render: (p) => <div className="table-cell-main"><span className="task-type-icon" style={{ width: 27, height: 27 }}><Package size={13} /></span><div><strong>{p.name}</strong><small>{p.sku} · {p.category}</small></div></div> },
        { key: "stock", label: "Stock", render: (p) => <div className="stock-cell"><span className={`stock-indicator ${p.stock === 0 ? "low" : p.stock < p.reorder ? "mid" : ""}`} /><b>{p.stock}</b><span className="muted tiny">/ reorder {p.reorder}</span></div> },
        { key: "price", label: "Unit cost", render: (p) => currency(p.price) },
        { key: "supplier", label: "Supplier", render: (p) => p.supplier },
        { key: "status", label: "Status", render: (p) => <StatusBadge status={p.stock === 0 ? "Maintenance" : p.stock < p.reorder ? "Pending" : "Available"} /> },
        { key: "action", label: "Request", render: (p) => <div className="table-actions"><button className="btn btn-ghost" disabled={p.stock === 0} onClick={() => { updatePartStock(p.id, -1); toast("success", "Part requested", `${p.name} (${p.sku}) reserved from demo stock.`); }}>Request part</button><button className="icon-btn" title="Request restock" aria-label="Request restock" onClick={() => { updatePartStock(p.id, 5); toast("success", "Restock requested", "Five demo units added to local stock."); }}><RefreshCcw size={12} /></button></div> },
      ]} />
      <div className="grid-3" style={{ marginTop: 14 }}>
        <div className="card card-pad"><div className="inventory-summary"><span><Package size={13} /> Total SKUs <b>{db.parts.length}</b></span><span><AlertTriangle size={13} /> Low stock <b>{db.parts.filter((p) => p.stock < p.reorder).length}</b></span></div><div className="detail-list" style={{ marginTop: 8 }}><div><span>Battery packs</span><b>{db.parts.filter((p) => p.category === "Battery").reduce((n, p) => n + p.stock, 0)}</b></div><div><span>Brake components</span><b>{db.parts.filter((p) => p.category === "Brakes").reduce((n, p) => n + p.stock, 0)}</b></div><div><span>Tyres</span><b>{db.parts.filter((p) => p.category === "Tyres").reduce((n, p) => n + p.stock, 0)}</b></div></div></div>
        <div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 7 }}>Request protocol</h3><p className="muted small" style={{ lineHeight: 1.6 }}>Parts are reserved against a repair or inspection. Requests reduce demo stock instantly; admin restocks appear in the inventory page.</p><div className="demo-notice compact" style={{ marginTop: 9 }}><ShieldCheck size={13} /><span>No real procurement or delivery is triggered.</span></div></div>
        <div className="info-strip"><Package size={15} /><span>Low-stock alerts are reviewed by the admin fleet team each morning in the demo workflow.</span></div>
      </div>
    </>
  );
}

export function DeliveryComplaints() {
  const { db, resolveComplaint, toast } = useApp();
  const [tab, setTab] = useState("open");
  const complaints = db.complaints.filter((c) => tab === "all" ? true : tab === "open" ? c.status !== "Resolved" : c.status === "Resolved");
  return (
    <>
      <PageHeader eyebrow="Customer care" title="Complaints" subtitle="Review field complaints linked to your handovers and mark resolved after follow-up." actions={<span className="chip"><AlertTriangle size={12} /> {db.complaints.filter((c) => c.status !== "Resolved").length} open</span>} />
      <div className="toolbar"><Tabs active={tab} onChange={setTab} tabs={[{ id: "open", label: "Open", count: db.complaints.filter((c) => c.status !== "Resolved").length }, { id: "resolved", label: "Resolved", count: db.complaints.filter((c) => c.status === "Resolved").length }, { id: "all", label: "All", count: db.complaints.length }]} /></div>
      <div className="grid-2">{complaints.map((c: Complaint) => (
        <div className="card" key={c.id}><div className="card-body">
          <div className="between" style={{ marginBottom: 5 }}><div className="row"><span className="mini-tag">{c.category}</span><StatusBadge status={c.priority} /></div><StatusBadge status={c.status} /></div>
          <strong style={{ fontSize: 12 }}>{c.subject}</strong>
          <p className="muted tiny" style={{ margin: "4px 0 8px", lineHeight: 1.55 }}>{c.description}</p>
          <div className="detail-list"><div><span>Customer</span><b>{c.customer}</b></div><div><span>Vehicle</span><b>{c.bikeName || "General"}</b></div><div><span>Raised</span><b>{formatDate(c.date)}</b></div></div>
          <div className="row" style={{ marginTop: 9 }}><button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Contact simulated", "Customer calling is disabled in this prototype.")}><Phone size={12} /> Contact</button>{c.status !== "Resolved" && <button className="btn btn-green btn-sm" onClick={() => resolveComplaint(c.id)}><Check size={12} /> Mark resolved</button>}</div>
        </div></div>
      ))}</div>
      {!complaints.length && <div className="card"><EmptyState title="No complaints in this view" message="Customer issues linked to your tasks will appear here." icon={CheckCircle2} /></div>}
      <div className="insight-strip" style={{ marginTop: 14 }}><ShieldCheck size={15} /><span>Resolving a complaint updates the shared demo support record. In production this would trigger customer notifications.</span></div>
    </>
  );
}

export function DeliveryReports() {
  const { db } = useApp();
  const rider = useRider();
  const [reports, setReports] = useState(db.reports.filter((r) => r.rider === rider.name));
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ deliveries: 7, pickups: 2, distance: 86, rating: 4.8 });
  const myReports = db.reports.filter((r) => r.rider === rider.name);
  const totals = myReports.reduce((acc, r) => ({ deliveries: acc.deliveries + r.deliveries, pickups: acc.pickups + r.pickups, distance: acc.distance + r.distance, earnings: acc.earnings + r.earnings }), { deliveries: 0, pickups: 0, distance: 0, earnings: 0 });
  return (
    <>
      <PageHeader eyebrow="My work" title="Daily reports" subtitle="Shift summaries, distance ridden and simulated earnings. Submit a report at the end of each day." actions={<><button className="btn btn-ghost btn-sm" onClick={() => window.print()}><Download size={13} /> Export</button><button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={14} /> Submit daily report</button></>} />
      <div className="stat-grid">
        {[{ label: "Deliveries", value: totals.deliveries, icon: Truck }, { label: "Pickups", value: totals.pickups, icon: Package, accent: "blue" }, { label: "Distance", value: `${totals.distance} km`, icon: Route }, { label: "Earnings", value: currency(totals.earnings), icon: Wallet, accent: "green" }].map((s) => (
          <div className={`stat-card ${s.accent ? `accent-${s.accent}` : ""}`} key={s.label}><span className="stat-icon"><s.icon size={16} /></span><div className="stat-copy"><span className="stat-label">{s.label}</span><b className="stat-value">{s.value}</b><span className="stat-foot"><span>Last 7 demo shifts</span></span></div></div>
        ))}
      </div>
      <div className="grid-2"><ChartCard title="Daily earnings" subtitle="Simulated rider payouts"><EarningChart /></ChartCard><ChartCard title="Delivery performance" subtitle="On-time handovers and rating"><PerformanceChart /></ChartCard></div>
      <div style={{ marginTop: 14 }}>
        <DataTable rows={reports} empty={<EmptyState title="No reports yet" message="Submit your first daily shift report to see it here." icon={FileText} action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Submit report</button>} />}
          columns={[
            { key: "date", label: "Date", render: (r) => formatDate(r.date) },
            { key: "deliveries", label: "Deliveries", render: (r) => r.deliveries },
            { key: "pickups", label: "Pickups", render: (r) => r.pickups },
            { key: "distance", label: "Distance", render: (r) => `${r.distance} km` },
            { key: "rating", label: "Rating", render: (r) => <span className="row" style={{ gap: 3 }}><Star size={11} fill="currentColor" style={{ color: "var(--yellow-dark)" }} /> {r.rating}</span> },
            { key: "earnings", label: "Earnings", render: (r) => <b>{currency(r.earnings)}</b> },
            { key: "status", label: "Status", render: () => <StatusBadge status="Verified" /> },
          ]} />
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Submit daily work report" subtitle="Share your shift summary with the demo operations desk" size="md" icon={FileText}
        footer={<><button className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={() => { setReports([{ id: `WR-${Date.now().toString().slice(-4)}`, rider: rider.name, date: new Date().toISOString().slice(0, 10), deliveries: form.deliveries, pickups: form.pickups, distance: form.distance, earnings: form.deliveries * 118 + form.pickups * 95, rating: form.rating }, ...reports]); setOpen(false); }}>Submit report</button></>}>
        <div className="form-row"><label className="field"><span className="field-label">Deliveries completed</span><input type="number" min={0} value={form.deliveries} onChange={(e) => setForm({ ...form, deliveries: Math.max(0, Number(e.target.value)) })} /></label><label className="field"><span className="field-label">Pickups completed</span><input type="number" min={0} value={form.pickups} onChange={(e) => setForm({ ...form, pickups: Math.max(0, Number(e.target.value)) })} /></label></div>
        <div className="form-row"><label className="field"><span className="field-label">Distance ridden (km)</span><input type="number" min={0} value={form.distance} onChange={(e) => setForm({ ...form, distance: Math.max(0, Number(e.target.value)) })} /></label><label className="field"><span className="field-label">Self rating</span><select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}><option value={4.5}>4.5</option><option value={4.8}>4.8</option><option value={5}>5.0</option></select></label></div>
        <div className="info-strip"><Wallet size={15} /><span>Simulated earnings for this report: <b>{currency(form.deliveries * 118 + form.pickups * 95)}</b>. No real payout occurs.</span></div>
      </Modal>
    </>
  );
}

export function DeliveryAttendance() {
  const { toast } = useApp();
  const rider = useRider();
  const { db } = useApp();
  const [checkedIn, setCheckedIn] = useState(Boolean(db.attendance.find((a) => a.rider === rider.name && a.date === new Date().toISOString().slice(0, 10))));
  const [checkOut, setCheckOut] = useState(false);
  const [logs, setLogs] = useState(db.attendance.filter((a) => a.rider === rider.name));
  const today = new Date().toISOString().slice(0, 10);
  const markIn = () => {
    setCheckedIn(true);
    const time = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    setLogs([{ id: `ATT-${Date.now().toString().slice(-4)}`, rider: rider.name, date: today, checkIn: time, checkOut: "—", status: "Present", hours: 0 }, ...logs]);
    toast("success", "Checked in", `Shift started at ${time} (demo time).`);
  };
  const markOut = () => {
    setCheckOut(true);
    setLogs(logs.map((l) => l.date === today ? { ...l, checkOut: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), hours: 9.2 } : l));
    toast("success", "Checked out", "Today's demo attendance has been recorded.");
  };
  return (
    <>
      <PageHeader eyebrow="My work" title="Attendance" subtitle="Clock in and out for each shift. Attendance records are demonstrations and stored locally." actions={<span className="chip"><CalendarCheck size={12} /> {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>} />
      <div className="grid-3" style={{ marginBottom: 14 }}>
        <div className="card card-pad"><div className="between" style={{ marginBottom: 8 }}><strong style={{ fontSize: 12 }}>Today's shift</strong><StatusBadge status={checkedIn ? (checkOut ? "Completed" : "Present") : "Pending"} /></div><p className="muted tiny">Zone: {rider.zone}</p><div className="detail-list"><div><span>Check in</span><b>{checkedIn ? "08:42 AM" : "Not started"}</b></div><div><span>Check out</span><b>{checkOut ? "06:10 PM" : "—"}</b></div><div><span>Hours</span><b>{checkOut ? "9.2 hrs" : checkedIn ? "In progress" : "0 hrs"}</b></div></div><button className="btn btn-primary btn-block btn-sm" style={{ marginTop: 10 }} onClick={markIn} disabled={checkedIn}>{checkedIn ? "Already checked in" : "Check in"}</button></div>
        <div className="card card-pad"><div className="between" style={{ marginBottom: 8 }}><strong style={{ fontSize: 12 }}>Shift streak</strong><span className="mini-tag">Demo</span></div><div className="stat-value" style={{ fontSize: 29, marginBottom: 2 }}>12 days</div><p className="muted tiny">Your longest streak this quarter.</p><div className="data-bar" style={{ marginTop: 9 }}><i style={{ width: "82%" }} /></div><div className="row" style={{ marginTop: 10 }}><button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={markOut} disabled={!checkedIn || checkOut}>{checkOut ? "Shift closed" : "Check out"}</button></div></div>
        <div className="card card-pad"><div className="between" style={{ marginBottom: 8 }}><strong style={{ fontSize: 12 }}>This month</strong><span className="mini-tag">{logs.length} records</span></div><div className="report-totals"><div><small>Present</small><b>{logs.filter((l) => l.status !== "Leave").length}</b></div><div><small>Late</small><b>{logs.filter((l) => l.status === "Late").length}</b></div><div><small>Leave</small><b>{logs.filter((l) => l.status === "Leave").length}</b></div></div><p className="muted tiny" style={{ marginTop: 9 }}>Attendance is used for demo payouts and performance reviews.</p></div>
      </div>
      <DataTable rows={logs} columns={[
        { key: "date", label: "Date", render: (l) => formatDate(l.date) },
        { key: "rider", label: "Rider", render: (l) => l.rider },
        { key: "in", label: "Check in", render: (l) => l.checkIn },
        { key: "out", label: "Check out", render: (l) => l.checkOut },
        { key: "hours", label: "Hours", render: (l) => `${l.hours || 0} hrs` },
        { key: "status", label: "Status", render: (l) => <StatusBadge status={l.status} /> },
      ]} />
      <div className="info-strip" style={{ marginTop: 12 }}><Clock3 size={15} /><span>Shift times, hours and payroll calculations are simulated. No attendance data leaves your browser.</span></div>
    </>
  );
}

export function DeliveryProfile() {
  const { toast, theme, toggleTheme, logout } = useApp();
  const rider = useRider();
  const [form, setForm] = useState({ name: rider.name, phone: rider.phone, zone: rider.zone, vehicle: rider.vehicle });
  const [notifications, setNotifications] = useState({ tasks: true, payouts: true, safety: false });
  return (
    <>
      <PageHeader eyebrow="My work" title="Rider profile" subtitle="Your field identity, vehicle, contact and preferences. Updates are demonstration only." actions={<span className="chip"><Star size={12} fill="currentColor" style={{ color: "var(--yellow-dark)" }} /> {rider.rating} rating</span>} />
      <div className="grid-side-main">
        <div>
          <div className="card"><div className="card-head"><div><h3>Rider details</h3><p>ID {rider.id} · joined {formatDate(rider.joined)}</p></div><User size={16} className="muted" /></div><div className="card-body">
            <div className="profile-block"><span className="avatar lg">{rider.name.split(" ").map((n) => n[0]).join("")}</span><div><h3>{rider.name}</h3><p>{rider.zone} · delivery partner</p><div className="row"><StatusBadge status={rider.status} /><span className="mini-tag">{rider.tasksDone} tasks</span><span className="mini-tag">{rider.deliveriesToday} today</span></div></div></div>
            <form onSubmit={(e) => { e.preventDefault(); toast("success", "Profile updated", "Your demo rider profile has been updated locally."); }}>
              <div className="form-row"><label className="field"><span className="field-label">Full name</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label className="field"><span className="field-label">Phone</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^\d\s]/g, "").slice(0, 12) })} /></label></div>
              <div className="form-row"><label className="field"><span className="field-label">Zone</span><select value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })}>{["West Hyderabad", "Central Hyderabad", "Hitech City", "Secunderabad"].map((z) => <option key={z}>{z}</option>)}</select></label><label className="field"><span className="field-label">Assigned vehicle</span><input value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })} /></label></div>
              <button className="btn btn-primary" type="submit"><Check size={14} /> Save rider profile</button>
            </form>
          </div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Shift performance</h3><p>Demo operational summary</p></div><Gauge size={16} className="muted" /></div><div className="card-body"><div className="grid-3">
            {[{ label: "On-time rate", value: "96%" }, { label: "Customer rating", value: `${rider.rating}/5` }, { label: "Tasks completed", value: rider.tasksDone }].map((s) => <div key={s.label}><div className="split-label"><span>{s.label}</span><b>{s.value}</b></div><div className="data-bar green"><i style={{ width: "92%" }} /></div></div>)}
          </div><div className="detail-list" style={{ marginTop: 12 }}><div><span>Today's earnings</span><b>{currency(rider.earningsToday)}</b></div><div><span>Deliveries today</span><b>{rider.deliveriesToday}</b></div><div><span>Assigned zone</span><b>{form.zone}</b></div><div><span>Vehicle</span><b style={{ fontSize: 10 }}>{form.vehicle}</b></div></div></div></div>
        </div>
        <aside className="stack">
          <div className="card"><div className="card-head"><div><h3>Preferences</h3><p>Field-app settings</p></div><ShieldCheck size={15} className="muted" /></div><div className="card-body">
            <div className="pref-row"><div><strong>Dark theme</strong><small>Workspace appearance</small></div><button className="btn btn-ghost btn-sm" onClick={toggleTheme}>{theme === "dark" ? "Light" : "Dark"}</button></div>
            {[{ key: "tasks" as const, label: "New task alerts", desc: "Assignments and urgent deliveries" }, { key: "payouts" as const, label: "Payout updates", desc: "Daily earnings summaries" }, { key: "safety" as const, label: "Safety bulletins", desc: "Weather and route advisories" }].map((p) => <div className="pref-row" key={p.key}><div><strong>{p.label}</strong><small>{p.desc}</small></div><label className="toggle-row"><input type="checkbox" checked={notifications[p.key]} onChange={(e) => setNotifications({ ...notifications, [p.key]: e.target.checked })} /><span className="toggle-track"><span /></span></label></div>)}
          </div></div>
          <div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 8 }}>Compliance</h3><div className="detail-list"><div><span>Driving licence</span><StatusBadge status="Verified" /></div><div><span>Background check</span><StatusBadge status="Verified" /></div><div><span>Training module</span><StatusBadge status="Passed" /></div><div><span>Insurance</span><StatusBadge status="Active" /></div></div><div className="info-strip" style={{ marginTop: 10 }}><ShieldCheck size={14} /><span>Field documents are demonstration records.</span></div></div>
          <div className="card card-pad"><h3 style={{ fontSize: 13, marginBottom: 7 }}>Dispatch support</h3><p className="muted tiny" style={{ lineHeight: 1.6 }}>Call the demo dispatch desk for handover issues, route changes or safety concerns.</p><button className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 9 }} onClick={() => toast("info", "Dispatch call simulated", "No phone call was placed in this prototype.")}><Phone size={13} /> Contact dispatch</button><button className="btn btn-danger btn-block btn-sm" style={{ marginTop: 6 }} onClick={logout}><ArrowRight size={13} /> Sign out</button></div>
          <div className="demo-notice compact"><ShieldCheck size={13} /><span>Rider profile preferences are local to this prototype. No real workforce records exist.</span></div>
        </aside>
      </div>
    </>
  );
}
