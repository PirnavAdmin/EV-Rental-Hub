import { useRef, useState } from "react";
import { Bell, Loader2 } from "lucide-react";
import { Field, Modal } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { useAdminNotifications } from "../../context/AdminNotificationsContext";
import {
  ApiError, createAdminNotification, getAuthToken, notificationAudiences,
  notificationTypes, notificationValidation, type CreateAdminNotificationRequest,
} from "../../services/adminApi";

const blank: CreateAdminNotificationRequest = { title: "", body: "", audience: "", type: "" };

export function SendNotification({ close, onHistory }: { close: () => void; onHistory: () => void }) {
  const { session, toast, logout } = useApp();
  const { refresh } = useAdminNotifications();
  const [form, setForm] = useState(blank);
  const [review, setReview] = useState(false);
  const [confirmedAll, setConfirmedAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const token = getAuthToken();
  const audience = notificationAudiences.find(item => item.value === form.audience);
  const broadcast = form.audience === "all";
  const authorized = session?.role === "admin" && !!token;

  function change(fields: Partial<CreateAdminNotificationRequest>) {
    setForm(prev => ({...prev, ...fields}));
    setConfirmedAll(false);
    setError("");
  }

  function back() {
    if (lock.current) return;
    if (!review) return close();
    setConfirmedAll(false);
    setReview(false);
  }

  async function submit() {
    if (lock.current || !authorized || token !== getAuthToken()) return;
    const problem = notificationValidation(form);
    if (problem) return setError(problem);
    if (!review) return setReview(true);
    if (broadcast && !confirmedAll) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await createAdminNotification(form);
      if (token !== getAuthToken()) return;
      toast("success", "Notification created", result.message || [audience?.label, result.id].filter(Boolean).join(" · "));
      setForm(blank);
    } catch (err) {
      if (token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", err.message);
        return;
      }
      const reason = err instanceof TypeError ? "Network or CORS error. Check your connection and API tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "The request timed out."
        : err instanceof Error ? err.message : "Unable to verify creation.";
      if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408) {
        setError(reason);
        setBusy(false);
        setReview(false);
        setConfirmedAll(false);
        lock.current = false;
        return;
      }
      toast("warning", "Creation unconfirmed", reason + " Check notification history before sending again.");
    }
    // Refresh history after a lost response too. Never repeat a POST automatically.
    refresh();
    onHistory();
    close();
  }

  return <Modal open title={review ? "Confirm Notification" : "Send Notification"}
    onClose={back} icon={Bell} footer={<>
      <button className="btn btn-ghost" disabled={busy} onClick={back}>{review ? "Go Back" : "Cancel"}</button>
      <button className="btn btn-primary" disabled={!authorized || busy || (review && broadcast && !confirmedAll)}
        onClick={() => void submit()}>
        {busy ? <span role="status"><Loader2 size={14} className="spin" /> Creating notification…</span>
          : review ? "Confirm Send" : "Review Notification"}
      </button>
    </>}>
    <div style={{display:"grid", gap:12, gridTemplateColumns:"minmax(0,1fr)"}}>
      {!review && <>
        <Field label="Notification Title" required>
          <input required maxLength={150} value={form.title} onChange={e => change({title:e.target.value})} />
        </Field>
        <Field label="Notification Message" required hint={form.body.length + " / 500"}>
          <textarea required rows={4} maxLength={500} value={form.body} onChange={e => change({body:e.target.value})} />
        </Field>
        <Field label="Select Audience" required>
          <select required value={form.audience} onChange={e => change({audience:e.target.value})}>
            <option value="">Choose an audience</option>
            {notificationAudiences.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Notification Type" required>
          <select required value={form.type} onChange={e => change({type:e.target.value})}>
            <option value="">Choose a type</option>
            {notificationTypes.map(type => <option key={type}>{type}</option>)}
          </select>
        </Field>
      </>}
      <div className="eyebrow">{review ? "Review notification" : "Live preview"}</div>
      <article className="card card-pad" style={{overflowWrap:"anywhere"}}>
        <div className="between" style={{flexWrap:"wrap",gap:6}}>
          <strong>{audience?.label || "No audience selected"}</strong>
          {form.type && <span className="mini-tag">{form.type}</span>}
        </div>
        <h3>{form.title.trim() || "Notification title"}</h3>
        <p style={{whiteSpace:"pre-wrap"}}>{form.body.trim() || "Notification message"}</p>
      </article>
      {review && <p>Create this notification for <strong>{audience?.label}</strong>? Delivery receipts are unavailable.</p>}
      {review && broadcast && <label className="row">
        <input type="checkbox" disabled={busy} checked={confirmedAll} onChange={e => setConfirmedAll(e.target.checked)} />
        I confirm this notification is intended for all users.
      </label>}
      {error && <div role="alert" className="form-error">{error}</div>}
    </div>
  </Modal>;
}
