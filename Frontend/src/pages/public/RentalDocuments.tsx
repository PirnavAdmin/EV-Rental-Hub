import { motion, useReducedMotion, type Variants } from "motion/react";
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
  UserCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import "./RentalDocuments.css";

type RequirementLevel = "mandatory" | "conditional" | "optional";

interface DocumentItem {
  id: string;
  title: string;
  badge: string;
  level: RequirementLevel;
  description: string;
  detail: string;
  icon: LucideIcon;
  detailIcon: LucideIcon;
}

const documents: DocumentItem[] = [
  {
    id: "aadhaar",
    title: "Aadhaar Card",
    badge: "Mandatory",
    level: "mandatory",
    description:
      "Government-issued identity proof used for KYC verification. Masked Aadhaar (both sides) or an accepted alternative such as Passport or Voter ID may be used.",
    detail: "Last 4 digits only · JPG, PNG, PDF (max 5 MB)",
    icon: IdCard,
    detailIcon: ShieldCheck,
  },
  {
    id: "driving-licence",
    title: "Driving Licence",
    badge: "If required",
    level: "conditional",
    description:
      "Valid driving licence, where required for the selected EV bike category. Upload both front and back sides when applicable.",
    detail: "Valid through return date · JPG, PNG, PDF",
    icon: CreditCard,
    detailIcon: Clock,
  },
  {
    id: "pan",
    title: "PAN Card",
    badge: "Optional",
    level: "optional",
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
    description:
      "Active mobile number for OTP verification, booking updates, and handover confirmation.",
    detail: "10-digit active Indian mobile number",
    icon: Smartphone,
    detailIcon: PhoneCall,
  },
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

const ease = [0.2, 0.75, 0.25, 1] as const;

const headerVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease } },
};

const gridVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.42, ease } },
};

export default function RentalDocuments() {
  const reduceMotion = useReducedMotion();
  const initial = reduceMotion ? false : "hidden";

  return (
    <section
      id="documents-required"
      className="section rental-docs"
      aria-labelledby="docs-heading"
    >
      <div className="container">
        <motion.div
          className="docs-header"
          variants={headerVariants}
          initial={initial}
          whileInView="visible"
          viewport={{ once: true, amount: 0.25 }}
        >
          <div className="docs-header-copy">
            <div className="docs-label">
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Before You Ride</span>
            </div>
            <h2 id="docs-heading">Documents Required to Rent an EV Bike</h2>
            <p className="docs-subtitle">
              Get your documents ready and enjoy a smooth, secure, and hassle-free EV rental experience.
            </p>
          </div>

          <ul className="docs-legend" aria-label="Document requirement legend">
            <li className="docs-legend-item is-mandatory">
              <span className="docs-legend-dot" aria-hidden="true" />
              Mandatory
            </li>
            <li className="docs-legend-item is-conditional">
              <span className="docs-legend-dot" aria-hidden="true" />
              If required
            </li>
            <li className="docs-legend-item is-optional">
              <span className="docs-legend-dot" aria-hidden="true" />
              Optional
            </li>
          </ul>
        </motion.div>

        <motion.div
          className="docs-grid"
          variants={gridVariants}
          initial={initial}
          whileInView="visible"
          viewport={{ once: true, amount: 0.12 }}
        >
          {documents.map((doc) => {
            const Icon = doc.icon;
            const DetailIcon = doc.detailIcon;
            return (
              <motion.article
                key={doc.id}
                className={`doc-card doc-card--${doc.level}`}
                variants={cardVariants}
                tabIndex={0}
              >
                <div className="doc-card-top">
                  <span className="doc-card-icon" aria-hidden="true">
                    <Icon size={21} strokeWidth={2} />
                  </span>
                  <span className={`doc-badge doc-badge--${doc.level}`}>
                    <span className="doc-badge-dot" aria-hidden="true" />
                    {doc.badge}
                  </span>
                </div>

                <div className="doc-card-body">
                  <h3>{doc.title}</h3>
                  <p>{doc.description}</p>
                </div>

                <div className="doc-card-meta">
                  <DetailIcon size={13} aria-hidden="true" />
                  <span>{doc.detail}</span>
                </div>
              </motion.article>
            );
          })}
        </motion.div>

        <motion.div
          className="docs-tips"
          variants={headerVariants}
          initial={initial}
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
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

          <ul className="docs-tips-grid">
            {tips.map(({ text, icon: TipIcon }) => (
              <li key={text} className="docs-tip-item">
                <span className="docs-tip-icon" aria-hidden="true">
                  <TipIcon size={15} strokeWidth={2} />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.aside
          className="docs-privacy"
          aria-labelledby="docs-privacy-heading"
          variants={headerVariants}
          initial={initial}
          whileInView="visible"
          viewport={{ once: true, amount: 0.25 }}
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
