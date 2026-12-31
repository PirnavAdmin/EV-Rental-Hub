import { useState } from "react";
import { Check, ClipboardCheck } from "lucide-react";
import type { WalletDocumentRecord } from "./DocumentWalletCard";

export type DocumentChecklistProps = {
  documents: WalletDocumentRecord[];
};

export function DocumentChecklist({ documents }: DocumentChecklistProps) {
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  const toggle = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const count = checkedIds.length;
  const pct = documents.length ? Math.round((count / documents.length) * 100) : 0;

  return (
    <div className="evdw-checklist" aria-labelledby="evdw-chk-title">
      <div className="evdw-chk-head">
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <ClipboardCheck size={17} style={{ color: "#eab308" }} aria-hidden="true" />
          <h3 id="evdw-chk-title">Rental Document Checklist</h3>
        </div>
        <span className="evdw-counter">
          {count} of {documents.length} prepared
        </span>
      </div>

      <div
        className="evdw-chk-bar"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${count} of ${documents.length} documents personally marked prepared`}
      >
        <div className="evdw-chk-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="evdw-chk-grid">
        {documents.map((doc) => {
          const done = checkedIds.includes(doc.id);
          return (
            <button
              key={doc.id}
              type="button"
              className={`evdw-chk-item${done ? " is-done" : ""}`}
              aria-pressed={done}
              onClick={() => toggle(doc.id)}
            >
              <span className="evdw-chk-box" aria-hidden="true">
                {done && <Check size={12} strokeWidth={2.8} />}
              </span>
              <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                <strong style={{ fontSize: 12.5, fontWeight: 600 }}>{doc.title}</strong>
                <span className={`evdw-badge is-${doc.level}`} style={{ alignSelf: "flex-start" }}>
                  {doc.badge}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="evdw-chk-disclaimer">
        This checklist is for personal preparation only and does not represent actual KYC verification.
      </p>
    </div>
  );
}
