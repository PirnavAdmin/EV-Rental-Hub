import { useState } from "react";
import { AlertTriangle, RefreshCcw, Save, Settings, ShieldCheck, Sparkles, Truck, Wallet } from "lucide-react";
import { ConfirmModal, Field, Modal, PageHeader, Toggle } from "../../components/ui";
import { useAdminSettings } from "../../context/AdminSettingsContext";
import { useApp } from "../../context/AppContext";
import { settingsResetIsScoped, type AdminSettingsResponse, type UpdateAdminSettingsRequest } from "../../services/adminApi";

function ResetSettings({ dirty }: { dirty: boolean }) {
  const { saving, resetting, loading, data, reset } = useAdminSettings();
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const disabled = !settingsResetIsScoped || saving || resetting || loading || !data;
  const close = () => setConfirmation(null);
  return <section className="card">
    <div className="card-head"><h3>Reset system settings</h3><AlertTriangle size={16} style={{color:"var(--red)"}} /></div>
    <div className="card-body">
      <p id="reset-warning" className="muted" style={{marginBottom:12}}>
        {settingsResetIsScoped ? "Restore server defaults for the entire platform. Unsaved edits will be lost."
          : "Reset is disabled because this server would also delete customers, bookings, payments and admin accounts."}
      </p>
      <button type="button" className="btn btn-danger btn-sm" disabled={disabled} aria-describedby="reset-warning"
        onClick={() => setConfirmation("")}>
        {resetting && <RefreshCcw size={14} className="spin" />}
        {resetting ? "Resetting…" : "Reset Settings"}
      </button>
    </div>
    <Modal open={confirmation !== null && !disabled} title="Reset System Settings?" icon={AlertTriangle}
      size="sm" onClose={close} footer={<>
        <button type="button" className="btn btn-ghost" onClick={close}>Cancel</button>
        <button type="button" className="btn btn-danger" disabled={disabled || confirmation !== "RESET"}
          onClick={() => { if (confirmation === "RESET") { close(); reset(confirmation); } }}>Confirm Reset</button>
      </>}>
      <p className="modal-message">This operation may restore system configuration to backend-defined defaults. Existing rental charges, company details, KYC approval rules and maintenance mode settings may change.</p>
      {dirty && <p>Your unsaved changes will be discarded.</p>}
      <Field label="Type RESET to confirm">
        <input autoFocus autoComplete="off" spellCheck={false} value={confirmation ?? ""}
          onChange={e => setConfirmation(e.target.value)} />
      </Field>
    </Modal>
  </section>;
}

const labels = {
  company: "Company name", city: "Operating city", supportPhone: "Support phone number",
  supportEmail: "Support email address", deliveryFee: "Delivery fee (₹)",
  securityDeposit: "Security deposit (₹)", lateFee: "Late return fee (₹)",
  autoApproveKyc: "Automatic KYC approval", maintenanceMode: "Maintenance mode",
};
type Key = keyof UpdateAdminSettingsRequest;
type Flag = "maintenanceMode" | "autoApproveKyc";
type Input = Exclude<Key, Flag>;
type Dialog = Flag | "save" | "refresh";
const keys = Object.keys(labels) as Key[];
const fees = ["deliveryFee", "securityDeposit", "lateFee"] as const;

function draftFrom(data: AdminSettingsResponse) {
  return {
    company: data.company ?? "", city: data.city ?? "", supportPhone: data.supportPhone ?? "",
    supportEmail: data.supportEmail ?? "", deliveryFee: String(data.deliveryFee ?? ""),
    securityDeposit: String(data.securityDeposit ?? ""), lateFee: String(data.lateFee ?? ""),
    autoApproveKyc: data.autoApproveKyc, maintenanceMode: data.maintenanceMode,
  };
}

function validate(form: ReturnType<typeof draftFrom>) {
  const errors: Partial<Record<Key, string>> = {};
  for (const key of ["company", "city"] as const) {
    if (!form[key].trim() || form[key].length > 120) errors[key] = "Enter 1 to 120 characters.";
  }
  const phone = form.supportPhone.trim();
  if (phone.length > 30 || !/^\+?[\d ()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, ""))) {
    errors.supportPhone = "Enter 7 to 15 digits with an optional country code.";
  }
  const email = form.supportEmail.trim();
  if (email.length > 120 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    errors.supportEmail = "Enter a valid support email address.";
  }
  for (const key of fees) {
    if (!/^(?:\d+|\d*\.\d{1,2})$/.test(form[key]) || Number(form[key]) > 99999999.99) {
      errors[key] = "Enter ₹0 to ₹99,999,999.99 with up to two decimal places.";
    }
  }
  return errors;
}

export function AdminSettings() {
  const { data, loading, error, refresh, save, saving, resetting, saveError } = useAdminSettings();
  const busy = loading || saving || resetting;
  const { theme, toggleTheme, canInstall, installApp } = useApp();
  const [draft, setDraft] = useState<ReturnType<typeof draftFrom> | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [submitted, setSubmitted] = useState<typeof draft>(null);
  const [source, setSource] = useState(data);
  if (source !== data) {
    setSource(data);
    setDraft(null);
    setDialog(null);
  }
  const form = draft ?? (data && draftFrom(data));
  const errors = form ? validate(form) : {};
  const payload: UpdateAdminSettingsRequest | null = form && typeof form.autoApproveKyc === "boolean" &&
    typeof form.maintenanceMode === "boolean" ? {
      company: form.company.trim(), city: form.city.trim(), supportPhone: form.supportPhone.trim(),
      supportEmail: form.supportEmail.trim(), deliveryFee: Number(form.deliveryFee),
      securityDeposit: Number(form.securityDeposit), lateFee: Number(form.lateFee),
      autoApproveKyc: form.autoApproveKyc, maintenanceMode: form.maintenanceMode,
    } : null;
  const changes = data && payload ? keys.filter(key => data[key] !== payload[key]) : [];
  const invalid = Object.keys(errors).length > 0;
  const dirty = !!draft && (changes.length > 0 || invalid);
  const canSave = dirty && !invalid && !!payload && !busy && !!data;

  function field(key: Input) {
    if (!form) return null;
    const numeric = fees.some(fee => fee === key);
    return <Field label={labels[key]} error={errors[key]} required>
      <input aria-label={labels[key]} aria-invalid={!!errors[key]} value={form[key]} required
        type={numeric ? "number" : key === "supportPhone" ? "tel" : key === "supportEmail" ? "email" : "text"}
        min={numeric ? 0 : undefined} max={numeric ? 99999999.99 : undefined} step={numeric ? "0.01" : undefined}
        maxLength={numeric ? undefined : key === "supportPhone" ? 30 : 120}
        onChange={e => setDraft({ ...form, [key]: e.target.value })} />
    </Field>;
  }

  function toggle(key: Flag) {
    if (!form) return null;
    const checked = form[key];
    return typeof checked === "boolean" ? <Toggle label={labels[key]} checked={checked}
      disabled={busy} loading={saving}
      onChange={enabled => enabled ? setDialog(key) : setDraft({ ...form, [key]: false })} />
      : <p>{labels[key]} unavailable. Refresh before saving.</p>;
  }

  function reload() {
    setDraft(null);
    refresh();
  }

  function confirm() {
    if (dialog === "refresh") reload();
    else if (dialog === "save") {
      if (canSave && payload) {
        setSubmitted(draft);
        save(payload);
      }
    } else if (dialog && form) setDraft({ ...form, [dialog]: true });
  }

  return <>
    <PageHeader eyebrow="System" title="Platform settings"
      subtitle="Manage your organisation, fees and verification settings."
      actions={<button className="btn btn-primary btn-sm" disabled={busy}
        onClick={() => dirty ? setDialog("refresh") : reload()}>
        <RefreshCcw size={14} className={loading ? "spin" : ""} /> Refresh Settings
      </button>} />
    <div className="grid-main-side">
      <div style={{display:"grid", gap:14, minWidth:0}} aria-busy={busy}>
        {loading ? <div className="card card-pad" role="status">Loading settings…</div>
          : !data ? <div className="card card-pad" role={error ? "alert" : "status"}>
            <h3>{error ? "Settings unavailable" : "No settings available"}</h3>
            <p className="muted" style={{margin:"8px 0 14px"}}>{error ?? "The server returned no configuration values."}</p>
            <button className="btn btn-ghost btn-sm" onClick={reload}>Retry</button>
          </div> : <form noValidate onSubmit={e => { e.preventDefault(); if (canSave) setDialog("save"); }}>
            <fieldset disabled={busy || !payload} style={{border:0, margin:0, padding:0, display:"grid", gap:14, minWidth:0}}>
              <section className="card">
                <div className="card-head"><h3>Organisation profile</h3><Settings size={16} /></div>
                <div className="card-body">
                  <div className="form-row">{field("company")}{field("city")}</div>
                  <div className="form-row">{field("supportPhone")}{field("supportEmail")}</div>
                </div>
              </section>
              <section className="card">
                <div className="card-head"><h3>Rental and payment settings</h3><Wallet size={16} /></div>
                <div className="card-body form-row">{field("securityDeposit")}{field("lateFee")}</div>
              </section>
              <section className="card">
                <div className="card-head"><h3>Delivery</h3><Truck size={16} /></div>
                <div className="card-body">{field("deliveryFee")}</div>
              </section>
              <section className="card">
                <div className="card-head"><h3>Security and system</h3><ShieldCheck size={16} /></div>
                <div className="card-body" style={{display:"grid",gap:18}}>
                  {toggle("autoApproveKyc")}{toggle("maintenanceMode")}
                </div>
              </section>
              {saveError && dirty && submitted === draft && <p role="alert">{saveError}</p>}
              <div className="row" style={{flexWrap:"wrap"}}>
                <button className="btn btn-primary" type="submit" disabled={!canSave}>
                  {saving ? <RefreshCcw size={14} className="spin" /> : <Save size={14} />}
                  {saving ? "Saving…" : "Save Settings"}
                </button>
                <button className="btn btn-ghost" type="button" disabled={!draft || saving} onClick={() => setDraft(null)}>Cancel Changes</button>
                {dirty && !saving && <small role="status">Unsaved changes</small>}
              </div>
            </fieldset>
          </form>}
        {data && <ResetSettings dirty={dirty} />}
        <ConfirmModal open={!!dialog} onClose={() => setDialog(null)} onConfirm={confirm}
          title={dialog === "save" ? "Save settings?" : dialog === "refresh" ? "Discard unsaved changes?" :
            dialog === "autoApproveKyc" ? "Enable automatic KYC approval?" : "Enable maintenance mode?"}
          message={dialog === "save" && payload ? changes.map(key => {
            const value = payload[key];
            const display = typeof value === "boolean" ? (value ? "Enabled" : "Disabled") : value;
            return labels[key] + " → " + display;
          }).join(" · ") :
            dialog === "refresh" ? "Refreshing will replace your edits with the latest server settings." :
            dialog === "autoApproveKyc" ? "Eligible KYC submissions may be approved without manual review under the server’s verification rules. Save settings to apply." :
            "Maintenance mode may interrupt customer and delivery person access. Save settings to apply."}
          confirmLabel={dialog === "save" ? "Save Settings" : dialog === "refresh" ? "Discard and Refresh" : "Enable"}
          tone={dialog === "save" ? "primary" : "danger"} />
      </div>
      <section className="card">
        <div className="card-head"><h3>Appearance</h3><Sparkles size={15} /></div>
        <div className="card-body">
          <div className="pref-row"><div><strong>{theme === "dark" ? "Dark" : "Light"} theme active</strong>
            <small>Saved on this device</small></div>
            <button className="btn btn-ghost btn-sm" onClick={toggleTheme}>{theme === "dark" ? "Light" : "Dark"}</button>
          </div>
          <div className="pref-row"><div><strong>Install PWA</strong><small>Add the dashboard to your home screen</small></div>
            <button className="btn btn-primary btn-sm" onClick={installApp}>{canInstall ? "Install" : "How to"}</button>
          </div>
        </div>
      </section>
    </div>
  </>;
}
