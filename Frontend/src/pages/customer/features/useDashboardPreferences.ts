import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Calculator,
  CalendarDays,
  Clock3,
  Gift,
  LayoutGrid,
  Sparkles,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type OptionalSectionId =
  | "rideProgress"
  | "quickActions"
  | "recentBookings"
  | "recentlyViewed"
  | "membershipCard"
  | "driversPanel"
  | "activityCharts"
  | "monthlySpending"
  | "savingsCalculator";

export interface DashboardSectionDef {
  id: OptionalSectionId;
  label: string;
  description: string;
  icon: LucideIcon;
  defaultVisible: boolean;
}

export const DASHBOARD_SECTIONS: DashboardSectionDef[] = [
  {
    id: "rideProgress",
    label: "Ride Progress & Rewards",
    description: "Milestone tracker toward your next reward",
    icon: Gift,
    defaultVisible: true,
  },
  {
    id: "quickActions",
    label: "Quick Actions",
    description: "Shortcuts to browse, bookings & delivery apps",
    icon: LayoutGrid,
    defaultVisible: true,
  },
  {
    id: "recentBookings",
    label: "Recent Bookings",
    description: "Latest completed and past rentals",
    icon: CalendarDays,
    defaultVisible: true,
  },
  {
    id: "recentlyViewed",
    label: "Recently Viewed Bikes",
    description: "Last bikes you inspected when idle",
    icon: Clock3,
    defaultVisible: true,
  },
  {
    id: "membershipCard",
    label: "Membership Card",
    description: "Current plan status and benefits spotlight",
    icon: Sparkles,
    defaultVisible: true,
  },
  {
    id: "driversPanel",
    label: "Available Drivers",
    description: "Button to browse online pickup drivers",
    icon: Truck,
    defaultVisible: true,
  },
  {
    id: "activityCharts",
    label: "Activity & Payment Charts",
    description: "Monthly booking and payment trend charts",
    icon: BarChart3,
    defaultVisible: true,
  },
  {
    id: "monthlySpending",
    label: "Monthly Spending Snapshot",
    description: "Net spending, refunds, and month comparison",
    icon: Wallet,
    defaultVisible: true,
  },
  {
    id: "savingsCalculator",
    label: "EV vs Petrol Calculator",
    description: "Interactive estimated fuel savings tool",
    icon: Calculator,
    defaultVisible: true,
  },
];

export type DashboardPreferences = Record<OptionalSectionId, boolean>;

export function getDefaultPreferences(): DashboardPreferences {
  const prefs = {} as DashboardPreferences;
  for (const s of DASHBOARD_SECTIONS) {
    prefs[s.id] = s.defaultVisible;
  }
  return prefs;
}

const keyFor = (userId: string) => `evhub_dash_prefs_${userId}`;

function readPreferences(userId?: string | null): DashboardPreferences {
  const defaults = getDefaultPreferences();
  if (!userId) return defaults;
  try {
    const raw = localStorage.getItem(keyFor(userId));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return defaults;
    const next = { ...defaults };
    for (const s of DASHBOARD_SECTIONS) {
      if (typeof parsed[s.id] === "boolean") {
        next[s.id] = parsed[s.id];
      }
    }
    return next;
  } catch {
    // Gracefully restore defaults if saved JSON is corrupted.
    return defaults;
  }
}

export function useDashboardPreferences(userId?: string | null) {
  const safeUser = userId ?? null;
  const [prefs, setPrefs] = useState<DashboardPreferences>(() =>
    readPreferences(safeUser),
  );

  // Isolate preferences per authenticated customer account.
  useEffect(() => {
    setPrefs(readPreferences(safeUser));
  }, [safeUser]);

  const savePreferences = useCallback(
    (next: DashboardPreferences): boolean => {
      setPrefs(next);
      if (!safeUser) return false;
      try {
        localStorage.setItem(keyFor(safeUser), JSON.stringify(next));
        return true;
      } catch {
        return false;
      }
    },
    [safeUser],
  );

  const resetPreferences = useCallback((): boolean => {
    const defaults = getDefaultPreferences();
    setPrefs(defaults);
    if (!safeUser) return false;
    try {
      localStorage.removeItem(keyFor(safeUser));
      return true;
    } catch {
      return false;
    }
  }, [safeUser]);

  return { prefs, savePreferences, resetPreferences };
}
