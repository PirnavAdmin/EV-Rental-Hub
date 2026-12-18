import { useRef, useState } from "react";
import { Field, Modal, StatusBadge, Toggle } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { adminApi, ApiError, createAdminOffer, getAuthToken, type CreateAdminOfferRequest } from "../../services/adminApi";

const hex = /^#[0-9a-f]{6}$/i;
const initial: CreateAdminOfferRequest = {
  title: "", code: "", detail: "", discount: "", active: false, color: "yellow",
};

function validate(offer: CreateAdminOfferRequest) {
  const { title, code, detail, discount, color } = offer;
  if (!title.trim() || !code.trim() || !detail.trim() || !discount.trim())
    return "Enter a title, code, description and discount.";
  if (title.length > 120 || code.trim().toUpperCase().length > 40 || detail.length > 300 || discount.length > 40)
    return "Use up to 120 characters for the title, 300 for the description and 40 for the code and discount.";
  if (!hex.test(color) && !["yellow", "green"].includes(color)) return "Select a valid card color.";
  // The estimate service extracts integer digits. Reject ambiguous amounts and decimals.
  const value = discount.trim();
  if (!/^(?:[1-9]\d?|100)\s*%(?:\s+off)?$/i.test(value) &&
      !/^(?:flat\s+)?(?:₹|INR|Rs\.?)?\s*[1-9]\d*(?:\s+off)?$/i.test(value))
    return "Enter a whole percentage from 1% to 100% or a positive whole rupee amount.";
  if (!Number.isSafeInteger(Number(value.match(/\d+/)?.[0]))) return "Discount amount is too large.";
  return "";
}

export function OfferCard({ offer }: { offer: CreateAdminOfferRequest }) {
  const accent = hex.test(offer.color) ? offer.color : undefined;
  return <article className={offer.color === "green" ? "offer-card green" : "offer-card"}
    style={{overflowWrap:"anywhere", borderLeft:accent ? "6px solid " + accent : undefined}}>
    <div className="eyebrow">{offer.discount || "Discount"}</div>
    <h3>{offer.title || "Offer title"}</h3>
    <p>{offer.detail || "Offer description"}</p>
    <div className="offer-code" style={{flexWrap:"wrap"}}>
      <code style={{whiteSpace:"normal"}}>{offer.code.trim().toUpperCase() || "Promo code"}</code>
      <StatusBadge status={offer.active ? "Active" : "Inactive"} />
    </div>
  </article>;
}

export function AddOffer({close, refresh}: {close: () => void; refresh: () => void}) {
  const { session, toast, logout } = useApp();
  const [form, setForm] = useState(initial);
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const token = getAuthToken();

  function change(fields: Partial<CreateAdminOfferRequest>) {
    setError("");
    setForm(prev => ({...prev, ...fields}));
  }

  function back() {
    if (locked.current) return;
    if (review) setReview(false);
    else close();
  }

  async function submit() {
    if (locked.current || session?.role !== "admin" || !token || getAuthToken() !== token) return;
    const problem = validate(form);
    if (problem) return setError(problem);
    if (!review) return setReview(true);
    locked.current = true;
    setBusy(true);
    let message = "";
    let success = false;
    try {
      // The create endpoint checks uniqueness and returns 409 for an existing code.
      const offer = await createAdminOffer(form);
      message = offer.code + " · " + offer.id + (offer.active ? " · Active" : " · Inactive");
      success = true;
    } catch (err) {
      if (token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", err.message);
        return;
      }
      const reason = err instanceof TypeError ? "Network or CORS error. Check the connection and tunnel."
        : err instanceof Error ? err.message : "Cannot confirm creation.";
      if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408) {
        setError(reason);
        setReview(false);
        setBusy(false);
        locked.current = false;
        return;
      }
      message = reason + " Check the refreshed list for " + form.code.trim().toUpperCase() + " before submitting again.";
    }
    if (token !== getAuthToken()) return;
    toast(success ? "success" : "warning", success ? "Offer created" : "Creation unconfirmed", message);
    close();
    refresh();
    void Promise.allSettled([adminApi.getOverview(), adminApi.getAdminReports()]);
  }

  return <Modal open onClose={back} title={review ? "Confirm Offer Creation" : "Add New Offer"}
    footer={<>
      <button className="btn btn-ghost" disabled={busy} onClick={back}>{review ? "Go Back" : "Cancel"}</button>
      <button className="btn btn-primary" disabled={busy || !token} onClick={() => void submit()}>
        {busy ? "Creating offer…" : review ? "Create Offer" : "Review Offer"}
      </button>
    </>}>
    <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:12}}>
      {!review && <>
        <Field label="Offer Title" required><input required maxLength={120} value={form.title} onChange={e => change({title:e.target.value})} /></Field>
        <Field label="Promo Code" required hint="Codes are saved in uppercase."><input required maxLength={40} value={form.code} onChange={e => change({code:e.target.value})} /></Field>
        <Field label="Offer Description" required><textarea required rows={2} maxLength={300} value={form.detail} onChange={e => change({detail:e.target.value})} /></Field>
        <Field label="Discount Value" required hint="Use a whole percentage or a flat amount in rupees."><input required maxLength={40} value={form.discount} onChange={e => change({discount:e.target.value})} /></Field>
        <Field label="Offer Card Color">
          <select value={hex.test(form.color) ? "custom" : form.color} onChange={e => change({color:e.target.value === "custom" ? "#ffcc00" : e.target.value})}>
            <option value="yellow">Yellow</option><option value="green">Green</option><option value="custom">Custom color</option>
          </select>
        </Field>
        {hex.test(form.color) && <label className="row"><input type="color" aria-label="Custom card color" value={form.color} onChange={e => change({color:e.target.value})} />{form.color}</label>}
        <Toggle label="Active" checked={form.active} onChange={active => change({active})} />
      </>}
      {error && <div role="alert" className="form-error">{error}</div>}
      <div className="eyebrow">{review ? "Review offer" : "Live preview"}</div>
      <OfferCard offer={form} />
      {review && <p>{form.active ? "Create this active offer now? Customers can immediately submit the code for a booking estimate." : "Create this offer as inactive?"}</p>}
    </div>
  </Modal>;
}
