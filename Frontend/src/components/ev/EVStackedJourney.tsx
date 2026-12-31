import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, type LucideIcon } from "lucide-react";
import StackedSections from "@/components/animata/stacked-sections/stacked-sections";

export type JourneyCardAction = {
  label: string;
  to?: string;
  href?: string;
  onClick?: () => void;
};

export type EVJourneyStep = {
  id: string;
  step: string;
  label: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  imagePosition?: string;
  icon: LucideIcon;
  highlights?: string[];
  action?: JourneyCardAction;
  note?: string;
};

export type EVStackedJourneyProps = {
  id?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  steps: EVJourneyStep[];
  alt?: boolean;
  stickyTopOffset?: number;
  stackOffset?: number;
  scrollRunway?: string;
  minScale?: number;
};

function JourneyAction({ action }: { action: JourneyCardAction }) {
  const inner = (
    <>
      <span>{action.label}</span>
      <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
    </>
  );
  if (action.to) {
    return (
      <Link to={action.to} className="evj-cta" onClick={action.onClick}>
        {inner}
      </Link>
    );
  }
  if (action.href) {
    return (
      <a href={action.href} className="evj-cta" onClick={action.onClick}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" className="evj-cta" onClick={action.onClick}>
      {inner}
    </button>
  );
}

export function EVStackedJourney({
  id,
  eyebrow,
  title,
  subtitle,
  steps,
  alt = false,
  stickyTopOffset = 74,
  stackOffset,
  scrollRunway = "0px",
  minScale = 0.89,
}: EVStackedJourneyProps) {
  const [activeStep, setActiveStep] = useState(1);
  const [hoveredStep, setHoveredStep] = useState<number | null>(null);
  const displayedStep = hoveredStep ?? activeStep;

  return (
    <section
      id={id}
      className={`evj-section${alt ? " is-alt" : ""}`}
      aria-labelledby={id ? `${id}-heading` : undefined}
      onPointerLeave={() => setHoveredStep(null)}
    >
      <div className="container">
        <div className="evj-head">
          <div>
            <div className="evj-eyebrow">{eyebrow}</div>
            <h2 id={id ? `${id}-heading` : undefined}>{title}</h2>
            <p className="evj-sub">{subtitle}</p>
          </div>
          {steps.length > 1 && (
            <div className="evj-progress-pill" aria-live="polite">
              <span>
                Step {displayedStep} of {steps.length}
              </span>
              <div className="evj-progress-dots" aria-hidden="true">
                {steps.map((s, idx) => (
                  <span
                    key={s.id}
                    className={idx + 1 === displayedStep ? "is-active" : undefined}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <StackedSections
          stickyTopOffset={stickyTopOffset}
          stackOffset={stackOffset}
          scrollRunway={scrollRunway}
          minScale={minScale}
          onActiveStepChange={setActiveStep}
        >
          {steps.map((s, idx) => {
            const Icon = s.icon;
            const toneClass = `is-tone-${(idx % 4) + 1}`;
            const isHovered = hoveredStep === idx + 1;
            const isDimmed = hoveredStep !== null && !isHovered;
            return (
              <article
                key={s.id}
                className={`evj-card ${toneClass}${isHovered ? " is-hovered" : ""}${isDimmed ? " is-dimmed" : ""}`}
                onPointerEnter={() => setHoveredStep(idx + 1)}
              >
                <div className="evj-copy">
                  <div className="evj-top-row">
                    <span className="evj-step-badge">
                      <span className="evj-step-icon" aria-hidden="true">
                        <Icon size={15} strokeWidth={1.8} />
                      </span>
                      <span>
                        {s.step} · {s.label}
                      </span>
                    </span>
                    <span className="evj-num" aria-hidden="true">
                      {s.step}
                    </span>
                  </div>

                  <div className="evj-body">
                    <h3>{s.title}</h3>
                    <p>{s.description}</p>
                    {s.highlights && s.highlights.length > 0 && (
                      <div className="evj-highlights">
                        {s.highlights.map((h) => (
                          <span key={h} className="evj-chip">
                            {h}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    {s.action && (
                      <div className="evj-actions">
                        <JourneyAction action={s.action} />
                      </div>
                    )}
                    {s.note && <div className="evj-note">{s.note}</div>}
                  </div>
                </div>

                <div className="evj-media">
                  <img
                    src={s.image}
                    alt={s.imageAlt}
                    loading="lazy"
                    decoding="async"
                    style={
                      s.imagePosition ? { objectPosition: s.imagePosition } : undefined
                    }
                  />
                </div>
              </article>
            );
          })}
        </StackedSections>
      </div>
    </section>
  );
}

export default EVStackedJourney;
