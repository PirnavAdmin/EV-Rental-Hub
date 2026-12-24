import { useEntrance } from "../components/motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { getBackendHealth } from "../services/adminApi";
import { useAdminNotifications } from "../context/AdminNotificationsContext";
import { NotificationDropdown } from "../pages/admin/AdminNotifications";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight, Bell, ChevronDown, Headphones, LifeBuoy, LogOut, Menu, Phone, RefreshCcw,
  Search, Settings, ShieldAlert, ShieldCheck, Sparkles, User, Wallet, WifiOff, X,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import type { Role } from "../data/seed";
import { Logo, Modal, ThemeToggle } from "../components/ui";
import { findNavLabel, navForRole, roleMeta } from "./nav";

export function ProtectedRoute({ role, children }: { role: Role; children: React.ReactNode }) {
  const { session, delivery } = useApp();
  if (!session) return <Navigate to="/login" replace state={{ role }} />;
  if (session.role !== role) return <Navigate to={`/${session.role}`} replace />;
  if (role === "delivery" && (!delivery || delivery.profile.id !== session.userId || delivery.expiresAt <= Date.now())) {
    return <Navigate to="/login" replace state={{ role }} />;
  }
  return <>{children}</>;
}

const rolePath: Record<Role, string> = { customer: "/customer", delivery: "/delivery", admin: "/admin" };

export default function DashboardLayout({ role }: { role: Role }) {
  const { db, delivery, session, logout, online, toast, resetDemo, adminBootstrap } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [healthy, setHealthy] = useState<boolean | null>(null);
  useEffect(() => {
    if (role !== "admin" || !online) return;
    const controller = new AbortController();
    const check = async () => {
      try {
        const result = await getBackendHealth(AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]));
        if (!controller.signal.aborted) setHealthy(result?.status === "healthy" && result.connected !== false);
      } catch {
        if (!controller.signal.aborted) setHealthy(false);
      }
    };
    const start = window.setTimeout(check, 0);
    const interval = window.setInterval(check, 60000);
    return () => {
      controller.abort();
      window.clearTimeout(start);
      window.clearInterval(interval);
    };
  }, [role, online]);
  const connectionLabel = !online ? "Offline" : role !== "admin" ? "Demo online"
    : healthy == null ? "Checking API" : healthy ? "API online" : "API unavailable";
  const page = useEntrance<HTMLDivElement>(location.pathname);
  const [compact, setCompact] = useState(false);
  const [closedGroups, setClosedGroups] = useState<string[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const [search, setSearch] = useState("");
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const groups = navForRole[role];
  const meta = roleMeta[role];
  const currentLabel = findNavLabel(groups, location.pathname);
  const RoleIcon = meta.icon;

  useEffect(() => { setSidebarOpen(false); setNotifOpen(false); setProfileOpen(false); setSearch(""); }, [location.pathname]);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector(".modal-root")) return;
      if (profileOpen) profileRef.current?.querySelector("button")?.focus();
      if (notifOpen) notifRef.current?.querySelector("button")?.focus();
      if (sidebarOpen) requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(".topbar-burger")?.focus());
      setProfileOpen(false);
      setNotifOpen(false);
      setSidebarOpen(false);
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("mousedown", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", escape);
    };
  }, [profileOpen, notifOpen, sidebarOpen]);
  useEffect(() => {
    document.body.style.overflow = sidebarOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [sidebarOpen]);

  useEffect(() => {
    if (!sidebarOpen) return;
    document.querySelector<HTMLButtonElement>(".sidebar-close")?.focus();
    const desktop = matchMedia("(min-width: 1025px)");
    const closeDrawer = () => { if (desktop.matches) setSidebarOpen(false); };
    desktop.addEventListener("change", closeDrawer);
    return () => desktop.removeEventListener("change", closeDrawer);
  }, [sidebarOpen]);

  const { unread, rows: notices, inbox } = useAdminNotifications();
  const countKnown = notices && inbox.every(n => n.read !== null);

  const badgeFor = (to: string): { n: number; alert?: boolean } | null => {
    if (role === "admin") {
      if (to === "/admin/notifications" && unread) return { n: unread, alert: true };
      if (to === "/admin/kyc") { const n = db.customers.filter((c) => c.kycStatus === "Pending").length; return n ? { n } : null; }
      if (to === "/admin/complaints") { const n = db.complaints.filter((c) => c.status !== "Resolved").length; return n ? { n, alert: true } : null; }
      if (to === "/admin/requests") { const n = db.requests.filter((r) => r.status === "Pending").length; return n ? { n } : null; }
      if (to === "/admin/repairs") { const n = db.repairs.filter((r) => r.status !== "Resolved").length; return n ? { n } : null; }
      if (to === "/admin/inventory") { const n = db.parts.filter((p) => p.stock < p.reorder).length; return n ? { n, alert: true } : null; }
      return null;
    }
    if (role === "delivery") {
      if (to === "/delivery/tasks") { const n = delivery?.dashboard.activeRequests.length; return n ? { n } : null; }
      if (to === "/delivery/battery") { const n = delivery?.dashboard.activeRequests.filter(t => t.type === "Swap").length; return n ? { n, alert: true } : null; }
      return null;
    }
    if (to === "/customer/bookings") { const n = db.bookings.filter((b) => b.customerId === session?.userId && ["Active", "Upcoming"].includes(b.status)).length; return n ? { n } : null; }
    return null;
  };

  const switchRole = (next: Role) => {
    logout();
    navigate("/login", { state: { role: next } });
  };

  const searchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!search.trim()) return;
    if (role === "customer") navigate(`/customer/browse?q=${encodeURIComponent(search.trim())}`);
    else if (role === "admin") navigate(`/admin/bikes?q=${encodeURIComponent(search.trim())}`);
    else navigate(`/delivery/tasks?q=${encodeURIComponent(search.trim())}`);
    toast("info", "Search applied", `Showing demo results for “${search.trim()}”.`);
    setSearch("");
  };

  const profile = role === "admin" ? db.admins.find(a => a.id === session?.userId) : undefined;
  const displayName = profile?.name || session?.name || meta.label;

  return (
    <div className={compact ? "dash-shell compact-nav" : "dash-shell"}>
      {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`} aria-label={`${meta.label} navigation`}>
        <div className="sidebar-head">
          <Link to={rolePath[role]} aria-label="Dashboard home"><Logo invert /></Link>
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X size={16} /></button>
        </div>
        <div className="sidebar-role">
          <span className="sidebar-role-icon"><RoleIcon size={16} /></span>
          <div><small>{meta.label}</small><b>{meta.accent}</b></div>
          <span className="live-dot" title={connectionLabel} />
        </div>
        <div className="sidebar-scroll">
          {groups.map((group) => (
            <div className="nav-group" key={group.label}>
              <button className="nav-group-label" aria-expanded={!closedGroups.includes(group.label)}
                onClick={() => setClosedGroups(prev => prev.includes(group.label)
                  ? prev.filter(label => label !== group.label) : [...prev, group.label])}>
                {group.label}<ChevronDown size={13} />
              </button>
              <div className="nav-fold"><div>
              {group.items.map((item) => {
                const badge = badgeFor(item.to);
                return (
                  <NavLink title={item.label} aria-label={item.label} key={item.to} to={item.to} end={item.to === rolePath[role]} className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}>
                    <item.icon size={15} />
                    <span>{item.label}</span>
                    {badge && <span className={`side-badge ${badge.alert ? "alert" : ""}`}>{badge.n}</span>}
                  </NavLink>
                );
              })}
              </div></div>
            </div>
          ))}
        </div>
        <div className="sidebar-foot">
          {role === "customer" && (
            <div className="sidebar-promo">
              <strong><Sparkles size={12} style={{ verticalAlign: "-1px" }} /> Ride+ membership</strong>
              <p>Save 10% on every ride and get priority battery swaps.</p>
              <Link to="/customer/membership">View plans <ArrowRight size={10} /></Link>
            </div>
          )}
          {role === "delivery" && (
            <div className="sidebar-promo">
              <strong><Wallet size={12} style={{ verticalAlign: "-1px" }} /> Today's earnings</strong>
              <p>₹{delivery?.profile.earningsToday.toLocaleString("en-IN")} · {delivery?.profile.deliveriesToday} deliveries</p>
              <Link to="/delivery/collections">Rent collection <ArrowRight size={10} /></Link>
            </div>
          )}
          {role === "admin" && (
            <div className="sidebar-promo">
              <strong><ShieldCheck size={12} style={{ verticalAlign: "-1px" }} /> Demo environment</strong>
              <p>Reset sample data anytime. No production records are affected.</p>
              <button className="link-btn" onClick={resetDemo} style={{ color: "#facc15", fontSize: 9, padding: 0 }}><RefreshCcw size={10} /> Reset demo data</button>
            </div>
          )}
          <div className="sidebar-user">
            <span className="avatar">{displayName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}</span>
            <div><strong>{displayName}</strong><small>{session?.phone || "Prototype session"}</small></div>
            <button onClick={() => { logout(); navigate("/"); }} title="Sign out" aria-label="Sign out"><LogOut size={14} /></button>
          </div>
        </div>
      </aside>
      <div className="dash-main" inert={sidebarOpen}>
        {!online && <div className="offline-bar"><WifiOff size={13} /> {role === "admin" ? "Backend offline" : <>Offline mode · showing locally stored demo data</>}</div>}
        <header className="topbar">
          <button className="icon-btn nav-size" aria-expanded={!compact}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCompact(v => !v)}>
            {compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
          <button aria-expanded={sidebarOpen} className="icon-btn topbar-burger" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={18} /></button>
          <div className="topbar-title" key={location.pathname}>
            <small><RoleIcon size={10} /> {meta.label} workspace</small>
            <b>{currentLabel}</b>
          </div>
          <form className="search-input topbar-search" onSubmit={searchSubmit}>
            <Search size={14} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={role === "admin" ? "Search fleet, people…" : "Search bikes, bookings…"} aria-label="Search workspace" />
          </form>
          <div className="topbar-actions">
            <span className={`topbar-chip ${online && (role !== "admin" || healthy !== false) ? "" : "offline"}`}><i /> {connectionLabel}</span>
            <ThemeToggle />
            {role === "admin" ? <div className="notif-wrap" ref={notifRef}>
              <button className="icon-btn topbar-bell" onClick={() => setNotifOpen(v => !v)}
                aria-label={countKnown ? `Open notifications, ${unread} unread` : "Open notifications"} aria-expanded={notifOpen}>
                <Bell size={17} />
                {unread > 0 && <span key={unread} className="notification-count" aria-label={unread + " unread"}>{unread}</span>}
              </button>
              {notifOpen && <NotificationDropdown close={() => setNotifOpen(false)} />}
            </div> : <Link className="icon-btn" aria-label={role === "delivery" ? "Assigned tasks" : "Open notifications"}
              to={role === "delivery" ? "/delivery/tasks" : "/customer/notifications"}><Bell size={17} /></Link>}
            <div className="profile-wrap" ref={profileRef}>
              <button className="profile-trigger" onClick={() => setProfileOpen((v) => !v)} aria-label="Open profile menu" aria-expanded={profileOpen}>
                <span className="avatar">{displayName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}</span>
                <div><b>{displayName.split(" ")[0]}</b><small>{role}</small></div>
                <ChevronDown size={14} />
              </button>
              {profileOpen && (
                <div className="profile-menu">
                  <div className="profile-menu-head"><strong>{displayName}</strong><small>{profile?.phone || session?.phone} · {profile?.email || session?.email || meta.label}</small></div>
                  <Link to={`/${role}/profile`}><User size={14} /> My profile</Link>
                  <Link to={role === "admin" ? "/admin/settings" : `/${role}/profile`}><Settings size={14} /> Settings</Link>
                  {role !== "delivery" && <Link to={role === "admin" ? "/admin/notifications" : "/customer/notifications"}><Bell size={14} /> Notifications {unread > 0 && <span className="side-badge alert" style={{ marginLeft: "auto" }}>{unread}</span>}</Link>}
                  <Link to={role === "customer" ? "/customer/support" : role === "admin" ? "/admin/complaints" : "/delivery/complaints"}><Headphones size={14} /> Support</Link>
                  <div className="profile-switch">
                    {(["customer", "delivery", "admin"] as Role[]).filter((r) => r !== role).map((r) => (
                      <button key={r} onClick={() => switchRole(r)}><ShieldAlert size={14} /> Switch to {r} demo</button>
                    ))}
                    <button className="danger" onClick={() => { logout(); navigate("/"); }}><LogOut size={14} /> Sign out</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="page-content" ref={page}>
          {role === "admin" && adminBootstrap.error && (
            <div className="info-strip" role="alert">
              <ShieldAlert size={16} />
              <span>Dashboard refresh failed. {adminBootstrap.error} Other modules can still load independently.</span>
              <button className="btn btn-ghost btn-sm" disabled={adminBootstrap.loading} onClick={() => void adminBootstrap.refresh()}>
                <RefreshCcw size={14} /> Retry
              </button>
            </div>
          )}
          <Outlet />
        </div>
      </div>
      {role === "customer" && (
        <button className="sos-fab" onClick={() => setSosOpen(true)} aria-label="Open SOS demonstration"><Phone size={13} /> SOS</button>
      )}
      <SosModal open={sosOpen} onClose={() => setSosOpen(false)} />
    </div>
  );
}

function SosModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useApp();
  return (
    <Modal open={open} onClose={onClose} title="Emergency SOS" subtitle="Simulated emergency assistance demo" size="sm" icon={LifeBuoy}
      footer={<><button className="btn btn-ghost" onClick={onClose}>Close</button><button className="btn btn-danger" onClick={() => { toast("warning", "SOS simulation activated", "No real emergency service was contacted. This is a frontend demonstration."); onClose(); }}>Activate SOS demo</button></>}>
      <div className="sos-modal">
        <span className="success-badge"><ShieldAlert size={27} /></span>
        <h3>Help is one tap away</h3>
        <p>In a real deployment, this button would share live GPS with emergency contacts, roadside assistance and our safety desk.</p>
        <div className="sos-contacts">
          <div><span>EV Rental Hub safety desk</span><b>+91 40 4850 1199</b></div>
          <div><span>Roadside assistance</span><b>+91 40 4850 1188</b></div>
          <div><span>Emergency services</span><b>112</b></div>
        </div>
        <div className="demo-hint"><ShieldCheck size={14} /> GPS, calling and incident logging are simulated in this prototype.</div>
      </div>
    </Modal>
  );
}
