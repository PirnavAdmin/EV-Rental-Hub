import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bike, CornerDownLeft, Search, X } from "lucide-react";
import { customerNav } from "../../../layouts/nav";
import { useApp } from "../../../context/AppContext";
import { useRentalFleet } from "../../../components/bikes";

interface CommandEntry {
  id: string;
  label: string;
  subtitle: string;
  to: string;
  group: "Pages" | "Recent" | "Bikes";
}

const recentKey = (userId: string) => `evhub_recent_pages_${userId}`;

function loadRecent(userId?: string | null): string[] {
  if (!userId) return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(recentKey(userId)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string").slice(0, 4) : [];
  } catch {
    return [];
  }
}

export function CustomerCommandPalette() {
  const { session } = useApp();
  const userId = session?.role === "customer" ? session.userId : null;
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const { bikes } = useRentalFleet(open);

  // Track recently visited Customer pages safely
  useEffect(() => {
    if (!userId || !location.pathname.startsWith("/customer")) return;
    const prev = loadRecent(userId);
    const next = [location.pathname, ...prev.filter((p) => p !== location.pathname)].slice(0, 4);
    try {
      localStorage.setItem(recentKey(userId), JSON.stringify(next));
    } catch {
      /* Ignore quota errors. */
    }
  }, [userId, location.pathname]);

  // Global Ctrl+K / Cmd+K shortcut — never fires inside editable form fields
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (isEditing && !open) return;
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const pageItems = useMemo<CommandEntry[]>(() => {
    const items: CommandEntry[] = [];
    for (const g of customerNav) {
      for (const item of g.items) {
        items.push({
          id: `page-${item.to}`,
          label: item.label,
          subtitle: g.label,
          to: item.to,
          group: "Pages",
        });
      }
    }
    return items;
  }, []);

  const results = useMemo<CommandEntry[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const recentPaths = loadRecent(userId);
      const recentEntries = recentPaths
        .map((path) => pageItems.find((p) => p.to === path))
        .filter((x): x is CommandEntry => !!x)
        .map((x) => ({ ...x, id: `recent-${x.to}`, group: "Recent" as const }));
      return [
        ...recentEntries,
        ...pageItems.filter((p) => !recentPaths.includes(p.to)),
      ];
    }

    const matchedPages = pageItems.filter((p) =>
      `${p.label} ${p.subtitle}`.toLowerCase().includes(q),
    );
    const matchedBikes: CommandEntry[] = bikes
      .filter((b) =>
        `${b.name} ${b.brand} ${b.model} ${b.category} ${b.area}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 6)
      .map((b) => ({
        id: `bike-${b.id}`,
        label: b.name,
        subtitle: `${b.brand} ${b.model} · ${b.category} · ${b.area}`,
        to: `/bikes/${encodeURIComponent(b.id)}`,
        group: "Bikes",
      }));

    return [...matchedPages, ...matchedBikes];
  }, [query, pageItems, bikes, userId]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const go = (entry?: CommandEntry) => {
    if (!entry) return;
    setOpen(false);
    navigate(entry.to);
  };

  return (
    <>
      <button
        type="button"
        className="icon-btn cw-cmd-trigger"
        onClick={() => setOpen(true)}
        aria-label="Quick search (Ctrl+K)"
        title="Quick search (Ctrl+K)"
      >
        <Search size={16} aria-hidden="true" />
      </button>

      {open && (
        <div
          className="cw-cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Customer quick navigation"
          onClick={() => setOpen(false)}
        >
          <div className="cw-cmd-panel" onClick={(e) => e.stopPropagation()}>
            <div className="cw-cmd-input-row">
              <Search size={16} aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.min(results.length - 1, i + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.max(0, i - 1));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    go(results[activeIndex]);
                  }
                }}
                placeholder="Jump to a page or search bikes (name, brand, model)..."
                aria-label="Search customer workspace"
              />
              <button
                type="button"
                className="icon-btn soft"
                aria-label="Close search"
                onClick={() => setOpen(false)}
              >
                <X size={15} />
              </button>
            </div>

            <div className="cw-cmd-list" role="listbox">
              {results.length > 0 ? (
                results.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    className={`cw-cmd-item ${idx === activeIndex ? "is-active" : ""}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => go(item)}
                  >
                    <span className="cw-cmd-badge">
                      {item.group === "Bikes" ? <Bike size={13} /> : item.group}
                    </span>
                    <div>
                      <strong>{item.label}</strong>
                      <small>{item.subtitle}</small>
                    </div>
                    <CornerDownLeft size={13} className="cw-cmd-enter" aria-hidden="true" />
                  </button>
                ))
              ) : (
                <div className="cw-cmd-empty">
                  No pages or bikes found for &ldquo;{query}&rdquo;.
                </div>
              )}
            </div>

            <div className="cw-cmd-foot">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>Esc Close</span>
              <span className="cw-cmd-hint">Ctrl+K / ⌘K</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
