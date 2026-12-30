import { useCallback, useEffect, useState } from "react";

export interface LastBikeSearch {
  area: string;
  query?: string;
  category?: string;
  hub?: string;
  availableOnly?: boolean;
  maxPrice?: number | null;
  sort?: string;
  updatedAt: string;
}

const SYNC_EVENT = "evhub-last-search-changed";
const keyFor = (userId: string) => `evhub_last_search_${userId}`;

function readSearch(userId: string | null): LastBikeSearch | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || typeof parsed.area !== "string") {
      return null;
    }
    if (!parsed.area.trim() || parsed.area === "All") return null;
    return parsed as LastBikeSearch;
  } catch {
    return null;
  }
}

export function buildBrowseSearchUrl(s: LastBikeSearch) {
  const params = new URLSearchParams();
  if (s.area && s.area !== "All") params.set("area", s.area);
  if (s.query?.trim()) params.set("q", s.query.trim());
  if (s.category && s.category !== "All") params.set("category", s.category);
  if (s.hub) params.set("hub", s.hub);
  if (s.availableOnly) params.set("available", "1");
  if (s.maxPrice != null && Number.isFinite(s.maxPrice) && s.maxPrice > 0) {
    params.set("maxPrice", String(Math.round(s.maxPrice)));
  }
  if (s.sort && s.sort !== "recommended") params.set("sort", s.sort);
  const qs = params.toString();
  return `/customer/browse${qs ? "?" + qs : ""}`;
}

export function useLastBikeSearch(userId?: string | null) {
  const safeUser = userId ?? null;
  const [lastSearch, setLastSearch] = useState<LastBikeSearch | null>(() =>
    readSearch(safeUser),
  );

  useEffect(() => {
    setLastSearch(readSearch(safeUser));
    if (!safeUser) return;
    const key = keyFor(safeUser);
    const syncSameTab = () => setLastSearch(readSearch(safeUser));
    const syncOtherTab = (e: StorageEvent) => {
      if (e.key === key) setLastSearch(readSearch(safeUser));
    };
    window.addEventListener(SYNC_EVENT, syncSameTab);
    window.addEventListener("storage", syncOtherTab);
    return () => {
      window.removeEventListener(SYNC_EVENT, syncSameTab);
      window.removeEventListener("storage", syncOtherTab);
    };
  }, [safeUser]);

  const saveLastSearch = useCallback(
    (next: Omit<LastBikeSearch, "updatedAt">) => {
      if (!safeUser || !next.area || next.area === "All") return;
      const record: LastBikeSearch = {
        ...next,
        updatedAt: new Date().toISOString(),
      };
      setLastSearch(record);
      try {
        localStorage.setItem(keyFor(safeUser), JSON.stringify(record));
      } catch {
        /* Ignore quota errors cleanly. */
      }
      window.dispatchEvent(new Event(SYNC_EVENT));
    },
    [safeUser],
  );

  const clearLastSearch = useCallback(() => {
    setLastSearch(null);
    if (!safeUser) return;
    try {
      localStorage.removeItem(keyFor(safeUser));
    } catch {
      /* Ignore storage errors. */
    }
    window.dispatchEvent(new Event(SYNC_EVENT));
  }, [safeUser]);

  return { lastSearch, saveLastSearch, clearLastSearch };
}
