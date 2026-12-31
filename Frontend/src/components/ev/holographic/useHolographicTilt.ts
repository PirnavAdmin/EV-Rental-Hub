import { useCallback, useEffect, useRef, useState } from "react";
import {
  useMotionTemplate,
  useMotionValue,
  useSpring,
  type MotionValue,
} from "motion/react";
import { usePrefersReducedMotion } from "../../../hooks/use-prefers-reduced-motion";

export interface HolographicTiltOptions {
  enabled?: boolean;
  maxRotateX?: number;
  maxRotateY?: number;
  depthZ?: number;
  liftY?: number;
  imageScale?: number;
  imageParallax?: number;
  glowOpacity?: number;
  perspective?: number;
}

const SPRING_CONFIG = { stiffness: 260, damping: 28, mass: 0.7 } as const;
const FINE_HOVER_QUERY = "(hover: hover) and (pointer: fine)";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function useCanHoverFine() {
  const [canHover, setCanHover] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(FINE_HOVER_QUERY).matches
      : false,
  );

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(FINE_HOVER_QUERY);
    const update = () => setCanHover(mq.matches);
    update();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", update);
      return () => mq.removeEventListener("change", update);
    }
    const legacy = mq as MediaQueryList & {
      addListener: (fn: () => void) => void;
      removeListener: (fn: () => void) => void;
    };
    legacy.addListener(update);
    return () => legacy.removeListener(update);
  }, []);

  return canHover;
}

export interface HolographicTiltResult {
  stageRef: React.RefObject<HTMLDivElement | null>;
  active: boolean;
  reducedMotion: boolean;
  transform: MotionValue<string>;
  radialGlowBg: MotionValue<string>;
  borderGlowBg: MotionValue<string>;
  glowOpacity: MotionValue<number>;
  borderOpacity: MotionValue<number>;
  handlers: {
    onPointerEnter: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
    onPointerLeave: () => void;
    onPointerCancel: () => void;
  };
}

/**
 * Pointer-driven 3D tilt, radial holographic glow, and image parallax hook.
 * Uses Motion values exclusively so pointer moves never trigger React rerenders.
 */
export function useHolographicTilt({
  enabled = true,
  maxRotateX = 6,
  maxRotateY = 7,
  depthZ = 12,
  liftY = 5,
  imageScale = 1.06,
  imageParallax = 5,
  glowOpacity: targetGlowOpacity = 0.2,
  perspective = 1000,
}: HolographicTiltOptions = {}): HolographicTiltResult {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sweepTimerRef = useRef<number | null>(null);
  const canHoverFine = useCanHoverFine();
  const prefersReduced = usePrefersReducedMotion();
  const active = enabled && canHoverFine && !prefersReduced;
  const clampedGlow = clamp(targetGlowOpacity, 0.12, 0.22);

  // Raw motion values updated directly in pointer handlers (zero React rerenders)
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rawTz = useMotionValue(0);
  const rawTy = useMotionValue(0);
  const rawGx = useMotionValue(50);
  const rawGy = useMotionValue(35);
  const rawGlow = useMotionValue(0);
  const rawBorder = useMotionValue(0);

  // Spring-smoothed physics
  const rx = useSpring(rawRx, SPRING_CONFIG);
  const ry = useSpring(rawRy, SPRING_CONFIG);
  const tz = useSpring(rawTz, SPRING_CONFIG);
  const ty = useSpring(rawTy, SPRING_CONFIG);
  const gx = useSpring(rawGx, SPRING_CONFIG);
  const gy = useSpring(rawGy, SPRING_CONFIG);
  const glowOpacity = useSpring(rawGlow, { stiffness: 220, damping: 30, mass: 0.6 });
  const borderOpacity = useSpring(rawBorder, { stiffness: 220, damping: 30, mass: 0.6 });

  const transform = useMotionTemplate`perspective(${perspective}px) translate3d(0px, ${ty}px, ${tz}px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  const radialGlowBg = useMotionTemplate`radial-gradient(340px circle at ${gx}% ${gy}%, var(--holo-white) 0%, var(--holo-gold) 30%, var(--holo-blue) 58%, transparent 80%)`;
  const borderGlowBg = useMotionTemplate`radial-gradient(260px circle at ${gx}% ${gy}%, var(--holo-rim), rgba(255, 255, 255, 0.06) 56%, transparent 82%)`;

  const resetCssVars = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    el.dataset.holoActive = "false";
    el.style.setProperty("--holo-img-x", "0px");
    el.style.setProperty("--holo-img-y", "0px");
    el.style.setProperty("--holo-img-scale", "1");
    el.style.setProperty("--holo-badge-z", "0px");
    el.style.setProperty("--holo-title-z", "0px");
    el.style.setProperty("--holo-sweep-x", "0px");
  }, []);

  const reset = useCallback(() => {
    rawRx.set(0);
    rawRy.set(0);
    rawTz.set(0);
    rawTy.set(0);
    rawGx.set(50);
    rawGy.set(35);
    rawGlow.set(0);
    rawBorder.set(0);
    if (sweepTimerRef.current !== null) {
      window.clearTimeout(sweepTimerRef.current);
      sweepTimerRef.current = null;
    }
    const el = stageRef.current;
    if (el) {
      el.dataset.holoSweep = "false";
      resetCssVars(el);
    }
  }, [rawRx, rawRy, rawTz, rawTy, rawGx, rawGy, rawGlow, rawBorder, resetCssVars]);

  useEffect(() => {
    if (!active) reset();
    return () => {
      if (sweepTimerRef.current !== null) {
        window.clearTimeout(sweepTimerRef.current);
      }
    };
  }, [active, reset]);

  const onPointerEnter = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!active || e.pointerType === "touch") return;
      const el = stageRef.current;
      if (!el) return;
      el.dataset.holoActive = "true";
      el.dataset.holoSweep = "false";
      // Trigger one-shot diagonal sheen sweep on pointer entry
      void el.offsetWidth;
      el.dataset.holoSweep = "true";
      if (sweepTimerRef.current !== null) window.clearTimeout(sweepTimerRef.current);
      sweepTimerRef.current = window.setTimeout(() => {
        if (stageRef.current) stageRef.current.dataset.holoSweep = "false";
        sweepTimerRef.current = null;
      }, 650);
    },
    [active],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!active || e.pointerType === "touch") return;
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const px = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const py = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      const nx = (px - 0.5) * 2; // -1..1
      const ny = (py - 0.5) * 2; // -1..1

      rawRx.set(-ny * maxRotateX);
      rawRy.set(nx * maxRotateY);
      rawTz.set(depthZ);
      rawTy.set(-liftY);
      rawGx.set(px * 100);
      rawGy.set(py * 100);
      rawGlow.set(clampedGlow);
      rawBorder.set(0.95);

      el.dataset.holoActive = "true";
      el.style.setProperty("--holo-img-x", `${(-nx * imageParallax).toFixed(2)}px`);
      el.style.setProperty("--holo-img-y", `${(-ny * (imageParallax * 0.8)).toFixed(2)}px`);
      el.style.setProperty("--holo-img-scale", String(imageScale));
      el.style.setProperty("--holo-badge-z", "10px");
      el.style.setProperty("--holo-title-z", "5px");
      el.style.setProperty("--holo-sweep-x", `${(nx * 14).toFixed(1)}px`);
    },
    [
      active,
      clampedGlow,
      depthZ,
      imageParallax,
      imageScale,
      liftY,
      maxRotateX,
      maxRotateY,
      rawBorder,
      rawGlow,
      rawGx,
      rawGy,
      rawRx,
      rawRy,
      rawTy,
      rawTz,
    ],
  );

  return {
    stageRef,
    active,
    reducedMotion: prefersReduced,
    transform,
    radialGlowBg,
    borderGlowBg,
    glowOpacity,
    borderOpacity,
    handlers: {
      onPointerEnter,
      onPointerMove,
      onPointerLeave: reset,
      onPointerCancel: reset,
    },
  };
}
