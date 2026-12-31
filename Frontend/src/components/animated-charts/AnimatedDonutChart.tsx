/**
 * AnimatedDonutChart — adapted from Animata Donut Chart
 * Source reference: https://animata.design/docs/graphs/donut-chart
 * Enhancements: explicit stroke-dashoffset transition, joint size/stroke/radius validation
 * (never forces a radius that overflows viewport), 0% stray-cap fix, null/NaN handling,
 * accessible ARIA labels, and initial-render prefers-reduced-motion support.
 */
import { type ReactNode, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import "./charts.css";

export interface AnimatedDonutChartProps {
  /** Outer SVG viewport size in pixels. Default 144. */
  size?: number;
  /** Percentage in [0, 100]. Null/undefined/NaN/Infinity displays unavailable state. */
  progress: number | null | undefined;
  /** Track ring stroke width in pixels. Default 12. */
  trackWidth?: number;
  /** Progress arc stroke width in pixels. Default 12. */
  progressWidth?: number;
  /** Track stroke CSS color. Defaults to theme token. */
  trackColor?: string;
  /** Progress stroke CSS color. Defaults to EV accent (#FACC15). */
  progressColor?: string;
  /** Use rounded stroke caps when progress > 0. Default true. */
  rounded?: boolean;
  /** Show centered formatted value and optional label. Default true when no children. */
  showValue?: boolean;
  /** Short secondary label beneath the centered value. */
  label?: string;
  /** Accessible name describing the metric. */
  ariaLabel?: string;
  /** Enable clockwise draw transition. Default true. */
  animated?: boolean;
  /** Optional delay before animating (used by AnimatedRingChart stagger). */
  animationDelayMs?: number;
  /** Optional custom center content. */
  children?: ReactNode;
  className?: string;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function normalizePercent(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, value));
}

export function AnimatedDonutChart({
  size = 144,
  progress,
  trackWidth = 12,
  progressWidth = 12,
  trackColor,
  progressColor = "var(--evc-accent)",
  rounded = true,
  showValue,
  label,
  ariaLabel,
  animated = true,
  animationDelayMs = 0,
  children,
  className,
}: AnimatedDonutChartProps) {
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

  const validSize = Number.isFinite(size) && size > 0 ? size : 144;
  const maxStrokeCandidate = Math.max(
    Number.isFinite(trackWidth) && trackWidth > 0 ? trackWidth : 12,
    Number.isFinite(progressWidth) && progressWidth > 0 ? progressWidth : 12,
  );
  // Jointly validate stroke against viewport so outer stroke edge never clips.
  const safeMaxStroke = Math.min(maxStrokeCandidate, Math.max(2, validSize * 0.42));
  const safeTrackWidth = Math.min(
    Number.isFinite(trackWidth) && trackWidth > 0 ? trackWidth : safeMaxStroke,
    safeMaxStroke,
  );
  const safeProgressWidth = Math.min(
    Number.isFinite(progressWidth) && progressWidth > 0 ? progressWidth : safeMaxStroke,
    safeMaxStroke,
  );
  const radius = validSize / 2 - safeMaxStroke / 2;

  const clamped = normalizePercent(progress);
  const isUnavailable = clamped === null;
  const targetPct = isUnavailable ? 0 : clamped;
  const renderedPct = entered ? targetPct : 0;

  if (radius <= 0) {
    return (
      <div className={clsx("evc-root evc-empty", className)} role="img" aria-label={ariaLabel ?? "Invalid chart dimensions"}>
        —
      </div>
    );
  }

  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * ((100 - renderedPct) / 100);
  const roundedValue = isUnavailable ? null : Math.round(targetPct);
  const displayValue = roundedValue === null ? "—" : `${roundedValue}%`;
  const renderDefaultCenter = showValue ?? children == null;
  const accessibleName =
    ariaLabel ??
    `${label ?? "Progress"}: ${roundedValue === null ? "unavailable" : `${roundedValue} percent`}`;
  const delay = shouldAnimate && animationDelayMs > 0 ? `${Math.min(animationDelayMs, 600)}ms` : "0ms";

  return (
    <div
      className={clsx("evc-root evc-circular", className)}
      style={{ width: validSize, height: validSize }}
      role="img"
      aria-label={accessibleName}
    >
      <svg
        className="evc-circular-svg is-donut"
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
          style={trackColor ? { stroke: trackColor } : undefined}
        />
        <circle
          className="evc-circular-arc"
          cx={validSize / 2}
          cy={validSize / 2}
          r={radius}
          strokeWidth={safeProgressWidth}
          strokeLinecap={rounded && renderedPct > 0 ? "round" : "butt"}
          strokeDasharray={`${circumference}px`}
          strokeDashoffset={`${dashOffset}px`}
          style={{
            stroke: isUnavailable ? "var(--evc-text-3)" : progressColor,
            opacity: renderedPct <= 0 || isUnavailable ? 0 : 1,
            transitionDuration: shouldAnimate ? undefined : "0ms",
            transitionDelay: delay,
          }}
        />
      </svg>

      {children ? (
        <div className="evc-circular-center">{children}</div>
      ) : renderDefaultCenter ? (
        <div className="evc-circular-center">
          <span
            className="evc-circular-value"
            style={{ fontSize: validSize >= 128 ? 24 : validSize >= 96 ? 19 : 14 }}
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
