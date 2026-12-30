import React, { useEffect, useId, useMemo, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { effects, useEntrance } from "./motion";
import { createPortal } from "react-dom";
import { AlertTriangle, Bike, CheckCircle2, ChevronLeft, ChevronRight, Info, Loader2, Moon, Search, ShieldCheck, Sun, X, Zap } from "lucide-react";
import { useApp, type Toast } from "../context/AppContext";

export function Logo({ compact = false, invert = false }: { compact?: boolean; invert?: boolean }) {
  return (
    <div className={`brand ${invert ? "brand-invert" : ""} ${compact ? "brand-compact" : ""}`}>
      <span className="brand-mark"><Zap size={20} strokeWidth={2.6} fill="currentColor" /></span>
      <span className="brand-text">
        <b>EV<span> RENTAL</span> HUB</b>
        {!compact && <small>Ride smart · Hyderabad</small>}
      </span>
    </div>
  );
}

const toneMap: Record<string, string> = {
  "in stock": "success", "low stock": "warning", "out of stock": "danger",
  successful: "success", processing: "info", refunded: "refunded",
  available: "success", online: "success", active: "success", paid: "success", verified: "success", completed: "success",
  passed: "success", resolved: "success", approved: "success", present: "success", open: "success",
  rented: "info", "on task": "info", "in progress": "info", upcoming: "info", accepted: "info", "in review": "info",
  reserved: "warning", pending: "warning", busy: "warning", late: "warning", "needs attention": "warning", "quality check": "warning", reported: "warning", overdue: "warning",
  maintenance: "danger", cancelled: "danger", failed: "danger", rejected: "danger", blocked: "danger", declined: "danger", high: "danger", offline: "neutral",
};

export function StatusBadge({ status, dot = true }: { status: string; dot?: boolean }) {
  const tone = toneMap[status.toLowerCase()] || "neutral";
  return (
    <span className={`status status-${tone}`}>
      {dot && <i />}
      {status}
    </span>
  );
}

export function StatCard({
  label, value, icon: Icon, delta, hint, accent = "yellow", onClick,
}: {
  label: string; value: React.ReactNode; icon: React.ElementType; delta?: string; hint?: string; accent?: "yellow" | "green" | "dark" | "red" | "blue"; onClick?: () => void;
}) {
  return (
    <button type="button" className={`stat-card accent-${accent}`} onClick={onClick} tabIndex={onClick ? 0 : -1}>
      <span className="stat-icon"><Icon size={19} /></span>
      <span className="stat-copy">
        <span className="stat-label">{label}</span>
        <strong className="stat-value" key={typeof value === "string" || typeof value === "number" ? value : undefined}>{value}</strong>
        {(delta || hint) && (
          <span className="stat-foot">
            {delta && <em className={delta.startsWith("-") ? "down" : ""}>{delta}</em>}
            {hint && <span>{hint}</span>}
          </span>
        )}
      </span>
    </button>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: string; title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function SectionHead({ eyebrow, title, subtitle, center = false, action }: { eyebrow?: string; title: string; subtitle?: string; center?: boolean; action?: React.ReactNode }) {
  return (
    <div className={`section-head ${center ? "center" : ""}`}>
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Modal({
  open, onClose, title, subtitle, children, footer, size = "md", icon: Icon,
}: {
  open: boolean; onClose: () => void; title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; size?: "sm" | "md" | "lg" | "xl"; icon?: React.ElementType;
}) {
  const dialog = React.useRef<HTMLDivElement>(null);
  const close = React.useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open || !dialog.current) return;
    const panel = dialog.current;
    panel.inert = false;
    const trigger = document.activeElement;
    if (!panel.contains(trigger)) panel.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      const dialogs = document.querySelectorAll(".modal-root");
      if (dialogs[dialogs.length - 1] !== panel || e.defaultPrevented) return;
      if (e.key === "Escape") { e.preventDefault(); close.current(); }
      if (e.key !== "Tab") return;
      const controls = [...panel.querySelectorAll<HTMLElement>(
        'button:enabled, a[href], input:enabled, select:enabled, textarea:enabled, summary, [tabindex="0"]'
      )].filter(el => el.getClientRects().length && el.tabIndex >= 0);
      const first = controls[0] ?? panel;
      const last = controls[controls.length - 1] ?? panel;
      if (!panel.contains(document.activeElement) || document.activeElement === panel ||
          document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      panel.inert = true;
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [open]);
  return createPortal(
    <AnimatePresence>{open && <motion.div ref={dialog} tabIndex={-1} variants={effects.fade}
      initial="hidden" animate="visible" exit="exit" className="modal-root" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-backdrop" onMouseDown={onClose} />
      <motion.div variants={effects.modal} className={`modal-panel modal-${size}`}>
        <div className="modal-head">
          <div className="modal-title-wrap">
            {Icon && <span className="modal-icon"><Icon size={19} /></span>}
            <div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </motion.div>
    </motion.div>}</AnimatePresence>,
    document.body,
  );
}

export function ConfirmModal({
  open, onClose, onConfirm, title = "Are you sure?", message, confirmLabel = "Confirm", tone = "danger",
}: { open: boolean; onClose: () => void; onConfirm: () => void; title?: string; message: string; confirmLabel?: string; tone?: "danger" | "primary" }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" icon={AlertTriangle}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className={`btn ${tone === "danger" ? "btn-danger" : "btn-primary"}`} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button></>}>
      <p className="modal-message">{message}</p>
    </Modal>
  );
}

export function HandoverOtpInput({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return <Field label="Customer verification OTP" required error={value && value.length !== 4 ? "Enter all four digits." : undefined} hint="Ask the customer for the four-digit handover code.">
    <input type="password" inputMode="numeric" autoComplete="off" maxLength={4}
      pattern="[0-9]{4}" required value={value} onChange={e => {
        if (/^\d{0,4}$/.test(e.target.value)) onChange(e.target.value);
      }}/>
  </Field>;
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  const icons = { success: CheckCircle2, error: X, info: Info, warning: AlertTriangle };
  return createPortal(
    <div className="toast-stack" aria-live="polite">
      <AnimatePresence>{toasts.map((t: Toast) => {
        const Icon = icons[t.kind];
        return (
          <motion.div variants={effects.right} initial="hidden" animate="visible" exit="exit" key={t.id} className={`toast toast-${t.kind}`}>
            <span className="toast-icon"><Icon size={17} /></span>
            <div><strong>{t.title}</strong>{t.message && <p>{t.message}</p>}</div>
            <button onClick={() => dismissToast(t.id)} aria-label="Dismiss"><X size={14} /></button>
          </motion.div>
        );
      })}</AnimatePresence>
    </div>,
    document.body,
  );
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useApp();
  return (
    <button className={`icon-btn theme-toggle ${compact ? "compact" : ""}`} onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`} title="Toggle theme">
      {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
    </button>
  );
}

export function Field({ label, hint, error, children, htmlFor, required }: { label: string; hint?: string; error?: string; children: React.ReactNode; htmlFor?: string; required?: boolean }) {
  return (
    <label className="field" htmlFor={htmlFor}>
      <span className="field-label">{label}{required && <i>*</i>}</span>
      {children}
      {error ? <span className="form-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…", id }: { value: string; onChange: (v: string) => void; placeholder?: string; id?: string }) {
  return (
    <div className="search-input">
      <Search size={16} />
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      {value && <button onClick={() => onChange("")} aria-label="Clear search"><X size={14} /></button>}
    </div>
  );
}

export function ProgressBar({ value, tone = "green", label }: { value: number; tone?: "green" | "yellow" | "red"; label?: string }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className="progress-wrap">
      <div className="progress-track"><span className={`progress-fill ${tone}`} style={{ width: `${safe}%` }} /></div>
      {label && <span className="progress-label">{label}</span>}
    </div>
  );
}

export function BatteryRing({ value, size = 92, label = "Battery" }: { value: number; size?: number; label?: string }) {
  const safe = Math.max(0, Math.min(100, value));
  const color = safe > 60 ? "var(--green)" : safe > 30 ? "var(--yellow-dark)" : "var(--red)";
  return (
    <div className="battery-ring" style={{ width: size, height: size, background: `conic-gradient(${color} ${safe * 3.6}deg, var(--track) 0deg)` }}>
      <div className="battery-ring-inner">
        <b>{safe}%</b>
        <small>{label}</small>
      </div>
    </div>
  );
}

export function EmptyState({ title, message, action, icon: Icon = Bike }: { title: string; message: string; action?: React.ReactNode; icon?: React.ElementType }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon size={26} /></span>
      <h3>{title}</h3>
      <p>{message}</p>
      {action}
    </div>
  );
}

export function LoadingState({ label = "Loading demo data…" }: { label?: string }) {
  return (
    <div className="skeleton-grid" aria-busy="true">
      <div className="skeleton-loader"><Loader2 size={20} className="spin" /> {label}</div>
      <div className="skeleton-card" /><div className="skeleton-card" /><div className="skeleton-card" />
    </div>
  );
}

export function TableSkeleton({ label }: { label: string }) {
  return <div className="table-placeholder" role="status">
    <span><Loader2 size={16} className="spin" /> {label}</span>
    {[0,1,2,3].map(i => <div key={i} aria-hidden="true" className="skeleton-card" />)}
  </div>;
}

export function DataTable<T extends { id: string }>({
  columns, rows, empty, pageSize = 8, rowKey,
}: {
  columns: { key: string; label: string; render: (row: T) => React.ReactNode; width?: string }[];
  rows: T[]; empty?: React.ReactNode; pageSize?: number; rowKey?: (row: T) => string;
}) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const tableBody = useEntrance<HTMLTableSectionElement>(page);
  useEffect(() => { if (page > pages) setPage(1); }, [page, pages]);
  const visible = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page, pageSize]);
  if (!rows.length) return <>{empty || <EmptyState title="Nothing here yet" message="Records will appear here once created." />}</>;
  return (
    <div className="table-shell">
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable results">
        <table className="data-table">
          <thead><tr>{columns.map((c) => <th key={c.key} style={{ width: c.width }}>{c.label}</th>)}</tr></thead>
          <tbody ref={tableBody}>
            {visible.map((row) => (
              <tr key={rowKey ? rowKey(row) : row.id}>
                {columns.map((c) => <td key={c.key} data-label={c.label}>{c.render(row)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="table-pagination">
          <span>{rows.length} records · Page {page} of {pages}</span>
          <div>
            <button className="icon-btn" disabled={page === 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
            <button className="icon-btn" disabled={page === pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Tabs({ tabs, active, onChange }: { tabs: { id: string; label: string; count?: number }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={active === t.id} className={active === t.id ? "active" : ""} onClick={() => onChange(t.id)}>
          {t.label}{typeof t.count === "number" && <span>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  loading?: boolean;
  ariaLabel?: string;
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
  size = "md",
  loading = false,
  ariaLabel,
}: ToggleProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const reduced = useReducedMotion();
  const isDisabled = disabled || loading;
  const springTransition = reduced
    ? { duration: 0 }
    : { type: "spring" as const, visualDuration: 0.2, bounce: 0.2 };

  return (
    <div className={`ev-toggle-row ${isDisabled ? "is-disabled" : ""}`}>
      {label && (
        <label
          id={labelId}
          htmlFor={id}
          className="ev-toggle-label"
        >
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-busy={loading || undefined}
        aria-labelledby={label ? labelId : undefined}
        aria-label={!label ? ariaLabel ?? "Toggle setting" : undefined}
        disabled={isDisabled}
        className={`ev-toggle-switch ev-toggle--${size} ${checked ? "is-on" : "is-off"}`}
        style={{ justifyContent: checked ? "flex-end" : "flex-start" }}
        onClick={() => {
          if (!isDisabled) onChange(!checked);
        }}
      >
        <motion.span
          layout={!reduced}
          transition={springTransition}
          whileTap={isDisabled || reduced ? undefined : { scale: 0.94 }}
          className="ev-toggle-thumb"
          aria-hidden="true"
        >
          {loading ? (
            <Loader2 size={size === "sm" ? 10 : 12} className="spin" />
          ) : (
            <span className={`ev-toggle-glyph ${checked ? "is-on" : "is-off"}`} />
          )}
        </motion.span>
      </button>
    </div>
  );
}

export function DemoNotice({ children, compact = false }: { children?: React.ReactNode; compact?: boolean }) {
  return (
    <div className={`demo-notice ${compact ? "compact" : ""}`}>
      <ShieldCheck size={compact ? 14 : 16} />
      <span>{children || "This section contains demo features. SOS call links open your device’s dialer."}</span>
    </div>
  );
}

export function SectionError({ onRetry }: { onRetry?: () => void }) {
  return <EmptyState title="Something went wrong" message="We couldn't load this section. Your stored demo data is safe." action={onRetry ? <button className="btn btn-secondary" onClick={onRetry}>Try again</button> : undefined} icon={AlertTriangle} />;
}
