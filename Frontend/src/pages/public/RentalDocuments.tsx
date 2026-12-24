import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { ArrowLeft, ArrowRight, Pause, Play, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import "./RentalDocuments.css";

const documents = [
  {
    kind: "licence", title: "Driving Licence", number: "DL •••• 2048",
    text: "If your bike requires a licence, upload both sides. It must stay valid through your return date.",
  },
  {
    kind: "aadhaar", title: "Aadhaar Card", number: "XXXX XXXX 2048",
    text: "If Masked Aadhaar is offered, upload both sides for identity and address checks. Enter only the last four digits.",
  },
  {
    kind: "pan", title: "PAN Card", number: "XXXXX •••• X",
    text: "Keep your PAN handy for additional identity checks if requested. Choose your main ID from the options in the booking form.",
  },
  {
    kind: "photo", title: "Passport-Size Photograph",
    text: "Upload a recent, clear photo of yourself facing the camera. Use a JPG, PNG or PDF file up to 5 MB.",
  },
];

export default function RentalDocuments() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const slide = documents[index];
  const section = useRef<HTMLElement>(null);
  const visible = useInView(section);
  const playing = visible && !paused && !hover && !focus;
  const move = (by: number) => setIndex(i => (i + by + documents.length) % documents.length);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => move(1), 4000);
    return () => window.clearTimeout(timer);
  }, [playing, index]);

  return (
    <section ref={section} className="section rental-docs" aria-labelledby="docs-heading" aria-roledescription="carousel">
      <div className="container">
        <div className="docs-panel"
          onPointerEnter={e => { if (e.pointerType === "mouse") setHover(true); }}
          onPointerLeave={() => setHover(false)}
          onFocus={e => setFocus(e.target.matches(":focus-visible"))}
          onBlur={() => setFocus(false)}
          onTouchStart={e => {
            const touch = e.touches[0];
            start.current = e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
          }}
          onTouchEnd={e => {
            if (!start.current) return;
            const touch = e.changedTouches[0];
            const dx = touch.clientX - start.current.x;
            const dy = touch.clientY - start.current.y;
            start.current = null;
            if (Math.abs(dx) > Math.max(45, Math.abs(dy))) move(dx < 0 ? 1 : -1);
          }}>
          <header>
            <div className="docs-label"><ShieldCheck size={16} /> Before you ride</div>
            <h2 id="docs-heading">Documents Required <span>to Rent an EV Bike</span></h2>
            <p>Get ready to ride with these essential documents.</p>
          </header>
          <div className="docs-copy" aria-live={playing ? "off" : "polite"} aria-atomic="true">
            <div key={index}>
              <h3><span>0{index + 1}</span>{slide.title}</h3>
              <p>{slide.text}</p>
            </div>
          </div>
          <div className="docs-stage">
            <div key={slide.kind} className={`docs-print docs-${slide.kind}`} role="img"
              aria-label={`Fictional ${slide.title} example for Aarav Rao`}>
              {slide.number && <strong><ShieldCheck />{slide.title}</strong>}
              <img src="/images/sample-avatar.jpg" alt="" loading="lazy" />
              {slide.number && <div>
                <small>Name</small><b>Aarav Rao</b>
                <small>{index === 1 ? "Address" : "Date of birth"}</small>
                <b>{index === 1 ? "Hyderabad, Telangana" : "14 June 1998"}</b>
              </div>}
              {slide.number && <code>{slide.number}</code>}
              <em>Sample</em>
            </div>
          </div>
          <div className="docs-actions">
            <Link className="btn btn-primary" to="/bikes">Book Your Ride <ArrowRight size={16} /></Link>
            <div className="docs-controls">
              <button aria-label="Previous document" onClick={() => move(-1)}><ArrowLeft size={18} /></button>
              {documents.map((doc, i) => (
                <button key={doc.kind} className="docs-dot" aria-label={doc.title}
                  aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)} />
              ))}
              <button aria-label="Next document" onClick={() => move(1)}><ArrowRight size={18} /></button>
              <button aria-label={paused ? "Play slideshow" : "Pause slideshow"}
                onClick={() => { setPaused(!paused); setFocus(false); }}>
                {paused ? <Play size={15} /> : <Pause size={15} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
