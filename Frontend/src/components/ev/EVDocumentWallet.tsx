/*
 * EVDocumentWallet — Midnight Black Leather 3D Document Holder with Electric-Yellow Stitching.
 * Original MIT-safe motion/react component (zero framer-motion, zero Face ID / payment card code).
 */
import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import {
  DocumentWalletCard,
  type WalletDocumentRecord,
} from "./DocumentWalletCard";
import { DocumentDetailsPanel } from "./DocumentDetailsPanel";
import { DocumentChecklist } from "./DocumentChecklist";
import "./EVDocumentWallet.css";

export type EVDocumentWalletProps = {
  documents: WalletDocumentRecord[];
  activeLevel?: "mandatory" | "conditional" | "optional" | null;
};

function useWalletMetrics() {
  const read = () => {
    if (typeof window === "undefined") {
      return { width: 1440, fine: true };
    }
    return {
      width: window.innerWidth,
      fine: window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches ?? false,
    };
  };
  const [m, setM] = useState(read);
  useEffect(() => {
    const sync = () => setM(read());
    sync();
    window.addEventListener("resize", sync, { passive: true });
    return () => window.removeEventListener("resize", sync);
  }, []);
  const narrow = m.width <= 640;
  return {
    walletHeight: narrow ? (m.width <= 360 ? 344 : 356) : 384,
    cardHeight: narrow ? 116 : 128,
    baseBottom: narrow ? 70 : 78,
    peekStep: narrow ? 24 : 28,
    canHover: m.fine,
  };
}

export function EVDocumentWallet({
  documents,
  activeLevel = null,
}: EVDocumentWalletProps) {
  const reduceMotion = usePrefersReducedMotion();
  const { walletHeight, cardHeight, baseBottom, peekStep, canHover } =
    useWalletMetrics();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [displayIndex, setDisplayIndex] = useState(0);
  const [expandedAll, setExpandedAll] = useState(false);

  const total = documents.length;
  const safeIndex = total > 0 ? Math.min(displayIndex, total - 1) : 0;
  const activeDoc = documents[safeIndex];

  useEffect(() => {
    if (!selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedId(null);
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        const next = (safeIndex + 1) % total;
        setDisplayIndex(next);
        setSelectedId(documents[next].id);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        const prev = (safeIndex - 1 + total) % total;
        setDisplayIndex(prev);
        setSelectedId(documents[prev].id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, safeIndex, total, documents]);

  if (total === 0 || !activeDoc) return null;

  const handleSelect = (id: string) => {
    const idx = documents.findIndex((d) => d.id === id);
    if (idx !== -1) {
      setDisplayIndex(idx);
      setSelectedId(id);
    }
  };

  const handlePrev = () => {
    const prev = (safeIndex - 1 + total) % total;
    setDisplayIndex(prev);
    setSelectedId(documents[prev].id);
  };

  const handleNext = () => {
    const next = (safeIndex + 1) % total;
    setDisplayIndex(next);
    setSelectedId(documents[next].id);
  };

  const showAllGrid = reduceMotion || expandedAll;

  return (
    <div>
      {!reduceMotion && (
        <div className="evdw-root">
          <DocumentDetailsPanel
            doc={activeDoc}
            index={safeIndex}
            total={total}
            isPulled={selectedId !== null}
            expandedAll={expandedAll}
            reduceMotion={reduceMotion}
            onPrev={handlePrev}
            onNext={handleNext}
            onReturn={() => setSelectedId(null)}
            onToggleExpandAll={() => setExpandedAll((v) => !v)}
          />

          <div className="evdw-stage">
            <div
              className="evdw-wallet"
              role="group"
              aria-label="Interactive EV Rental Document Wallet"
            >
              <div className="evdw-wallet-back" aria-hidden="true" />

              {documents.map((doc, idx) => (
                <DocumentWalletCard
                  key={doc.id}
                  doc={doc}
                  index={idx}
                  total={total}
                  walletHeight={walletHeight}
                  cardHeight={cardHeight}
                  baseBottom={baseBottom}
                  peekStep={peekStep}
                  selected={selectedId === doc.id}
                  anySelected={selectedId !== null}
                  dimmed={Boolean(activeLevel && doc.level !== activeLevel)}
                  canHover={canHover}
                  reduceMotion={reduceMotion}
                  onSelect={handleSelect}
                  onReturn={() => setSelectedId(null)}
                />
              ))}

              <div
                className={`evdw-pocket${selectedId ? " has-active" : ""}`}
                aria-hidden="true"
              >
                <div className="evdw-cutout" />
                <div className="evdw-stitch" />
                <div className="evdw-emboss">
                  <span className="evdw-emboss-mark">
                    <Zap size={13} fill="currentColor" strokeWidth={2} />
                  </span>
                  <span>EV RENTAL HUB</span>
                </div>
                <div className="evdw-emboss-sub">DOCUMENT WALLET</div>
              </div>
            </div>

            <span className="evdw-hint">
              Tap, click, or drag a card upward to explore document requirements.
            </span>

            <div className="evdw-chips" role="group" aria-label="Quick select document">
              {documents.map((doc, idx) => (
                <button
                  key={doc.id}
                  type="button"
                  className={`evdw-chip${safeIndex === idx ? " is-active" : ""}`}
                  aria-pressed={safeIndex === idx}
                  onClick={() =>
                    selectedId === doc.id ? setSelectedId(null) : handleSelect(doc.id)
                  }
                >
                  {doc.title.replace("Passport Size Photograph", "Passport Photo")}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showAllGrid && (
        <div
          className="evdw-all-grid"
          aria-label="All rental document requirements"
        >
          {documents.map((doc) => {
            const Icon = doc.icon;
            return (
              <article key={doc.id} className="evdw-all-card">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <Icon size={16} style={{ color: "#eab308" }} aria-hidden="true" />
                    <h4>{doc.title}</h4>
                  </span>
                  <span className={`evdw-badge is-${doc.level}`}>{doc.badge}</span>
                </div>
                <p>{doc.description}</p>
                <div style={{ fontSize: 11.5, color: "var(--muted, #8f8f99)" }}>
                  {doc.detail}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <DocumentChecklist documents={documents} />
    </div>
  );
}

export default EVDocumentWallet;
