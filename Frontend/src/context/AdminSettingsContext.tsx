import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError, getAdminSettings, getAuthToken, resetAdminSettings, settingsResetIsScoped,
  updateAdminSettings, type AdminSettingsResponse, type UpdateAdminSettingsRequest } from "../services/adminApi";
import { useApp } from "./AppContext";

interface SettingsState {
  data: AdminSettingsResponse | null;
  loading: boolean;
  error?: string;
  saving?: boolean;
  resetting?: boolean;
  saveError?: string;
}

const initial: SettingsState = { data: null, loading: true };
const SettingsContext = createContext<SettingsState & {
  refresh: () => void;
  save: (payload: UpdateAdminSettingsRequest) => void;
  reset: (confirmation: string) => void;
}>({ ...initial, refresh: () => {}, save: () => {}, reset: () => {} });
export const useAdminSettings = () => useContext(SettingsContext);

function settingsError(err: unknown) {
  // Server diagnostics can include credentials. Only display known error categories.
  if (err instanceof ApiError) {
    if (err.message.includes("ERR_NGROK_3200")) return "The API tunnel is offline (ERR_NGROK_3200).";
    if (err.status === 403) return "Your account cannot view system settings.";
    if (err.status === 404) return "The server could not find the settings record or endpoint.";
    if (err.status >= 500) return "The settings server is unavailable. Please try again.";
  }
  if (err instanceof TypeError) return "Cannot reach settings. Check your network, CORS configuration and API tunnel.";
  if (err instanceof Error && err.name === "TimeoutError") return "The settings request timed out.";
  return "Could not load settings. Check the API response and try again.";
}

export function AdminSettingsProvider({ children }: { children: ReactNode }) {
  const { session } = useApp();
  if (session?.role !== "admin") return null;
  return <SettingsStore key={session.userId}>{children}</SettingsStore>;
}

function SettingsStore({ children }: { children: ReactNode }) {
  const { logout, toast, refreshAdminData, adminBootstrap, db } = useApp();
  const [state, setState] = useState(initial);
  const pending = useRef<AbortController | null>(null);
  const synchronize = useCallback(async (payload?: UpdateAdminSettingsRequest | "reset") => {
    if (pending.current) return;
    const token = getAuthToken();
    const request = new AbortController();
    pending.current = request;
    const current = () => !request.signal.aborted && token === getAuthToken();
    let uncertain = false;
    let message = "";
    const resetting = payload === "reset";
    const action = resetting ? "Reset" : "Save";
    try {
      if (payload) {
        setState(prev => ({ ...prev, saving: !resetting, resetting, saveError: undefined }));
        try {
          message = resetting ? await resetAdminSettings(request.signal) : await updateAdminSettings(payload, request.signal);
        } catch (err) {
          if (!current()) return;
          if (err instanceof ApiError && err.status === 401) throw err;
          if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408) {
            if (resetting) toast("warning", "Reset failed", err.message);
            setState(prev => ({ ...prev, resetting: false, saving: false, saveError: resetting ? undefined : err.message }));
            return;
          }
          uncertain = true;
          toast("warning", action + " unconfirmed. Checking latest settings", settingsError(err));
        }
        if (!current()) return;
        void refreshAdminData().catch(() => {
          if (current()) toast("warning", "Dashboard refresh failed", "Refresh the dashboard to check current records.");
        });
      }
      setState(prev => ({ ...initial, data: payload ? null : prev.data }));
      const data = await getAdminSettings(request.signal);
      if (!current()) return;
      setState({ data, loading: false });
      if (resetting) {
        if (!uncertain && data) toast("success", "Settings reset", message || "Latest server settings loaded.");
        else if (!uncertain) toast("warning", "Reset accepted", message || "No settings were returned on refresh.");
      } else if (payload) {
        const matches = data && (Object.keys(payload) as (keyof UpdateAdminSettingsRequest)[])
          .every(key => data[key] === payload[key]);
        if (matches) toast("success", "Settings verified", message || "The server returned the requested settings.");
        else toast("warning", "Update not verified", "The latest settings do not match the submitted values.");
      }
    } catch (err) {
      if (!current()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view system settings.");
        return;
      }
      const prefix = payload ? (uncertain ? action + " unconfirmed. " : action + " accepted. Refresh failed. ") : "";
      setState(prev => ({ data: payload || (err instanceof ApiError && err.status === 403) ? null : prev.data,
        loading: false, error: prefix + settingsError(err) }));
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }, [logout, toast, refreshAdminData]);
  const refresh = useCallback(() => void synchronize(), [synchronize]);

  const initialSettings = useRef(false);
  useEffect(() => {
    if (!adminBootstrap.initialized || initialSettings.current) return;
    const timer = window.setTimeout(() => {
      initialSettings.current = true;
      if (adminBootstrap.missing.includes("settings")) refresh();
      else setState({ data: db.settings, loading: false });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [adminBootstrap.initialized, adminBootstrap.missing, db.settings, refresh]);

  useEffect(() => {
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [refresh]);

  function reset(confirmation: string) {
    if (settingsResetIsScoped && confirmation === "RESET" && state.data && !state.loading && !state.error) {
      void synchronize("reset");
    }
  }
  return <SettingsContext.Provider value={{ ...state, refresh, save: synchronize, reset }}>{children}</SettingsContext.Provider>;
}
