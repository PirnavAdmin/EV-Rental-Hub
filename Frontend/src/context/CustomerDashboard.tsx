import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiError, getAuthToken } from "../services/adminApi";
import {
  getCustomerDashboard,
  type CustomerDashboard,
} from "../services/customerApi";
import {
  mapCustomerDashboard,
  type CustomerDashboardView,
} from "../utils/dashboardDataMapper";
import { useApp } from "./AppContext";

interface DashboardState {
  data: CustomerDashboard | null;
  dashboard: CustomerDashboardView | null;
  loading: boolean;
  refreshing: boolean;
  error: string;
  /** True when a refresh failed and the last successful snapshot is still on screen. */
  stale: boolean;
  updated: Date | null;
}

interface DashboardContextValue extends DashboardState {
  refresh: () => void;
}

const Dashboard = createContext<DashboardContextValue | null>(null);

const REFRESH_MS = 60000;
const TIMEOUT_MS = 20000;

function errorMessage(error: unknown, aborted: boolean): string {
  if (aborted)
    return "Dashboard request timed out. Check the API tunnel and try again.";
  if (error instanceof ApiError) {
    if (error.status === 403) return "Access denied for this customer account.";
    if (error.status === 404)
      return (
        error.message || "Dashboard endpoint not found. Check the API base URL."
      );
    if (error.status === 429)
      return "Too many requests. Please wait a moment and retry.";
    if (error.status >= 500)
      return (
        error.message ||
        "The dashboard service is unavailable. Try again shortly."
      );
    if (error.status === 400)
      return error.message || "The dashboard request was rejected.";
    return error.message;
  }
  if (error instanceof TypeError)
    return "Could not reach the dashboard API. Check the network, CORS or ngrok tunnel.";
  return error instanceof Error
    ? error.message
    : "Could not load your dashboard.";
}

export function CustomerDashboardProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { session } = useApp();
  // Remounting on account change drops the previous customer's dashboard state.
  return (
    <AccountDashboard key={session?.userId ?? "anonymous"}>
      {children}
    </AccountDashboard>
  );
}

function AccountDashboard({ children }: { children: ReactNode }) {
  const { session, logout, toast } = useApp();
  const [state, setState] = useState<DashboardState>({
    data: null,
    dashboard: null,
    loading: true,
    refreshing: false,
    error: "",
    stale: false,
    updated: null,
  });
  const [revision, setRevision] = useState(0);
  const requestRef = useRef<AbortController | null>(null);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    window.addEventListener("customer-billing-updated", refresh);
    return () =>
      window.removeEventListener("customer-billing-updated", refresh);
  }, [refresh]);

  useEffect(() => {
    if (!revision) return;
    const token = getAuthToken();
    if (!token || session?.role !== "customer") {
      setState({
        data: null,
        dashboard: null,
        loading: false,
        refreshing: false,
        error: "Sign in with a customer account to load your dashboard.",
        stale: false,
        updated: null,
      });
      return;
    }
    const controller = new AbortController();
    // Cancel the previous request so two dashboard loads can never overlap.
    requestRef.current?.abort();
    requestRef.current = controller;
    let active = true;
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS);

    setState((previous) => ({
      ...previous,
      loading: previous.dashboard == null,
      refreshing: previous.dashboard != null,
      error: "",
    }));

    getCustomerDashboard(controller.signal)
      .then((data) => {
        if (!active) return;
        if (token !== getAuthToken() || data.profile.id !== session.userId) {
          throw new ApiError(403, "Dashboard data does not match this customer.");
        }
        setState({
          data,
          dashboard: mapCustomerDashboard(data),
          loading: false,
          refreshing: false,
          error: "",
          stale: false,
          updated: new Date(),
        });
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          logout();
          toast(
            "warning",
            "Session expired",
            "Sign in again to view your dashboard.",
          );
          return;
        }
        setState((previous) => ({
          ...previous,
          loading: false,
          refreshing: false,
          error: errorMessage(error, timedOut || controller.signal.aborted),
          stale: previous.dashboard != null,
        }));
      })
      .finally(() => {
        window.clearTimeout(timer);
        if (requestRef.current === controller) requestRef.current = null;
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [revision, session?.role, session?.userId, logout, toast]);

  return (
    <Dashboard.Provider value={{ ...state, refresh }}>
      {children}
    </Dashboard.Provider>
  );
}

export function useCustomerDashboard() {
  const value = useContext(Dashboard);
  if (!value) throw new Error("Customer dashboard provider missing.");
  const { refresh } = value;
  // Load on entry and poll only while the overview is mounted.
  useEffect(() => {
    refresh();
    const tick = () => {
      if (!document.hidden) refresh();
    };
    const timer = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);
  return value;
}
