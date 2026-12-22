import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError, getAuthToken, TOKEN_KEY } from "../services/adminApi";
import { getCustomerDrivers, type CustomerDriver } from "../services/customerApi";
import { useApp } from "./AppContext";

interface Directory {
  drivers: CustomerDriver[];
  selected?: CustomerDriver;
  updated?: Date;
  error: string;
  loading: boolean;
  select: (id: string) => void;
  refresh: (fresh?: boolean) => Promise<CustomerDriver[]>;
  subscribe: () => () => void;
}

const Drivers = createContext<Directory | null>(null);
export const useDrivers = () => useContext(Drivers);

export function CustomerDriversProvider({ children }: { children: ReactNode }) {
  const { session, logout, toast } = useApp();
  const [drivers, setDrivers] = useState<CustomerDriver[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [updated, setUpdated] = useState<Date>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [watchers, setWatchers] = useState(0);
  const selected = useRef("");
  const accountChanged = useRef(false);
  const pending = useRef<{ controller: AbortController; request: Promise<CustomerDriver[]> } | null>(null);
  const select = useCallback((id: string) => {
    selected.current = id;
    setSelectedId(id);
  }, []);
  const subscribe = useCallback(() => {
    setWatchers(n => n + 1);
    return () => setWatchers(n => n - 1);
  }, []);
  const cancel = useCallback(() => {
    pending.current?.controller.abort();
    pending.current = null;
    setLoading(false);
  }, []);

  const refresh = useCallback((fresh = false) => {
    if (accountChanged.current) return Promise.resolve([]);
    if (pending.current && !fresh) return pending.current.request;
    if (fresh) cancel();
    const token = getAuthToken();
    if (!token || session?.role !== "customer") {
      setError("Sign in with a customer account to view drivers.");
      setDrivers([]);
      select("");
      return Promise.resolve([]);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    const active = () => pending.current?.controller === controller && token === getAuthToken();
    setLoading(true);
    setError("");
    const request = getCustomerDrivers(true, controller.signal).then(rows => {
      if (!active()) return [];
      if (selected.current && !rows.some(d => d.id === selected.current)) {
        select("");
        toast("warning", "Driver no longer available", "Please choose another driver.");
      }
      setDrivers(rows);
      setUpdated(new Date());
      return rows;
    }).catch(err => {
      if (!active()) return [];
      setDrivers([]);
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view available drivers.");
      } else if (err instanceof ApiError && err.status === 403) {
        select("");
        setError("Access to the driver directory was denied.");
      } else {
        setError(controller.signal.aborted ? "Driver request timed out." :
          err instanceof TypeError ? "Could not reach the driver service. Check the network, CORS or tunnel." :
          err instanceof Error ? err.message : "Could not load drivers.");
      }
      return [];
    }).finally(() => {
      clearTimeout(timer);
      if (pending.current?.controller === controller) {
        pending.current = null;
        setLoading(false);
      }
    });
    pending.current = { controller, request };
    return request;
  }, [cancel, logout, select, session?.role, toast]);

  const visible = watchers > 0;
  useEffect(() => {
    if (!visible) return;
    let interval: number | undefined;
    const visibility = () => {
      clearInterval(interval);
      if (document.hidden) { cancel(); return; }
      void refresh();
      interval = window.setInterval(() => void refresh(), 30000);
    };
    const start = window.setTimeout(visibility, 0);
    window.addEventListener("customer-fleet-changed", visibility);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(start);
      window.removeEventListener("customer-fleet-changed", visibility);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", visibility);
      cancel();
    };
  }, [visible, cancel, refresh]);

  useEffect(() => {
    const reset = (event: StorageEvent) => {
      if (event.key !== null && event.key !== TOKEN_KEY) return;
      accountChanged.current = true;
      cancel();
      select("");
      setDrivers([]);
      setUpdated(undefined);
      setError("Account changed. Reload to continue.");
    };
    window.addEventListener("storage", reset);
    return () => window.removeEventListener("storage", reset);
  }, [cancel, select]);

  return <Drivers.Provider value={{
    drivers, selected: drivers.find(d => d.id === selectedId), updated, error, loading, select, refresh, subscribe,
  }}>{children}</Drivers.Provider>;
}
