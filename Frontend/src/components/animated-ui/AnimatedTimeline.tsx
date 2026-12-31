/**
 * AnimatedTimeline — adapted from Animata Animated Timeline
 * Source reference: https://animata.design/docs/list/animatedtimeline
 * Author attribution: VishalKumar03__ (Animata, MIT)
 * Enhancements: separates real event status from temporary hover/focus highlight,
 * supports vertical & horizontal desktop layouts, capped 80ms stagger (max ~400ms),
 * scaleY / scaleX GPU connector animation, typed statuses, and reduced-motion support.
 */
import { type KeyboardEvent, type ReactNode, useEffect, useState } from "react";
import clsx from "clsx";
import { Check, Clock3, X } from "lucide-react";
import "./animated-ui.css";

export type TimelineEventStatus =
  | "completed"
  | "current"
  | "pending"
  | "failed"
  | "cancelled";

export interface TimelineEvent {
  /** Stable unique event identifier. */
  id: string;
  /** Short event title. */
  title: string;
  /** Optional supporting description. */
  description?: string;
  /** Optional preformatted timestamp (IST/localized by caller). */
  date?: string;
  /** Actual workflow status — never inferred from hover or index alone. */
  status: TimelineEventStatus;
  /** Optional custom icon rendered inside the status dot. */
  icon?: ReactNode;
}

export interface AnimatedTimelineProps {
  events: readonly TimelineEvent[];
  /** Layout orientation on desktop (horizontal stacks vertically <= 720px). */
  orientation?: "vertical" | "horizontal";
  /** Show compact text status badges alongside color dots. Default true. */
  showStatusBadge?: boolean;
  /** Optional initial highlighted index (clamped safely; never mutates status). */
  initialHighlightedIndex?: number | null;
  /** Optional read-only selection callback (must not mutate status implicitly). */
  onSelectEvent?: (event: TimelineEvent, index: number) => void;
  /** Optional custom body renderer. */
  renderEvent?: (event: TimelineEvent, index: number) => ReactNode;
  /** Accessible timeline name. */
  ariaLabel?: string;
  /** Fallback text when events is empty. */
  emptyMessage?: string;
  className?: string;
}

const DOT_DURATION_MS = 120;
const LINE_DURATION_MS = 150;
const STAGGER_MS = 80;
const LINE_OFFSET_MS = 40;
const MAX_STAGGER_MS = 400;

const STATUS_LABEL: Record<TimelineEventStatus, string> = {
  completed: "Completed",
  current: "In progress",
  pending: "Pending",
  failed: "Failed",
  cancelled: "Cancelled",
};

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function AnimatedTimeline({
  events,
  orientation = "vertical",
  showStatusBadge = true,
  initialHighlightedIndex = null,
  onSelectEvent,
  renderEvent,
  ariaLabel = "Timeline",
  emptyMessage = "No timeline events recorded",
  className,
}: AnimatedTimelineProps) {
  const [prefersReduced, setPrefersReduced] = useState(getInitialReducedMotion);
  const [entered, setEntered] = useState(() => getInitialReducedMotion());

  const clampIndex = (idx: number | null | undefined): number | null => {
    if (idx == null || !Number.isInteger(idx) || idx < 0 || idx >= events.length) {
      return null;
    }
    return idx;
  };

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(() =>
    clampIndex(initialHighlightedIndex),
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setPrefersReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (prefersReduced) {
      setEntered(true);
      return;
    }
    const id = window.requestAnimationFrame(() => setEntered(true));
    return () => window.cancelAnimationFrame(id);
  }, [prefersReduced]);

  // Safely clear highlight if dynamic event removal invalidates it.
  useEffect(() => {
    setHoveredIndex((prev) => (prev != null && prev >= events.length ? null : prev));
  }, [events.length]);

  if (!events.length) {
    return (
      <div className={clsx("evui-root", className)} role="region" aria-label={ariaLabel}>
        <div className="evui-empty">{emptyMessage}</div>
      </div>
    );
  }

  const isHorizontal = orientation === "horizontal";

  return (
    <ol
      className={clsx(
        "evui-root evui-tl",
        isHorizontal && "is-horizontal",
        className,
      )}
      aria-label={ariaLabel}
      style={{ listStyle: "none", margin: 0, padding: 0 }}
      onMouseLeave={() => setHoveredIndex(null)}
    >
      {events.map((event, index) => {
        const isLast = index === events.length - 1;
        const isHighlighted = hoveredIndex === index;
        const dotDelay = prefersReduced ? 0 : Math.min(index * STAGGER_MS, MAX_STAGGER_MS);
        const lineDelay = prefersReduced
          ? 0
          : Math.min(index * STAGGER_MS + LINE_OFFSET_MS, MAX_STAGGER_MS + LINE_OFFSET_MS);

        // Connector fill strictly reflects actual completed/failed/current progression — NEVER hover.
        const lineFilled =
          event.status === "completed" || event.status === "failed";
        const lineScale = !entered
          ? 0
          : lineFilled
            ? 1
            : 0;
        const interactive = typeof onSelectEvent === "function";

        const handleKey = (e: KeyboardEvent<HTMLLIElement>) => {
          if (!interactive) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectEvent(event, index);
          }
        };

        const dotIcon =
          event.icon ??
          (event.status === "completed" ? (
            <Check size={9} strokeWidth={2.5} aria-hidden="true" />
          ) : event.status === "failed" ? (
            <X size={9} strokeWidth={2.5} aria-hidden="true" />
          ) : event.status === "current" ? (
            <Clock3 size={8} strokeWidth={2.2} aria-hidden="true" />
          ) : null);

        return (
          <li
            key={event.id}
            className={clsx("evui-tl-item", interactive && "is-interactive")}
            tabIndex={interactive ? 0 : undefined}
            role={interactive ? "button" : undefined}
            aria-current={event.status === "current" ? "step" : undefined}
            onMouseEnter={() => setHoveredIndex(index)}
            onFocus={() => setHoveredIndex(index)}
            onBlur={() => setHoveredIndex((prev) => (prev === index ? null : prev))}
            onClick={interactive ? () => onSelectEvent(event, index) : undefined}
            onKeyDown={handleKey}
          >
            <div className="evui-tl-rail" aria-hidden="true">
              {!isLast && (
                <div className="evui-tl-line">
                  <div
                    className={clsx(
                      "evui-tl-line-fill",
                      event.status === "failed" && "is-failed",
                      event.status === "current" && "is-current",
                    )}
                    style={{
                      transform: isHorizontal
                        ? `scaleX(${lineScale})`
                        : `scaleY(${lineScale})`,
                      transitionDuration: prefersReduced ? "0ms" : `${LINE_DURATION_MS}ms`,
                      transitionDelay: `${lineDelay}ms`,
                    }}
                  />
                </div>
              )}

              <div
                className={clsx(
                  "evui-tl-dot",
                  `is-${event.status}`,
                  isHighlighted && "is-highlighted",
                )}
                style={{
                  transitionDuration: prefersReduced ? "0ms" : `${DOT_DURATION_MS}ms`,
                  transitionDelay: `${dotDelay}ms`,
                }}
              >
                {dotIcon}
              </div>
            </div>

            <div className="evui-tl-body">
              {renderEvent ? (
                renderEvent(event, index)
              ) : (
                <>
                  <div className="evui-tl-head">
                    <span
                      className={clsx(
                        "evui-tl-title",
                        `is-${event.status}`,
                        isHighlighted && "is-highlighted",
                      )}
                      style={{
                        transitionDuration: prefersReduced ? "0ms" : `${DOT_DURATION_MS}ms`,
                      }}
                    >
                      {event.title}
                    </span>

                    <span className="evui-tl-meta">
                      {event.date && <span className="evui-tl-date">{event.date}</span>}
                      {showStatusBadge && (
                        <span className={clsx("evui-tl-badge", `is-${event.status}`)}>
                          {STATUS_LABEL[event.status]}
                        </span>
                      )}
                    </span>
                  </div>

                  {event.description && (
                    <p className="evui-tl-desc">{event.description}</p>
                  )}
                </>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
