import Safety from "../pages/Safety";
import { useEntrance } from "../components/motion";
import { getBackendHealth } from "../services/adminApi";
import { useAdminNotifications } from "../context/AdminNotificationsContext";
import { NotificationDropdown } from "../pages/admin/AdminNotifications";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight, Bell, ChevronDown, Crown, Headphones, LifeBuoy, LogOut, Menu, Phone, RefreshCcw,
  Search, Settings, ShieldAlert, ShieldCheck, User, Wallet, WifiOff, X,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import type { Role } from "../data/seed";
import { Logo, Modal, ThemeToggle } from "../components/ui";
import { findNavLabel, navForRole, roleMeta } from "./nav";
import { MobileBottomNavigation } from "../pages/customer/features/MobileBottomNavigation";
import { CustomerCommandPalette } from "../pages/customer/features/CustomerCommandPalette";
import { CustomerNotifBadge } from "../pages/customer/features/CustomerNotifBadge";
import { FloatingActionDock } from "../components/ev/dock/FloatingActionDock";
import "../pages/customer/features/CustomerFeatures.css";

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
  const [desktop, setDesktop] = useState(() => matchMedia("(min-width: 1025px)").matches);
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
    if (sidebarOpen) document.querySelector<HTMLButtonElement>(".sidebar-close")?.focus();
  }, [sidebarOpen]);

  useEffect(() => {
    const query = matchMedia("(min-width: 1025px)");
    const sync = () => {
      setDesktop(query.matches);
      if (query.matches) setSidebarOpen(false);
    };
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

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
      <aside id="dashboard-sidebar" className={`sidebar ${sidebarOpen ? "open" : ""}`} aria-label={`${meta.label} navigation`}>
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
                    {role === "customer" && item.to === "/customer/notifications" ? (
                      <CustomerNotifBadge variant="sidebar" />
                    ) : (
                      badge && <span className={`side-badge ${badge.alert ? "alert" : ""}`}>{badge.n}</span>
                    )}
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
              <strong><Crown size={14} strokeWidth={1.5} style={{ verticalAlign: "-2px" }} /> Ride+ membership</strong>
              <p>Save 10% on every ride and get priority battery swaps.</p>
              <Link to="/customer/membership">View plans <ArrowRight size={12} strokeWidth={1.5} /></Link>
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
          <button className="icon-btn topbar-burger" aria-controls="dashboard-sidebar"
            aria-expanded={desktop ? !compact : sidebarOpen}
            aria-label={desktop ? (compact ? "Expand sidebar" : "Collapse sidebar") : "Open navigation"}
            onClick={() => desktop ? setCompact(v => !v) : setSidebarOpen(true)}>
            <Menu size={18} />
          </button>
          <div className="topbar-title" key={location.pathname}>
            <small><RoleIcon size={10} /> {meta.label} workspace</small>
            <b>{currentLabel}</b>
          </div>
          <form className="search-input topbar-search" onSubmit={searchSubmit}>
            <Search size={14} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={role === "admin" ? "Search fleet, people…" : "Search bikes, bookings…"} aria-label="Search workspace" />
          </form>
          <div className="topbar-actions">
            {role === "customer" && <CustomerCommandPalette />}
            <span className={`topbar-chip ${online && (role !== "admin" || healthy !== false) ? "" : "offline"}`}><i /> {connectionLabel}</span>
            <ThemeToggle />
            {role === "admin" ? <div className="notif-wrap" ref={notifRef}>
              <button className="icon-btn topbar-bell" onClick={() => setNotifOpen(v => !v)}
                aria-label={countKnown ? `Open notifications, ${unread} unread` : "Open notifications"} aria-expanded={notifOpen}>
                <Bell size={17} />
                {unread > 0 && <span key={unread} className="notification-count" aria-label={unread + " unread"}>{unread}</span>}
              </button>
              {notifOpen && <NotificationDropdown close={() => setNotifOpen(false)} />}
            </div> : <Link className="icon-btn topbar-bell" aria-label={role === "delivery" ? "Assigned tasks" : "Open notifications"}
              to={role === "delivery" ? "/delivery/tasks" : "/customer/notifications"}>
              <Bell size={17} />
              {role === "customer" && <CustomerNotifBadge variant="topbar" />}
            </Link>}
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
      {role === "customer" && <MobileBottomNavigation />}
      <FloatingActionDock
        role={role}
        unread={unread}
        displayName={displayName}
        hidden={role === "customer" && sosOpen}
        onLogout={() => { logout(); navigate("/"); }}
      />
      {role === "customer" && (
        <button className="sos-fab" onClick={() => setSosOpen(true)} aria-label="Open emergency contacts"><Phone size={13} /> SOS</button>
      )}
      {role === "customer" && sosOpen && <Modal open onClose={() => setSosOpen(false)} title="Emergency SOS" icon={LifeBuoy}><Safety close={()=>setSosOpen(false)}/></Modal>}
    </div>
  );
}
