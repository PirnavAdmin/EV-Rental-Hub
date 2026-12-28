import { useCallback, useEffect, useState } from "react";

const keyFor = (userId: string) => `evhub_favorites_${userId}`;

function readSaved(userId: string | null): string[] {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function useFavoriteBikes(userId?: string | null) {
  const safeUser = userId ?? null;
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    readSaved(safeUser),
  );

  useEffect(() => {
    setFavoriteIds(readSaved(safeUser));
  }, [safeUser]);

  const toggleFavorite = useCallback(
    (bikeId: string) => {
      if (!safeUser) return false;
      let added = false;
      setFavoriteIds((prev) => {
        const exists = prev.includes(bikeId);
        added = !exists;
        const next = exists
          ? prev.filter((id) => id !== bikeId)
          : [...prev, bikeId];
        try {
          localStorage.setItem(keyFor(safeUser), JSON.stringify(next));
        } catch {
          /* Ignore storage quota errors cleanly. */
        }
        return next;
      });
      return added;
    },
    [safeUser],
  );

  const isFavorite = useCallback(
    (bikeId: string) => favoriteIds.includes(bikeId),
    [favoriteIds],
  );

  return { favoriteIds, toggleFavorite, isFavorite };
}
