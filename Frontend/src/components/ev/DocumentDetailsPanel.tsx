import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  RotateCcw,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { WalletDocumentRecord } from "./DocumentWalletCard";

export type DocumentDetailsPanelProps = {
  doc: WalletDocumentRecord;
  index: number;
  total: number;
  isPulled: boolean;
  expandedAll: boolean;
  reduceMotion: boolean;
  onPrev: () => void;
  onNext: () => void;
  onReturn: () => void;
  onToggleExpandAll: () => void;
};

export function DocumentDetailsPanel({
  doc,
  index,
  total,
  isPulled,
  expandedAll,
  reduceMotion,
  onPrev,
  onNext,
  onReturn,
  onToggleExpandAll,
}: DocumentDetailsPanelProps) {
  const Icon = doc.icon;
  const DetailIcon = doc.detailIcon;
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="evdw-details" aria-live="polite">
      <div className="evdw-details-top">
        <span className="evdw-counter">
          Document {pad(index + 1)} of {pad(total)}
        </span>
        <div className="evdw-nav-btns">
          <button
            type="button"
            className="evdw-icon-btn"
            aria-label="Previous document"
            onClick={onPrev}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="evdw-icon-btn"
            aria-label="Next document"
            onClick={onNext}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={doc.id}
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div className="evdw-doc-head">
            <div className="evdw-doc-title-row">
              <span className="evdw-doc-icon" aria-hidden="true">
                <Icon size={20} strokeWidth={1.85} />
              </span>
              <h3>{doc.title}</h3>
            </div>
            <span className={`evdw-badge is-${doc.level}`}>{doc.badge}</span>
          </div>

          <p className="evdw-desc">{doc.description}</p>

          <div className="evdw-spec">
            <DetailIcon size={15} aria-hidden="true" />
            <span>{doc.detail}</span>
          </div>

          {doc.checklist && (
            <ul className="evdw-guidelines" aria-label={doc.checklist.heading}>
              {doc.checklist.items.map((item) => (
                <li key={item}>
                  <Check size={14} strokeWidth={2.3} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="evdw-actions">
        <Link to="/bikes" className="evdw-btn-primary">
          <span>Explore EV Bikes</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
        {isPulled && (
          <button type="button" className="evdw-btn-ghost" onClick={onReturn}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>Return to Wallet</span>
          </button>
        )}
        <button
          type="button"
          className="evdw-btn-ghost"
          aria-expanded={expandedAll}
          onClick={onToggleExpandAll}
        >
          <ListChecks size={14} aria-hidden="true" />
          <span>{expandedAll ? "Hide All Requirements" : `Expand All ${total} Requirements`}</span>
        </button>
      </div>
    </div>
  );
}
