/**
 * AnimatedBarChart — adapted from Animata Bar Chart
 * Source reference: https://animata.design/docs/graphs/bar-chart
 * Enhancements: GPU scaleY animation, flex-nowrap, stable keys, raw-value normalization
 * (never clamps currency/counts to 100), explicit negative-value baseline support,
 * accessible labels/tooltips, and initial-render prefers-reduced-motion detection.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import "./charts.css";

export interface AnimatedBarItem {
  /** Stable unique identifier for React reconciliation. */
  id: string;
  /** Category label shown beneath the bar and in tooltips. */
  label: string;
  /** Original numeric value (currency, count, percentage, etc.). Null/NaN renders unavailable. */
  value: number | null | undefined;
  /** Optional custom unit appended to formatted value (e.g. "%", " rides"). */
  unit?: string;
  /** Optional custom formatted text displayed in tooltip & value label. */
  formattedValue?: string;
  /** Highlights this bar with the accent or custom color. */
  active?: boolean;
  /** Optional CSS color override for the bar fill. */
  color?: string;
  /** Optional tooltip override. */
  ariaLabel?: string;
}

export interface AnimatedBarChartProps {
  items: readonly AnimatedBarItem[];
  /** Chart plot height in pixels. Default 148. */
  height?: number;
  /** Optional explicit scale maximum (> 0). Defaults to dataset max magnitude. */
  max?: number;
  /** Currency or text prefix (e.g. "₹"). */
  valuePrefix?: string;
  /** Unit suffix applied when item.unit is omitted. */
  unit?: string;
  /** Show value labels above bars. Default true. */
  showValues?: boolean;
  /** Show category labels below bars. Default true. */
  showLabels?: boolean;
  /** Stagger interval between bars in ms. Default 35. */
  staggerMs?: number;
  /** Enable entrance and update animations. Default true. */
  animated?: boolean;
  /** Accessible chart name. */
  ariaLabel: string;
  /** Custom fallback text when items is empty. */
  emptyMessage?: string;
  className?: string;
  /** Optional callback when a bar is activated via click or keyboard. */
  onSelectItem?: (item: AnimatedBarItem) => void;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatNumeric(value: number | null | undefined, prefix = "", unit = "", custom?: string): string {
  if (custom) return custom;
  if (value == null || !Number.isFinite(value)) return "—";
  const sign = value < 0 ? "-" : "";
  const formatted = Math.abs(value).toLocaleString("en-IN", {
    maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 1,
  });
  return `${sign}${prefix}${formatted}${unit}`;
}

export function AnimatedBarChart({
  items,
  height = 148,
  max,
  valuePrefix = "",
  unit = "",
  showValues = true,
  showLabels = true,
  staggerMs = 35,
  animated = true,
  ariaLabel,
  emptyMessage = "No chart data available",
  className,
  onSelectItem,
}: AnimatedBarChartProps) {
  const [prefersReduced, setPrefersReduced] = useState(getInitialReducedMotion);
  const [entered, setEntered] = useState(() => !animated || getInitialReducedMotion());
  const [hoveredId, setHoveredId] = useState<string | null>(null);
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
      rafRef.current = window.requestAnimationFrame(() => {
        setEntered(true);
      });
    });
    return () => {
      if (rafRef.current != null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [shouldAnimate, entered]);

  const safeHeight = Number.isFinite(height) && height >= 24 ? height : 148;
  const safeStagger = Number.isFinite(staggerMs) && staggerMs >= 0 ? Math.min(staggerMs, 100) : 35;

  // Negative values are NEVER silently clamped to 0: if any finite item is negative,
  // the plot switches to a split zero-baseline layout proportional to positive and negative maxima.
  const scale = useMemo(() => {
    const finiteValues = items
      .map((item) => item.value)
      .filter((v): v is number => v != null && Number.isFinite(v));

    const explicitMax = max != null && Number.isFinite(max) && max > 0 ? max : null;
    const maxPos = Math.max(0, ...finiteValues);
    const maxNeg = Math.max(0, ...finiteValues.map((v) => (v < 0 ? Math.abs(v) : 0)));
    const hasNegative = maxNeg > 0;

    if (hasNegative) {
      const top = Math.max(maxPos, explicitMax ?? 0);
      const total = top + maxNeg || 1;
      return {
        hasNegative: true,
        posMax: top || 1,
        negMax: maxNeg,
        posShare: top / total,
        negShare: maxNeg / total,
        maxPositive: top || 1,
      };
    }

    const denominator = explicitMax ?? (maxPos > 0 ? maxPos : 1);
    return {
      hasNegative: false,
      posMax: denominator,
      negMax: 0,
      posShare: 1,
      negShare: 0,
      maxPositive: denominator,
    };
  }, [items, max]);

  if (!items.length) {
    return (
      <div className={clsx("evc-root", className)} role="img" aria-label={`${ariaLabel}: ${emptyMessage}`}>
        <div className="evc-empty">{emptyMessage}</div>
      </div>
    );
  }

  return (
    <div
      className={clsx("evc-root evc-bar-wrap", className)}
      role="img"
      aria-label={ariaLabel}
    >
      <div
        className={clsx("evc-bar-plot", scale.hasNegative && "has-negative")}
        style={{ height: safeHeight }}
      >
        {scale.hasNegative && (
          <div
            className="evc-bar-zero-line"
            style={{ top: `${(scale.posShare * 100).toFixed(2)}%` }}
            aria-hidden="true"
          />
        )}

        {items.map((item, index) => {
          const isValid = item.value != null && Number.isFinite(item.value);
          const numeric = isValid ? item.value! : 0;
          const isNegative = isValid && numeric < 0;
          const displayText = formatNumeric(
            item.value,
            valuePrefix,
            item.unit ?? unit,
            item.formattedValue,
          );
          const ratio = !isValid
            ? 0
            : isNegative
              ? Math.min(1, Math.abs(numeric) / scale.negMax)
              : Math.min(1, Math.max(0, numeric / scale.maxPositive));
          const appliedScale = entered ? ratio : 0;
          const delayMs = shouldAnimate ? Math.min(index * safeStagger, 420) : 0;
          const tipText = item.ariaLabel ?? `${item.label}: ${displayText}`;
          const isHovered = hoveredId === item.id;
          const interactive = typeof onSelectItem === "function";

          return (
            <button
              key={item.id}
              type="button"
              className="evc-bar-col"
              aria-label={tipText}
              title={tipText}
              tabIndex={interactive ? 0 : -1}
              onMouseEnter={() => setHoveredId(item.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
              onFocus={() => setHoveredId(item.id)}
              onBlur={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
              onClick={interactive ? () => onSelectItem(item) : undefined}
              style={interactive ? { cursor: "pointer" } : undefined}
            >
              {isHovered && (
                <span className="evc-bar-tooltip" role="tooltip">
                  {tipText}
                </span>
              )}

              {showValues && !scale.hasNegative && (
                <span className="evc-bar-value-label">
                  {isValid ? displayText : "—"}
                </span>
              )}

              <div
                className="evc-bar-track"
                style={
                  scale.hasNegative
                    ? {
                        alignItems: isNegative ? "flex-start" : "flex-end",
                        paddingTop: isNegative ? `${(scale.posShare * 100).toFixed(2)}%` : 0,
                        paddingBottom: isNegative ? 0 : `${(scale.negShare * 100).toFixed(2)}%`,
                      }
                    : undefined
                }
              >
                <span
                  className={clsx(
                    "evc-bar-fill",
                    item.active && !isNegative && "is-active",
                    isNegative && "is-negative",
                    !isValid && "is-invalid",
                  )}
                  style={{
                    transform: isValid ? `scaleY(${appliedScale.toFixed(4)})` : "scaleY(0)",
                    transitionDelay: `${delayMs}ms`,
                    transitionDuration: shouldAnimate ? undefined : "0ms",
                    background: item.color && isValid ? item.color : undefined,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {showLabels && (
        <div className="evc-bar-axis-row" aria-hidden="true">
          {items.map((item) => (
            <span key={item.id} className="evc-bar-axis-label">
              {item.label}
            </span>
          ))}
        </div>
      )}

      <span className="evc-sr-only">
        {items
          .map(
            (item) =>
              `${item.label}: ${formatNumeric(
                item.value,
                valuePrefix,
                item.unit ?? unit,
                item.formattedValue,
              )}`,
          )
          .join(", ")}
      </span>
    </div>
  );
}
