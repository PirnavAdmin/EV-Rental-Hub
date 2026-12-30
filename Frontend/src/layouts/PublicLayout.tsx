import { useEntrance, effects } from "../components/motion";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, AtSign, Bike, Download, Globe, Mail, MapPin, Menu, Phone, Play, Send, Share2, ShieldCheck, WifiOff, X,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { DemoNotice, Logo, ThemeToggle } from "../components/ui";

const links = [
  { to: "/", label: "Home" },
  { to: "/bikes", label: "Explore bikes" },
  { to: "/pricing", label: "Pricing" },
  { to: "/hubs", label: "Battery hubs" },
];

export function OfflineBar() {
  const { online } = useApp();
  if (online) return null;
  return <div className="offline-bar"><WifiOff size={13} /> You're offline. Cached demo data remains available.</div>;
}

export default function PublicLayout() {
  const { session, logout, toast, installApp, canInstall } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [email, setEmail] = useState("");
  const location = useLocation();
  const isHome = location.pathname === "/";
  const page = useEntrance<HTMLElement>(location.pathname);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isHome) { setScrolled(false); return; }
    const sync = () => setScrolled(window.scrollY > 56);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, [isHome]);

  useEffect(() => { setMenuOpen(false); window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }); }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        document.querySelector<HTMLButtonElement>(".nav-burger")?.focus();
      }
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  const subscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) { toast("error", "Enter a valid email", "This newsletter is a simulated feature."); return; }
    toast("success", "You're on the list", "Offer updates will be simulated in this demo.");
    setEmail("");
  };

  return (
    <div className={isHome ? "public-shell is-home" : "public-shell"}>
      <OfflineBar />
      <div className="top-note">
        <div className="container">
          <span><ShieldCheck size={11} /> Demo prototype · OTP, payments, GPS & KYC are simulated</span>
          <span><b>Hyderabad, Telangana</b> · Support +91 40 4850 1100</span>
        </div>
      </div>
      <header className={`public-nav ${isHome ? `is-hero-floating${scrolled ? " is-scrolled" : ""}` : ""}`}>
        <div className="container nav-inner">
          <Link to="/" aria-label="EV Rental Hub home"><Logo /></Link>
          <nav className="nav-links" aria-label="Main navigation">
            {links.map((l) => <NavLink key={l.to} to={l.to} end={l.to === "/"} className={({ isActive }) => (isActive ? "active" : "")}>{l.label}</NavLink>)}
          </nav>
          <div className="nav-actions">
            <ThemeToggle />
            {session ? (
              <Link to={session.role === "customer" ? "/customer" : session.role === "delivery" ? "/delivery" : "/admin"} className="btn btn-ghost btn-sm nav-signin">
                {session.role === "customer" ? "My dashboard" : session.role === "delivery" ? "Rider workspace" : "Admin console"}
              </Link>
            ) : (
              <Link to="/login" className="btn btn-ghost btn-sm nav-signin">Sign in</Link>
            )}
            <Link to="/bikes" className="btn btn-primary btn-sm">Book a ride <ArrowRight size={14} /></Link>
            <button className="icon-btn nav-burger" onClick={() => setMenuOpen((v) => !v)} aria-label="Toggle menu" aria-expanded={menuOpen}>{menuOpen ? <X size={18} /> : <Menu size={18} />}</button>
          </div>
        </div>
        {menuOpen && (
          <motion.div className="mobile-nav" variants={effects.dropdown} initial="hidden" animate="visible">
            {links.map((l) => <NavLink key={l.to} to={l.to} onClick={() => setMenuOpen(false)}>{l.label} <ArrowUpRight size={15} /></NavLink>)}
            <NavLink to={session ? (session.role === "customer" ? "/customer" : `/${session.role}`) : "/login"} onClick={() => setMenuOpen(false)}>
              {session ? "Go to dashboard" : "Sign in to your account"} <ArrowUpRight size={15} />
            </NavLink>
            {session && <button className="btn btn-ghost btn-block" onClick={() => { logout(); setMenuOpen(false); navigate("/"); }}>Sign out</button>}
            <Link to="/bikes" className="btn btn-primary btn-block" onClick={() => setMenuOpen(false)}>Book an electric bike <ArrowRight size={15} /></Link>
          </motion.div>
        )}
      </header>
      <main className="public-main" ref={page}><Outlet /></main>
      <motion.footer className="public-footer" variants={effects.reveal} initial="hidden" whileInView="visible" viewport={{ once: true }}>
        <div className="container footer-main">
          <div className="footer-brand">
            <Link to="/"><Logo invert /></Link>
            <p>Hyderabad's premium electric mobility network. Daily commutes, weekend rides and delivery work — powered by clean energy.</p>
            <div className="footer-social">
              <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><AtSign size={15} /></a>
              <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Share2 size={15} /></a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><Globe size={15} /></a>
              <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" aria-label="YouTube"><Play size={15} /></a>
            </div>
          </div>
          <div className="footer-col">
            <h4>Ride with us</h4>
            <Link to="/bikes">Explore fleet</Link>
            <Link to="/pricing">Rental plans</Link>
            <Link to="/hubs">Charging hubs</Link>
            <Link to="/register">Create account</Link>
          </div>
          <div className="footer-col">
            <h4>Contact</h4>
            <span><MapPin size={13} /> Madhapur, Hyderabad<br />Telangana 500081</span>
            <a href="tel:+914048501100"><Phone size={13} /> +91 40 4850 1100</a>
            <a href="mailto:support@evrentalhub.in"><Mail size={13} /> support@evrentalhub.in</a>
            <span><ShieldCheck size={13} /> Support 7 AM – 10 PM</span>
          </div>
          <div className="footer-col">
            <h4>Stay charged</h4>
            <p style={{ fontSize: 11.5, lineHeight: 1.6 }}>Monthly offers, new hubs and fleet drops. No spam — ever.</p>
            <form className="footer-news" onSubmit={subscribe}>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Email for newsletter" />
              <button type="submit" aria-label="Subscribe"><Send size={15} /></button>
            </form>
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 10, width: "100%", background: "#1c1c1f", color: "#fff", borderColor: "#333" }} onClick={installApp}>
              <Download size={14} /> {canInstall ? "Install the app" : "Add to home screen"}
            </button>
            <Bike size={14} style={{ marginTop: 12, color: "#facc15" }} aria-hidden="true" />
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} EV Rental Hub. Frontend demonstration project.</span>
          <div>
            <button className="link-btn" onClick={() => toast("info", "Privacy policy (demo)", "This prototype stores only demo account data in your browser. No Aadhaar, banking or payment details are stored.")}>Privacy</button>
            <button className="link-btn" onClick={() => toast("info", "Rental terms (demo)", "All rentals, OTPs and payments in this prototype are simulated and carry no legal obligation.")}>Terms</button>
            <Link to="/login">Partner login</Link>
          </div>
        </div>
        <div className="footer-demo"><div className="container">Prototype demonstration · Maps use OpenStreetMap demonstration coordinates · Brand names indicate supported use cases, not official partnerships.</div></div>
      </motion.footer>
    </div>
  );
}

export function PageHero({ eyebrow, title, subtitle, meta, children }: { eyebrow: string; title: string; subtitle: string; meta?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="page-hero">
      <div className="container">
        <div className="breadcrumb"><Link to="/">Home</Link> <span>/</span> <span>{eyebrow}</span></div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
        {meta && <div className="page-hero-meta">{meta}</div>}
        {children}
      </div>
    </section>
  );
}

export function DemoStrip() {
  return <div className="container" style={{ paddingTop: 16, paddingBottom: 16 }}><DemoNotice /></div>;
}
