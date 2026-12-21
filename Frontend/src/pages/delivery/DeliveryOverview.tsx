import { useEffect, useRef, useState } from "react";
import { BikeImage } from "../../components/AdminBikeImage";
import { ApiError } from "../../services/adminApi";
import { nextDeliveryStatuses, validHandoverCode, statusNotesError, deliveryStatusNotesLimit, acceptanceNotesError, acceptanceNotesLimit, rejectionNotesError, rejectionNotesLimit, type DeliveryDecision, canDecideDeliveryTask, validDeliveryBookingId, validDeliveryTaskId, type DeliveryTaskDetails, type DeliveryBookingDetails, type DeliveryRequest } from "../../services/deliveryApi";
import { rentalTotal } from "../../services/customerApi";
import { bookingMoney } from "../../utils/bookingMetrics";
import { Link, useNavigate } from "react-router-dom";
import {
  Eye, Loader2, RefreshCw, X, XCircle, ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarCheck, CheckCircle2, ClipboardCheck, Clock3, Headphones,
  MapPin, Navigation, Package, Phone, ShieldCheck, Star, Truck, Wallet, Wrench, Zap,
} from "lucide-react";
import { currency, useApp } from "../../context/AppContext";
import MapView from "../../components/MapView";
import { HandoverOtpInput, Field, Modal, PageHeader, StatusBadge, BatteryRing } from "../../components/ui";
import { ChartCard, PerformanceChart } from "../../components/charts";

export function useRider() {
  return useApp().delivery!.profile;
}

function rentalDuration(start: string | null, end: string | null) {
  if (!start || !end) return null;
  const first = new Date(start + "T00:00:00Z");
  const last = new Date(end + "T00:00:00Z");
  const span = last.getTime() - first.getTime();
  if (!Number.isFinite(span) || span < 0 || first.toISOString().slice(0, 10) !== start ||
      last.toISOString().slice(0, 10) !== end) return null;
  const days = Math.max(1, span / 86400000);
  return days + (days === 1 ? " day" : " days");
}

export function taskBadge(status: string) {
  const tones: Record<string, string> = {
    assigned: "info", "picked up": "progress", "in transit": "progress",
    "in progress": "progress", delivered: "success",
    cancelled: "neutral",
  };
  const tone = tones[status.toLowerCase()] ?? "neutral";
  if (["pending", "accepted", "completed", "rejected"].includes(status.toLowerCase())) return <StatusBadge status={status}/>;
  return <span className={"status status-" + tone}
    style={tone === "progress" ? {color: "#6b21a8", background: "#f3e8ff"} : undefined}>
    <i/>{status}
  </span>;
}

const rejectionReasons = [
  "Currently Unavailable", "Already Assigned Another Task", "Vehicle Breakdown",
  "Personal Emergency", "Delivery Location Too Far", "Scheduling Conflict", "Health Issue", "Other Reason",
];

export function DeliveryDetailsButtons({ task: card, handover = false }: { task: DeliveryRequest; handover?: boolean }) {
  const { delivery, loadDeliveryDetail, decideTask, decidingTask } = useApp();
  const [confirming, setConfirming] = useState<DeliveryDecision | null>(null);
  const [reason, setReason] = useState("");
  const [additional, setAdditional] = useState("");
  const rejecting = confirming === "reject";
  const other = reason === "Other Reason";
  const combined = [other ? "" : reason, additional.trim()].filter(Boolean).join(": ");
  const notesError = other && !additional.trim() ? "Describe your reason for rejecting this task."
    : rejectionNotesError(additional) ?? rejectionNotesError(combined);
  const [notes, setNotes] = useState("");
  const updating = confirming === "status";
  const [status, setStatus] = useState("");
  const [updateNotes, setUpdateNotes] = useState("");
  const [otp, setOtp] = useState("");
  const [review, setReview] = useState(false);
  const acceptanceError = acceptanceNotesError(notes);
  const invalidNotes = rejecting ? !!notesError : !!acceptanceError;
  const [failure, setFailure] = useState("");
  const [mustCheck, setMustCheck] = useState(false);
  const submitting = useRef(false);
  const busy = decidingTask === card.taskId;
  const [view, setView] = useState<"task" | "booking" | null>(null);
  const [details, setDetails] = useState<DeliveryBookingDetails | DeliveryTaskDetails | null>(null);
  const [linkedTask, setLinkedTask] = useState<DeliveryTaskDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const refresh = useRef<() => void>(() => {});
  const task = linkedTask ?? card;
  const assigned = delivery?.profile.id === card.riderId;
  const taskView = view === "task";
  const id = taskView ? card.taskId : task.bookingId;
  const valid = taskView ? validDeliveryTaskId(id) : validDeliveryBookingId(id);
  const visible = assigned && valid && view !== null;
  const select = (next: typeof view, linked: DeliveryTaskDetails | null = null) => {
    if (next && !view) {
      window.dispatchEvent(new Event("delivery-detail-selected"));
    }
    setView(next);
    setLinkedTask(linked);
    setDetails(null);
    setLoading(next !== null);
    setError("");
  };
  const close = () => {
    if (busy || submitting.current) return;
    setStatus(""); setUpdateNotes(""); setOtp(""); setReview(false);
    setConfirming(null);
    setMustCheck(false);
    setFailure("");
    select(null);
  };
  const previousStatus = useRef(card.status);
  useEffect(() => {
    if (previousStatus.current === card.status) return;
    previousStatus.current = card.status;
    // A detail read can itself correct the status on the request card.
    if (visible && !loading && !confirming && !(details && "taskId" in details && details.status === card.status)) {
      refresh.current();
    }
  }, [card.status, visible, loading, confirming, details]);

  useEffect(() => {
    if (!visible || !view || !id) return;
    const controller = new AbortController();
    let pending = false;
    let dirty = false;
    const load = async () => {
      if (pending || submitting.current || controller.signal.aborted) return;
      pending = true;
      setReview(false); setOtp("");
      setLoading(true);
      setError("");
      setDetails(null);
      try {
        do {
          dirty = false;
          const response = await loadDeliveryDetail(view, id, controller.signal);
          if (!dirty && !controller.signal.aborted) {
            setDetails(response);
            setMustCheck(false);
          }
        } while (dirty && !controller.signal.aborted);
      } catch (err) {
        if (controller.signal.aborted) return;
        const message = err instanceof ApiError && err.status === 502 && err.message === "Request failed (502)"
          ? "The delivery service is unavailable. Please retry."
          : err instanceof Error ? err.message : "Unable to load " + view + " details.";
        setError(err instanceof ApiError ? message + " (" + err.status + ")" : message);
      } finally {
        pending = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    refresh.current = load;
    const invalidate = () => {
      if (pending) dirty = true;
      else void load();
    };
    // Only the most recently selected card may own a detail dialog.
    const dismiss = () => {
      if (submitting.current) return;
      controller.abort();
      setOtp("");
      setReview(false);
      setConfirming(null);
      setDetails(null);
      setStatus("");
      setUpdateNotes("");
      setLinkedTask(null);
      setView(null);
    };
    window.addEventListener("delivery-detail-selected", dismiss);
    const timer = window.setTimeout(load, 0);
    window.addEventListener("delivery-bookings-updated", invalidate);
    return () => {
      controller.abort();
      window.removeEventListener("delivery-detail-selected", dismiss);
      window.clearTimeout(timer);
      window.removeEventListener("delivery-bookings-updated", invalidate);
    };
  }, [visible, view, id, confirming, loadDeliveryDetail]);

  const selected = taskView && details && "taskId" in details && details.taskId === id ? details : null;
  const eligible = assigned && validDeliveryTaskId(card.taskId) && canDecideDeliveryTask(card.status);
  const available = nextDeliveryStatuses(card.status);
  const canUpdate = assigned && validDeliveryTaskId(card.taskId) && available.length > 0;
  const updateError = statusNotesError(updateNotes);
  const options = nextDeliveryStatuses(selected?.status ?? null);
  const needsOtp = status === "Delivered" && selected?.hasHandoverCode;
  const invalidUpdate = !canUpdate || selected?.status !== card.status || !options.includes(status) ||
    !!updateError || (needsOtp && !validHandoverCode(otp));
  const startDecision = (action: DeliveryDecision, target = "") => {
    if ((action === "status" ? !canUpdate : !eligible) || decidingTask || submitting.current) return;
    if (action === "status") {
      setStatus(target);
      setOtp("");
      setReview(false);
    }
    setConfirming(action);
    setFailure("");
    select("task");
  };
  const submit = async () => {
    if (!confirming || !selected || submitting.current || decidingTask || loading || mustCheck) return;
    if (updating ? invalidUpdate || !review : !eligible || !canDecideDeliveryTask(selected.status) || invalidNotes) return;
    submitting.current = true;
    setFailure("");
    try {
      await decideTask(confirming === "status"
        ? { kind: "status", payload: { status, notes: updateNotes.trim(), otp: needsOtp ? otp.trim() : "" } }
        : { kind: confirming, notes: rejecting ? combined : notes }, selected);
      setReason("");
      setAdditional("");
      setNotes("");
      setStatus(""); setUpdateNotes(""); setOtp(""); setReview(false);
      setConfirming(null);
      select(null);
    } catch (err) {
      const message = err instanceof ApiError && err.status === 502 && err.message === "Request failed (502)"
        ? "The delivery service is unavailable."
        : err instanceof Error ? err.message : "The task decision could not be confirmed.";
      setFailure(err instanceof ApiError ? message + " (" + err.status + ")"
        : rejecting ? "Rejection could not be confirmed. " + message
        : confirming === "accept" ? "Acceptance could not be confirmed. " + message
        : "Status update could not be confirmed. " + message);
      setOtp(""); setReview(false);
      setMustCheck(true);
      setDetails(null);
      if (rejecting && err instanceof ApiError && [403, 404].includes(err.status)) {
        setConfirming(null);
        select(null);
      }
    } finally {
      submitting.current = false;
    }
  };

  const actions = canUpdate ? <>
    <button className="btn btn-primary btn-sm" type="button" disabled={!!decidingTask} onClick={() => startDecision("status")}>
      <ClipboardCheck size={12}/> Update Status
    </button>
    {card.type === "Delivery" && available.includes("In Transit") &&
      <button className="btn btn-ghost btn-sm" type="button" disabled={!!decidingTask} onClick={() => startDecision("status", "In Transit")}>
        <Navigation size={12}/> Start Delivery
      </button>}
    {card.type === "Delivery" && available.includes("Delivered") &&
      <button className="btn btn-ghost btn-sm" type="button" disabled={!!decidingTask} onClick={() => startDecision("status", "Delivered")}>
        <CheckCircle2 size={12}/> Complete Delivery
      </button>}
    {["Pickup", "Return"].includes(card.type) && available.includes("Picked Up") &&
      <button className="btn btn-ghost btn-sm" type="button" disabled={!!decidingTask} onClick={() => startDecision("status", "Picked Up")}>
        <Package size={12}/> Confirm Pickup
      </button>}
  </> : eligible && <>
    <button className="btn btn-primary btn-sm" type="button" disabled={!!decidingTask} onClick={() => startDecision("accept")}>
      <CheckCircle2 size={12}/> Accept Task
    </button>
    <button className="btn btn-danger btn-sm" type="button" disabled={!!decidingTask} onClick={() => startDecision("reject")}>
      <XCircle size={12}/> Reject Task
    </button>
  </>;
  const booking = selected?.booking;
  const info = !taskView && details && !("taskId" in details) && details.bookingId === id ? details : null;
  const total = info && info.amount === 0 && info.deposit === 0 ? 0 : info ? rentalTotal(info) : null;
  const active = ["pending", "assigned", "accepted", "picked up", "in transit", "in progress"].includes((selected ?? task).status?.toLowerCase() ?? "");
  const sections: { title: string; fields: [string, React.ReactNode][] }[] = selected ? [
    { title: "Task overview", fields: [
      ["Task ID", selected.taskId], ["Type", selected.type],
      ["Status", selected.status && taskBadge(selected.status)], ["Assigned to", delivery?.profile.name],
    ] },
    { title: "Customer information", fields: [
      ["Customer", selected.customer ?? booking?.customerName], ["Customer ID", booking?.customerId],
      ["Contact", active ? selected.phone ?? booking?.customerPhone : null],
    ] },
    { title: "Bike details", fields: [
      ["Bike", selected.bikeName ?? booking?.bikeName], ["Bike ID", booking?.bikeId], ["Assigned hub", booking?.hubId],
    ] },
    { title: "Associated booking", fields: [
      ["Booking ID", selected.bookingId], ["Status", booking?.bookingStatus && <StatusBadge status={booking.bookingStatus}/>],
      ["Rental start", booking?.start], ["Rental end", booking?.end], ["Plan", booking?.plan],
    ] },
    { title: "Pickup and delivery information", fields: [
      ["Fulfilment", booking?.fulfilment], ["Task address", active ? selected.address ?? booking?.address : null],
    ] },
    { title: "Task schedule", fields: [
      ["Scheduled time", selected.time], ["Last updated", selected.updatedAt],
    ] },
    { title: "Payment information", fields: [
      ["Task amount", selected.amount == null ? null : bookingMoney(selected.amount)],
      ["Booking amount", booking?.amount == null ? null : bookingMoney(booking.amount)],
      ["Driver charge (included)", booking?.driverCharge == null ? null : bookingMoney(booking.driverCharge)],
      ["Payment status", booking?.paymentStatus && <StatusBadge status={booking.paymentStatus}/>],
    ] },
    { title: "Task instructions", fields: [["Notes", selected.notes]] },
  ] : info ? [
    { title: "Booking overview", fields: [
      ["Booking ID", info.bookingId], ["Status", info.bookingStatus && <StatusBadge status={info.bookingStatus}/>],
    ] },
    { title: "Customer information", fields: [
      ["Customer", info.customerName], ["Customer ID", info.customerId],
      ["Contact", active ? info.customerPhone : null],
    ] },
    { title: "Bike details", fields: [
      ["Bike", info.bikeName], ["Bike ID", info.bikeId],
    ] },
    { title: "Pickup and delivery information", fields: [
      ["Fulfilment", info.fulfilment], ["Assigned hub", info.hubId],
      ["Booking address", active ? info.address : null],
      ["Task location", active && task.address !== info.address ? task.address : null],
    ] },
    { title: "Rental information", fields: [
      ["Start", info.start], ["End", info.end], ["Duration", rentalDuration(info.start, info.end)],
      ["Plan", info.plan], ["With driver", info.withDriver == null ? null : info.withDriver ? "Yes" : "No"],
    ] },
    { title: "Payment summary", fields: [
      ["Rental amount", bookingMoney(info.amount)],
      ["Driver charge (included)", info.driverCharge == null ? null : bookingMoney(info.driverCharge)],
      ["Security deposit", bookingMoney(info.deposit)], ["Total including deposit", bookingMoney(total)],
      ["Payment status", info.paymentStatus && <StatusBadge status={info.paymentStatus}/>],
    ] },
    { title: "Assigned task information", fields: [
      ["Delivery person", delivery?.profile.name], ["Task ID", task.taskId], ["Type", task.type],
      ["Task status", task.status], ["Scheduled time", task.time], ["Task notes", task.notes],
    ] },
  ] : [];

  return <>
    {!handover && <button className="btn btn-ghost btn-sm" type="button"
      disabled={!assigned || visible || busy || !validDeliveryTaskId(card.taskId)} onClick={() => select("task")}>
      <Eye size={12}/> View Task Details
    </button>}
    <button className="btn btn-ghost btn-sm" type="button"
      disabled={!assigned || visible || !validDeliveryBookingId(card.bookingId)}
      title={card.bookingId || "No booking linked to this task."} onClick={() => select("booking")}>
      {handover ? "Handover details" : <><Eye size={12}/> View Booking Details</>}
    </button>
    {!handover && actions}
    {visible && <Modal open onClose={close} title={updating ? "Update Delivery Task Status?" : rejecting ? "Reject Delivery Task?" : confirming ? "Accept Delivery Task?" : taskView ? "Task details" : "Booking details"}
      subtitle={id ?? undefined} icon={rejecting ? XCircle : taskView ? ClipboardCheck : CalendarCheck} size="lg"
      footer={<>
        <button className="btn btn-ghost" type="button" disabled={busy} onClick={close}>
          <X size={14}/> {confirming ? "Cancel" : "Close"}
        </button>
        {updating && selected && !mustCheck && !error ? <>
          {review && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setReview(false)}>Edit</button>}
          <button key={review ? "confirm" : "review"} type="button" className="btn btn-primary" disabled={!!decidingTask || loading || invalidUpdate}
            onClick={() => review ? void submit() : setReview(true)}>
            {busy ? <><Loader2 size={14} className="spin"/> Updating task status...</> : review ? "Confirm Update" : "Review Update"}
          </button>
        </> : confirming && selected && !mustCheck && !error ?
          <button type="button" className={rejecting ? "btn btn-danger" : "btn btn-primary"} disabled={!!decidingTask || loading || !eligible ||
            !canDecideDeliveryTask(selected.status) || invalidNotes} onClick={submit}>
            {busy ? <><Loader2 size={14} className="spin"/> {rejecting ? "Rejecting task..." : "Accepting task..."}</>
              : rejecting ? <><XCircle size={14}/> Confirm Rejection</> : <><CheckCircle2 size={14}/> Confirm Acceptance</>}
          </button> :
          <button className="btn btn-primary" type="button" disabled={busy || loading} onClick={() => refresh.current()}>
            <RefreshCw size={14} className={loading ? "spin" : ""}/> {mustCheck ? "Check Task Status" : error ? "Retry" : "Refresh Details"}
          </button>}
        {!confirming && selected && selected.status === card.status && actions}
      </>}>
      {updating ? <>
        {failure && <div role="alert" className="form-error boxed">{failure} {mustCheck && "Check the latest task status before trying again."}</div>}
        {selected && (review ? <section className="card card-pad" style={{overflowWrap:"anywhere"}}>
          <h3>Task {selected.taskId}</h3>
          <p>Current status: {selected.status}</p>
          <p>New status: {status}</p>
          <p>Task notes: {updateNotes.trim() || "None"}</p>
          {status === "Delivered" && selected.bookingId && <p>Delivery also completes linked booking {selected.bookingId} on the server.</p>}
        </section> : <>
          {!options.length && <p role="status">This task has no available status updates.</p>}
          <Field label="New Task Status" required error={status && !options.includes(status) ? "Choose an available status for this task." : undefined}>
            <select required value={options.includes(status) ? status : ""} onChange={e => { setStatus(e.target.value); setOtp(""); }}>
              <option value="">Select next status</option>
              {options.map(option => <option key={option}>{option}</option>)}
            </select>
          </Field>
          <Field label="Task Update Notes" error={updateError} hint={updateNotes.length + " / " + deliveryStatusNotesLimit + " characters. Optional."}>
            <textarea rows={3} maxLength={deliveryStatusNotesLimit} value={updateNotes} onChange={e => setUpdateNotes(e.target.value)}/>
          </Field>
          {needsOtp && <HandoverOtpInput value={otp} onChange={setOtp}/>}
        </>)}
      </> : confirming && <>
        <p className="modal-message">{rejecting ? "Are you sure you want to reject this delivery task?" : "Are you sure you want to accept this assigned task?"}</p>
        <p className="muted small">{rejecting ? "Rejected tasks appear as Cancelled in your task history." : "Acceptance sets you on task and may activate a pending linked booking."}</p>
        {failure && <div role="alert" className="form-error boxed">{failure} {mustCheck && "Check the latest task status before trying again."}</div>}
        {selected && !canDecideDeliveryTask(selected.status) && <p role="status" className="info-strip">This task is no longer pending.</p>}
        {rejecting ? <>
          <Field label="Rejection reason">
            <select value={reason} disabled={busy} onChange={e => setReason(e.target.value)}>
              <option value="">Select a reason (optional)</option>
              {rejectionReasons.map(option => <option key={option}>{option}</option>)}
            </select>
          </Field>
          <Field label="Rejection notes" required={other} error={notesError}
            hint={combined.length + " / " + rejectionNotesLimit + " characters including the reason."}>
            <textarea rows={3} maxLength={rejectionNotesLimit} required={other} disabled={busy}
              value={additional} onChange={e => setAdditional(e.target.value)} placeholder="Enter a rejection reason or additional notes..."/>
          </Field>
        </> : <Field label="Acceptance notes" error={acceptanceError} hint={notes.length + " / " + acceptanceNotesLimit + " characters. Optional."}>
          <textarea rows={3} maxLength={acceptanceNotesLimit} disabled={busy} value={notes}
            onChange={event => setNotes(event.target.value)} placeholder="Enter acceptance notes..."/>
        </Field>}
      </>}
      {loading ? <div role="status" className="skeleton-loader"><Loader2 size={16} className="spin"/> {taskView ? "Loading task details..." : "Loading booking details..."}</div>
        : error ? <div role="alert" className="form-error boxed">{error}</div>
        : !review && (info || selected) && <div className="grid-2" style={{overflowWrap:"anywhere"}}>
          {sections.map(section => {
            const fields = section.fields.filter(([label, value]) => {
              if (label === "Task location") return !!value;
              if (!active && ["Contact", "Booking address", "Task address"].includes(label)) return false;
              if (selected && !selected.bookingId && section.title === "Associated booking") return false;
              return true;
            });
            const bike = section.title === "Bike details";
            const associated = selected && section.title === "Associated booking";
            if (!fields.length && !bike && !associated) return null;
            return <section className="card card-pad" key={section.title} style={{minWidth:0}}>
              <h3 style={{fontSize:13, marginBottom:6}}>{section.title}</h3>
              {bike && <BikeImage path={(info ?? booking)?.bikeImage ?? ""} name={selected?.bikeName ?? (info ?? booking)?.bikeName ?? undefined}/>}
              <div className="detail-list">{fields.map(([label, value]) =>
                <div key={label}><span>{label}</span><b>{value == null || value === "" || value === "\u2014" ? "Not available" : value}</b></div>)}</div>
              {associated && !confirming && (selected.bookingId
                ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => select("booking", selected)}>
                    <Eye size={12}/> View Booking Details
                  </button>
                : <p className="muted small">No booking linked to this task.</p>)}
            </section>;
          })}
        </div>}
    </Modal>}
  </>;
}

export default function DeliveryOverview() {
  const { db, session, delivery } = useApp();
  const navigate = useNavigate();
  const rider = useRider();
  const { dashboard } = delivery!;
  const open = dashboard.activeRequests;
  const todayDone = rider.deliveriesToday;
  const online = rider.isAvailable;
  const current = open.find((t) => nextDeliveryStatuses(t.status).length > 0) || open[0];
  const lowBattery = db.bikes.filter((b) => b.battery < 70).slice(0, 3);

  const routeMarkers = [
    { id: "hub", lat: 17.4435, lng: 78.3772, title: "Hitech City Transit Hub", subtitle: "Dispatch & swap point", type: "hub" as const },
    { id: "rider", lat: 17.441, lng: 78.383, title: "Your simulated position", subtitle: "Hitech City main road", type: "rider" as const },
    { id: "customer", lat: 17.4362, lng: 78.3738, title: "Customer handover point", subtitle: "Demo location", type: "customer" as const },
  ];

  return (
    <>
      <PageHeader eyebrow="Field operations" title={`Good shift, ${rider.name.split(" ")[0]}`} subtitle={`${rider.zone} · ${online ? "You're available for assignments" : "You're currently offline"}`} actions={<><button className="btn btn-ghost btn-sm" onClick={() => navigate("/delivery/tasks")}><ClipboardCheck size={14} /> All tasks</button><button className="btn btn-primary btn-sm" onClick={() => navigate("/delivery/inspections")}><Wrench size={14} /> New inspection</button></>} />
      <div className="duty-banner">
        <div><strong><span className={`status-beacon ${online ? "" : "off"}`} style={{ display: "inline-block" }} /> {online ? "On duty · accepting tasks" : "Off duty · no new tasks"}</strong><p>{rider.zone}</p></div>
        <div className="row"><span className="muted tiny">{session?.phone} · {rider.vehicle}</span><div className="duty-toggle"><span style={{ color: online ? "#4ade80" : "#fca5a5" }}>{online ? "Online" : "Offline"}</span></div></div>
      </div>
      <div className="stat-grid">
        <div className="stat-card"><span className="stat-icon"><ClipboardCheck size={16} /></span><div className="stat-copy"><span className="stat-label">Open assignments</span><b className="stat-value">{dashboard.assignedCount + dashboard.activeCount}</b><span className="stat-foot"><span>{dashboard.assignedCount} awaiting acceptance</span></span></div></div>
        <div className="stat-card accent-green"><span className="stat-icon"><CheckCircle2 size={16} /></span><div className="stat-copy"><span className="stat-label">Completed</span><b className="stat-value">{dashboard.completedCount}</b><span className="stat-foot"><em>+{todayDone}</em><span>today</span></span></div></div>
        <div className="stat-card accent-yellow"><span className="stat-icon"><Wallet size={16} /></span><div className="stat-copy"><span className="stat-label">Today's earnings</span><b className="stat-value">{currency(rider.earningsToday)}</b><span className="stat-foot"><span>Daily earnings</span></span></div></div>
        <div className="stat-card accent-blue"><span className="stat-icon"><Star size={16} /></span><div className="stat-copy"><span className="stat-label">Rider rating</span><b className="stat-value">{rider.rating}</b><span className="stat-foot"><span>{rider.deliveriesToday} deliveries today</span></span></div></div>
      </div>
      <div className="grid-main-side">
        <div>
          <div className="card"><div className="card-head"><div><h3>Today's assignments</h3><p>{open.length} open · Assigned by dispatch</p></div><Link to="/delivery/tasks" className="link-btn">Open task board <ArrowRight size={11} /></Link></div><div className="card-body">
            <div className="task-list">{open.slice(0, 4).map((t, index) => (
              <div className="task-card" key={t.taskId || "missing-" + index}>
                <div className="task-top">
                  <span className={`task-type-icon ${t.type === "Swap" ? "swap" : t.type === "Return" ? "return" : ""}`}>{t.type === "Swap" ? <BatteryCharging size={14} /> : t.type === "Delivery" ? <Truck size={14} /> : <Package size={14} />}</span>
                  <div><strong>{t.type} · {t.bikeName}</strong><small>{t.customer} · {t.taskId}</small></div>
                  {taskBadge(t.status)}
                </div>
                <div className="task-meta"><span><MapPin size={11} /> {t.address}</span><span><Clock3 size={11} /> {t.time}</span><span><Wallet size={11} /> {currency(t.amount)}</span></div>
                <div className="task-foot"><DeliveryDetailsButtons task={t}/><div className="row"><a className="btn btn-ghost" href={`tel:${t.phone}`}><Phone size={11} /> Call</a></div></div>
              </div>
            ))}</div>
            {!open.length && <div className="info-strip green"><CheckCircle2 size={15} /><span>All tasks complete. Go online to receive the next assignment.</span></div>}
            <div className="row" style={{ marginTop: 11 }}><Link to="/delivery/tasks" className="btn btn-primary btn-sm">View all tasks <ArrowRight size={13} /></Link></div>
          </div></div>
          <div className="card" style={{ marginTop: 14 }}><div className="card-head"><div><h3>Active route</h3><p>{current ? `${current.type} for ${current.customer}` : "No active route"}</p></div><span className="chip"><Navigation size={11} /> Demo GPS</span></div><div className="card-body" style={{ padding: 10 }}><MapView markers={routeMarkers} route={[[17.4435, 78.3772], [17.441, 78.383], [17.4362, 78.3738]]} height={255} /><div className="between" style={{ padding: "8px 3px 0" }}><span className="muted tiny"><MapPin size={11} /> 4.2 km · 18 min estimated</span><div className="row">{current ? <DeliveryDetailsButtons key={current.taskId} task={current} handover/> : <button className="btn btn-ghost btn-sm" disabled>Handover details</button>}<a href="https://www.openstreetmap.org/directions?to=17.4362%2C78.3738" target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">Directions <Navigation size={11} /></a></div></div></div></div>
          <div className="grid-2" style={{ marginTop: 14 }}>
            <ChartCard title="Today's earnings" subtitle="Reported by your delivery profile">
              <PerformanceChart label="Earnings (INR)" series={[{ day: "Today", value: rider.earningsToday }]}/>
            </ChartCard>
            <ChartCard title="Task status" subtitle="Current delivery dashboard">
              <PerformanceChart label="Tasks" series={[
                { day: "Assigned", value: dashboard.assignedCount }, { day: "Active", value: dashboard.activeCount },
                { day: "Completed", value: dashboard.completedCount }, { day: "Cancelled", value: dashboard.cancelledCount },
              ]}/>
            </ChartCard>
          </div>
        </div>
        <div className="stack">
          <div className="rider-profile-card">
            <div className="rider-top"><span className="avatar lg">{rider.name.split(" ").map((n) => n[0]).join("")}</span><div><h3>{rider.name}</h3><p>ID {rider.id} · joined {rider.joined}</p></div><span className="rider-rating"><Star size={11} /> {rider.rating}</span></div>
            <div className="detail-list"><div><span>Vehicle</span><b style={{ fontSize: 10 }}>{rider.vehicle}</b></div><div><span>Zone</span><b>{rider.zone}</b></div><div><span>Tasks completed</span><b>{rider.tasksDone}</b></div><div><span>Today's deliveries</span><b>{rider.deliveriesToday}</b></div><div><span>Cancelled</span><b>{dashboard.cancelledCount}</b></div></div>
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
            {["Helmet & charger in bag", "Inspection sheet completed", "Bike photos uploaded (demo)", "Battery level recorded"].map((x) => <div className="checklist-row" key={x}><span><CheckCircle2 size={12} /> {x}</span><StatusBadge status="Passed" /></div>)}
          </div></div></div>
          <div className="info-strip"><Phone size={15} /><span>Emergency dispatch line: +91 40 4850 1199. Calls are simulated in this demo.</span></div>
          <div className="demo-notice compact"><ShieldCheck size={13} /><span>GPS, battery watch and checklists are demonstrations.</span></div>
        </div>
      </div>
    </>
  );
}
