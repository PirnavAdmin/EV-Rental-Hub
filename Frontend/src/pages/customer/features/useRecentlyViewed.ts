import { useCallback, useEffect, useState } from "react";

const keyFor = (userId: string) => `evhub_recent_bikes_${userId}`;
const MAX_RECENT = 4;

function readIds(userId: string | null): string[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

export function recordRecentlyViewedBike(userId: string | null | undefined, bikeId: string) {
  if (!userId || !bikeId) return;
  const current = readIds(userId);
  const next = [bikeId, ...current.filter((id) => id !== bikeId)].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(next));
  } catch {
    /* Ignore storage quota errors gracefully. */
  }
}

export function useRecentlyViewed(userId?: string | null) {
  const safeUser = userId ?? null;
  const [recentIds, setRecentIds] = useState<string[]>(() => readIds(safeUser));

  useEffect(() => {
    setRecentIds(readIds(safeUser));
  }, [safeUser]);

  const addRecent = useCallback(
    (bikeId: string) => {
      if (!safeUser || !bikeId) return;
      setRecentIds((prev) => {
        const next = [bikeId, ...prev.filter((id) => id !== bikeId)].slice(0, MAX_RECENT);
        try {
          localStorage.setItem(keyFor(safeUser), JSON.stringify(next));
        } catch {
          /* Ignore quota errors. */
        }
        return next;
      });
    },
    [safeUser],
  );

  const clearRecent = useCallback(() => {
    setRecentIds([]);
    if (!safeUser) return;
    try {
      localStorage.removeItem(keyFor(safeUser));
    } catch {
      /* Ignore storage errors. */
    }
  }, [safeUser]);

  return { recentIds, addRecent, clearRecent };
}
