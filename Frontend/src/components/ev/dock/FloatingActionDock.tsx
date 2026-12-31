/*
 * FloatingActionDock — role-based frosted-glass floating dock for EV Rental Hub dashboards.
 * Uses installed motion/react (layoutId, AnimatePresence) and lucide-react (zero hugeicons / react-use-measure).
 */
import { useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Bell, Moon, Plus, Search, Sun, User, X } from "lucide-react";
import type { Role } from "../../../data/seed";
import { useApp } from "../../../context/AppContext";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { DOCK_CONFIG_BY_ROLE, type DockTabId } from "./dockConfig";
import { DockPanel } from "./DockPanel";
import "./FloatingActionDock.css";

export type FloatingActionDockProps = {
  role: Role;
  unread?: number;
  displayName: string;
  hidden?: boolean;
  onLogout: () => void;
};

const TABS: { id: DockTabId; label: string }[] = [
  { id: "actions", label: "Quick actions" },
  { id: "search", label: "Smart search" },
  { id: "notifications", label: "Notifications" },
  { id: "profile", label: "Profile & account" },
  { id: "theme", label: "Appearance" },
];

export function FloatingActionDock({
  role,
  unread = 0,
  displayName,
  hidden = false,
  onLogout,
}: FloatingActionDockProps) {
  const { theme, toggleTheme } = useApp();
  const location = useLocation();
  const reduceMotion = usePrefersReducedMotion();
  const [activeTab, setActiveTab] = useState<DockTabId | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const layoutScope = useId();

  const config = DOCK_CONFIG_BY_ROLE[role];

  // Auto-dismiss panel when route changes.
  useEffect(() => {
    setActiveTab(null);
  }, [location.pathname]);

  // Outside-click & Escape dismissal with focus restoration.
  useEffect(() => {
    if (!activeTab) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setActiveTab(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveTab(null);
        lastTriggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeTab]);

  if (hidden) return null;

  const renderIcon = (id: DockTabId) => {
    switch (id) {
      case "actions":
        return activeTab === "actions" ? (
          <X size={19} strokeWidth={2.1} aria-hidden="true" />
        ) : (
          <Plus size={19} strokeWidth={2.1} aria-hidden="true" />
        );
      case "search":
        return <Search size={18} strokeWidth={1.9} aria-hidden="true" />;
      case "notifications":
        return <Bell size={18} strokeWidth={1.9} aria-hidden="true" />;
      case "profile":
        return <User size={18} strokeWidth={1.9} aria-hidden="true" />;
      case "theme":
        return theme === "dark" ? (
          <Moon size={18} strokeWidth={1.9} aria-hidden="true" />
        ) : (
          <Sun size={18} strokeWidth={1.9} aria-hidden="true" />
        );
    }
  };

  return (
    <LayoutGroup id={`evdock-${layoutScope}`}>
      <motion.div
        ref={rootRef}
        className={`evdock-root${config.desktopOnly ? " is-desktop-only" : ""}`}
        initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{
          type: "spring",
          stiffness: 320,
          damping: 26,
          mass: 0.75,
        }}
      >
        <AnimatePresence mode="wait">
          {activeTab && (
            <DockPanel
              key={activeTab}
              id={panelId}
              activeTab={activeTab}
              config={config}
              unread={unread}
              displayName={displayName}
              theme={theme}
              reduceMotion={reduceMotion}
              onToggleTheme={toggleTheme}
              onLogout={onLogout}
              onClose={() => {
                setActiveTab(null);
                lastTriggerRef.current?.focus();
              }}
            />
          )}
        </AnimatePresence>

        <nav
          className="evdock-bar"
          aria-label={`${config.label} floating quick actions`}
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const showBadge = tab.id === "notifications" && unread > 0;
            return (
              <motion.button
                key={tab.id}
                type="button"
                className={`evdock-btn${isActive ? " is-active" : ""}`}
                aria-label={
                  showBadge
                    ? `${tab.label}, ${unread} unread`
                    : tab.label
                }
                title={tab.label}
                aria-expanded={isActive}
                aria-controls={isActive ? panelId : undefined}
                whileHover={reduceMotion ? undefined : { scale: 1.07 }}
                whileTap={reduceMotion ? undefined : { scale: 0.92 }}
                onClick={(e) => {
                  lastTriggerRef.current = e.currentTarget;
                  setActiveTab((prev) => (prev === tab.id ? null : tab.id));
                }}
              >
                {isActive && (
                  <motion.span
                    layoutId="evdock-active-pill"
                    className="evdock-active-pill"
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 30,
                    }}
                    aria-hidden="true"
                  />
                )}
                <span className="evdock-btn-icon">{renderIcon(tab.id)}</span>
                {showBadge && (
                  <span className="evdock-badge" aria-hidden="true">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>
      </motion.div>
    </LayoutGroup>
  );
}

export default FloatingActionDock;
