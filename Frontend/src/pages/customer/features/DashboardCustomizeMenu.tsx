import { useEffect, useRef, useState } from "react";
import { Lock, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useApp } from "../../../context/AppContext";
import {
  DASHBOARD_SECTIONS,
  getDefaultPreferences,
  type DashboardPreferences,
  type OptionalSectionId,
} from "./useDashboardPreferences";

export function DashboardSectionToggle({
  label,
  description,
  icon: Icon,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="cw-pref-row">
      <span className="cw-pref-icon" aria-hidden="true">
        <Icon size={15} />
      </span>
      <span className="cw-pref-copy">
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <span className="cw-switch">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-label={`Show ${label}`}
        />
        <span className="cw-switch-track" aria-hidden="true">
          <i />
        </span>
      </span>
    </label>
  );
}

export function DashboardCustomizeMenu({
  prefs,
  onSave,
  onReset,
}: {
  prefs: DashboardPreferences;
  onSave: (next: DashboardPreferences) => boolean;
  onReset: () => boolean;
}) {
  const { toast } = useApp();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DashboardPreferences>(prefs);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(prefs);
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, prefs]);

  const toggle = (id: OptionalSectionId, val: boolean) =>
    setDraft((prev) => ({ ...prev, [id]: val }));

  const apply = () => {
    const ok = onSave(draft);
    setOpen(false);
    if (ok) {
      toast(
        "success",
        "Dashboard updated",
        "Your section preferences are saved on this device.",
      );
    } else {
      toast(
        "warning",
        "Applied for this session",
        "Browser storage is unavailable, so changes may reset on refresh.",
      );
    }
  };

  const reset = () => {
    const defaults = getDefaultPreferences();
    setDraft(defaults);
    const ok = onReset();
    setOpen(false);
    toast(
      ok ? "success" : "info",
      "Reset to default",
      "All dashboard sections are now visible.",
    );
  };

  const hiddenCount = DASHBOARD_SECTIONS.filter((s) => !prefs[s.id]).length;

  return (
    <div className="cw-cust-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`btn btn-ghost btn-sm cw-cust-trigger ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <SlidersHorizontal size={14} aria-hidden="true" />
        <span>Customize</span>
        {hiddenCount > 0 && (
          <b className="cw-cust-dot" title={`${hiddenCount} hidden`}>
            {hiddenCount}
          </b>
        )}
      </button>

      {open && (
        <>
          <div
            className="cw-cust-scrim"
            aria-hidden="true"
            onClick={() => setOpen(false)}
          />
          <div
            className="cw-cust-panel"
            role="dialog"
            aria-modal="false"
            aria-labelledby="cw-cust-title"
          >
            <div className="cw-cust-head">
              <div>
                <h3 id="cw-cust-title">Customize Dashboard</h3>
                <p>Choose what you want to see on your dashboard.</p>
              </div>
              <button
                type="button"
                className="icon-btn soft"
                aria-label="Close customize menu"
                onClick={() => setOpen(false)}
              >
                <X size={15} />
              </button>
            </div>

            <div className="cw-cust-essential">
              <Lock size={12} aria-hidden="true" />
              <span>
                Always visible: Active rental, pending payments, upcoming pickup/return,
                booking alerts &amp; SOS.
              </span>
            </div>

            <div className="cw-cust-list">
              {DASHBOARD_SECTIONS.map((s) => (
                <DashboardSectionToggle
                  key={s.id}
                  label={s.label}
                  description={s.description}
                  icon={s.icon}
                  checked={draft[s.id]}
                  onChange={(val) => toggle(s.id, val)}
                />
              ))}
            </div>

            <div className="cw-cust-foot">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={reset}
              >
                <RotateCcw size={13} aria-hidden="true" /> Reset to Default
              </button>
              <div className="cw-cust-foot-right">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setOpen(false)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={apply}
                >
                  Apply Changes
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
