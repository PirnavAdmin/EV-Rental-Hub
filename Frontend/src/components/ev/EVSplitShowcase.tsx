import { useState } from "react";
import ScrollSplitCards from "@/components/animata/scroll-split-cards/ScrollSplitCards";
import type { SplitCardItem } from "@/components/animata/scroll-split-cards/SplitPanel";

export type EVSplitShowcaseProps = {
  id?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  imagePosition?: string;
  items: SplitCardItem[];
  alt?: boolean;
  length?: number;
  stickyOffset?: number;
  stagger?: number;
};

const PHASES = ["Explore", "Discover", "Experience"] as const;

export function EVSplitShowcase({
  id,
  eyebrow,
  title,
  subtitle,
  image,
  imageAlt,
  imagePosition = "center 48%",
  items,
  alt = false,
  length = 2.6,
  stickyOffset = 74,
  stagger = 0.06,
}: EVSplitShowcaseProps) {
  const [phase, setPhase] = useState<0 | 1 | 2>(0);
  const [pinnedOpen, setPinnedOpen] = useState<boolean | undefined>(undefined);

  return (
    <section
      id={id}
      className={`ssc-section${alt ? " is-alt" : ""}`}
      aria-labelledby={id ? `${id}-heading` : undefined}
    >
      <div className="container">
        <div className="ssc-head">
          <div>
            <div className="ssc-eyebrow">{eyebrow}</div>
            <h2 id={id ? `${id}-heading` : undefined}>{title}</h2>
            <p className="ssc-sub">{subtitle}</p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              className="ssc-toggle-btn"
              onClick={() => setPinnedOpen((prev) => (prev === undefined ? true : !prev))}
              aria-pressed={phase === 2}
            >
              {phase === 2 ? "Show photo" : "Flip cards"}
            </button>
            <div className="ssc-phases" aria-hidden="true">
              {PHASES.map((label, idx) => (
                <span
                  key={label}
                  className={`ssc-phase-item${phase === idx ? " is-active" : ""}`}
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <ScrollSplitCards
        items={items}
        image={image}
        imageAlt={imageAlt}
        imagePosition={imagePosition}
        length={length}
        stickyOffset={stickyOffset}
        stagger={stagger}
        revealed={pinnedOpen}
        onRevealedChange={(open) => {
          if (pinnedOpen !== undefined) setPinnedOpen(undefined);
          if (!open) setPhase(0);
        }}
        onPhaseChange={setPhase}
      />
    </section>
  );
}

export default EVSplitShowcase;
