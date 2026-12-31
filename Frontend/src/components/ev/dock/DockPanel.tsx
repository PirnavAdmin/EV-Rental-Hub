import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, Bell, LogOut, Moon, Search, Sun } from "lucide-react";
import type { DockTabId, RoleDockConfig } from "./dockConfig";

export type DockPanelProps = {
  id: string;
  activeTab: DockTabId;
  config: RoleDockConfig;
  unread: number;
  displayName: string;
  theme: "light" | "dark";
  reduceMotion: boolean;
  onToggleTheme: () => void;
  onLogout: () => void;
  onClose: () => void;
};

export function DockPanel({
  id,
  activeTab,
  config,
  unread,
  displayName,
  theme,
  reduceMotion,
  onToggleTheme,
  onLogout,
  onClose,
}: DockPanelProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim().toLowerCase()), 300);
    return () => window.clearTimeout(t);
  }, [query]);

  const itemMotion = (idx: number) =>
    reduceMotion
      ? undefined
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: {
            duration: 0.2,
            delay: Math.min(idx, 5) * 0.03,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

  const allSearchItems = [...config.searchSuggestions, ...config.quickActions];
  const uniqueSearch = allSearchItems.filter(
    (item, idx, arr) => arr.findIndex((x) => x.to === item.to) === idx,
  );
  const filteredSearch = debounced
    ? uniqueSearch.filter((item) =>
        `${item.label} ${item.sublabel ?? ""}`.toLowerCase().includes(debounced),
      )
    : config.searchSuggestions;

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const target = query.trim()
      ? `${config.searchBaseRoute}?q=${encodeURIComponent(query.trim())}`
      : config.searchBaseRoute;
    navigate(target);
    onClose();
  };

  return (
    <motion.div
      id={id}
      role="dialog"
      aria-label={`${config.label} ${activeTab} panel`}
      className="evdock-panel"
      initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.96 }}
      transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      {activeTab === "actions" && (
        <>
          <div className="evdock-panel-head">
            <span>Quick actions</span>
            <span>{config.label}</span>
          </div>
          <div className="evdock-list">
            {config.quickActions.map((item, idx) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to;
              return (
                <motion.div key={item.id} {...itemMotion(idx)}>
                  <Link
                    to={item.to}
                    className={`evdock-item${isActive ? " is-active" : ""}`}
                    onClick={onClose}
                  >
                    <span className="evdock-item-left">
                      <span className="evdock-item-icon" aria-hidden="true">
                        <Icon size={15} strokeWidth={1.8} />
                      </span>
                      <span className="evdock-item-copy">
                        <strong>{item.label}</strong>
                        {item.sublabel && <small>{item.sublabel}</small>}
                      </span>
                    </span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </>
      )}

      {activeTab === "search" && (
        <>
          <div className="evdock-panel-head">
            <span>Smart search</span>
            <span>300ms debounce</span>
          </div>
          <form onSubmit={submitSearch} className="evdock-search-wrap">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={config.searchPlaceholder}
              aria-label={config.searchPlaceholder}
              autoFocus
            />
          </form>
          <div className="evdock-list">
            {filteredSearch.length > 0 ? (
              filteredSearch.slice(0, 5).map((item, idx) => {
                const Icon = item.icon;
                return (
                  <motion.div key={item.id} {...itemMotion(idx)}>
                    <Link
                      to={item.to}
                      className="evdock-item"
                      onClick={onClose}
                    >
                      <span className="evdock-item-left">
                        <span className="evdock-item-icon" aria-hidden="true">
                          <Icon size={15} strokeWidth={1.8} />
                        </span>
                        <span className="evdock-item-copy">
                          <strong>{item.label}</strong>
                          {item.sublabel && <small>{item.sublabel}</small>}
                        </span>
                      </span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </motion.div>
                );
              })
            ) : (
              <p className="evdock-note">No matching quick links for “{query}”.</p>
            )}
          </div>
        </>
      )}

      {activeTab === "notifications" && (
        <>
          <div className="evdock-panel-head">
            <span>Notifications</span>
            <span>{unread > 0 ? `${unread} unread` : "All clear"}</span>
          </div>
          <p className="evdock-note">{config.notificationsHint}</p>
          <Link
            to={config.notificationsRoute}
            className="evdock-item is-active"
            onClick={onClose}
          >
            <span className="evdock-item-left">
              <span className="evdock-item-icon" aria-hidden="true">
                <Bell size={15} strokeWidth={1.8} />
              </span>
              <span className="evdock-item-copy">
                <strong>
                  {unread > 0
                    ? `View ${unread} unread notifications`
                    : "Open notifications"}
                </strong>
                <small>Live workspace inbox</small>
              </span>
            </span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </>
      )}

      {activeTab === "profile" && (
        <>
          <div className="evdock-panel-head">
            <span>{displayName}</span>
            <span>{config.label}</span>
          </div>
          <div className="evdock-list">
            {config.profileLinks.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div key={item.id} {...itemMotion(idx)}>
                  <Link
                    to={item.to}
                    className={`evdock-item${location.pathname === item.to ? " is-active" : ""}`}
                    onClick={onClose}
                  >
                    <span className="evdock-item-left">
                      <span className="evdock-item-icon" aria-hidden="true">
                        <Icon size={15} strokeWidth={1.8} />
                      </span>
                      <span className="evdock-item-copy">
                        <strong>{item.label}</strong>
                      </span>
                    </span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </motion.div>
              );
            })}
            <button
              type="button"
              className="evdock-item is-danger"
              onClick={() => {
                onClose();
                onLogout();
              }}
            >
              <span className="evdock-item-left">
                <span className="evdock-item-icon" aria-hidden="true">
                  <LogOut size={15} strokeWidth={1.8} />
                </span>
                <span className="evdock-item-copy">
                  <strong>Sign out</strong>
                </span>
              </span>
            </button>
          </div>
        </>
      )}

      {activeTab === "theme" && (
        <>
          <div className="evdock-panel-head">
            <span>Appearance</span>
            <span>evhub_theme</span>
          </div>
          <div className="evdock-theme-row">
            <button
              type="button"
              className={`evdock-theme-btn${theme === "light" ? " is-active" : ""}`}
              aria-pressed={theme === "light"}
              onClick={() => {
                if (theme !== "light") onToggleTheme();
              }}
            >
              <Sun size={15} aria-hidden="true" />
              <span>Light</span>
            </button>
            <button
              type="button"
              className={`evdock-theme-btn${theme === "dark" ? " is-active" : ""}`}
              aria-pressed={theme === "dark"}
              onClick={() => {
                if (theme !== "dark") onToggleTheme();
              }}
            >
              <Moon size={15} aria-hidden="true" />
              <span>Dark</span>
            </button>
          </div>
        </>
      )}
    </motion.div>
  );
}
