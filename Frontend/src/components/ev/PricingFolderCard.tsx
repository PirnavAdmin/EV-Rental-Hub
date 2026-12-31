/*
 * PricingFolderCard — 3D animated folder-style pricing card for Homepage Simple Pricing ONLY.
 * Uses installed motion/react (zero new dependencies, zero hardcoded duplicate prices).
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { ArrowRight, Check, Tag } from "lucide-react";
import "./PricingFolderCard.css";

export type PricingFolderAccent = "silver" | "yellow" | "emerald";

export type PricingFolderCardProps = {
  id: string;
  number: string;
  name: string;
  priceLabel: string;
  period: string;
  description: string;
  tariffLabel: string;
  features: string[];
  popular?: boolean;
  image: string;
  imageAlt: string;
  imagePosition?: string;
  accent: PricingFolderAccent;
  to: string;
  ctaLabel: string;
  index: number;
};

const FOLDER_SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 28,
  mass: 0.75,
};

const TILT_SPRING = {
  stiffness: 240,
  damping: 24,
  mass: 0.5,
};

function useCanHoverFine() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setOk(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return ok;
}

const STROKE_MAP: Record<PricingFolderAccent, string> = {
  silver: "rgba(212,212,216,0.34)",
  yellow: "#FACC15",
  emerald: "rgba(16,185,129,0.7)",
};

const FILL_MAP: Record<PricingFolderAccent, string> = {
  silver: "#18181b",
  yellow: "#1a1a1d",
  emerald: "#151918",
};

export function PricingFolderCard({
  number,
  name,
  priceLabel,
  period,
  description,
  tariffLabel,
  features,
  popular = false,
  image,
  imageAlt,
  imagePosition = "center 52%",
  accent,
  to,
  ctaLabel,
  index,
}: PricingFolderCardProps) {
  const reduceMotion = useReducedMotion();
  const canHover = useCanHoverFine();
  const [open, setOpen] = useState(false);

  const rxRaw = useMotionValue(0);
  const ryRaw = useMotionValue(0);
  const rotateX = useSpring(rxRaw, TILT_SPRING);
  const rotateY = useSpring(ryRaw, TILT_SPRING);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reduceMotion || !canHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rxRaw.set(ny * -5);
    ryRaw.set(nx * 6);
  };

  const handlePointerLeave = () => {
    setOpen(false);
    rxRaw.set(0);
    ryRaw.set(0);
  };

  return (
    <motion.div
      className="pfc-perspective"
      initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: "some" }}
      transition={{
        duration: 0.45,
        delay: reduceMotion ? 0 : index * 0.1,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <motion.article
        className={`pfc-card is-${accent}${popular ? " is-popular" : ""}`}
        style={
          reduceMotion || !canHover
            ? undefined
            : { rotateX, rotateY, transformStyle: "preserve-3d" }
        }
        onPointerEnter={() => canHover && setOpen(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onFocusCapture={() => setOpen(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setOpen(false);
          }
        }}
      >
        <div className="pfc-stage">
          <motion.img
            src={image}
            alt={imageAlt}
            className="pfc-img"
            style={{ objectPosition: imagePosition }}
            loading="lazy"
            decoding="async"
            animate={reduceMotion ? undefined : { scale: open ? 1.09 : 1 }}
            transition={FOLDER_SPRING}
          />
          <div className="pfc-tint" aria-hidden="true" />
          {popular && <span className="pfc-popular">Most popular</span>}

          <motion.div
            className="pfc-folder-front"
            aria-hidden="true"
            animate={reduceMotion ? undefined : { y: open ? 38 : 0 }}
            transition={FOLDER_SPRING}
          >
            <svg viewBox="0 0 400 72" preserveAspectRatio="none">
              <path
                d="M0,18 L122,18 L146,2 L400,2 L400,72 L0,72 Z"
                fill={FILL_MAP[accent]}
                stroke={STROKE_MAP[accent]}
                strokeWidth="1.6"
              />
            </svg>
            <span className="pfc-num">{number}</span>
            <span className="pfc-folder-label">{name} plan</span>
          </motion.div>
        </div>

        <div className="pfc-body">
          <div>
            <h3 className="pfc-title">{name} plan</h3>
            <p className="pfc-desc">{description}</p>
          </div>

          <div className="pfc-price-row">
            <strong className="pfc-price">{priceLabel}</strong>
            <span className="pfc-period">{period}</span>
          </div>

          <span className="pfc-tariff">
            <Tag size={11} aria-hidden="true" />
            <span>{tariffLabel}</span>
          </span>

          <ul className="pfc-features">
            {features.map((f) => (
              <li key={f}>
                <Check size={13} strokeWidth={2.3} aria-hidden="true" />
                <span>{f}</span>
              </li>
            ))}
          </ul>

          <Link to={to} className="pfc-cta">
            <span>{ctaLabel}</span>
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </motion.article>
    </motion.div>
  );
}

export default PricingFolderCard;
