import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarCheck, CheckCircle2, ClipboardCheck, Clock3, Headphones,
  MapPin, Navigation, Package, Phone, ShieldCheck, Star, Truck, Wallet, Wrench, Zap,
} from "lucide-react";
import { currency, useApp } from "../../context/AppContext";
import MapView from "../../components/MapView";
import { OtpModal, PageHeader, StatusBadge, BatteryRing, Toggle } from "../../components/ui";
import { ChartCard, EarningChart, PerformanceChart } from "../../components/charts";
import type { Task } from "../../data/seed";

export function useRider() {
  const { db, session } = useApp();
  return db.riders.find((r) => r.id === session?.userId) || db.riders[0];
}

export function TaskActionButtons({ task, onOtp }: { task: Task; onOtp: (t: Task) => void }) {
  const { updateTask } = useApp();
  if (task.status === "Completed") return <span className="status status-success"><i />Completed</span>;
  if (task.status === "Pending") return <button className="btn btn-primary btn-sm" onClick={() => updateTask(task.id, "Accepted")}><CheckCircle2 size={12} /> Accept task</button>;
  if (task.status === "Accepted") return <button className="btn btn-secondary btn-sm" onClick={() => updateTask(task.id, "In progress")}><Navigation size={12} /> Start route</button>;
  return <button className="btn btn-green btn-sm" onClick={() => onOtp(task)}><ShieldCheck size={12} /> Complete with OTP</button>;
}

export default function DeliveryOverview() {
  const { db, session, updateTask, toast } = useApp();
  const navigate = useNavigate();
  const rider = useRider();
  const allTasks = db.tasks.filter((t) => t.riderId === rider.id);
  const open = allTasks.filter((t) => t.status !== "Completed");
  const todayDone = allTasks.filter((t) => t.status === "Completed").length;
  const [online, setOnline] = useState(rider.status !== "Offline");
  const [otpTask, setOtpTask] = useState<Task | null>(null);
  const attendanceToday = db.attendance.find((a) => a.rider === rider.name && a.date === new Date().toISOString().slice(0, 10));
  const current = open.find((t) => t.status === "In progress") || open[0];
  const lowBattery = db.bikes.filter((b) => b.battery < 70).slice(0, 3);

  const routeMarkers = [
    { id: "hub", lat: 17.4435, lng: 78.3772, title: "Hitech City Transit Hub", subtitle: "Dispatch & swap point", type: "hub" as const },
    { id: "rider", lat: 17.441, lng: 78.383, title: "Your simulated position", subtitle: "Hitech City main road", type: "rider" as const },
    { id: "customer", lat: 17.4362, lng: 78.3738, title: "Customer handover point", subtitle: "Sneha Reddy · Gachibowli", type: "customer" as const },
  ];

  return (
    <>
      <PageHeader eyebrow="Field operations" title={`Good shift, ${rider.name.split(" ")[0]}`} subtitle={`${rider.zone} · ${online ? "You're available for assignments" : "You're currently offline"}`} actions={<><button className="btn btn-ghost btn-sm" onClick={() => navigate("/delivery/tasks")}><ClipboardCheck size={14} /> All tasks</button><button className="btn btn-primary btn-sm" onClick={() => navigate("/delivery/inspections")}><Wrench size={14} /> New inspection</button></>} />
      <div className="duty-banner">
        <div><strong><span className={`status-beacon ${online ? "" : "off"}`} style={{ display: "inline-block" }} /> {online ? "On duty · accepting tasks" : "Off duty · no new tasks"}</strong><p>{online ? "You're visible to the demo dispatch desk in West Hyderabad." : "Go on duty to receive delivery, pickup and swap requests."}</p></div>
        <div className="row"><span className="muted tiny">{session?.phone} · {rider.vehicle}</span><div className="duty-toggle"><span style={{ color: online ? "#4ade80" : "#fca5a5" }}>{online ? "Online" : "Offline"}</span><Toggle checked={online} onChange={(v) => { setOnline(v); toast("info", v ? "You're on duty" : "You're off duty", v ? "New demo assignments can be routed to you." : "Dispatch will pause new assignments for this demo session."); }} /></div></div>
      </div>
      <div className="stat-grid">
        <div className="stat-card"><span className="stat-icon"><ClipboardCheck size={16} /></span><div className="stat-copy"><span className="stat-label">Open assignments</span><b className="stat-value">{open.length}</b><span className="stat-foot"><span>{open.filter((t) => t.status === "Pending").length} awaiting acceptance</span></span></div></div>
        <div className="stat-card accent-green"><span className="stat-icon"><CheckCircle2 size={16} /></span><div className="stat-copy"><span className="stat-label">Completed</span><b className="stat-value">{rider.tasksDone}</b><span className="stat-foot"><em>+{todayDone}</em><span>today</span></span></div></div>
        <div className="stat-card accent-yellow"><span className="stat-icon"><Wallet size={16} /></span><div className="stat-copy"><span className="stat-label">Today's earnings</span><b className="stat-value">{currency(rider.earningsToday)}</b><span className="stat-foot"><span>Simulated payout</span></span></div></div>
        <div className="stat-card accent-blue"><span className="stat-icon"><Star size={16} /></span><div className="stat-copy"><span className="stat-label">Rider rating</span><b className="stat-value">{rider.rating}</b><span className="stat-foot"><span>{rider.deliveriesToday} deliveries today</span></span></div></div>
      </div>
      <div className="grid-main-side">
        <div>
          <div className="card"><div className="card-head"><div><h3>Today's assignments</h3><p>{open.length} open · OTP handover required</p></div><Link to="/delivery/tasks" className="link-btn">Open task board <ArrowRight size={11} /></Link></div><div className="card-body">
            <div className="task-list">{open.slice(0, 4).map((t) => (
              <div className="task-card" key={t.id}>
                <div className="task-top">
                  <span className={`task-type-icon ${t.type === "Swap" ? "swap" : t.type === "Return" ? "return" : ""}`}>{t.type === "Swap" ? <BatteryCharging size={14} /> : t.type === "Delivery" ? <Truck size={14} /> : <Package size={14} />}</span>
                  <div><strong>{t.type} · {t.bikeName}</strong><small>{t.customer} · {t.id}</small></div>
                  <StatusBadge status={t.status} />
                </div>
                <div className="task-meta"><span><MapPin size={11} /> {t.address}</span><span><Clock3 size={11} /> {t.time}</span><span><Wallet size={11} /> {currency(t.amount)}</span></div>
                <div className="task-foot"><span className="muted tiny">OTP required at handover</span><div className="row"><TaskActionButtons task={t} onOtp={setOtpTask} /><button className="btn btn-ghost" onClick={() => toast("info", "Customer contact", `${t.customer} · ${t.phone}. Calling is simulated.`)}><Phone size={11} /> Call</button></div></div>
              </div>
            ))}</div>
            {!open.length && <div className="info-strip green"><CheckCircle2 size={15} /><span>All tasks complete. Go online to receive the next demo assignment.</span></div>}
            <div className="row" style={{ marginTop: 11 }}><Link to="/delivery/tasks" className="btn btn-primary btn-sm">View all tasks <ArrowRight size={13} /></Link><button className="btn btn-ghost btn-sm" onClick={() => toast("info", "Task refresh simulated", "Dispatch queue refreshed from local demo state.")}>Refresh queue</button></div>
          </div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Active route</h3><p>{current ? `${current.type} for ${current.customer}` : "No active route"}</p></div><span className="chip"><Navigation size={11} /> Demo GPS</span></div><div className="card-body" style={{ padding: 10 }}><MapView markers={routeMarkers} route={[[17.4435, 78.3772], [17.441, 78.383], [17.4362, 78.3738]]} height={255} /><div className="between" style={{ padding: "8px 3px 0" }}><span className="muted tiny"><MapPin size={11} /> 4.2 km · 18 min estimated</span><div className="row"><button className="btn btn-ghost btn-sm" onClick={() => navigate("/delivery/pickups")}>Handover details</button><a href="https://www.openstreetmap.org/directions?to=17.4362%2C78.3738" target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">Directions <Navigation size={11} /></a></div></div></div></div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <ChartCard title="Earnings this week" subtitle="Simulated rider payouts"><EarningChart /></ChartCard>
            <ChartCard title="On-time performance" subtitle="Your last seven shifts"><PerformanceChart /></ChartCard>
          </div>
        </div>
        <div className="stack">
          <div className="rider-profile-card">
            <div className="rider-top"><span className="avatar lg">{rider.name.split(" ").map((n) => n[0]).join("")}</span><div><h3>{rider.name}</h3><p>ID {rider.id} · joined {rider.joined}</p></div><span className="rider-rating"><Star size={11} /> {rider.rating}</span></div>
            <div className="detail-list"><div><span>Vehicle</span><b style={{ fontSize: 10 }}>{rider.vehicle}</b></div><div><span>Zone</span><b>{rider.zone}</b></div><div><span>Tasks completed</span><b>{rider.tasksDone}</b></div><div><span>Today's deliveries</span><b>{rider.deliveriesToday}</b></div><div><span>Attendance</span><StatusBadge status={attendanceToday ? attendanceToday.status : "Pending"} /></div></div>
            <div className="row" style={{ marginTop: 10 }}><Link to="/delivery/profile" className="btn btn-ghost btn-sm">My profile</Link><Link to="/delivery/attendance" className="btn btn-ghost btn-sm"><CalendarCheck size={12} /> Attendance</Link></div>
          </div>
          <div className="card"><div className="card-head"><div><h3>Quick actions</h3><p>Field workflow shortcuts</p></div><Zap size={15} style={{ color: "var(--yellow-dark)" }} /></div><div className="card-body"><div className="quick-actions" style={{ gridTemplateColumns: "1fr 1fr" }}>
            {[{ icon: ClipboardCheck, title: "Assigned tasks", to: "/delivery/tasks" }, { icon: Wrench, title: "Bike inspection", to: "/delivery/inspections" }, { icon: BatteryCharging, title: "Battery swap", to: "/delivery/battery" }, { icon: Wallet, title: "Rent collection", to: "/delivery/collections" }, { icon: Package, title: "Spare parts", to: "/delivery/parts" }, { icon: Headphones, title: "Complaints", to: "/delivery/complaints" }].map((a) => (
              <button className="quick-action" key={a.title} onClick={() => navigate(a.to)}><span><a.icon size={15} /></span><div><b>{a.title}</b><small>Open workspace</small></div></button>
            ))}
          </div></div></div>
          <div className="card"><div className="card-head"><div><h3>Battery watch</h3><p>Vehicles below 70%</p></div><BatteryCharging size={16} className="muted" /></div><div className="card-body">
            {lowBattery.map((b) => <div className="rental-item" key={b.id}><span style={{ width: 38, height: 30, borderRadius: 6, overflow: "hidden" }}><BikeIcon size={14} /></span><div><strong>{b.name}</strong><small>{b.regNo} · {b.area}</small></div><BatteryRing value={b.battery} size={38} label="" /></div>)}
            <Link to="/delivery/battery" className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 9 }}>Open battery monitor</Link>
          </div></div>
          <div className="card"><div className="card-head"><div><h3>Shift checklist</h3><p>Complete before handover</p></div><ShieldCheck size={15} style={{ color: "var(--green)" }} /></div><div className="card-body"><div className="checklist">
            {["Helmet & charger in bag", "Inspection sheet completed", "OTP verified with customer", "Bike photos uploaded (demo)", "Battery level recorded"].map((x) => <div className="checklist-row" key={x}><span><CheckCircle2 size={12} /> {x}</span><StatusBadge status="Passed" /></div>)}
          </div></div></div>
          <div className="info-strip"><Phone size={15} /><span>Emergency dispatch line: +91 40 4850 1199. Calls are simulated in this demo.</span></div>
          <div className="demo-notice compact"><ShieldCheck size={13} /><span>Tasks, earnings, GPS and OTP handovers are demonstration data stored locally.</span></div>
        </div>
      </div>
      <OtpModal open={Boolean(otpTask)} onClose={() => setOtpTask(null)} code={otpTask?.otp || "4821"} title="Confirm task handover" subtitle={`${otpTask?.type || "Task"} for ${otpTask?.customer || "customer"} · ${otpTask?.bikeName || ""}`} onVerify={() => otpTask && updateTask(otpTask.id, "Completed")} />
    </>
  );
}
