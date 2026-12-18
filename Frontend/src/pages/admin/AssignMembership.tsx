import { useEffect, useRef, useState } from "react";
import { Modal } from "../../components/ui";
import { currency, useApp } from "../../context/AppContext";
import type { Customer } from "../../data/seed";
import { adminApi, ApiError, getAuthToken, type AdminMembershipPlan } from "../../services/adminApi";

interface Props {
  customers: Customer[];
  plans: AdminMembershipPlan[];
  onClose: () => void;
  refresh: () => void;
}

function available(plans: AdminMembershipPlan[]) {
  return plans.filter(p => p.price !== null && p.name.toLowerCase() !== "none" &&
    plans.filter(other => other.name === p.name).length === 1);
}

export function AssignMembership({ customers, plans, onClose, refresh }: Props) {
  const { session, logout, toast } = useApp();
  const [search, setSearch] = useState("");
  const [id, setId] = useState("");
  const [planId, setPlanId] = useState("");
  const [review, setReview] = useState<{ customer: Customer; plan: AdminMembershipPlan }>();
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const matches = customers.filter(c => c.status === "Active" && c.name &&
    (c.id + " " + c.name).toLowerCase().includes(search.trim().toLowerCase()));
  const choices = available(plans);
  const customer = review?.customer ?? matches.find(c => c.id === id);
  const plan = review?.plan ?? choices.find(p => p.id === planId);
  const same = customer && plan && customer.membership?.toLowerCase() === plan.name.toLowerCase();
  const token = getAuthToken();
  const allowed = session?.role === "admin" && !!token && customer && plan && !same;

  async function confirm() {
    if (!review || !verified || !allowed || locked.current || token !== getAuthToken()) return;
    locked.current = true;
    setBusy(true);
    setError("");
    const controller = new AbortController();
    pending.current = controller;
    const { customer, plan } = review;
    let submitted = false;
    let message = "";
    try {
      const [latest, catalog] = await Promise.all([
        adminApi.getAdminCustomerById(customer.id, controller.signal),
        adminApi.getAdminMemberships(controller.signal),
      ]);
      if (controller.signal.aborted || token !== getAuthToken()) return;
      const current = available(catalog).find(p => p.id === plan.id);
      if (latest.status !== "Active" || latest.name !== customer.name ||
          latest.membership !== customer.membership || JSON.stringify(current) !== JSON.stringify(plan)) {
        toast("warning", "Customer or plan changed", "Review the refreshed information before assigning.");
        onClose();
        refresh();
        return;
      }
      submitted = true;
      const result = await adminApi.assignAdminMembership({ customerId: customer.id, plan: plan.name });
      if (typeof result?.message === "string") message = result.message;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again and check the membership.");
        return;
      }
      const reason = err instanceof TypeError ? "Check the network, CORS and ngrok tunnel."
        : err instanceof Error ? err.message : "Could not verify assignment.";
      if (!submitted || (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408)) {
        setError(reason);
        setVerified(false);
        setBusy(false);
        locked.current = false;
        return;
      }
      message = reason;
    }
    if (token !== getAuthToken()) return;
    refresh();
    void Promise.allSettled([adminApi.getOverview(), adminApi.getAdminReports()]);
    const latest = await adminApi.getAdminCustomerById(customer.id).catch(() => undefined);
    if (token !== getAuthToken()) return;
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("evhub-bookings");
      channel.postMessage("payment");
      channel.close();
    }
    if (latest?.membership === plan.name) {
      toast("success", "Membership confirmed", message || latest.name + " · " + plan.name);
    } else {
      toast("warning", "Assignment unconfirmed", message + " Check membership and payment history before trying again.");
    }
    onClose();
  }

  function back() {
    if (locked.current) return;
    if (!review) return onClose();
    setReview(undefined);
    setVerified(false);
    setError("");
  }

  return <Modal open title={review ? "Confirm Membership Assignment" : "Assign Membership"}
    onClose={back} footer={<>
      <button className="btn btn-ghost" disabled={busy} onClick={back}>{review ? "Go Back" : "Cancel"}</button>
      <button className="btn btn-primary" disabled={!allowed || busy || (!!review && !verified)}
        onClick={() => review ? void confirm() : customer && plan && setReview({customer, plan})}>
        {busy ? "Verifying assignment…" : review ? "Confirm Assignment" : "Review Assignment"}
      </button>
    </>}>
    {!review && <div style={{display:"grid", gap:12, gridTemplateColumns:"minmax(0,1fr)"}}>
      <input className="input" type="search" aria-label="Search customers" placeholder="Search active customers by name or ID"
        value={search} onChange={e => { setSearch(e.target.value); setId(""); }} />
      <select className="input" aria-label="Select Customer" value={id} onChange={e => setId(e.target.value)}>
        <option value="">{matches.length ? "Select Customer" : "No matching active customers"}</option>
        {matches.map(c => <option key={c.id} value={c.id}>{c.name} · {c.id}</option>)}
      </select>
      <select className="input" aria-label="Select Membership Plan" value={planId} onChange={e => setPlanId(e.target.value)}>
        <option value="">{choices.length ? "Select Membership Plan" : "No priced plans available"}</option>
        {choices.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </div>}
    <div className="detail-list" style={{overflowWrap:"anywhere"}}>
      <div><span>Customer ID</span><b>{customer?.id || "—"}</b></div>
      <div><span>Customer Name</span><b>{customer?.name || "—"}</b></div>
      <div><span>Current Membership</span><b>{customer?.membership || "—"}</b></div>
      <div><span>Membership Plan</span><b>{plan?.name || "—"}</b></div>
      <div><span>Membership Price</span><b>{plan?.price == null ? "—" : currency(plan.price)}</b></div>
      <div><span>Membership Duration</span><b>{plan?.period || "—"}</b></div>
      <div><span>Membership Benefits</span><b>{[plan?.discount, ...(plan?.perks || [])].filter(Boolean).join(" · ") || "—"}</b></div>
    </div>
    {same && <p role="alert">This customer already has this plan. Assigning again would record another payment.</p>}
    {review && <>
      <p>This replaces the current membership and records a paid UPI transaction. Proceed only after verifying the receipt.</p>
      <label><input type="checkbox" checked={verified} disabled={busy} onChange={e => setVerified(e.target.checked)} /> I verified receipt of {currency(review.plan.price!)} by UPI for this customer.</label>
    </>}
    {error && <p role="alert">{error}</p>}
  </Modal>;
}
