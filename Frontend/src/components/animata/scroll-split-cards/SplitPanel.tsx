/*
 * Single 3D panel for ScrollSplitCards (uses motion/react, zero framer-motion).
 * Front uses seamless 300% object-cover slicing so images never stretch.
 * Back face accessibility syncs pointer-events & tabIndex via flipped state on threshold crossing only.
 */
import { useLayoutEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
} from "motion/react";
import { ArrowRight, type LucideIcon } from "lucide-react";

export type SplitCardAction = {
  label: string;
  to?: string;
  href?: string;
  onClick?: () => void;
};

export type SplitCardItem = {
  id: string;
  step: string;
  kicker: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tone?: "yellow" | "charcoal" | "graphite";
  action?: SplitCardAction;
  note?: string;
};

export type SplitPanelProps = {
  index: 0 | 1 | 2;
  item: SplitCardItem;
  image: string;
  imageAlt: string;
  imagePosition?: string;
  progress: MotionValue<number>;
  separation: number;
  maxRotateY: number;
  stagger: number;
  radius: number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export function SplitCardActionButton({
  action,
  tabIndex,
}: {
  action: SplitCardAction;
  tabIndex?: number;
}) {
  const inner = (
    <>
      <span>{action.label}</span>
      <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
    </>
  );

  if (action.to) {
    return (
      <Link
        to={action.to}
        className="ssc-cta"
        tabIndex={tabIndex}
        onClick={action.onClick}
      >
        {inner}
      </Link>
    );
  }
  if (action.href) {
    return (
      <a
        href={action.href}
        className="ssc-cta"
        tabIndex={tabIndex}
        onClick={action.onClick}
      >
        {inner}
      </a>
    );
  }
  return (
    <button
      type="button"
      className="ssc-cta"
      tabIndex={tabIndex}
      onClick={action.onClick}
    >
      {inner}
    </button>
  );
}

export function SplitPanel({
  index,
  item,
  image,
  imageAlt,
  imagePosition = "center 48%",
  progress,
  separation,
  maxRotateY,
  stagger,
  radius,
}: SplitPanelProps) {
  const Icon = item.icon;
  const tone = item.tone ?? (index === 0 ? "yellow" : index === 1 ? "charcoal" : "graphite");

  // Stage 2: Split outward (0% → 40%)
  const dir = index === 0 ? -1 : index === 2 ? 1 : 0;
  const shiftX = useTransform(progress, (p) => {
    const t = easeInOutCubic(clamp01(p / 0.4));
    return dir * separation * t;
  });

  // Stage 3: Option B staggered 180° flip (left leads, center follows, right finishes)
  const flipStart = 0.36 + index * stagger;
  const flipEnd = Math.min(0.86, 0.72 + index * stagger);

  const rotateY = useTransform(progress, (p) => {
    const span = Math.max(0.05, flipEnd - flipStart);
    const t = easeInOutCubic(clamp01((p - flipStart) / span));
    return t * maxRotateY;
  });

  // Subtle electric-yellow edge highlight peaks mid-rotation and fades cleanly afterward
  const edgeOpacity = useTransform(progress, (p) => {
    const mid = (flipStart + flipEnd) / 2;
    const dist = Math.abs(p - mid);
    const halfSpan = (flipEnd - flipStart) * 0.65;
    return clamp01(1 - dist / Math.max(0.05, halfSpan)) * 0.9;
  });

  // Gradual inner corner rounding as panels separate
  const borderRadius = useTransform(progress, (p) => {
    const t = easeInOutCubic(clamp01(p / 0.38));
    const inner = Math.round(radius * t);
    if (index === 0) return `${radius}px ${inner}px ${inner}px ${radius}px`;
    if (index === 2) return `${inner}px ${radius}px ${radius}px ${inner}px`;
    return `${inner}px`;
  });

  // Update interactive face state ONLY when crossing 90° (never on every scroll frame).
  const [backVisible, setBackVisible] = useState(false);

  useLayoutEffect(() => {
    setBackVisible(rotateY.get() > 90);
  }, [rotateY]);

  useMotionValueEvent(rotateY, "change", (deg) => {
    const next = deg > 90;
    setBackVisible((prev) => (prev === next ? prev : next));
  });

  return (
    <motion.div
      className="ssc-panel"
      style={{ x: shiftX, rotateY }}
    >
      {/* Front Face: Seamless photo slice */}
      <motion.div
        className={`ssc-face ssc-front is-idx-${index}`}
        style={{ borderRadius }}
        aria-hidden={backVisible}
      >
        <img
          src={image}
          alt={index === 1 ? imageAlt : ""}
          className="ssc-front-img"
          style={{ objectPosition: imagePosition }}
          loading="lazy"
          decoding="async"
          draggable={false}
        />
        <motion.div
          className="ssc-edge-glow"
          style={{ opacity: edgeOpacity }}
          aria-hidden="true"
        />
      </motion.div>

      {/* Back Face: Reverse EV benefit card */}
      <motion.article
        className={`ssc-face ssc-back is-${tone}`}
        style={{
          borderRadius,
          pointerEvents: backVisible ? "auto" : "none",
        }}
        aria-hidden={!backVisible}
      >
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
          {item.action && (
            <SplitCardActionButton
              action={item.action}
              tabIndex={backVisible ? 0 : -1}
            />
          )}
          {item.note && <span className="ssc-note">{item.note}</span>}
        </div>

        <motion.div
          className="ssc-edge-glow"
          style={{ opacity: edgeOpacity }}
          aria-hidden="true"
        />
      </motion.article>
    </motion.div>
  );
}
