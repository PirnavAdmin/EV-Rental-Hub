/**
 * SegmentedProgress — adapted from Animata Progress
 * Source reference: https://animata.design/docs/graphs/progress
 * Enhancements: live ResizeObserver with cleanup, zero-width guard, capped segment DOM
 * count (default max 48), flex-nowrap, explicit background-color/opacity transitions
 * (no transition-all), capped 6ms left-to-right stagger, proper ARIA progressbar semantics
 * (never reports false 0% for unavailable values), and reduced-motion support.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { normalizePercent } from "./AnimatedDonutChart";
import "./charts.css";

export interface SegmentedProgressProps {
  /** Percentage in [0, 100]. Null/undefined/NaN/Infinity shows unavailable state. */
  progress: number | null | undefined;
  /** Optional label displayed above the segment track. */
  label?: string;
  /** Show numeric value above the track. Default true when label is present. */
  showValue?: boolean;
  /** Optional formatted value override (e.g. "3 / 5 rides"). */
  valueLabel?: string;
  /** Track height in pixels. Default 14. */
  height?: number;
  /** Minimum preferred segment width in pixels. Default 6. */
  segmentWidth?: number;
  /** Gap between segments in pixels. Default 3. */
  gap?: number;
  /** Maximum number of DOM segments rendered. Default 48. */
  maxSegments?: number;
  /** Filled segment CSS color. Defaults to EV accent (#FACC15). */
  filledColor?: string;
  /** Empty segment CSS color. Defaults to theme track token. */
  emptyColor?: string;
  /** Enable left-to-right staggered activation. Default true. */
  animated?: boolean;
  /** Accessible name describing the progress indicator. */
  ariaLabel?: string;
  className?: string;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function SegmentedProgress({
  progress,
  label,
  showValue,
  valueLabel,
  height = 14,
  segmentWidth = 6,
  gap = 3,
  maxSegments = 48,
  filledColor,
  emptyColor,
  animated = true,
  ariaLabel,
  className,
}: SegmentedProgressProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const [width, setWidth] = useState(0);
  const [prefersReduced, setPrefersReduced] = useState(getInitialReducedMotion);
  const [entered, setEntered] = useState(() => !animated || getInitialReducedMotion());

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setPrefersReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useLayoutEffect(() => {
    const node = trackRef.current;
    if (!node) return;
    const update = () => {
      const next = Math.max(0, Math.floor(node.getBoundingClientRect().width));
      setWidth((prev) => (prev === next ? prev : next));
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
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

  const safeHeight = Number.isFinite(height) && height >= 4 ? height : 14;
  const safeSegW = Number.isFinite(segmentWidth) && segmentWidth >= 2 ? segmentWidth : 6;
  const safeGap = Number.isFinite(gap) && gap >= 0 ? gap : 3;
  const safeCap = Number.isFinite(maxSegments) && maxSegments >= 1 ? Math.floor(maxSegments) : 48;

  const clamped = normalizePercent(progress);
  const isUnavailable = clamped === null;
  const targetPct = isUnavailable ? 0 : clamped;

  const computedCount =
    width > 0 ? Math.floor((width + safeGap) / (safeSegW + safeGap)) : 0;
  const segmentCount = Math.max(0, Math.min(safeCap, computedCount));
  const filledCount =
    isUnavailable || !entered
      ? 0
      : Math.round((targetPct / 100) * segmentCount);

  const displayVal = isUnavailable ? "Unavailable" : valueLabel ?? `${Math.round(targetPct)}%`;
  const renderHead = Boolean(label) || Boolean(showValue);
  const accessibleName = ariaLabel ?? label ?? "Progress";

  return (
    <div className={clsx("evc-root evc-seg-wrap", className)}>
      {renderHead && (
        <div className="evc-seg-head">
          <span className="evc-seg-label">{label}</span>
          {(showValue ?? Boolean(label)) && (
            <span className="evc-seg-value">{displayVal}</span>
          )}
        </div>
      )}

      {isUnavailable ? (
        <div
          ref={trackRef}
          className="evc-seg-track"
          style={{ height: safeHeight }}
          role="img"
          aria-label={`${accessibleName}: unavailable`}
        >
          <span className="evc-seg-unavailable" />
        </div>
      ) : (
        <div
          ref={trackRef}
          className="evc-seg-track"
          style={{ height: safeHeight, gap: `${safeGap}px` }}
          role="progressbar"
          aria-label={accessibleName}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(targetPct)}
          aria-valuetext={valueLabel}
        >
          {segmentCount > 0 &&
            Array.from({ length: segmentCount }, (_, index) => {
              const isFilled = index < filledCount;
              const delayMs = shouldAnimate && isFilled ? Math.min(index * 6, 240) : 0;
              return (
                <span
                  key={index}
                  className={clsx("evc-seg-item", isFilled && "is-filled")}
                  style={{
                    background: isFilled
                      ? filledColor ?? undefined
                      : emptyColor ?? undefined,
                    transitionDelay: `${delayMs}ms`,
                    transitionDuration: shouldAnimate ? undefined : "0ms",
                  }}
                />
              );
            })}
        </div>
      )}
    </div>
  );
}
