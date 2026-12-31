/**
 * AnimatedGaugeChart — adapted from Animata Gauge Chart
 * Source reference: https://animata.design/docs/graphs/gauge-chart
 * Enhancements: explicit stroke-dashoffset transition, joint size/stroke/gap validation
 * (prevents negative radius or inverted gap), center readout always matches clamped arc,
 * zero hardcoded domain thresholds (caller passes semantic color & statusLabel),
 * clean 0% rendering (no stray rounded dot), and reduced-motion support.
 */
import { type ReactNode, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { normalizePercent } from "./AnimatedDonutChart";
import "./charts.css";

export interface AnimatedGaugeChartProps {
  /** Outer SVG viewport size in pixels. Default 152. */
  size?: number;
  /** Percentage in [0, 100]. Null/undefined/NaN/Infinity displays unavailable state. */
  progress: number | null | undefined;
  /** Bottom arc opening in pixels (clamped safely below 45% of circumference). Default 96. */
  gap?: number;
  /** Track arc stroke width in pixels. Default 14. */
  trackWidth?: number;
  /** Progress arc stroke width in pixels. Default 14. */
  progressWidth?: number;
  /** Track stroke CSS color. Defaults to theme token. */
  trackColor?: string;
  /** Semantic progress color supplied by caller. Defaults to EV accent (#FACC15). */
  progressColor?: string;
  /** Use rounded stroke caps when progress > 0. Default true. */
  rounded?: boolean;
  /** Show centered percentage value. Default true. */
  showValue?: boolean;
  /** Optional status or metric label below the value (caller-provided). */
  label?: string;
  /** Accessible name describing the metric (e.g. "Battery charge"). */
  ariaLabel?: string;
  /** Enable arc draw animation. Default true. */
  animated?: boolean;
  /** Optional custom center content. */
  children?: ReactNode;
  className?: string;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function AnimatedGaugeChart({
  size = 152,
  progress,
  gap,
  trackWidth = 14,
  progressWidth = 14,
  trackColor,
  progressColor = "var(--evc-accent)",
  rounded = true,
  showValue = true,
  label,
  ariaLabel,
  animated = true,
  children,
  className,
}: AnimatedGaugeChartProps) {
  const [prefersReduced, setPrefersReduced] = useState(getInitialReducedMotion);
  const [entered, setEntered] = useState(() => !animated || getInitialReducedMotion());
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setPrefersReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const shouldAnimate = animated && !prefersReduced;

  useEffect(() => {
    if (!shouldAnimate) {
      setEntered(true);
      return;
    }
    if (entered) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = window.requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      if (rafRef.current != null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [shouldAnimate, entered]);

  const validSize = Number.isFinite(size) && size > 0 ? size : 152;
  const maxStrokeCandidate = Math.max(
    Number.isFinite(trackWidth) && trackWidth > 0 ? trackWidth : 14,
    Number.isFinite(progressWidth) && progressWidth > 0 ? progressWidth : 14,
  );
  const safeMaxStroke = Math.min(maxStrokeCandidate, Math.max(2, validSize * 0.4));
  const safeTrackWidth = Math.min(
    Number.isFinite(trackWidth) && trackWidth > 0 ? trackWidth : safeMaxStroke,
    safeMaxStroke,
  );
  const safeProgressWidth = Math.min(
    Number.isFinite(progressWidth) && progressWidth > 0 ? progressWidth : safeMaxStroke,
    safeMaxStroke,
  );
  const radius = validSize / 2 - safeMaxStroke / 2;

  if (radius <= 0) {
    return (
      <div className={clsx("evc-root evc-empty", className)} role="img" aria-label={ariaLabel ?? "Invalid gauge dimensions"}>
        —
      </div>
    );
  }

  const circumference = 2 * Math.PI * radius;
  const defaultGap = circumference * 0.24;
  const rawGap = gap != null && Number.isFinite(gap) ? gap : defaultGap;
  const safeGap = Math.max(0, Math.min(rawGap, circumference * 0.45));
  const visibleArc = circumference - safeGap;
  const rotation = 90 + (safeGap / (2 * circumference)) * 360;

  const clamped = normalizePercent(progress);
  const isUnavailable = clamped === null;
  const targetPct = isUnavailable ? 0 : clamped;
  const renderedPct = entered ? targetPct : 0;

  const dashOffset = circumference - (renderedPct / 100) * visibleArc;
  const displayValue = isUnavailable ? "—" : `${Math.round(targetPct)}%`;
  const accessibleName =
    ariaLabel ??
    `${label ?? "Gauge"}: ${isUnavailable ? "unavailable" : `${Math.round(targetPct)} percent`}`;

  return (
    <div
      className={clsx("evc-root evc-circular", className)}
      style={{ width: validSize, height: validSize }}
      role="img"
      aria-label={accessibleName}
    >
      <svg
        className="evc-circular-svg"
        width={validSize}
        height={validSize}
        viewBox={`0 0 ${validSize} ${validSize}`}
        aria-hidden="true"
      >
        <circle
          className="evc-circular-track"
          cx={validSize / 2}
          cy={validSize / 2}
          r={radius}
          strokeWidth={safeTrackWidth}
          strokeDasharray={`${circumference}px`}
          strokeDashoffset={`${safeGap}px`}
          strokeLinecap={rounded ? "round" : "butt"}
          transform={`rotate(${rotation} ${validSize / 2} ${validSize / 2})`}
          style={trackColor ? { stroke: trackColor } : undefined}
        />
        <circle
          className="evc-circular-arc"
          cx={validSize / 2}
          cy={validSize / 2}
          r={radius}
          strokeWidth={safeProgressWidth}
          strokeDasharray={`${circumference}px`}
          strokeDashoffset={`${dashOffset}px`}
          strokeLinecap={rounded && renderedPct > 0 ? "round" : "butt"}
          transform={`rotate(${rotation} ${validSize / 2} ${validSize / 2})`}
          style={{
            stroke: isUnavailable ? "var(--evc-text-3)" : progressColor,
            opacity: renderedPct <= 0 || isUnavailable ? 0 : 1,
            transitionDuration: shouldAnimate ? undefined : "0ms",
          }}
        />
      </svg>

      {children ? (
        <div className="evc-circular-center">{children}</div>
      ) : showValue ? (
        <div className="evc-circular-center">
          <span
            className="evc-circular-value"
            style={{ fontSize: validSize >= 132 ? 26 : validSize >= 100 ? 20 : 15 }}
          >
            {displayValue}
          </span>
          {(label || isUnavailable) && (
            <span className="evc-circular-label">
              {isUnavailable ? "Unavailable" : label}
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
