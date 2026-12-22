import { useMatch } from "react-router-dom";
import { readAdminBootstrap } from "../services/adminApi";
import { useAdminFleet } from "./useAdminFleet";
import type { AdminBootstrapResponse, CreateSwapTaskRequest } from "../services/adminApi";
import { useAdminComplaints, useAdminRequests } from "./useAdminSupport";
import { customerLogin, type CustomerProfile } from "../services/customerApi";
import { updateDeliveryTaskStatus, nextDeliveryStatuses, type UpdateDeliveryTaskStatusRequest, rejectDeliveryTask, type DeliveryDecision, acceptDeliveryTask, canDecideDeliveryTask, getDeliveryProfile, getDeliveryDashboard, getDeliveryBookingDetails, type DeliveryBookingDetails, getDeliveryTaskDetails, type DeliveryTaskDetails, getDeliveryRequests, loginDeliveryPerson, type DeliveryRequest } from "../services/deliveryApi";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  seedData, type Customer, type DB,
  type Role, type Session,
} from "../data/seed";
interface AttendanceState {
  rows: AdminAttendanceRecord[];
  loading: boolean;
  error?: string;
}

import { type AdminAttendanceRecord, type AdminTask, type AdminTaskStatus, type RiderDutyStatus, type CreateAdminRiderRequest, type AdminRider, type CreateAdminCustomerRequest, type UpdateAdminCustomerRequest, type AdminDashboardOverviewResponse, adminApi, getAdminDashboardOverview, subscribeAdminOverview, TOKEN_KEY, ApiError, clearAuthToken, getAuthToken, setAuthToken } from "../services/adminApi";

type TaskAction = { kind: Exclude<DeliveryDecision, "status">; notes: string }
  | { kind: "status"; payload: UpdateDeliveryTaskStatusRequest };

type DeliverySession = Awaited<ReturnType<typeof loginDeliveryPerson>> & { requests?: DeliveryRequest[]; history?: DeliveryRequest[] };

function mergeTask(state: DeliverySession, task: DeliveryTaskDetails): DeliverySession {
  const patch = (row: DeliveryRequest): DeliveryRequest => row.taskId !== task.taskId ? row : {
    ...row, status: task.status ?? row.status, notes: task.notes ?? row.notes,
    bookingId: task.bookingId, time: task.time ?? row.time, amount: task.amount ?? row.amount,
  };
  return {
    ...state, requests: state.requests?.map(patch), history: state.history?.map(patch),
    dashboard: { ...state.dashboard, activeRequests: state.dashboard.activeRequests.map(patch).filter(row => !["Cancelled", "Completed", "Delivered"].includes(row.status)) },
  };
}

const DB_KEY = "evhub_db_v3";
const SESSION_KEY = "evhub_session";
const THEME_KEY = "evhub_theme";

type ToastKind = "success" | "error" | "info" | "warning";
export interface Toast { id: number; kind: ToastKind; title: string; message?: string }


interface BootstrapState {
  loading: boolean;
  initialized: boolean;
  error?: string;
  missing: string[];
  notifications?: AdminBootstrapResponse["notifications"];
}

interface AdminOverviewState {
  data: AdminDashboardOverviewResponse | null;
  loading: boolean;
  refreshing: boolean;
  error?: string;
  updatedAt?: number;
  stale: boolean;
}

const initialOverview: AdminOverviewState = { data: null, loading: false, refreshing: false, stale: false };

const initialBootstrap: BootstrapState = { loading: true, initialized: false, missing: [] };
const sharedSections = ["hubs", "parts", "inspections", "repairs", "offers", "membershipPlans", "admins", "reports", "settings"] as const;

interface AppContextValue {
  syncAdminSection: (key: "hubs" | "inspections" | "repairs" | "parts", rows: readonly unknown[]) => void;
  adminBootstrap: BootstrapState & { refresh: () => Promise<void> };
  adminOverview: AdminOverviewState & { refresh: () => Promise<void> };
  adminFleet: ReturnType<typeof useAdminFleet>;
  db: DB;
  setDb: React.Dispatch<React.SetStateAction<DB>>;
  session: Session | null;
  takeLoginProfile: (id: string) => CustomerProfile | undefined;
  delivery: Omit<DeliverySession, "token"> | null;
  decideTask: (action: TaskAction, task: DeliveryTaskDetails) => Promise<void>;
  decidingTask: string | null;
  loadDeliveryDetail: (kind: "task" | "booking", id: string, signal: AbortSignal) => Promise<DeliveryBookingDetails | DeliveryTaskDetails>;
  loadDeliveryTasks: (history: boolean) => Promise<DeliveryRequest[]>;
  theme: "light" | "dark";
  toggleTheme: () => void;
  toasts: Toast[];
  toast: (kind: ToastKind, title: string, message?: string) => void;
  dismissToast: (id: number) => void;
  loginWithBackend: (role: Role, identity: string, password?: string, name?: string, signal?: AbortSignal) => Promise<{ ok: boolean; message?: string; error?: string; role?: Role }>;
  logout: () => void;
  adminPayments: { loading: boolean; error?: string; updatedAt?: number };
  adminRequests: ReturnType<typeof useAdminRequests>;
  adminComplaints: ReturnType<typeof useAdminComplaints>;
  adminBookings: { loading: boolean; error?: string };
  adminCustomers: { loading: boolean; error?: string; related: boolean; saving: boolean };
  refreshAdminData: () => Promise<DB['payments'] | void>;
  payBooking: (bookingId: string) => void;
  extendBooking: (id: string, days: number) => void;
  submitKyc: (docType: string, fileName: string) => void;
  approveKyc: (customerId: string, approve: boolean) => Promise<boolean>;
  syncAdminKyc: (rows: Customer[]) => void;
  setMembership: (plan: string) => void;
  addInspection: (input: { bikeId: string; score: number; notes: string; status: "Passed" | "Needs attention" | "Failed" }) => void;
  addRepair: (input: { bikeId: string; issue: string; severity: string; cost: number }) => void;
  updateRepair: (id: string, status: "Reported" | "In repair" | "Quality check" | "Resolved") => void;
  adminAttendance: AttendanceState & { refresh: () => Promise<void> };
  adminTasks: {
    rows: AdminTask[]; loading: boolean; error?: string; saving: boolean;
    refresh: () => Promise<void>;
    update: (id: string, status: AdminTaskStatus) => Promise<boolean>;
    createSwap: (input: CreateSwapTaskRequest) => Promise<boolean>;
  };
  updatePartStock: (id: string, delta: number) => void;
  addCustomer: (input: CreateAdminCustomerRequest) => Promise<boolean>;
  updateAdminCustomer: (id: string, patch: UpdateAdminCustomerRequest) => Promise<boolean>;
  updateCustomer: (id: string, patch: Partial<Customer>) => Promise<boolean>;
  adminRiders: { rows: AdminRider[]; loading: boolean; error?: string; saving: boolean; refresh: () => Promise<void> };
  inviteRider: (input: CreateAdminRiderRequest) => Promise<boolean>;
  changeRiderStatus: (id: string, status: RiderDutyStatus) => Promise<boolean>;
  resetDemo: () => void;
  online: boolean;
  installApp: () => Promise<void>;
  canInstall: boolean;
  routeUser: string;
}

const AppContext = createContext<AppContextValue | null>(null);

const readSession = (): Session | null => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
};

const loadDb = (): DB => {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw, (key, value) => key === "password" ? undefined : value) as DB;
      if (parsed?.version === 3 && Array.isArray(parsed.bikes)) return parsed;
    }
  } catch {
    /* fall back to seed */
  }
  return seedData();
};

const initialTheme = (): "light" | "dark" => {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === "dark" || t === "light") return t;
  } catch {
    /* default */
  }
  return "light";
};

const rolePath: Record<Role, string> = { customer: "/customer", delivery: "/delivery", admin: "/admin" };

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [localDb, setLocalDb] = useState<DB>(loadDb);
  const [adminPayments, setPaymentState] = useState<AppContextValue["adminPayments"]>({loading:true});
  const [adminBookings, setBookingState] = useState<{loading: boolean; error?: string}>({loading:true});
  const [adminDb, setAdminDb] = useState<DB | null>(null);
  const [attendance, setAttendance] = useState<AttendanceState>({ rows:[], loading:true });
  const attendanceRequest = useRef<AbortController | null>(null);
  const [taskList, setTaskList] = useState<{ rows: AdminTask[]; loading: boolean; error?: string }>({ rows: [], loading: true });
  const [savingTask, setSavingTask] = useState(false);
  const taskRequest = useRef<AbortController | null>(null);
  const taskWrite = useRef(false);
  const [riderList, setRiderList] = useState<{ rows: AdminRider[]; loading: boolean; error?: string }>({ rows: [], loading: true });
  const [savingRider, setSavingRider] = useState(false);
  const riderRequest = useRef<AbortController | null>(null);
  const riderWrite = useRef(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [related, setRelated] = useState(false);
  const request = useRef<AbortController | null>(null);
  const writing = useRef(false);
  const [session, setSession] = useState<Session | null>(() => {
    const saved = readSession();
    if (saved && !getAuthToken()) return null;
    return saved?.role === "delivery" ? null : saved;
  });
  const onAdminRoute = !!useMatch("/admin/*");
  const isAdmin = session?.role === "admin" && onAdminRoute;
  const bootstrapRequest = useRef<AbortController | null>(null);
  const [bootstrapState, setBootstrapState] = useState<BootstrapState>(initialBootstrap);
  const [overviewState, setOverviewState] = useState<AdminOverviewState>(initialOverview);
  const overviewRequest = useRef<AbortController | null>(null);
  const initialized = useRef(false);
  const adminFleet = useAdminFleet(isAdmin ? session.userId : undefined);
  const refreshBikes = adminFleet.refresh;
  const initializeFleet = adminFleet.initialize;
  const emptyAdminDb = useMemo<DB>(() => {
    const empty = seedData();
    for (const value of Object.values(empty)) if (Array.isArray(value)) value.length = 0;
    return empty;
  }, []);
  const latest = useRef({ db: adminDb ?? emptyAdminDb, fleet: adminFleet.revision, bikes: adminFleet.rows });
  useEffect(() => {
    latest.current = { db: adminDb ?? emptyAdminDb, fleet: adminFleet.revision, bikes: adminFleet.rows };
  }, [adminDb, emptyAdminDb, adminFleet.revision, adminFleet.rows]);
  const adminRequests = useAdminRequests(isAdmin ? session?.userId : undefined);
  const adminComplaints = useAdminComplaints(isAdmin ? session?.userId : undefined);
  const { request: supportRequest, loadRows: loadRequests } = adminRequests;
  const { request: complaintRequest, loadRows: loadComplaints } = adminComplaints;
  const db = useMemo(() => {
    if (!isAdmin) return { ...localDb, notifications: [] };
    const source = adminDb ?? emptyAdminDb;
    // The refund endpoint updates the payment row only. A deposit refund
    // must never turn a paid rental into a refunded booking.
    const paid = new Set<string>();
    const refunded = new Set<string>();
    for (const p of source.payments) {
      if (p.type !== "Rental") continue;
      if (p.status === "Paid") paid.add(p.bookingId);
      if (p.status === "Refunded") refunded.add(p.bookingId);
    }
    const bookings = source.bookings.map(b =>
      b.paymentStatus === "Paid" && refunded.has(b.id) && !paid.has(b.id)
        ? { ...b, paymentStatus: "Refunded" } : b);
    return { ...source, bikes: adminFleet.rows, bookings, customers, requests: adminRequests.rows, complaints: adminComplaints.rows };
  }, [adminFleet.rows, isAdmin, adminDb, emptyAdminDb, localDb, customers, adminComplaints.rows, adminRequests.rows]);
  const setDb = useCallback<React.Dispatch<React.SetStateAction<DB>>>(action => {
    if (!isAdmin) return setLocalDb(action);
    setAdminDb(prev => typeof action === "function" ? action(prev ?? emptyAdminDb) : action);
  }, [isAdmin, emptyAdminDb]);
  const syncAdminSection = useCallback<AppContextValue["syncAdminSection"]>((key, rows) => {
    if (!isAdmin) return;
    let data: AdminBootstrapResponse;
    try {
      data = readAdminBootstrap({ [key]: rows });
    } catch {
      // A partial detail response cannot replace the last complete shared list.
      return;
    }
    setAdminDb(prev => ({ ...(prev ?? emptyAdminDb), [key]: data[key] }));
    setBootstrapState(prev => prev.missing.includes(key)
      ? { ...prev, missing: prev.missing.filter(section => section !== key) } : prev);
  }, [isAdmin, emptyAdminDb]);
  const deliveryRevision = useRef(0);
  const decisionLock = useRef<{ id: string } | null>(null);
  const [decidingTask, setDecidingTask] = useState<string | null>(null);
  const [deliverySession, setDeliverySession] = useState<DeliverySession | null>(null);
  const loginProfile = useRef<CustomerProfile | undefined>(undefined);
  const takeLoginProfile = useCallback((id: string) => {
    const profile = loginProfile.current;
    loginProfile.current = undefined;
    return profile?.id === id ? profile : undefined;
  }, []);
  const loginBootstrap = useRef<AdminBootstrapResponse | undefined>(undefined);
  const loginAttempt = useRef(0);
  const [theme, setTheme] = useState<"light" | "dark">(initialTheme);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(localDb, (key, value) => key === "password" ? undefined : key === "documents" ? [] : value));
    } catch {
      /* storage may be full */
    }
  }, [localDb]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (session && session.role !== "delivery") localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }, [session]);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      timers.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const toast = useCallback((kind: ToastKind, title: string, message?: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, kind, title, message }]);
    const timer = window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
    timers.current.push(timer);
  }, []);

  const isAdminConnected = useCallback(
    () => session?.role === "admin" && Boolean(getAuthToken()),
    [session],
  );

  const toggleTheme = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);

  const loginWithBackend = useCallback(
    async (role: Role, phoneInput: string, password?: string, nameInput?: string, signal?: AbortSignal) => {
      const attempt = ++loginAttempt.current;
      if (role === "customer") {
        try {
          const result = await customerLogin({ email: phoneInput.trim(), password: password ?? "" }, signal);
          if (attempt !== loginAttempt.current || signal?.aborted) return { ok: false, error: "Sign-in cancelled." };
          setAuthToken(result.token);
          if (getAuthToken() !== result.token) return { ok: false, error: "Allow browser storage to sign in." };
          setDeliverySession(null);
          loginProfile.current = result.profile;
          setSession(result.session);
          return { ok: true, role };
        } catch (err) {
          return { ok: false, error: err instanceof TypeError ? "Could not reach the sign-in service. Check the network, CORS or API tunnel." :
            err instanceof Error ? err.message : "Unable to sign in." };
        }
      }
      if (role === "delivery") {
        try {
          const result = await loginDeliveryPerson({ emailOrPhone: phoneInput.trim(), password: password ?? "" });
          if (attempt !== loginAttempt.current) return { ok: false, error: "Sign-in cancelled." };
          const { id, name, phone, email } = result.profile;
          clearAuthToken();
          setDeliverySession(result);
          setSession({ role, userId: id, name, phone, email: email ?? undefined });
          return { ok: true, role };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : "Unable to sign in." };
        }
      }
      try {
        const res = await adminApi.login({ role, phone: phoneInput, password: password ?? "", name: nameInput ?? "" }, signal);
        if (attempt !== loginAttempt.current || signal?.aborted) return { ok: false, error: "Sign-in cancelled." };
        setAuthToken(res.token);
        if (getAuthToken() !== res.token) return { ok: false, error: "Allow browser storage to sign in." };
        loginBootstrap.current = res.bootstrap;
        setDeliverySession(null);
        setSession(res.session);
        return { ok: true, role: res.session.role };
      } catch (err) {
        if (err instanceof Error) {
          return { ok: false, error: err.message };
        }
        return { ok: false, error: "Could not reach the administrator sign-in service." };
      }
    },
    [],
  );

  const logout = useCallback(() => {
    decisionLock.current = null;
    setDecidingTask(null);
    loginProfile.current = undefined;
    loginBootstrap.current = undefined;
    ++loginAttempt.current;
    bootstrapRequest.current?.abort();
    bootstrapRequest.current = null;
    initialized.current = false;
    setBootstrapState(initialBootstrap);
    overviewRequest.current?.abort();
    overviewRequest.current = null;
    setOverviewState(initialOverview);
    taskRequest.current?.abort();
    attendanceRequest.current?.abort();
    setAttendance({ rows:[], loading:true });
    setTaskList({ rows: [], loading: true });
    riderRequest.current?.abort();
    setRiderList({ rows: [], loading: true });
    request.current?.abort();
    setCustomers([]);
    setAdminDb(null);
    setPaymentState({ loading: true });
    setBookingState({ loading: true });
    setLoading(true);
    setRelated(false);
    setError(undefined);
    setDeliverySession(null);
    clearAuthToken();
    setSession(null);
  }, []);

  useEffect(() => {
    if (!adminComplaints.expired && !adminRequests.expired) return;
    logout();
    toast("warning", "Session expired", "Sign in again to view support records.");
  }, [adminComplaints.expired, adminRequests.expired, logout, toast]);

  useEffect(() => {
    if (adminFleet.expired) {
      logout();
      toast("warning", "Session expired", "Sign in again to view bikes.");
    }
  }, [adminFleet.expired, logout, toast]);

  const refreshAdminOverview = useCallback(async () => {
    if (!isAdmin || overviewRequest.current) return;
    const token = getAuthToken();
    if (!token) return logout();
    const controller = new AbortController();
    overviewRequest.current = controller;
    const active = () => !controller.signal.aborted && token === getAuthToken();
    setOverviewState(prev => prev.data
      ? { ...prev, refreshing: true, error: undefined }
      : { ...prev, loading: true, error: undefined });
    try {
      const data = await getAdminDashboardOverview(AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]));
      if (!active()) return;
      setOverviewState({ data, loading: false, refreshing: false, error: undefined, updatedAt: Date.now(), stale: false });
    } catch (err) {
      if (!active()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view the dashboard.");
        return;
      }
      const message = err instanceof ApiError && err.message.includes("ERR_NGROK_") ? err.message
        : err instanceof ApiError && err.status === 400 ? "The dashboard request was invalid (400)."
        : err instanceof ApiError && err.status === 403 ? "Access denied. Administrator access is required (403)."
        : err instanceof ApiError && err.status === 404 ? "Dashboard overview endpoint not found (404)."
        : err instanceof ApiError && err.status >= 500 ? "Dashboard overview service error (" + err.status + "). Try again later."
        : err instanceof ApiError ? "Unable to load the dashboard overview (" + err.status + ")."
        : err instanceof TypeError ? "Cannot reach the dashboard overview. Check the network, CORS settings or API tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "The dashboard overview request timed out."
        : err instanceof Error ? err.message : "Dashboard overview unavailable.";
      setOverviewState(prev => ({
        ...prev, loading: false, refreshing: false, error: message,
        data: prev.data, stale: Boolean(prev.data),
      }));
    } finally {
      if (overviewRequest.current === controller) overviewRequest.current = null;
    }
  }, [isAdmin, logout, toast]);

  useEffect(() => {
    if (!isAdmin) return;
    const token = getAuthToken();
    const invalidate = () => void refreshAdminOverview();
    window.addEventListener("admin-overview-invalidated", invalidate);
    const unsubscribe = subscribeAdminOverview(data => {
      if (token !== getAuthToken()) return;
      setOverviewState({ data, loading: false, refreshing: false, error: undefined, updatedAt: Date.now(), stale: false });
    });
    return () => {
      window.removeEventListener("admin-overview-invalidated", invalidate);
      unsubscribe();
    };
  }, [isAdmin, session?.userId, refreshAdminOverview]);

  const loadAdminData = useCallback(async (snapshot?: AdminBootstrapResponse, skipFleet = false) => {
    if (!isAdmin) return;
    const token = getAuthToken();
    if (!token) return logout();
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const active = () => !controller.signal.aborted && token === getAuthToken();
    const expire = () => {
      if (!active()) return;
      logout();
      toast("warning", "Session expired", "Sign in as an administrator.");
    };
    setLoading(true);
    setError(undefined);
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    setPaymentState({ loading: true });
    setBookingState({ loading: true });
    const payments = (snapshot?.payments ? Promise.resolve(snapshot.payments) : adminApi.getAdminPayments(signal)).then(rows => {
      if (!active()) return;
      setAdminDb(prev => ({ ...(prev ?? emptyAdminDb), payments: rows }));
      setPaymentState({ loading: false, updatedAt: Date.now() });
      return rows;
    }).catch(err => {
      if (!active()) return;
      if (err instanceof ApiError && err.status === 401) return expire();
      const message = err instanceof ApiError && err.message.includes("ERR_NGROK_") ? err.message
        : err instanceof ApiError && err.status === 403 ? "Administrator access is required to view payments."
        : err instanceof ApiError && err.status === 404 ? "Payments endpoint not found (404)."
        : err instanceof ApiError && err.status >= 500 ? "Payment service unavailable. Please retry."
        : err instanceof ApiError ? "Unable to load payments (" + err.status + ")."
        : err instanceof TypeError ? "Cannot reach payments. Check your network, CORS settings or tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "Payment request timed out."
        : err instanceof Error ? err.message : "Payment data unavailable.";
      if (err instanceof ApiError && err.status === 403) setAdminDb(prev => prev && ({ ...prev, payments: [] }));
      setPaymentState({ loading: false, error: message });
    });
    const bookings = (snapshot?.bookings ? Promise.resolve(snapshot.bookings) : adminApi.getAdminBookings(signal)).then(rows => {
      if (!active()) return;
      setAdminDb(prev => ({ ...(prev ?? emptyAdminDb), bookings: rows }));
      setBookingState({ loading: false });
    }).catch(err => {
      if (!active()) return;
      if (err instanceof ApiError && err.status === 401) return expire();
      const message = err instanceof ApiError && err.message.includes("ERR_NGROK_") ? err.message
        : err instanceof ApiError && err.status === 403 ? "Administrator access is required."
        : err instanceof ApiError && err.status === 404 ? "Bookings endpoint not found (404)."
        : err instanceof ApiError && err.status >= 500 ? "The booking service is unavailable. Please retry."
        : err instanceof TypeError ? "Cannot reach bookings. Check the network, CORS settings or tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "The bookings request timed out."
        : err instanceof Error ? err.message : "Bookings unavailable.";
      if (err instanceof ApiError && err.status === 403) setAdminDb(prev => prev && ({ ...prev, bookings: [] }));
      setBookingState({ loading: false, error: message });
    });
    const fleetRequest = skipFleet ? undefined : snapshot?.bikes ? initializeFleet(snapshot.bikes) : refreshBikes();
    try {
      const rows = snapshot?.customers ?? await adminApi.getAdminCustomers(signal);
      if (active()) setCustomers(rows);
    } catch (err) {
      if (!active()) return;
      if (err instanceof ApiError && err.status === 401) return expire();
      if (err instanceof ApiError && err.status === 403) setCustomers([]);
      setError(signal.aborted ? "Customer request timed out." : err instanceof TypeError
        ? "Cannot reach the backend. Check your connection, CORS or ngrok tunnel."
        : err instanceof Error ? err.message : "Customer list unavailable.");
    } finally {
      if (active()) setLoading(false);
    }
    const [, latestPayments] = await Promise.all([bookings, payments, fleetRequest]);
    if (active()) return latestPayments;
  }, [isAdmin, logout, toast, emptyAdminDb, refreshBikes, initializeFleet]);
  const refreshAdminData = useCallback(() => loadAdminData(), [loadAdminData]);

  useEffect(() => {
    if (!isAdmin) {
      setAdminDb(null);
      setCustomers([]);
      setRelated(false);
      setLoading(true);
      return;
    }
    const token = getAuthToken();
    let expiry: number | undefined;
    // The API verifies the signature. This timer only removes expired data from an idle tab.
    try {
      const payload = token?.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/");
      const remaining = payload ? JSON.parse(atob(payload)).exp * 1000 - Date.now() : NaN;
      if (Number.isFinite(remaining) && remaining < 2147483647) {
        expiry = window.setTimeout(() => {
          if (getAuthToken() !== token) return;
          logout();
          toast("warning", "Session expired", "Sign in as an administrator.");
        }, Math.max(0, remaining));
      }
    } catch { /* Other token formats rely on the server's 401 response. */ }
    const changed = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY || e.key == null) window.location.reload();
    };
    window.addEventListener("storage", changed);
    return () => {
      clearTimeout(expiry);
      request.current?.abort();
      window.removeEventListener("storage", changed);
    };
  }, [isAdmin, session?.userId, logout, toast]);

  const saveCustomer = useCallback(async (operation: () => Promise<Customer>, id?: string, operationType?: "patch" | "kyc") => {
    const token = getAuthToken();
    if (!isAdmin || writing.current) return false;
    if (!token) {
      logout();
      toast("warning", "Session expired", "Sign in as an administrator.");
      return false;
    }
    writing.current = true;
    setSaving(true);
    try {
      const row = await operation();
      if (token !== getAuthToken()) return false;
      if (!row?.id || (id && row.id !== id)) throw new Error("Customer update was not confirmed.");
      if (operationType === "kyc") toast("success", "KYC " + row.kycStatus, row.id);
      else toast("success", id ? "Customer saved" : "Customer added", row.id);
      void refreshAdminData();
      return true;
    } catch (err) {
      if (token !== getAuthToken()) return false;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", err.message);
        return false;
      }
      if (!id) {
        // A lost response can follow a committed insert. Re-read before allowing another POST.
        const uncertain = !(err instanceof ApiError) || err.status >= 500 || err.status < 400 || err.status === 408;
        if (uncertain || err.status === 409) void refreshAdminData();
        const message = err instanceof Error && err.name === "TimeoutError" ? "Customer creation timed out."
          : err instanceof TypeError ? "Cannot reach the backend. Check your connection, CORS or ngrok tunnel."
          : err instanceof Error ? err.message : "Customer creation failed.";
        throw new Error(uncertain ? message + " Check the refreshed list before submitting again." : message);
      }
      if (operationType === "kyc") {
        const message = err instanceof Error && err.name === "TimeoutError"
          ? "KYC request timed out. Refresh the customer before deciding again."
          : err instanceof TypeError ? "Cannot reach the API. Check the connection, CORS or ngrok tunnel."
          : err instanceof Error ? err.message : "The KYC decision was not confirmed.";
        toast("error", "KYC decision failed", message);
        return false;
      }
      if (operationType === "patch") {
        if (err instanceof ApiError && !err.message.includes("ERR_NGROK_") &&
            [400, 403, 404, 409, 422, 429].includes(err.status)) throw err;
        const reason = err instanceof Error && err.name === "TimeoutError" ? "Update timed out."
          : err instanceof TypeError ? "Network or CORS error. Check the API tunnel."
          : err instanceof Error ? err.message : "Update failed.";
        throw new Error(reason + " Reload the customer to verify the saved values before trying again.");
      }
      toast("error", "Customer update failed", err instanceof Error ? err.message : "Check the connection.");
      return false;
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }, [isAdmin, logout, refreshAdminData, toast]);

  useEffect(() => {
    if (!deliverySession) return;
    if (session?.role !== "delivery") {
      setDeliverySession(null);
      return;
    }
    const timer = window.setTimeout(() => {
      logout();
      toast("warning", "Session expired", "Sign in again.");
    }, deliverySession.expiresAt - Date.now());
    return () => window.clearTimeout(timer);
  }, [deliverySession, session, logout, toast]);

  // Only send an invalidation signal. Each dashboard reads with its own session.
  useEffect(() => {
    if (session?.role !== "customer" && session?.role !== "delivery") return;
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("evhub-bookings");
    channel.onmessage = event => {
      if ((session.role === "customer" && event.data === "delivery-status") || event.data === "payment" || event.data === "cancelled" || event.data === "returned") window.dispatchEvent(new Event(
        session.role === "customer" ? "customer-billing-updated" : "delivery-bookings-updated"
      ));
    };
    return () => channel.close();
  }, [session?.role]);

  const deliveryToken = deliverySession?.token;
  const deliveryId = deliverySession?.profile.id;
  useEffect(() => {
    if (!deliveryToken || !deliveryId || session?.role !== "delivery") return;
    let active = true;
    let pending = false;
    let refreshQueued = false;
    let warned = false;
    const refresh = async () => {
      if (!active || document.hidden || !/^#\/delivery\/?$/.test(window.location.hash)) return;
      if (pending) {
        refreshQueued = true;
        return;
      }
      pending = true;
      try {
        const revision = deliveryRevision.current;
        const dashboard = await getDeliveryDashboard(deliveryToken, deliveryId);
        if (revision !== deliveryRevision.current) return;
        if (active) setDeliverySession(prev => prev?.token === deliveryToken
          ? { ...prev, dashboard, profile: dashboard.profile } : prev);
        warned = false;
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && [401,403].includes(err.status)) logout();
        if (!warned) toast("warning", "Delivery dashboard refresh failed", err instanceof Error ? err.message : "Try again later.");
        warned = true;
      } finally {
        pending = false;
        // A cancellation may have arrived while the previous snapshot was in flight.
        if (refreshQueued && active) {
          refreshQueued = false;
          void refresh();
        }
      }
    };
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("delivery-bookings-updated", refresh);
    window.addEventListener("hashchange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("delivery-bookings-updated", refresh);
      window.removeEventListener("hashchange", refresh);
    };
  }, [deliveryToken, deliveryId, session?.role, logout, toast]);

  const loadDeliveryDetail = useCallback(async (kind: "task" | "booking", id: string, signal: AbortSignal) => {
    if (session?.role !== "delivery" || !deliveryToken || deliveryId !== session.userId) {
      throw new ApiError(401, "Sign in as a delivery person to view details.");
    }
    const attempt = loginAttempt.current;
    try {
      const details = kind === "task"
        ? await getDeliveryTaskDetails(id, deliveryToken, deliveryId, signal)
        : await getDeliveryBookingDetails(id, deliveryToken, signal);
      if (attempt !== loginAttempt.current) throw new DOMException("Session changed", "AbortError");
      if ("taskId" in details && !signal.aborted) {
        setDeliverySession(prev => prev?.token === deliveryToken ? mergeTask(prev, details) : prev);
      }
      return details;
    } catch (err) {
      if (!signal.aborted && attempt === loginAttempt.current && err instanceof ApiError && err.status === 401) {
        logout();
        toast("error", "Delivery session expired", "Sign in again to view details.");
      }
      throw err;
    }
  }, [session?.role, session?.userId, deliveryToken, deliveryId, logout, toast]);

  const loadDeliveryTasks = useCallback(async (history: boolean) => {
    if (!deliveryToken || !deliveryId) throw new Error("Sign in to access delivery requests.");
    const attempt = loginAttempt.current;
    try {
      const revision = deliveryRevision.current;
      const rows = await getDeliveryRequests(deliveryToken, deliveryId, history);
      if (revision === deliveryRevision.current && attempt === loginAttempt.current) {
        setDeliverySession(prev => prev?.token === deliveryToken ? { ...prev, [history ? "history" : "requests"]: rows } : prev);
      }
      return rows;
    } catch (err) {
      if (attempt === loginAttempt.current && err instanceof ApiError && [401, 403].includes(err.status)) {
        logout();
        toast("error", "Delivery access ended", err.message);
      }
      throw err;
    }
  }, [deliveryToken, deliveryId, logout, toast]);

  const decideTask = useCallback(async (action: TaskAction, task: DeliveryTaskDetails) => {
    if (!deliveryToken || session?.role !== "delivery" || session.userId !== deliveryId || task.riderId !== deliveryId) {
      throw new ApiError(403, "You cannot change this assignment.");
    }
    if (action.kind !== "status" && !canDecideDeliveryTask(task.status)) throw new ApiError(409, "This task is no longer pending.");
    if (decisionLock.current) throw new Error("A task decision is already in progress.");
    const attempt = loginAttempt.current;
    const current = () => attempt === loginAttempt.current;
    const lock = { id: task.taskId };
    decisionLock.current = lock;
    setDecidingTask(task.taskId);
    const rejecting = action.kind === "reject";
    const updating = action.kind === "status";
    const outcome = action.kind === "status"
      ? action.payload.status === "Delivered" ? "Delivery task completed" : "Task status updated"
      : rejecting ? "Task rejected" : "Task accepted";
    const release = () => {
      if (decisionLock.current === lock) {
        decisionLock.current = null;
        setDecidingTask(null);
      }
    };
    let confirmed: DeliveryTaskDetails;
    let verifiedByRead = false;
    try {
      const response = action.kind === "status"
        ? await updateDeliveryTaskStatus(task.taskId, action.payload, deliveryToken, deliveryId, task)
        : await (rejecting ? rejectDeliveryTask : acceptDeliveryTask)(task.taskId, action.notes, deliveryToken, deliveryId);
      if (!current()) return release();
      verifiedByRead = response === null;
      confirmed = response ?? await getDeliveryTaskDetails(task.taskId, deliveryToken, deliveryId);
      const expected = action.kind === "status" ? action.payload.status : rejecting ? "Cancelled" : "Accepted";
      if (confirmed.status !== expected) {
        throw new Error("The latest task status does not confirm this action.");
      }
    } catch (error) {
      if (current() && error instanceof ApiError && error.status === 401) {
        logout();
        toast("error", "Session expired", "Sign in again to check the task status.");
      } else if (current() && rejecting && error instanceof ApiError && [403, 404].includes(error.status)) {
        // A reassigned task can disappear before the post-decision GET. Absence alone
        // cannot confirm rejection. Refresh the rider's own lists and remove stale actions.
        const revision = ++deliveryRevision.current;
        const [requests, history, dashboard] = await Promise.allSettled([
          getDeliveryRequests(deliveryToken, deliveryId, false),
          getDeliveryRequests(deliveryToken, deliveryId, true),
          getDeliveryDashboard(deliveryToken, deliveryId),
        ]);
        if (current() && revision === deliveryRevision.current) {
          if ([requests, history, dashboard].some(r => r.status === "rejected" && r.reason instanceof ApiError && r.reason.status === 401)) {
            logout();
            toast("warning", "Session expired", "Sign in again to check the task status.");
            release();
            throw error;
          }
          setDeliverySession(prev => prev?.token === deliveryToken ? {
            ...prev,
            requests: requests.status === "fulfilled" ? requests.value : prev.requests,
            history: history.status === "fulfilled" ? history.value : prev.history,
            dashboard: dashboard.status === "fulfilled" ? dashboard.value : prev.dashboard,
          } : prev);
          toast("warning", "Rejection could not be confirmed", error.message);
        }
      }
      release();
      throw error;
    }
    if (!current()) return release();
    const revision = ++deliveryRevision.current;
    setDeliverySession(prev => prev?.token === deliveryToken ? mergeTask(prev, confirmed) : prev);
    toast("success", outcome + " successfully.");

    // Broadcast an invalidation only. Admin tabs use their own credentials.
    if (typeof BroadcastChannel === "function") {
      try {
        const channel = new BroadcastChannel("evhub-bookings");
        channel.postMessage(updating ? "delivery-status" : rejecting ? "delivery-rejected" : "delivery-accepted");
        channel.close();
      } catch { /* A blocked channel must not turn a confirmed mutation into a failure. */ }
    }

    // Refresh failures must never retry the confirmed mutation.
    const refresh = async () => {
      const [requests, detail, dashboard, profile, booking, history] = await Promise.allSettled([
        getDeliveryRequests(deliveryToken, deliveryId, false),
        verifiedByRead ? Promise.resolve(confirmed) : getDeliveryTaskDetails(task.taskId, deliveryToken, deliveryId),
        getDeliveryDashboard(deliveryToken, deliveryId),
        getDeliveryProfile(deliveryToken, deliveryId),
        confirmed.bookingId ? getDeliveryBookingDetails(confirmed.bookingId, deliveryToken) : Promise.resolve(null),
        rejecting || updating ? getDeliveryRequests(deliveryToken, deliveryId, true) : Promise.resolve(null),
      ]);
      if (!current() || revision !== deliveryRevision.current) return;
      const results = [requests, detail, dashboard, profile, booking, history];
      if (results.some(r => r.status === "rejected" && r.reason instanceof ApiError && r.reason.status === 401)) {
        logout();
        toast("warning", outcome, "Sign in again to refresh your assignments.");
        return;
      }
      const latest = detail.status === "fulfilled" && detail.value.status &&
        (detail.value.status === confirmed.status || nextDeliveryStatuses(confirmed.status).includes(detail.value.status))
        ? detail.value : confirmed;
      setDeliverySession(prev => {
        if (prev?.token !== deliveryToken) return prev;
        const summary = dashboard.status === "fulfilled" ? dashboard.value : prev.dashboard;
        return mergeTask({
          ...prev, dashboard: summary,
          profile: profile.status === "fulfilled" ? profile.value : summary.profile,
          requests: requests.status === "fulfilled" ? requests.value : prev.requests,
          history: history.status === "fulfilled" && history.value ? history.value : prev.history,
        }, latest);
      });
      if (results.some(r => r.status === "rejected") || (detail.status === "fulfilled" && latest !== detail.value)) {
        toast("warning", outcome, "Some details could not be refreshed. Reload the task to check the latest data.");
      }
    };
    // Let the modal close on confirmation, keeping conflicting actions locked through refresh.
    void refresh().catch(() => {
      if (current()) toast("warning", outcome, "The latest task information could not be loaded.");
    }).finally(release);
  }, [deliveryToken, deliveryId, session?.role, session?.userId, logout, toast]);

  const routeUser = session ? rolePath[session.role] : "/login";

  // Delivery collections are a local simulation and cannot settle an admin booking.
  const payBooking = useCallback((bookingId: string) => {
    if (session?.role !== "delivery") return;
    setLocalDb(prev => ({
      ...prev,
      bookings: prev.bookings.map(b => b.id === bookingId ? { ...b, paymentStatus: "Paid" } : b),
      payments: prev.payments.map(p => p.bookingId === bookingId
        ? { ...p, status: "Paid", date: new Date().toISOString().slice(0, 10) } : p),
    }));
  }, [session?.role]);

  const extendBooking = useCallback(
    (id: string, days: number) => {
      const booking = db.bookings.find((b) => b.id === id);
      const bike = db.bikes.find((b) => b.id === booking?.bikeId);
      if (!booking || !bike || days < 1) return;
      const end = new Date(booking.end);
      end.setDate(end.getDate() + days);
      const extra = bike.daily * days;
      setDb((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => (b.id === id ? { ...b, end: end.toISOString().slice(0, 10), amount: b.amount == null ? null : b.amount + extra, plan: "Daily" } : b)),
      }));
      toast("success", "Rental extended", "Demo schedule updated. No payment was taken.");
    },
    [db, toast],
  );

  const submitKyc = useCallback(
    (docType: string, fileName: string) => {
      if (!session) return;
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === session.userId
            ? { ...c, kycStatus: "Pending", documents: [...c.documents.filter((d) => d.type !== docType), { type: docType, name: fileName.slice(0, 48), status: "Pending" }] }
            : c,
        ),
      }));
      toast("success", "Documents submitted", "Simulated KYC is now pending admin review.");
    },
    [session, toast],
  );

  const syncAdminKyc = useCallback((rows: Customer[]) => {
    if (!isAdmin || !getAuthToken()) return;
    // The unfiltered KYC endpoint returns the complete customer collection.
    setCustomers(rows);
    setError(undefined);
  }, [isAdmin]);

  const approveKyc = useCallback((id: string, approve: boolean) =>
    saveCustomer(() => adminApi.updateCustomerKyc(id, approve), id, "kyc"), [saveCustomer]);

  const setMembership = useCallback(
    (planName: string) => {
      if (!session) return;
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === session.userId ? { ...c, membership: planName as Customer["membership"] } : c)),
      }));
      toast("success", "Membership activated", `${planName} is active in demo mode.`);
    },
    [db.membershipPlans, session, toast],
  );


  const addInspection = useCallback(
    (input: { bikeId: string; score: number; notes: string; status: "Passed" | "Needs attention" | "Failed" }) => {
      // The delivery page keeps its existing local workflow. Admin submissions use the API directly.
      if (session?.role !== "delivery") return;
      const bike = db.bikes.find((b) => b.id === input.bikeId);
      const tempId = `INS-${906 + db.inspections.length}`;
      setDb((prev) => ({
        ...prev,
        inspections: [{ id: tempId, bikeId: input.bikeId, bikeName: bike?.name || "Vehicle", inspector: session?.name || "Inspector", date: new Date().toISOString().slice(0, 10), score: input.score, notes: input.notes, status: input.status }, ...prev.inspections],
      }));
      toast("success", "Inspection submitted", `${bike?.name || "Vehicle"} received a score of ${input.score}/100.`);
    },
    [db.bikes, db.inspections.length, session, setDb, toast],
  );

  const addRepair = useCallback(
    (input: { bikeId: string; issue: string; severity: string; cost: number }) => {
      // Only the delivery page uses this local workflow.
      if (session?.role !== "delivery") return;
      const bike = db.bikes.find((b) => b.id === input.bikeId);
      const tempId = `REP-${209 + db.repairs.length}`;
      setDb((prev) => ({
        ...prev,
        repairs: [{ id: tempId, bikeId: input.bikeId, bikeName: bike?.name || "Vehicle", issue: input.issue, severity: input.severity as "Low" | "Medium" | "High", assigned: "Hub workshop Madhapur", status: "Reported", cost: Math.max(0, input.cost), date: new Date().toISOString().slice(0, 10) }, ...prev.repairs],
      }));
      toast("success", "Repair logged", "Maintenance team has been notified.");
    },
    [db.bikes, db.repairs.length, session?.role, setDb, toast],
  );

  const updateRepair = useCallback(
    (id: string, status: "Reported" | "In repair" | "Quality check" | "Resolved") => {
      if (session?.role !== "delivery") return;
      setDb((prev) => ({ ...prev, repairs: prev.repairs.map((r) => (r.id === id ? { ...r, status } : r)) }));
      toast("success", "Repair updated", `${id} moved to ${status}.`);
    },
    [session?.role, setDb, toast],
  );

  const refreshAttendance = useCallback(async (initial?: AdminAttendanceRecord[]) => {
    if (!isAdmin) return;
    const token = getAuthToken();
    if (!token) return logout();
    attendanceRequest.current?.abort();
    const controller = new AbortController();
    attendanceRequest.current = controller;
    const current = () => !controller.signal.aborted && token === getAuthToken();
    setAttendance(prev => ({ rows: prev.rows, loading: true }));
    try {
      const rows = Array.isArray(initial) ? initial : await adminApi.getAdminAttendance("all", controller.signal);
      if (current()) setAttendance({ rows, loading:false });
    } catch (err) {
      if (!current()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view attendance.");
        return;
      }
      const error = err instanceof ApiError && err.status === 403 ? "Administrator access is required."
        : err instanceof TypeError ? "Cannot reach attendance. Check your network, CORS or ngrok tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "Attendance request timed out."
        : err instanceof Error ? err.message : "Attendance unavailable. Please retry.";
      setAttendance(prev => ({ rows: err instanceof ApiError && err.status === 403 ? [] : prev.rows, loading: false, error }));
    }
  }, [isAdmin, logout, toast]);

  useEffect(() => {
    if (!isAdmin) return;
    const reload = () => void refreshAttendance();
    window.addEventListener("admin-attendance-changed", reload);
    return () => window.removeEventListener("admin-attendance-changed", reload);
  }, [isAdmin, refreshAttendance]);

  const refreshTasks = useCallback(async (initial?: AdminTask[]) => {
    if (!isAdmin) return;
    const token = getAuthToken();
    if (!token) return logout();
    taskRequest.current?.abort();
    const controller = new AbortController();
    taskRequest.current = controller;
    const active = () => !controller.signal.aborted && token === getAuthToken();
    setTaskList(prev => ({ rows: prev.rows, loading: true }));
    try {
      const rows = Array.isArray(initial) ? initial : await adminApi.getAdminTasks(AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]));
      if (active()) setTaskList({ rows, loading: false });
    } catch (err) {
      if (!active()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to manage tasks.");
        return;
      }
      const error = err instanceof TypeError ? "Cannot reach the API. Check the network, CORS or ngrok tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "The task request timed out."
        : err instanceof ApiError && err.status === 403 ? "Access denied. Administrator access is required."
        : err instanceof ApiError && err.message.includes("ERR_NGROK_") ? err.message
        : err instanceof ApiError && err.status === 429 ? "Too many requests. Try again later."
        : "Task data is unavailable. Please retry.";
      setTaskList(prev => ({ rows: err instanceof ApiError && err.status === 403 ? [] : prev.rows, loading: false, error }));
    }
  }, [isAdmin, logout, toast]);

  const saveTask = useCallback(async (send: () => Promise<Pick<AdminTask, "id" | "status">>, success = "Task saved") => {
    if (!isAdmin || taskWrite.current) return false;
    const token = getAuthToken();
    if (!token) { logout(); return false; }
    taskWrite.current = true;
    setSavingTask(true);
    try {
      const result = await send();
      if (getAuthToken() !== token) return false;
      toast("success", success, [result.id, result.status].filter(Boolean).join(" / "));
      void refreshTasks();
      return true;
    } catch (err) {
      if (getAuthToken() !== token) return false;
      if (err instanceof ApiError && err.status === 401) logout();
      if (!(err instanceof ApiError) || err.status >= 500 || err.status === 404) void refreshTasks();
      const message = err instanceof TypeError ? "Cannot reach the API. Check your network, CORS or ngrok tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "Task request timed out. Check the refreshed list."
        : err instanceof Error ? err.message : "Check the task list before trying again.";
      toast("error", "Task change not confirmed", message);
      return false;
    } finally {
      taskWrite.current = false;
      setSavingTask(false);
    }
  }, [isAdmin, logout, refreshTasks, toast]);

  const updateAdminTask = useCallback(async (id: string, status: AdminTaskStatus) => {
    if (!taskList.rows.some(t => t.id === id && t.status !== status)) return false;
    return saveTask(() => adminApi.updateAdminTaskStatus(id, status));
  }, [taskList.rows, saveTask]);

  const createSwapTask = useCallback(async (input: CreateSwapTaskRequest) => {
    if (!db.bikes.some(b => b.id === input.bikeId) ||
        (input.riderId && !riderList.rows.some(r => r.id === input.riderId))) {
      toast("error", "Check the selected bike and rider.");
      return false;
    }
    return saveTask(() => adminApi.createSwapTask(input), "Battery swap task created successfully.");
  }, [db.bikes, riderList.rows, saveTask, toast]);

  const updatePartStock = useCallback(
    (id: string, delta: number) => {
      if (session?.role !== "delivery") return;
      setDb((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p)) }));
    },
    [session?.role, setDb],
  );

  const addCustomer = useCallback((input: CreateAdminCustomerRequest) =>
    saveCustomer(() => adminApi.createAdminCustomer(input)), [saveCustomer]);

  const updateAdminCustomer = useCallback((id: string, patch: UpdateAdminCustomerRequest) =>
    saveCustomer(() => adminApi.updateAdminCustomer(id, patch), id, "patch"), [saveCustomer]);

  const updateCustomer = useCallback(
    async (id: string, patch: Partial<Customer>) => {
      if (isAdmin) return updateAdminCustomer(id, patch);
      setDb((prev) => ({ ...prev, customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
      if (session?.userId === id) {
        setSession((s) => (s ? { ...s, name: patch.name || s.name, email: patch.email || s.email } : s));
      }
      toast("success", "Profile updated", "Changes saved.");
      return true;
    },
    [isAdmin, updateAdminCustomer, session, toast],
  );

  const refreshRiders = useCallback(async (initial?: AdminRider[]) => {
    if (!isAdmin) return;
    const token = getAuthToken();
    if (!token) return logout();
    riderRequest.current?.abort();
    const controller = new AbortController();
    riderRequest.current = controller;
    const current = () => !controller.signal.aborted && token === getAuthToken();
    setRiderList(prev => ({ rows: prev.rows, loading: true }));
    try {
      const rows = Array.isArray(initial) ? initial : await adminApi.getAdminRiders(AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]));
      if (current()) setRiderList({ rows, loading: false });
    } catch (err) {
      if (!current()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to manage riders.");
        return;
      }
      const error = err instanceof TypeError ? "Cannot reach the backend. Check the network, CORS or ngrok tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "Rider request timed out."
        : err instanceof ApiError && err.status === 403 ? "Access denied. Administrator access is required."
        : err instanceof ApiError && err.message.includes("ERR_NGROK_") ? err.message
        : err instanceof ApiError && err.status === 429 ? "Too many requests. Try again later."
        : "The rider list is unavailable. Please retry.";
      setRiderList(prev => ({ rows: err instanceof ApiError && err.status === 403 ? [] : prev.rows, loading: false, error }));
    }
  }, [isAdmin, logout, toast]);

  useEffect(() => {
    if (!isAdmin || typeof BroadcastChannel !== "function") return;
    const channel = new BroadcastChannel("evhub-bookings");
    channel.onmessage = ({ data }) => {
      if (data !== "delivery-accepted" && data !== "delivery-rejected" && data !== "delivery-status") return;
      void refreshTasks();
      void refreshRiders();
      void refreshAdminOverview();
      void refreshAdminData();
    };
    return () => channel.close();
  }, [isAdmin, refreshTasks, refreshRiders, refreshAdminOverview, refreshAdminData]);

  const refreshDashboard = useCallback(async () => {
    if (!isAdmin || bootstrapRequest.current) return;
    const token = getAuthToken();
    if (!token) return logout();
    const controller = new AbortController();
    bootstrapRequest.current = controller;
    const active = () => !controller.signal.aborted && token === getAuthToken();
    const before = latest.current;
    const core = request.current;
    const attendanceLoad = attendanceRequest.current;
    const taskLoad = taskRequest.current;
    const riderLoad = riderRequest.current;
    const supportLoad = supportRequest.current;
    const complaintLoad = complaintRequest.current;
    setBootstrapState(prev => ({ ...prev, loading: true, error: undefined }));
    try {
      let snapshot: AdminBootstrapResponse = {};
      let failure: string | undefined;
      try {
        snapshot = loginBootstrap.current ?? await adminApi.getAdminBootstrap(controller.signal);
        loginBootstrap.current = undefined;
      } catch (err) {
        if (!active()) return;
        if (err instanceof ApiError && err.status === 401) {
          logout();
          toast("warning", "Session expired", "Sign in again to access the dashboard.");
          return;
        }
        failure = err instanceof TypeError ? "Cannot reach the dashboard. Check the network, CORS or API tunnel."
          : err instanceof Error && err.name === "TimeoutError" ? "Dashboard request timed out."
          : err instanceof Error ? err.message : "Dashboard data unavailable.";
      }
      if (!active()) return;
      const missing = sharedSections.filter(key => snapshot[key] === undefined && latest.current.db[key] === before.db[key]);
      if (!failure) {
        setAdminDb(previous => {
          const current = previous ?? emptyAdminDb;
          const merged = { ...current, version: snapshot.version ?? current.version };
          // A dedicated module may have committed a newer list during this request.
          for (const key of sharedSections) {
            if (current[key] === before.db[key] && snapshot[key] !== undefined) {
              Object.assign(merged, { [key]: snapshot[key] });
            }
          }
          return merged;
        });
        if (snapshot.membershipPlans) setRelated(true);
      }
      // Show available sections while independent fallback readers finish.
      setBootstrapState(prev => ({
        loading: true, initialized: true, error: failure,
        missing: failure && prev.initialized ? prev.missing : missing,
        notifications: prev.initialized ? prev.notifications : snapshot.notifications,
      }));
      // On the first load, missing sections fall back to their dedicated readers.
      // A failed background request must leave the last successful snapshot intact.
      if (!failure || !initialized.current) {
        await Promise.all([
          request.current === core && loadAdminData(snapshot,
            latest.current.fleet !== before.fleet || latest.current.bikes !== before.bikes),
          attendanceRequest.current === attendanceLoad && refreshAttendance(snapshot.attendance),
          taskRequest.current === taskLoad && refreshTasks(snapshot.tasks),
          riderRequest.current === riderLoad && refreshRiders(snapshot.riders),
          supportRequest.current === supportLoad && loadRequests(snapshot.requests),
          complaintRequest.current === complaintLoad && loadComplaints(snapshot.complaints),
        ]);
      }
      if (!active()) return;
      initialized.current = true;
      setBootstrapState(prev => ({ ...prev, loading: false }));
    } finally {
      if (bootstrapRequest.current === controller) bootstrapRequest.current = null;
    }
  }, [isAdmin, logout, toast, emptyAdminDb, loadAdminData, refreshAttendance, refreshTasks, refreshRiders,
    supportRequest, complaintRequest, loadRequests, loadComplaints]);

  useEffect(() => {
    if (!isAdmin) {
      setBootstrapState(initialBootstrap);
      setTaskList({ rows: [], loading: true });
      setRiderList({ rows: [], loading: true });
      setAttendance({ rows: [], loading: true });
      return;
    }
    // StrictMode cleans up the first scheduled initialization before it starts.
    const timer = window.setTimeout(() => void refreshDashboard(), 0);
    return () => {
      clearTimeout(timer);
      bootstrapRequest.current?.abort();
      bootstrapRequest.current = null;
      initialized.current = false;
      attendanceRequest.current?.abort();
      taskRequest.current?.abort();
      riderRequest.current?.abort();
    };
  }, [isAdmin, session?.userId, refreshDashboard]);

  const saveRider = useCallback(async (operation: () => Promise<AdminRider>, updatingStatus = false) => {
    if (!isAdmin || riderWrite.current) return false;
    const token = getAuthToken();
    if (!token) { logout(); return false; }
    riderWrite.current = true;
    setSavingRider(true);
    try {
      const saved = await operation();
      if (token !== getAuthToken()) return false;
      toast("success", updatingStatus ? "Rider status updated" : "Rider added",
        updatingStatus ? saved.id + " / " + saved.status : saved.id);
      void refreshRiders();
      return true;
    } catch (err) {
      if (token !== getAuthToken()) return false;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to manage riders.");
        return false;
      }
      // A failed response can follow a committed write. Reconcile with GET only.
      const uncertain = !(err instanceof ApiError) || err.status >= 500 || err.status < 400 ||
        err.status === 408 || err.message.includes("ERR_NGROK_");
      if (uncertain) void refreshRiders();
      if (!updatingStatus) {
        if (uncertain) {
          const message = err instanceof Error && err.name === "TimeoutError" ? "Adding the rider timed out."
            : err instanceof TypeError ? "Network or CORS error. Check your connection and ngrok tunnel."
            : err instanceof Error ? err.message : "Rider creation was not confirmed.";
          throw new Error(message + " Check the refreshed list before submitting again.");
        }
        throw err;
      }
      const message = err instanceof Error && err.name === "TimeoutError"
        ? "Status update timed out. Check the refreshed list before trying again."
        : err instanceof TypeError ? "Cannot reach the API. Check the network, CORS or ngrok tunnel."
        : err instanceof Error ? err.message : "The server did not confirm the rider status.";
      toast("error", "Rider change not confirmed", message);
      return false;
    } finally {
      riderWrite.current = false;
      setSavingRider(false);
    }
  }, [isAdmin, logout, refreshRiders, toast]);

  const inviteRider = useCallback((input: CreateAdminRiderRequest) =>
    saveRider(() => adminApi.createAdminRider(input)), [saveRider]);

  const changeRiderStatus = useCallback(async (id: string, status: RiderDutyStatus) => {
    const rider = riderList.rows.find(r => r.id === id);
    if (!rider || rider.status === status || riderList.loading) return false;
    return saveRider(() => adminApi.updateAdminRiderStatus(id, status), true);
  }, [riderList, saveRider]);

  const resetDemo = useCallback(() => {
    ++loginAttempt.current;
    if (isAdminConnected()) return;
    clearAuthToken();
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(THEME_KEY);
    setLocalDb(seedData());
    setSession(null);
    setTheme("light");
    toast("success", "Demo reset", "Sample data has been restored to its original state.");
  }, [isAdminConnected, toast]);

  const installApp = useCallback(async () => {
    if (!installPrompt) {
      toast("info", "Install via browser", "Use your browser menu → Install app / Add to Home Screen.");
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
    toast("success", "Installation started", "EV Rental Hub is being added to your device.");
  }, [installPrompt, toast]);

  const value = useMemo<AppContextValue>(
    () => ({
      db: session?.role === "customer"
        ? { ...db, payments: [], riders: [], tasks: [], notifications: [] }
        : deliverySession && session?.role === "delivery"
        ? { ...db, riders: [deliverySession.profile], tasks: [] }
        : db,
      delivery: deliverySession && {
        requests: deliverySession.requests, history: deliverySession.history, profile: deliverySession.profile, dashboard: deliverySession.dashboard, expiresAt: deliverySession.expiresAt,
      },
      syncAdminSection, adminBootstrap: { ...bootstrapState, refresh: refreshDashboard },
      adminOverview: { ...overviewState, refresh: refreshAdminOverview },
      decideTask, decidingTask, loadDeliveryDetail, loadDeliveryTasks, setDb, session, takeLoginProfile, theme, toggleTheme, toasts, toast, dismissToast,
      adminRiders: { ...riderList, saving: savingRider, refresh: refreshRiders },
      adminFleet, adminPayments, adminRequests, adminComplaints, adminBookings, adminCustomers: { loading, error, related, saving }, loginWithBackend, logout, refreshAdminData, payBooking,
      extendBooking,
      submitKyc, approveKyc, syncAdminKyc,
      setMembership,
      addInspection, addRepair, updateRepair,
      adminAttendance: { ...attendance, refresh:refreshAttendance },
      adminTasks: { ...taskList, saving: savingTask, refresh: refreshTasks, update: updateAdminTask, createSwap: createSwapTask },
      updatePartStock,
      addCustomer, updateAdminCustomer, updateCustomer, inviteRider, changeRiderStatus,
      resetDemo, online, installApp,
      canInstall: Boolean(installPrompt), routeUser,
    }),
    [syncAdminSection, bootstrapState, overviewState, refreshAdminOverview, refreshDashboard, db, adminFleet, adminPayments, adminRequests, adminComplaints, adminBookings, attendance, refreshAttendance, taskList, savingTask, refreshTasks, updateAdminTask, riderList, savingRider, refreshRiders, deliverySession, decideTask, decidingTask, loadDeliveryDetail, loadDeliveryTasks, session, takeLoginProfile, theme, toasts, toggleTheme, toast, dismissToast, loading, error, related, saving, loginWithBackend, logout, refreshAdminData, payBooking, extendBooking, submitKyc, approveKyc, syncAdminKyc, setMembership, addInspection, addRepair, updateRepair, createSwapTask, updatePartStock, addCustomer, updateAdminCustomer, updateCustomer, inviteRider, changeRiderStatus, resetDemo, online, installApp, installPrompt, routeUser],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
};

export const currency = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const formatDate = (date: string) =>
  new Date(date + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
export const shortDate = (date: string) => new Date(date + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
