/**
 * OrbitingItems — adapted from Animata Orbiting Items
 * Source reference: https://animata.design/docs/list/orbiting-items
 * Author attribution: harimanok_ (Animata, MIT)
 * Enhancements: zero unrelated demo icons, typed props, real Pause/Resume control
 * (never overrides manual user pause), automatic pause on off-screen IntersectionObserver,
 * document visibilitychange, hover/focus, and reduced motion, plus responsive static grid fallback.
 */
import { type ReactNode, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Pause, Play } from "lucide-react";
import "./animated-ui.css";

export interface OrbitItem {
  /** Stable unique identifier. */
  id: string;
  /** Accessible label for the orbiting element. */
  label: string;
  /** Existing icon or logo image supplied by caller. */
  content: ReactNode;
}

export interface OrbitingItemsProps {
  /** Orbiting elements supplied by caller (no hardcoded demo icons). */
  items: readonly OrbitItem[];
  /** Central focal element (brand mark, battery pack, scooter icon). */
  centerContent?: ReactNode;
  /** Outer container diameter in pixels. Default 256. */
  size?: number;
  /** Orbit path radius as % of container (clamped safely to [24, 48]). Default 42. */
  radius?: number;
  /** Orbit node diameter in pixels. Default 42. */
  itemSize?: number;
  /** Seconds per full 360° revolution. Default 32. */
  durationSec?: number;
  /** Orbit direction. Default "cw". */
  direction?: "cw" | "ccw";
  /** Pause while hovered with mouse. Default true. */
  pauseOnHover?: boolean;
  /** Pause while keyboard focus is inside. Default true. */
  pauseOnFocus?: boolean;
  /** Show accessible Pause / Resume button. Default true. */
  showControls?: boolean;
  /** Show static grid fallback on small screens (<= 460px) or reduced motion. Default true. */
  gridFallbackOnSmall?: boolean;
  /** Accessible label for the visual composition. */
  ariaLabel?: string;
  /** Fallback text when items is empty. */
  emptyMessage?: string;
  className?: string;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function OrbitingItems({
  items,
  centerContent,
  size = 256,
  radius = 42,
  itemSize = 42,
  durationSec = 32,
  direction = "cw",
  pauseOnHover = true,
  pauseOnFocus = true,
  showControls = true,
  gridFallbackOnSmall = true,
  ariaLabel = "Ecosystem illustration",
  emptyMessage = "No items to display",
  className,
}: OrbitingItemsProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [prefersReduced, setPrefersReduced] = useState(getInitialReducedMotion);
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document === "undefined" ? true : !document.hidden,
  );
  const [isSmall, setIsSmall] = useState(() =>
    typeof window === "undefined" ? false : window.innerWidth <= 460,
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setPrefersReduced(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setIsSmall(window.innerWidth <= 460);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (!items.length) {
    return (
      <div className={clsx("evui-root", className)} role="region" aria-label={ariaLabel}>
        <div className="evui-empty">{emptyMessage}</div>
      </div>
    );
  }

  const safeSize = Number.isFinite(size) && size >= 140 ? size : 256;
  const safeItemSize =
    Number.isFinite(itemSize) && itemSize >= 24
      ? Math.min(itemSize, safeSize * 0.24)
      : 42;
  const safeRadius =
    Number.isFinite(radius) ? Math.max(24, Math.min(48, radius)) : 42;
  const safeDuration =
    Number.isFinite(durationSec) && durationSec >= 8 ? durationSec : 32;

  const useGrid = prefersReduced || (gridFallbackOnSmall && isSmall);
  const effectivePaused = userPaused || !inView || !tabVisible || prefersReduced;

  if (useGrid) {
    return (
      <div
        ref={wrapRef}
        className={clsx("evui-root evui-orbit-wrap", className)}
        role="region"
        aria-label={ariaLabel}
      >
        {centerContent && (
          <div className="evui-orbit-center">{centerContent}</div>
        )}
        <div className="evui-orbit-grid-fallback">
          {items.map((item) => (
            <div key={item.id} className="evui-orbit-grid-item">
              <span className="evui-orbit-grid-icon" aria-hidden="true">{item.content}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const ringDiam = `${(safeRadius * 2).toFixed(1)}%`;
  const innerRingDiam = `${Math.max(28, safeRadius * 1.15).toFixed(1)}%`;

  return (
    <div
      ref={wrapRef}
      className={clsx(
        "evui-root evui-orbit-wrap",
        effectivePaused && "evui-orbit-paused",
        pauseOnHover && "evui-orbit-hover-pause",
        pauseOnFocus && "evui-orbit-focus-pause",
        className,
      )}
      role="region"
      aria-label={ariaLabel}
    >
      <div
        className="evui-orbit-stage"
        style={{ width: safeSize, height: safeSize }}
      >
        <div
          className="evui-orbit-ring"
          style={{ width: ringDiam, height: ringDiam }}
          aria-hidden="true"
        />
        <div
          className="evui-orbit-ring-inner"
          style={{ width: innerRingDiam, height: innerRingDiam }}
          aria-hidden="true"
        />

        {centerContent && (
          <div className="evui-orbit-center">{centerContent}</div>
        )}

        <div
          className={clsx(
            "evui-orbit-spinner",
            direction === "cw" ? "is-cw" : "is-ccw",
          )}
          style={{ animationDuration: `${safeDuration}s` }}
        >
          {items.map((item, idx) => {
            const angle = (idx / items.length) * 360 - 90;
            const rad = (angle * Math.PI) / 180;
            const x = 50 + safeRadius * Math.cos(rad);
            const y = 50 + safeRadius * Math.sin(rad);

            return (
              <div
                key={item.id}
                className="evui-orbit-node"
                style={{
                  left: `${x.toFixed(2)}%`,
                  top: `${y.toFixed(2)}%`,
                  width: safeItemSize,
                  height: safeItemSize,
                }}
                title={item.label}
              >
                <div
                  className={clsx(
                    "evui-orbit-chip",
                    direction === "cw" ? "is-cw-rev" : "is-ccw-rev",
                  )}
                  style={{ animationDuration: `${safeDuration}s` }}
                  role="img"
                  aria-label={item.label}
                >
                  {item.content}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showControls && (
        <button
          type="button"
          className="evui-orbit-toggle"
          aria-pressed={userPaused}
          onClick={() => setUserPaused((p) => !p)}
        >
          {userPaused ? (
            <>
              <Play size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>Resume orbit</span>
            </>
          ) : (
            <>
              <Pause size={13} strokeWidth={1.6} aria-hidden="true" />
              <span>Pause orbit</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
