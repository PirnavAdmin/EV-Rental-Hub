import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
export const slug = (s) => "s-" + String(s).toLowerCase().replace(/\s+/g, "-");
export const Badge = ({ s }) => <span className={`badge ${slug(s)}`}>{s}</span>;

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <h3>{title}</h3>
          <button className="btn sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Confirm({ text, onYes, onClose }) {
  return (
    <Modal title="Please confirm" onClose={onClose}>
      <p>{text}</p>
      <div className="row">
        <button
          className="btn danger"
          onClick={() => {
            onYes();
            onClose();
          }}
        >
          Yes, delete
        </button>
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}
export function Battery({ pct }) {
  const color =
    pct >= 80
      ? "#16A34A"
      : pct >= 50
        ? "#65A30D"
        : pct >= 20
          ? "#FACC15"
          : "#DC2626";
  const label =
    pct >= 80
      ? "Excellent"
      : pct >= 50
        ? "Good"
        : pct >= 20
          ? "Low Battery"
          : "Critical Battery";
  return (
    <div>
      <div className="row between muted">
        <span>{label}</span>
        <b>{pct}%</b>
      </div>
      <div className="bar">
        <i style={{ width: pct + "%", background: color }} />
      </div>
    </div>
  );
}
export const Empty = ({ text }) => <div className="empty">{text}</div>;
export const Skeleton = ({ width = "100%", height = 16, radius }) => (
  <span
    className="skeleton"
    aria-hidden="true"
    style={{
      width,
      height,
      borderRadius: radius,
      display: "block",
    }}
  />
);
export function ScrollReveal({
  as: Tag = "div",
  children,
  className = "",
  delay = 0,
  ...props
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setVisible(true);
        observer.unobserve(element);
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`scroll-reveal${visible ? " scroll-reveal-visible" : ""}${className ? ` ${className}` : ""}`}
      style={{ "--reveal-delay": `${delay}ms` }}
      {...props}
    >
      {children}
    </Tag>
  );
}
export const BikeImg = ({
  src,
  label = "Representative electric scooter photo",
}) => (
  <div className="bike-img">
    <img
      src={src}
      alt={label}
      onError={(e) => {
        e.target.style.display = "none";
      }}
    />
    <span className="bike-img-caption">Representative photo · {label}</span>
  </div>
);
