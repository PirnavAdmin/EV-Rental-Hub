/*
 * ScrollSplitCards — original MIT-safe motion/react implementation (zero framer-motion).
 * Option B: Automatic cursor-driven staggered split + 180° 3D flip on pointer enter (and reverse on leave),
 * with subtle fine-pointer perspective parallax, keyboard focus pinning, and static mobile/reduced-motion fallback.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
} from "motion/react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import {
  SplitCardActionButton,
  SplitPanel,
  type SplitCardItem,
} from "./SplitPanel";
import "./scroll-split-cards.css";

export type ScrollSplitCardsProps = {
  items: SplitCardItem[];
  image: string;
  imageAlt: string;
  imagePosition?: string;
  /** Outward horizontal shift in pixels per outer panel (responsive capped). */
  separation?: number;
  /** Card flip rotation angle in degrees (default 180). */
  rotateY?: number;
  /** Stagger offset between adjacent panels (0 = sync, 0.06 = Option B). */
  stagger?: number;
  /** Card corner radius in pixels. */
  radius?: number;
  /** Subtle upward lift in pixels once flipped. */
  finalLift?: number;
  /** Controlled open state (optional — works automatically on hover when uncontrolled). */
  revealed?: boolean;
  /** Callback when revealed state changes. */
  onRevealedChange?: (open: boolean) => void;
  /** Optional callback firing when active phase changes (0=EXPLORE, 1=DISCOVER, 2=EXPERIENCE). */
  onPhaseChange?: (phase: 0 | 1 | 2) => void;
  /** Force static normal-flow layout. */
  forceStatic?: boolean;
  /** Kept optional for backwards API compatibility. */
  length?: number;
  stickyOffset?: number;
  containerRef?: React.RefObject<HTMLElement | null>;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

const FLIP_EASE = [0.22, 1, 0.36, 1] as const;

function useSplitViewport() {
  const read = () => {
    if (typeof window === "undefined") return { width: 1440, height: 900, fine: true };
    return {
      width: window.innerWidth,
      height: window.innerHeight,
      fine: window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches ?? false,
    };
  };
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const sync = () => setVp(read());
    sync();
    window.addEventListener("resize", sync, { passive: true });
    return () => window.removeEventListener("resize", sync);
  }, []);
  return vp;
}

function StaticFallback({
  items,
  image,
  imageAlt,
  imagePosition,
}: {
  items: SplitCardItem[];
  image: string;
  imageAlt: string;
  imagePosition: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className="container">
      <div className="ssc-fallback">
        <div className="ssc-fallback-media">
          <img
            src={image}
            alt={imageAlt}
            loading="lazy"
            decoding="async"
            style={{ objectPosition: imagePosition }}
          />
        </div>
        <div className="ssc-fallback-grid">
          {items.map((item, idx) => {
            const Icon = item.icon;
            const tone =
              item.tone ?? (idx === 0 ? "yellow" : idx === 1 ? "charcoal" : "graphite");
            return (
              <article key={item.id} className={`ssc-fallback-card is-${tone}`}>
                <div className="ssc-card-top">
                  <div className="ssc-kicker-wrap">
                    <span className="ssc-kicker">{item.kicker}</span>
                    <span className="ssc-icon" aria-hidden="true">
                      <Icon size={20} strokeWidth={1.8} />
                    </span>
                  </div>
                  <span className="ssc-num" aria-hidden="true">
                    {item.step}
                  </span>
                </div>
                <div className="ssc-card-body">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
                <div className="ssc-card-foot">
                  {item.action && <SplitCardActionButton action={item.action} />}
                  {item.note && <span className="ssc-note">{item.note}</span>}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function ScrollSplitCards({
  items,
  image,
  imageAlt,
  imagePosition = "center 48%",
  separation = 34,
  rotateY = 180,
  stagger = 0.06,
  radius = 20,
  finalLift = 10,
  revealed,
  onRevealedChange,
  onPhaseChange,
  forceStatic = false,
}: ScrollSplitCardsProps) {
  const prefersReduced = usePrefersReducedMotion();
  const { width, height, fine } = useSplitViewport();
  const stageRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<ReturnType<typeof animate> | null>(null);
  const phaseRef = useRef<0 | 1 | 2>(0);
  const onPhaseRef = useRef(onPhaseChange);
  onPhaseRef.current = onPhaseChange;

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const isControlled = revealed !== undefined;
  const isOpen = isControlled ? revealed : hovered || focused;

  const isNarrow = width <= 900 || height < 520;
  const unsupportedCount = items.length !== 3;
  const useStatic = forceStatic || prefersReduced || isNarrow || unsupportedCount;
  const responsiveSep = width <= 1120 ? Math.min(separation, 22) : separation;

  // Single MotionValue drives split -> staggered 180° flip -> lift without React re-renders.
  const progress = useMotionValue(0);

  // Subtle fine-pointer 3D tilt following cursor inside the stage.
  const tiltXRaw = useMotionValue(0);
  const tiltYRaw = useMotionValue(0);
  const tiltX = useSpring(tiltXRaw, { stiffness: 180, damping: 24, mass: 0.4 });
  const tiltY = useSpring(tiltYRaw, { stiffness: 180, damping: 24, mass: 0.4 });

  const deckScale = useTransform(progress, (p) => {
    const t = easeInOutCubic(clamp01(p / 0.42));
    return 1 - 0.04 * t;
  });

  const deckLiftY = useTransform(progress, (p) => {
    const t = easeInOutCubic(clamp01((p - 0.78) / 0.22));
    return -finalLift * t;
  });

  const syncPhase = (p: number) => {
    const next: 0 | 1 | 2 = p < 0.32 ? 0 : p < 0.78 ? 1 : 2;
    if (next !== phaseRef.current) {
      phaseRef.current = next;
      onPhaseRef.current?.(next);
    }
  };

  useLayoutEffect(() => {
    if (!useStatic) syncPhase(progress.get());
  }, [useStatic, progress]);

  useMotionValueEvent(progress, "change", (p) => {
    if (!useStatic) syncPhase(p);
  });

  // Smoothly animate progress 0 -> 1 on cursor enter, and 1 -> 0 on cursor leave.
  useEffect(() => {
    if (useStatic) return;
    animRef.current?.stop();
    const target = isOpen ? 1 : 0;
    const distance = Math.abs(target - progress.get());
    animRef.current = animate(progress, target, {
      duration: Math.max(0.28, 1.05 * distance),
      ease: FLIP_EASE,
    });
    return () => {
      animRef.current?.stop();
    };
  }, [isOpen, useStatic, progress]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!fine || useStatic || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    tiltXRaw.set(ny * -3);
    tiltYRaw.set(nx * 3);
  };

  const handlePointerEnter = () => {
    if (!isControlled) {
      setHovered(true);
    }
    onRevealedChange?.(true);
  };

  const handlePointerLeave = () => {
    tiltXRaw.set(0);
    tiltYRaw.set(0);
    if (!isControlled) {
      setHovered(false);
    }
    if (!focused) {
      onRevealedChange?.(false);
    }
  };

  const handleFocusCapture = () => {
    setFocused(true);
    if (!isControlled) {
      setHovered(true);
    }
    onRevealedChange?.(true);
  };

  const handleBlurCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setFocused(false);
    if (!isControlled) {
      setHovered(false);
    }
    onRevealedChange?.(false);
  };

  if (items.length === 0) return null;

  if (useStatic) {
    return (
      <StaticFallback
        items={items}
        image={image}
        imageAlt={imageAlt}
        imagePosition={imagePosition}
      />
    );
  }

  return (
    <div
      className="ssc-interactive"
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
    >
      <div className="ssc-stage" ref={stageRef}>
        <motion.div
          className="ssc-deck"
          style={{
            scale: deckScale,
            y: deckLiftY,
            rotateX: fine ? tiltX : 0,
            rotateY: fine ? tiltY : 0,
          }}
        >
          {items.slice(0, 3).map((item, idx) => (
            <SplitPanel
              key={item.id}
              index={idx as 0 | 1 | 2}
              item={item}
              image={image}
              imageAlt={imageAlt}
              imagePosition={imagePosition}
              progress={progress}
              separation={responsiveSep}
              maxRotateY={rotateY}
              stagger={stagger}
              radius={radius}
            />
          ))}
        </motion.div>

        <div className="ssc-hover-hint" data-open={isOpen ? "" : undefined} aria-hidden="true">
          <span className="ssc-hover-dot" />
          <span>{isOpen ? "Move cursor away to preview photo" : "Hover to split & reveal benefits"}</span>
        </div>
      </div>

      <div className="ssc-progress-wrap" aria-hidden="true">
        <div className="ssc-progress-track">
          <motion.div
            className="ssc-progress-fill"
            style={{ scaleX: progress }}
          />
        </div>
      </div>
    </div>
  );
}
