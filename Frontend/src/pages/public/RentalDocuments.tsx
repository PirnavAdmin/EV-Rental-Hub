import { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Variants,
} from "motion/react";
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  CreditCard,
  EyeOff,
  FileCheck2,
  FileText,
  HardHat,
  IdCard,
  Info,
  Lock,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { EVDocumentWallet } from "../../components/ev/EVDocumentWallet";
import "./RentalDocuments.css";

type RequirementLevel = "mandatory" | "conditional" | "optional";

interface DocumentItem {
  id: string;
  title: string;
  badge: string;
  level: RequirementLevel;
  sparkleDelayMs: number;
  sparkleTone: "gold" | "blue" | "silver" | "warm-gold" | "white" | "yellow";
  description: string;
  detail: string;
  icon: LucideIcon;
  detailIcon: LucideIcon;
  checklist?: {
    heading: string;
    items: string[];
  };
}

const documents: DocumentItem[] = [
  {
    id: "aadhaar",
    title: "Aadhaar Card",
    badge: "Mandatory",
    level: "mandatory",
    sparkleDelayMs: 0,
    sparkleTone: "gold",
    description:
      "Government-issued identity proof used for KYC verification. Masked Aadhaar (both sides) or an accepted alternative such as Passport or Voter ID may be used.",
    detail: "Last 4 digits only · JPG, PNG, PDF (max 5 MB)",
    icon: IdCard,
    detailIcon: ShieldCheck,
    checklist: {
      heading: "Aadhaar Preparation Checklist",
      items: [
        "Prepare masked Aadhaar copies (both sides) where applicable.",
        "Keep document details clear, sharp, and fully readable.",
        "Use accepted formats: JPG, PNG, or PDF.",
        "Keep file size within the 5 MB limit.",
        "Alternatively, Passport or Voter ID may be used per policy.",
      ],
    },
  },
  {
    id: "driving-licence",
    title: "Driving Licence",
    badge: "If required",
    level: "conditional",
    sparkleDelayMs: 200,
    sparkleTone: "blue",
    description:
      "Valid driving licence, where required for the selected EV bike category. Upload both front and back sides when applicable.",
    detail: "Valid through return date · JPG, PNG, PDF",
    icon: CreditCard,
    detailIcon: Clock,
    checklist: {
      heading: "Driving Licence Checklist",
      items: [
        "Verify the licence remains valid through your return date.",
        "Prepare both front and back sides when applicable.",
        "Ensure text, photo, and number are clearly readable.",
        "Save as JPG, PNG, or PDF within the upload limit.",
        "Confirm eligibility for the selected EV bike category.",
      ],
    },
  },
  {
    id: "pan",
    title: "PAN Card",
    badge: "Optional",
    level: "optional",
    sparkleDelayMs: 400,
    sparkleTone: "silver",
    description:
      "Additional identity verification, if requested during your booking application.",
    detail: "Format: AAAAA9999A · Masked after review",
    icon: FileText,
    detailIcon: EyeOff,
  },
  {
    id: "photograph",
    title: "Passport Size Photograph",
    badge: "Mandatory",
    level: "mandatory",
    sparkleDelayMs: 600,
    sparkleTone: "warm-gold",
    description:
      "Recent, clear front-facing photograph used for profile verification during booking.",
    detail: "JPG, PNG, or PDF · Max 5 MB",
    icon: UserRound,
    detailIcon: FileCheck2,
  },
  {
    id: "address-proof",
    title: "Address Proof",
    badge: "Optional",
    level: "optional",
    sparkleDelayMs: 800,
    sparkleTone: "white",
    description:
      "Valid residential address proof, if required by the active verification policy for your booking.",
    detail: "Matches entered address · JPG, PNG, PDF",
    icon: MapPin,
    detailIcon: FileCheck2,
  },
  {
    id: "mobile",
    title: "Mobile Number",
    badge: "Mandatory",
    level: "mandatory",
    sparkleDelayMs: 1000,
    sparkleTone: "yellow",
    description:
      "Active mobile number for OTP verification, booking updates, and handover confirmation.",
    detail: "10-digit active Indian mobile number",
    icon: Smartphone,
    detailIcon: PhoneCall,
  },
];

const legendOptions: { id: RequirementLevel; label: string }[] = [
  { id: "mandatory", label: "Mandatory" },
  { id: "conditional", label: "If required" },
  { id: "optional", label: "Optional" },
];

const tips: { text: string; icon: LucideIcon }[] = [
  { text: "Ensure all documents are valid and clearly readable.", icon: FileCheck2 },
  { text: "Keep your original documents available for verification if required.", icon: IdCard },
  { text: "Ensure your name matches your submitted documents.", icon: UserCheck },
  { text: "Complete your KYC verification before bike pickup, where required.", icon: BadgeCheck },
  { text: "Keep your registered mobile number active.", icon: PhoneCall },
  { text: "Check your driving licence validity.", icon: Clock },
  { text: "Wear a helmet and follow traffic regulations.", icon: HardHat },
];

const privacyHighlights: { label: string; icon: LucideIcon }[] = [
  { label: "Protected private file storage", icon: Lock },
  { label: "Masked PAN & licence display", icon: EyeOff },
  { label: "Scheduled 30-day cleanup", icon: Clock },
];

const ease = [0.22, 1, 0.36, 1] as const;


const tipsContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0.06,
      staggerChildren: 0.045,
    },
  },
};

const tipItemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease },
  },
};

function useCanHoverFinePointer() {
  const [canHover, setCanHover] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setCanHover(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  return canHover;
}

interface LegendButtonProps {
  level: RequirementLevel;
  label: string;
  active: boolean;
  canHover: boolean;
  reduceMotion: boolean;
  onSelect: (level: RequirementLevel) => void;
  onHover: (level: RequirementLevel | null) => void;
}

function LegendButton({
  level,
  label,
  active,
  canHover,
  reduceMotion,
  onSelect,
  onHover,
}: LegendButtonProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 320, damping: 20 });
  const sy = useSpring(y, { stiffness: 320, damping: 20 });

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canHover || reduceMotion || (e.pointerType !== "mouse" && e.pointerType !== "pen")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (rect.left + rect.width / 2)) * 0.16);
    y.set((e.clientY - (rect.top + rect.height / 2)) * 0.22);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
    onHover(null);
  };

  return (
    <motion.button
      type="button"
      className={`docs-legend-item is-${level} ${active ? "is-active" : ""}`}
      aria-pressed={active}
      style={canHover && !reduceMotion ? { x: sx, y: sy } : undefined}
      onClick={() => onSelect(level)}
      onPointerEnter={() => canHover && onHover(level)}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
    >
      {active && (
        <motion.span
          layoutId="docs-legend-active-pill"
          className={`docs-legend-pill is-${level}`}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 340, damping: 28 }
          }
          aria-hidden="true"
        />
      )}
      <span className="docs-legend-dot" aria-hidden="true" />
      <span className="docs-legend-text">{label}</span>
    </motion.button>
  );
}

export default function RentalDocuments() {
  const reduceMotion = !!useReducedMotion();
  const canHover = useCanHoverFinePointer();
  const initial = reduceMotion ? false : "hidden";
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(true);

  const [selectedLevel, setSelectedLevel] = useState<RequirementLevel | null>(null);
  const [hoveredLevel, setHoveredLevel] = useState<RequirementLevel | null>(null);
  const activeLevel = hoveredLevel ?? selectedLevel;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const toggleLevel = (level: RequirementLevel) => {
    setSelectedLevel((prev) => (prev === level ? null : level));
  };

  return (
    <section
      ref={sectionRef}
      id="documents-required"
      className="section rental-docs"
      data-inview={inView ? "true" : "false"}
      aria-labelledby="docs-heading"
    >
      <div className="docs-ambient-glow" aria-hidden="true" />
      <div className="container">
        <div className="docs-header">
          <div className="docs-header-copy">
            <motion.div
              className="docs-label"
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.4, ease }}
            >
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Before You Ride</span>
              <span className="docs-label-sparkle animate-sparkle" aria-hidden="true">
                <Sparkles size={13} strokeWidth={2.2} />
              </span>
            </motion.div>

            <h2 id="docs-heading" className="docs-heading-mask">
              <motion.span
                className="docs-heading-line"
                initial={
                  reduceMotion
                    ? false
                    : { opacity: 0, y: 20, clipPath: "inset(0 0 100% 0)" }
                }
                whileInView={{ opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.52, delay: 0.06, ease }}
              >
                Documents Required to Rent an EV Bike
              </motion.span>
              <motion.span
                className="docs-heading-accent"
                aria-hidden="true"
                initial={reduceMotion ? false : { scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.55, delay: 0.22, ease }}
              />
            </h2>

            <motion.p
              className="docs-subtitle"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: "some" }}
              transition={{ duration: 0.44, delay: 0.16, ease }}
            >
              Get your documents ready and enjoy a smooth, secure, and hassle-free EV rental experience.
            </motion.p>
          </div>

          <motion.div
            className="docs-legend"
            role="group"
            aria-label="Highlight documents by requirement level"
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.42, delay: 0.24, ease }}
          >
            {legendOptions.map((opt) => (
              <LegendButton
                key={opt.id}
                level={opt.id}
                label={opt.label}
                active={selectedLevel === opt.id}
                canHover={canHover}
                reduceMotion={reduceMotion}
                onSelect={toggleLevel}
                onHover={setHoveredLevel}
              />
            ))}
          </motion.div>
        </div>

        <EVDocumentWallet documents={documents} activeLevel={activeLevel} />

        <motion.div
          className="docs-tips"
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.46, ease }}
        >
          <div className="docs-tips-head">
            <div className="docs-tips-title-wrap">
              <span className="docs-tips-icon" aria-hidden="true">
                <Info size={18} strokeWidth={2.1} />
              </span>
              <div>
                <h3>Before You Ride — Important Tips</h3>
                <p>A quick checklist to make pickup and KYC review effortless.</p>
              </div>
            </div>
            <Link to="/bikes" className="btn btn-primary btn-sm docs-cta">
              Browse EV Bikes <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <motion.ul
            className="docs-tips-grid"
            variants={tipsContainerVariants}
            initial={initial}
            whileInView="visible"
            viewport={{ once: true, amount: "some" }}
          >
            {tips.map(({ text, icon: TipIcon }) => (
              <motion.li
                key={text}
                className="docs-tip-item"
                variants={tipItemVariants}
                tabIndex={0}
              >
                <span className="docs-tip-icon" aria-hidden="true">
                  <TipIcon size={15} strokeWidth={2} />
                </span>
                <span>{text}</span>
              </motion.li>
            ))}
          </motion.ul>
        </motion.div>

        <motion.aside
          className="docs-privacy"
          aria-labelledby="docs-privacy-heading"
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.44, ease }}
        >
          <div className="docs-privacy-main">
            <span className="docs-privacy-icon" aria-hidden="true">
              <ShieldCheck size={20} strokeWidth={2} />
            </span>
            <div className="docs-privacy-copy">
              <h3 id="docs-privacy-heading">Your Privacy Matters</h3>
              <p>
                Your documents are used for authorized identity and rental verification purposes.
              </p>
            </div>
          </div>

          <ul className="docs-privacy-pills" aria-label="Document handling safeguards">
            {privacyHighlights.map(({ label, icon: PillIcon }) => (
              <li key={label} className="docs-privacy-pill">
                <PillIcon size={13} aria-hidden="true" />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </motion.aside>
      </div>
    </section>
  );
}
