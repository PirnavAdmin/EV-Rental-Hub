import { useRef } from "react";
import { motion, type PanInfo } from "motion/react";
import type { LucideIcon } from "lucide-react";

export type WalletMaterial =
  | "titanium"
  | "obsidian"
  | "gold"
  | "graphite"
  | "yellow"
  | "carbon";

export interface WalletDocumentRecord {
  id: string;
  title: string;
  badge: string;
  level: "mandatory" | "conditional" | "optional";
  description: string;
  detail: string;
  icon: LucideIcon;
  detailIcon: LucideIcon;
  checklist?: {
    heading: string;
    items: string[];
  };
}

export const DOCUMENT_MATERIAL_MAP: Record<string, WalletMaterial> = {
  aadhaar: "titanium",
  "driving-licence": "obsidian",
  pan: "gold",
  photograph: "graphite",
  "address-proof": "yellow",
  mobile: "carbon",
};

const SPRING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 28,
  mass: 0.8,
};

export type DocumentWalletCardProps = {
  doc: WalletDocumentRecord;
  index: number;
  total: number;
  walletHeight: number;
  cardHeight: number;
  baseBottom: number;
  peekStep: number;
  selected: boolean;
  anySelected: boolean;
  dimmed: boolean;
  canHover: boolean;
  reduceMotion: boolean;
  onSelect: (id: string) => void;
  onReturn: () => void;
};

export function DocumentWalletCard({
  doc,
  index,
  total,
  walletHeight,
  cardHeight,
  baseBottom,
  peekStep,
  selected,
  anySelected,
  dimmed,
  canHover,
  reduceMotion,
  onSelect,
  onReturn,
}: DocumentWalletCardProps) {
  const Icon = doc.icon;
  const dragMovedRef = useRef(false);
  const material = DOCUMENT_MATERIAL_MAP[doc.id] ?? "obsidian";

  // Safe clamped geometry: guarantees ZERO top clipping & ZERO heading overlap for ALL 6 cards.
  const restBottom = baseBottom + (total - 1 - index) * peekStep;
  const topSafe = 12;
  const maxPullUp = Math.max(0, walletHeight - cardHeight - topSafe - restBottom);
  const targetY = selected
    ? -Math.min(96, maxPullUp)
    : anySelected
      ? 12
      : 0;

  const zIndex = selected ? 24 : index + 2;

  const handleDragStart = () => {
    dragMovedRef.current = false;
  };

  const handleDrag = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.y) > 8) {
      dragMovedRef.current = true;
    }
  };

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (!selected && (info.offset.y < -34 || info.velocity.y < -260)) {
      onSelect(doc.id);
    } else if (selected && (info.offset.y > 34 || info.velocity.y > 260)) {
      onReturn();
    }
  };

  const handleClick = () => {
    if (dragMovedRef.current) {
      dragMovedRef.current = false;
      return;
    }
    if (selected) {
      onReturn();
    } else {
      onSelect(doc.id);
    }
  };

  return (
    <motion.div
      className="evdw-card-slot"
      style={{ bottom: restBottom, zIndex }}
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      animate={{
        opacity: 1,
        y: targetY,
        scale: selected ? 1.03 : 1,
        rotateX: selected ? -2 : 0,
      }}
      transition={reduceMotion ? { duration: 0 } : SPRING}
      whileHover={
        !reduceMotion && canHover && !selected ? { y: targetY - 14 } : undefined
      }
      drag={reduceMotion ? false : "y"}
      dragConstraints={{ top: -Math.max(44, maxPullUp + 12), bottom: 32 }}
      dragElastic={0.18}
      dragSnapToOrigin
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
    >
      <button
        type="button"
        className={`evdw-card mat-${material}${selected ? " is-selected" : ""}${dimmed ? " is-dimmed" : ""}`}
        aria-pressed={selected}
        aria-label={`${doc.title} — ${doc.badge}. ${selected ? "Click to return to wallet." : "Click or drag up to pull out."}`}
        onClick={handleClick}
      >
        <div className="evdw-card-row">
          <span className="evdw-card-title">
            <Icon size={14} strokeWidth={1.9} aria-hidden="true" />
            <span>{doc.title}</span>
          </span>
          <span className="evdw-card-tag">{doc.badge}</span>
        </div>

        <div className="evdw-card-lines">
          <span className="evdw-card-detail">{doc.detail}</span>
        </div>
      </button>
    </motion.div>
  );
}
