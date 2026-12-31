/**
 * AnimatedRingChart — single reusable multi-ring summary component
 * Source reference: https://animata.design/docs/graphs/ring-chart
 * Enhancements: deduplicated single implementation reusing AnimatedDonutChart,
 * zero hardcoded sampleRings or bg-zinc-950 background, mathematically non-overlapping
 * concentric ring radii, accessible color+text legend with hover/focus emphasis,
 * empty-dataset fallback, and reduced-motion support.
 */
import { type ReactNode, useState } from "react";
import clsx from "clsx";
import { AnimatedDonutChart, normalizePercent } from "./AnimatedDonutChart";
import "./charts.css";

export interface RingChartItem {
  /** Stable unique identifier. */
  id: string;
  /** Visible metric label (always shown alongside color). */
  label: string;
  /** Percentage in [0, 100]. Null/undefined/NaN/Infinity displays unavailable. */
  progress: number | null | undefined;
  /** Semantic ring stroke color. */
  color: string;
  /** Optional track stroke override. */
  trackColor?: string;
  /** Optional formatted text shown in the legend (e.g. "24 / 30"). */
  valueLabel?: string;
}

export interface AnimatedRingChartProps {
  /** Real ring metrics supplied by the parent component. */
  rings: readonly RingChartItem[];
  /** Diameter of the innermost ring in pixels. Default 92. */
  innerSize?: number;
  /** Stroke thickness of each ring in pixels. Default 12. */
  strokeWidth?: number;
  /** Radial gap between concentric rings in pixels. Default 5. */
  gap?: number;
  /** Show accessible text legend beside the rings. Default true. */
  showLegend?: boolean;
  /** Optional content placed inside the innermost ring. */
  centerContent?: ReactNode;
  /** Enable staggered clockwise entrance. Default true. */
  animated?: boolean;
  /** Accessible name describing the multi-ring chart. */
  ariaLabel: string;
  /** Fallback text when rings is empty. */
  emptyMessage?: string;
  className?: string;
}

export function AnimatedRingChart({
  rings,
  innerSize = 92,
  strokeWidth = 12,
  gap = 5,
  showLegend = true,
  centerContent,
  animated = true,
  ariaLabel,
  emptyMessage = "No metrics available",
  className,
}: AnimatedRingChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  if (!rings.length) {
    return (
      <div className={clsx("evc-root", className)} role="img" aria-label={`${ariaLabel}: ${emptyMessage}`}>
        <div className="evc-empty">{emptyMessage}</div>
      </div>
    );
  }

  const safeInner = Number.isFinite(innerSize) && innerSize >= 32 ? innerSize : 92;
  const safeStroke = Number.isFinite(strokeWidth) && strokeWidth >= 4 ? Math.min(strokeWidth, 24) : 12;
  const safeGap = Number.isFinite(gap) && gap >= 1 ? Math.min(gap, 16) : 5;

  // Each outer step adds (strokeWidth + gap) on BOTH sides so rings never overlap.
  const step = 2 * (safeStroke + safeGap);
  const ringSizes = rings.map((_, idx) => {
    const outerIndex = rings.length - 1 - idx;
    return safeInner + outerIndex * step;
  });
  const totalSize = ringSizes[0] ?? safeInner;

  return (
    <div
      className={clsx("evc-root evc-ring-root", className)}
      role="group"
      aria-label={ariaLabel}
    >
      <div
        className="evc-ring-stage"
        style={{ width: totalSize, height: totalSize }}
      >
        {rings.map((ring, idx) => {
          const ringSize = ringSizes[idx];
          const isDimmed = activeId !== null && activeId !== ring.id;
          return (
            <div
              key={ring.id}
              className={clsx("evc-ring-layer", isDimmed && "is-dimmed")}
            >
              <AnimatedDonutChart
                size={ringSize}
                progress={ring.progress}
                trackWidth={safeStroke}
                progressWidth={safeStroke}
                trackColor={ring.trackColor}
                progressColor={ring.color}
                showValue={false}
                animated={animated}
                animationDelayMs={idx * 70}
                ariaLabel={`${ring.label}: ${
                  normalizePercent(ring.progress) === null
                    ? "unavailable"
                    : `${Math.round(normalizePercent(ring.progress)!)} percent`
                }`}
              />
            </div>
          );
        })}

        {centerContent && (
          <div className="evc-ring-center">{centerContent}</div>
        )}
      </div>

      {showLegend && (
        <ul className="evc-ring-legend" aria-label={`${ariaLabel} legend`}>
          {rings.map((ring) => {
            const clamped = normalizePercent(ring.progress);
            const displayVal =
              ring.valueLabel ?? (clamped === null ? "—" : `${Math.round(clamped)}%`);
            const isActive = activeId === ring.id;
            return (
              <li key={ring.id}>
                <button
                  type="button"
                  className={clsx("evc-ring-legend-item", isActive && "is-active")}
                  onMouseEnter={() => setActiveId(ring.id)}
                  onMouseLeave={() => setActiveId((prev) => (prev === ring.id ? null : prev))}
                  onFocus={() => setActiveId(ring.id)}
                  onBlur={() => setActiveId((prev) => (prev === ring.id ? null : prev))}
                >
                  <span className="evc-ring-legend-left">
                    <i
                      className="evc-ring-swatch"
                      style={{ background: clamped === null ? "var(--evc-text-3)" : ring.color }}
                      aria-hidden="true"
                    />
                    <span className="evc-ring-legend-name">{ring.label}</span>
                  </span>
                  <span className="evc-ring-legend-val">{displayVal}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
