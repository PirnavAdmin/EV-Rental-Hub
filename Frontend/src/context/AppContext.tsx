import { loginCustomer } from "../services/customerApi";
import { getDeliveryDashboard, getDeliveryRequests, loginDeliveryPerson, type DeliveryRequest } from "../services/deliveryApi";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  seedData, type Bike, type Customer, type DB,
  type Hub, type Offer, type Role, type Session, type Settings,
} from "../data/seed";
interface AttendanceState {
  scope: "all" | "today";
  rows: AdminAttendanceRecord[];
  loading: boolean;
  error?: string;
}

import { type AdminAttendanceRecord, type AdminTask, type AdminTaskStatus, type RiderDutyStatus, type CreateAdminRiderRequest, type AdminRider, type CreateAdminCustomerRequest, type UpdateAdminCustomerRequest, adminApi, TOKEN_KEY, ApiError, clearAuthToken, getAuthToken, setAuthToken } from "../services/adminApi";

type DeliverySession = Awaited<ReturnType<typeof loginDeliveryPerson>>;

const DB_KEY = "evhub_db_v3";
const SESSION_KEY = "evhub_session";
const THEME_KEY = "evhub_theme";
export const DEMO_OTP = "123456";

type ToastKind = "success" | "error" | "info" | "warning";
export interface Toast { id: number; kind: ToastKind; title: string; message?: string }

type NoticeAudience = "all" | "customer" | "delivery" | "admin";

interface AppContextValue {
  db: DB;
  setDb: React.Dispatch<React.SetStateAction<DB>>;
  session: Session | null;
  delivery: Omit<DeliverySession, "token"> | null;
  loadDeliveryTasks: (history: boolean) => Promise<DeliveryRequest[]>;
  theme: "light" | "dark";
  toggleTheme: () => void;
  toasts: Toast[];
  toast: (kind: ToastKind, title: string, message?: string) => void;
  dismissToast: (id: number) => void;
  loginWithBackend: (role: Role, identity: string, password?: string, name?: string, signal?: AbortSignal) => Promise<{ ok: boolean; message?: string; error?: string; role?: Role }>;
  logout: () => void;
  adminCustomers: { loading: boolean; error?: string; related: boolean; saving: boolean };
  refreshAdminData: () => Promise<void>;
  cancelBooking: (id: string) => void;
  completeReturn: (id: string) => void;
  payBooking: (bookingId: string) => void;
  markPaymentPaid: (paymentId: string) => void;
  refundPayment: (paymentId: string) => void;
  extendBooking: (id: string, days: number) => void;
  addComplaint: (input: { subject: string; category: string; priority: string; description: string; customer?: string; bikeName?: string }) => void;
  addRequest: (input: { type: string; detail: string }) => void;
  updateRequest: (id: string, status: "Approved" | "Declined") => void;
  reviewComplaint: (id: string) => void;
  resolveComplaint: (id: string) => void;
  submitKyc: (docType: string, fileName: string) => void;
  approveKyc: (customerId: string, approve: boolean) => Promise<boolean>;
  syncAdminKyc: (rows: Customer[]) => void;
  setMembership: (plan: string) => void;
  assignMembership: (customerId: string, plan: string) => void;
  createOffer: (offer: Omit<Offer, "id">) => void;
  toggleOffer: (id: string) => void;
  addInspection: (input: { bikeId: string; score: number; notes: string; status: "Passed" | "Needs attention" | "Failed" }) => void;
  addRepair: (input: { bikeId: string; issue: string; severity: string; cost: number }) => void;
  updateRepair: (id: string, status: "Reported" | "In repair" | "Quality check" | "Resolved") => void;
  updateTask: (id: string, status: "Accepted" | "In progress" | "Completed" | "Pending") => void;
  adminAttendance: AttendanceState & { refresh: (scope?: "all" | "today") => Promise<void> };
  adminTasks: {
    rows: AdminTask[]; loading: boolean; error?: string; saving: boolean;
    refresh: () => Promise<void>;
    update: (id: string, status: AdminTaskStatus) => Promise<boolean>;
    createSwap: (bikeId: string, riderId: string, notes?: string) => Promise<boolean>;
  };
  updatePartStock: (id: string, delta: number) => void;
  restockPart: (id: string, quantity?: number) => void;
  addPart: (input: { name: string; category: string; sku: string; stock: number; reorder: number; price: number; supplier: string }) => void;
  saveBike: (bike: Bike) => void;
  updateBikeStatus: (id: string, status: Bike["status"]) => void;
  chargeBike: (id: string) => void;
  deleteBike: (id: string) => { ok: boolean; error?: string };
  updateHub: (id: string, patch: Partial<Hub>) => void;
  rebalanceHub: (id: string) => void;
  addCustomer: (input: CreateAdminCustomerRequest) => Promise<boolean>;
  updateAdminCustomer: (id: string, patch: UpdateAdminCustomerRequest) => Promise<boolean>;
  updateCustomer: (id: string, patch: Partial<Customer>) => Promise<boolean>;
  adminRiders: { rows: AdminRider[]; loading: boolean; error?: string; saving: boolean; refresh: () => Promise<void> };
  inviteRider: (input: CreateAdminRiderRequest) => Promise<boolean>;
  changeRiderStatus: (id: string, status: RiderDutyStatus) => Promise<boolean>;
  markNotification: (id: string) => void;
  markAllRead: () => void;
  sendNotice: (input: { title: string; body: string; audience: NoticeAudience }) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  exportAdminData: () => Promise<DB>;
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
      const parsed = JSON.parse(raw) as DB;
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
  const [adminDb, setAdminDb] = useState<DB | null>(null);
  const [attendance, setAttendance] = useState<AttendanceState>({ scope:"all", rows:[], loading:true });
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
  const isAdmin = session?.role === "admin";
  const emptyAdminDb = useMemo<DB>(() => {
    const empty = seedData();
    for (const value of Object.values(empty)) if (Array.isArray(value)) value.length = 0;
    return empty;
  }, []);
  const db = useMemo(() => isAdmin ? { ...(adminDb ?? emptyAdminDb), customers } : localDb,
    [isAdmin, adminDb, emptyAdminDb, localDb, customers]);
  const setDb = useCallback<React.Dispatch<React.SetStateAction<DB>>>(action => {
    if (!isAdmin) return setLocalDb(action);
    setAdminDb(prev => typeof action === "function" ? prev && action(prev) : action);
  }, [isAdmin]);
  const [deliverySession, setDeliverySession] = useState<DeliverySession | null>(null);
  const loginAttempt = useRef(0);
  const [theme, setTheme] = useState<"light" | "dark">(initialTheme);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(localDb, (key, value) => key === "documents" ? [] : value));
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

  const runAdminSync = useCallback(
    async (task: () => Promise<void>, onApiError?: () => void) => {
      if (!isAdminConnected()) return;
      try {
        await task();
      } catch (err) {
        if (err instanceof ApiError) {
          onApiError?.();
          toast("error", "API error", err.message);
        } else {
          toast("warning", "Backend unreachable", "Changes saved locally; start the API server to persist to SQL.");
        }
      }
    },
    [isAdminConnected, toast],
  );

  const notify = useCallback((title: string, body: string, audience: NoticeAudience = "all", type: "Rental" | "Payment" | "System" | "Offer" = "System") => {
    setDb((prev) => ({
      ...prev,
      notifications: [{ id: `NT-${Date.now()}`, title, body, type, time: "Just now", read: false, audience }, ...prev.notifications],
    }));
  }, []);

  const toggleTheme = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);

  const loginWithBackend = useCallback(
    async (role: Role, phoneInput: string, password?: string, nameInput?: string, signal?: AbortSignal) => {
      const attempt = ++loginAttempt.current;
      if (role === "customer") {
        try {
          const result = await loginCustomer({ email: phoneInput.trim(), password: password ?? "" }, signal);
          if (attempt !== loginAttempt.current || signal?.aborted) return { ok: false, error: "Sign-in cancelled." };
          setAuthToken(result.token);
          if (getAuthToken() !== result.token) return { ok: false, error: "Allow browser storage to sign in." };
          setDeliverySession(null);
          setSession(result.session);
          return { ok: true, role, message: result.message };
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
      const phone = phoneInput.replace(/\s+/g, "");
      try {
        const res = await adminApi.login(role, phone, password, nameInput);
        if (!res.ok || !res.session) {
          return { ok: false, error: res.error || "Unable to sign in." };
        }
        if (attempt !== loginAttempt.current || res.session.role !== role) return { ok: false, error: "Session mismatch." };
        if (!res.token) return { ok: false, error: "Administrator token missing." };
        setAuthToken(res.token);
        if (getAuthToken() !== res.token) return { ok: false, error: "Allow browser storage to sign in." };
        setSession(res.session);
        return { ok: true, role };
      } catch (err) {
        if (err instanceof ApiError) {
          return { ok: false, error: err.message };
        }
        return { ok: false, error: "Could not reach the administrator sign-in service." };
      }
    },
    [],
  );

  const logout = useCallback(() => {
    ++loginAttempt.current;
    taskRequest.current?.abort();
    attendanceRequest.current?.abort();
    setAttendance({ scope:"all", rows:[], loading:true });
    setTaskList({ rows: [], loading: true });
    riderRequest.current?.abort();
    setRiderList({ rows: [], loading: true });
    request.current?.abort();
    setCustomers([]);
    setAdminDb(null);
    setLoading(true);
    setRelated(false);
    setError(undefined);
    setDeliverySession(null);
    clearAuthToken();
    setSession(null);
  }, []);

  const refreshAdminData = useCallback(async () => {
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
    setRelated(false);
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    const bootstrap = adminApi.getBootstrap(signal).then(data => {
      if (!active() || !data?.settings) return;
      for (const key of Object.keys(emptyAdminDb) as (keyof DB)[]) {
        const rows = data[key];
        if (key !== "customers" && key !== "riders" && key !== "tasks" && key !== "attendance" && Array.isArray(emptyAdminDb[key]) &&
            (!Array.isArray(rows) || rows.some(row => !row || typeof row !== "object"))) return;
      }
      setAdminDb({ ...data, customers: [], riders: [], tasks: [], attendance: [] });
      setRelated(true);
    }).catch(err => {
      if (err instanceof ApiError && err.status === 401) expire();
    });
    try {
      const rows = await adminApi.getAdminCustomers(signal);
      if (active()) setCustomers(rows);
    } catch (err) {
      if (!active()) return;
      if (err instanceof ApiError && err.status === 401) return expire();
      setCustomers([]);
      setError(signal.aborted ? "Customer request timed out." : err instanceof TypeError
        ? "Cannot reach the backend. Check your connection, CORS or ngrok tunnel."
        : err instanceof Error ? err.message : "Customer list unavailable.");
    } finally {
      if (active()) setLoading(false);
    }
    await bootstrap;
  }, [isAdmin, logout, toast, emptyAdminDb]);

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
    const timer = window.setTimeout(() => void refreshAdminData(), 0);
    const changed = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY || e.key == null) window.location.reload();
    };
    window.addEventListener("storage", changed);
    return () => {
      clearTimeout(timer);
      clearTimeout(expiry);
      request.current?.abort();
      window.removeEventListener("storage", changed);
    };
  }, [isAdmin, session?.userId, refreshAdminData, logout, toast]);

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

  const deliveryToken = deliverySession?.token;
  const deliveryId = deliverySession?.profile.id;
  useEffect(() => {
    if (!deliveryToken || !deliveryId || session?.role !== "delivery") return;
    let active = true;
    let pending = false;
    let warned = false;
    const refresh = async () => {
      if (pending || document.hidden || !/^#\/delivery\/?$/.test(window.location.hash)) return;
      pending = true;
      try {
        const dashboard = await getDeliveryDashboard(deliveryToken, deliveryId);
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
      }
    };
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("hashchange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("hashchange", refresh);
    };
  }, [deliveryToken, deliveryId, session?.role, logout, toast]);

  const loadDeliveryTasks = useCallback(async (history: boolean) => {
    if (!deliveryToken || !deliveryId) throw new Error("Sign in to access delivery requests.");
    const attempt = loginAttempt.current;
    try {
      return await getDeliveryRequests(deliveryToken, deliveryId, history);
    } catch (err) {
      if (attempt === loginAttempt.current && err instanceof ApiError && [401, 403].includes(err.status)) {
        logout();
        toast("error", "Delivery access ended", err.message);
      }
      throw err;
    }
  }, [deliveryToken, deliveryId, logout, toast]);

  const routeUser = session ? rolePath[session.role] : "/login";

  const cancelBooking = useCallback(
    (id: string) => {
      const booking = db.bookings.find((b) => b.id === id);
      setDb((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => (b.id === id ? { ...b, status: "Cancelled", paymentStatus: session?.role === "admin" && b.paymentStatus === "Paid" ? "Refunded" : b.paymentStatus } : b)),
        bikes: prev.bikes.map((b) => (b.id === booking?.bikeId ? { ...b, status: "Available" } : b)),
        payments: session?.role !== "admin" ? prev.payments : prev.payments.map((p) => (p.bookingId === id ? { ...p, status: "Refunded" } : p)),
        notifications: [{ id: `NT-${Date.now()}`, title: "Booking cancelled", body: `${booking?.bikeName || "Rental"} ${id} cancelled.`, type: "Rental", time: "Just now", read: false, audience: "customer" } as any, ...prev.notifications],
      }));
      toast("success", "Booking cancelled", session?.role === "customer" ? "No payment was changed." : `Refund initiated for ${id}.`);
      void runAdminSync(async () => {
        const res = await adminApi.cancelBooking(id);
        setDb((prev) => ({
          ...prev,
          bookings: prev.bookings.map((b) => (b.id === id ? res.booking : b)),
          bikes: res.bike ? prev.bikes.map((b) => (b.id === res.bike!.id ? res.bike! : b)) : prev.bikes,
          payments: prev.payments.map((p) => res.payments.find((rp) => rp.id === p.id) || p),
        }));
      });
    },
    [db.bookings, runAdminSync, toast, session?.role],
  );

  const completeReturn = useCallback(
    (id: string) => {
      const booking = db.bookings.find((b) => b.id === id);
      setDb((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => (b.id === id ? { ...b, status: "Completed", paymentStatus: session?.role === "admin" ? "Paid" : b.paymentStatus } : b)),
        bikes: prev.bikes.map((bike) => (bike.id === booking?.bikeId ? { ...bike, status: "Available" } : bike)),
        notifications: [{ id: `NT-${Date.now()}`, title: "Return completed", body: `${booking?.bikeName || "Vehicle"} returned successfully.`, type: "Rental", time: "Just now", read: false, audience: "customer" } as any, ...prev.notifications],
      }));
      toast("success", "Return completed");
      void runAdminSync(async () => {
        const res = await adminApi.completeReturn(id);
        setDb((prev) => ({
          ...prev,
          bookings: prev.bookings.map((b) => (b.id === id ? res.booking : b)),
          bikes: res.bike ? prev.bikes.map((b) => (b.id === res.bike!.id ? res.bike! : b)) : prev.bikes,
        }));
      });
    },
    [db.bookings, runAdminSync, toast, session?.role],
  );

  const payBooking = useCallback(
    (bookingId: string) => {
      setDb((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => (b.id === bookingId ? { ...b, paymentStatus: "Paid" } : b)),
        payments: prev.payments.map((p) => (p.bookingId === bookingId ? { ...p, status: "Paid", date: new Date().toISOString().slice(0, 10) } : p)),
      }));
      toast("success", "Payment settled", `Payment recorded for ${bookingId}.`);
      void runAdminSync(async () => {
        const res = await adminApi.settleBooking(bookingId);
        setDb((prev) => ({
          ...prev,
          bookings: prev.bookings.map((b) => (b.id === bookingId ? res.booking : b)),
          payments: prev.payments.map((p) => res.payments.find((rp) => rp.id === p.id) || p),
        }));
      });
    },
    [runAdminSync, toast],
  );

  const markPaymentPaid = useCallback(
    (paymentId: string) => {
      setDb((prev) => {
        const pay = prev.payments.find((p) => p.id === paymentId);
        return {
          ...prev,
          payments: prev.payments.map((p) => (p.id === paymentId ? { ...p, status: "Paid", date: new Date().toISOString().slice(0, 10) } : p)),
          bookings: pay ? prev.bookings.map((b) => (b.id === pay.bookingId ? { ...b, paymentStatus: "Paid" } : b)) : prev.bookings,
        };
      });
      toast("success", "Payment marked paid", `${paymentId} updated.`);
      void runAdminSync(async () => {
        const res = await adminApi.markPaymentPaid(paymentId);
        setDb((prev) => ({
          ...prev,
          payments: prev.payments.map((p) => (p.id === paymentId ? res.payment : p)),
          bookings: res.booking ? prev.bookings.map((b) => (b.id === res.booking!.id ? res.booking! : b)) : prev.bookings,
        }));
      });
    },
    [runAdminSync, toast],
  );

  const refundPayment = useCallback(
    (paymentId: string) => {
      setDb((prev) => ({ ...prev, payments: prev.payments.map((p) => (p.id === paymentId ? { ...p, status: "Refunded" } : p)) }));
      toast("success", "Refund recorded", `${paymentId} marked as refunded.`);
      void runAdminSync(async () => {
        const updated = await adminApi.refundPayment(paymentId);
        setDb((prev) => ({ ...prev, payments: prev.payments.map((p) => (p.id === paymentId ? updated : p)) }));
      });
    },
    [runAdminSync, toast],
  );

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
        bookings: prev.bookings.map((b) => (b.id === id ? { ...b, end: end.toISOString().slice(0, 10), amount: b.amount + extra, plan: "Daily" } : b)),
      }));
      toast("success", "Rental extended", "Demo schedule updated. No payment was taken.");
    },
    [db, toast],
  );

  const addComplaint = useCallback(
    (input: { subject: string; category: string; priority: string; description: string; customer?: string; bikeName?: string }) => {
      const complaint = {
        id: `CMP-${513 + db.complaints.length}`,
        customer: input.customer || session?.name || "Customer",
        subject: input.subject,
        category: input.category,
        priority: input.priority as "Low" | "Medium" | "High",
        status: "Open" as const,
        date: new Date().toISOString().slice(0, 10),
        description: input.description,
        bikeName: input.bikeName,
      };
      setDb((prev) => ({ ...prev, complaints: [complaint, ...prev.complaints] }));
      notify("Complaint received", `${complaint.id} · ${input.subject}. Our team will respond in the demo workflow.`, "admin");
      toast("success", "Complaint submitted", `Reference ${complaint.id}. This is a simulated support workflow.`);
    },
    [db.complaints.length, notify, session, toast],
  );

  const addRequest = useCallback(
    (input: { type: string; detail: string }) => {
      setDb((prev) => ({
        ...prev,
        requests: [{ id: `REQ-${703 + prev.requests.length}`, customer: session?.name || "Customer", type: input.type, detail: input.detail, status: "Pending", date: new Date().toISOString().slice(0, 10) }, ...prev.requests],
      }));
      toast("success", "Request raised", "Operations will review this request in the demo workflow.");
    },
    [session, toast],
  );

  const updateRequest = useCallback(
    (id: string, status: "Approved" | "Declined") => {
      setDb((prev) => ({ ...prev, requests: prev.requests.map((r) => (r.id === id ? { ...r, status } : r)) }));
      toast("success", `Request ${status.toLowerCase()}`, `${id} updated successfully.`);
      void runAdminSync(async () => {
        const updated = await adminApi.updateRequestStatus(id, status);
        setDb((prev) => ({ ...prev, requests: prev.requests.map((r) => (r.id === id ? updated : r)) }));
      });
    },
    [runAdminSync, toast],
  );

  const reviewComplaint = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, complaints: prev.complaints.map((c) => (c.id === id ? { ...c, status: "In review" } : c)) }));
      toast("info", "Complaint assigned", `${id} moved to review.`);
      void runAdminSync(async () => {
        const updated = await adminApi.updateComplaintStatus(id, "In review");
        setDb((prev) => ({ ...prev, complaints: prev.complaints.map((c) => (c.id === id ? updated : c)) }));
      });
    },
    [runAdminSync, toast],
  );

  const resolveComplaint = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, complaints: prev.complaints.map((c) => (c.id === id ? { ...c, status: "Resolved" } : c)) }));
      toast("success", "Complaint resolved", `${id} marked as resolved.`);
      void runAdminSync(async () => {
        const updated = await adminApi.updateComplaintStatus(id, "Resolved");
        setDb((prev) => ({ ...prev, complaints: prev.complaints.map((c) => (c.id === id ? updated : c)) }));
      });
    },
    [runAdminSync, toast],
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
      notify("KYC submitted", `${docType} uploaded by ${session.name}. Awaiting admin review.`, "admin");
      toast("success", "Documents submitted", "Simulated KYC is now pending admin review.");
    },
    [notify, session, toast],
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

  const assignMembership = useCallback((id: string, plan: string) =>
    saveCustomer(async () => (await adminApi.assignMembership(id, plan)).customer, id), [saveCustomer]);

  const createOffer = useCallback(
    (offer: Omit<Offer, "id">) => {
      const tempId = `OFR-${String(db.offers.length + 1).padStart(2, "0")}`;
      setDb((prev) => ({ ...prev, offers: [{ ...offer, id: tempId }, ...prev.offers] }));
      toast("success", "Offer created", `${offer.code} is now saved.`);
      void runAdminSync(async () => {
        const created = await adminApi.createOffer(offer);
        setDb((prev) => ({ ...prev, offers: prev.offers.map((o) => (o.id === tempId ? created : o)) }));
      });
    },
    [db.offers.length, runAdminSync, toast],
  );

  const toggleOffer = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, offers: prev.offers.map((o) => (o.id === id ? { ...o, active: !o.active } : o)) }));
      toast("success", "Offer updated", "Offer availability changed.");
      void runAdminSync(async () => {
        const updated = await adminApi.toggleOffer(id);
        setDb((prev) => ({ ...prev, offers: prev.offers.map((o) => (o.id === id ? updated : o)) }));
      });
    },
    [runAdminSync, toast],
  );

  const addInspection = useCallback(
    (input: { bikeId: string; score: number; notes: string; status: "Passed" | "Needs attention" | "Failed" }) => {
      const bike = db.bikes.find((b) => b.id === input.bikeId);
      const tempId = `INS-${906 + db.inspections.length}`;
      setDb((prev) => ({
        ...prev,
        inspections: [{ id: tempId, bikeId: input.bikeId, bikeName: bike?.name || "Vehicle", inspector: session?.name || "Inspector", date: new Date().toISOString().slice(0, 10), score: input.score, notes: input.notes, status: input.status }, ...prev.inspections],
      }));
      toast("success", "Inspection submitted", `${bike?.name || "Vehicle"} received a score of ${input.score}/100.`);
      void runAdminSync(async () => {
        const created = await adminApi.addInspection(input);
        setDb((prev) => ({ ...prev, inspections: prev.inspections.map((i) => (i.id === tempId ? created : i)) }));
      });
    },
    [db.bikes, db.inspections.length, runAdminSync, session, toast],
  );

  const addRepair = useCallback(
    (input: { bikeId: string; issue: string; severity: string; cost: number }) => {
      const bike = db.bikes.find((b) => b.id === input.bikeId);
      const tempId = `REP-${209 + db.repairs.length}`;
      setDb((prev) => ({
        ...prev,
        repairs: [{ id: tempId, bikeId: input.bikeId, bikeName: bike?.name || "Vehicle", issue: input.issue, severity: input.severity as "Low" | "Medium" | "High", assigned: "Hub workshop Madhapur", status: "Reported", cost: Math.max(0, input.cost), date: new Date().toISOString().slice(0, 10) }, ...prev.repairs],
      }));
      toast("success", "Repair logged", "Maintenance team has been notified.");
      void runAdminSync(async () => {
        const created = await adminApi.addRepair(input);
        setDb((prev) => ({ ...prev, repairs: prev.repairs.map((r) => (r.id === tempId ? created : r)) }));
      });
    },
    [db.bikes, db.repairs.length, runAdminSync, toast],
  );

  const updateRepair = useCallback(
    (id: string, status: "Reported" | "In repair" | "Quality check" | "Resolved") => {
      setDb((prev) => ({ ...prev, repairs: prev.repairs.map((r) => (r.id === id ? { ...r, status } : r)) }));
      toast("success", "Repair updated", `${id} moved to ${status}.`);
      void runAdminSync(async () => {
        const updated = await adminApi.updateRepairStatus(id, status);
        setDb((prev) => ({ ...prev, repairs: prev.repairs.map((r) => (r.id === id ? updated : r)) }));
      });
    },
    [runAdminSync, toast],
  );

  const refreshAttendance = useCallback(async (scope: "all" | "today" = "all") => {
    if (!isAdmin) return;
    const token = getAuthToken();
    if (!token) return logout();
    attendanceRequest.current?.abort();
    const controller = new AbortController();
    attendanceRequest.current = controller;
    const current = () => !controller.signal.aborted && token === getAuthToken();
    setAttendance({ scope, rows: [], loading: true });
    try {
      const rows = await adminApi.getAdminAttendance(scope, controller.signal);
      if (current()) setAttendance({ scope, rows, loading:false });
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
      setAttendance({ scope, rows: [], loading:false, error });
    }
  }, [isAdmin, logout, toast]);

  useEffect(() => {
    if (!isAdmin) return;
    const timer = window.setTimeout(() => void refreshAttendance(), 0);
    return () => {
      clearTimeout(timer);
      attendanceRequest.current?.abort();
    };
  }, [isAdmin, session?.userId, refreshAttendance]);

  useEffect(() => {
    if (!isAdmin) return;
    const reload = () => void refreshAttendance(attendance.scope);
    window.addEventListener("admin-attendance-changed", reload);
    return () => window.removeEventListener("admin-attendance-changed", reload);
  }, [isAdmin, attendance.scope, refreshAttendance]);

  const refreshTasks = useCallback(async () => {
    if (!isAdmin) return;
    const token = getAuthToken();
    if (!token) return logout();
    taskRequest.current?.abort();
    const controller = new AbortController();
    taskRequest.current = controller;
    const active = () => !controller.signal.aborted && token === getAuthToken();
    setTaskList({ rows: [], loading: true });
    try {
      const rows = await adminApi.getAdminTasks(AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]));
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
      setTaskList({ rows: [], loading: false, error });
    }
  }, [isAdmin, logout, toast]);

  useEffect(() => {
    if (!isAdmin) {
      setTaskList({ rows: [], loading: true });
      return;
    }
    const start = window.setTimeout(() => void refreshTasks(), 0);
    return () => { clearTimeout(start); taskRequest.current?.abort(); };
  }, [session?.userId, isAdmin, refreshTasks]);

  const saveTask = useCallback(async (send: () => Promise<AdminTask>) => {
    if (!isAdmin || taskWrite.current) return false;
    const token = getAuthToken();
    if (!token) { logout(); return false; }
    taskWrite.current = true;
    setSavingTask(true);
    try {
      const result = await send();
      if (getAuthToken() !== token) return false;
      toast("success", "Task saved", [result.id, result.status].filter(Boolean).join(" / "));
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

  const createSwapTask = useCallback(async (bikeId: string, riderId: string, notes?: string) => {
    if (!db.bikes.some(b => b.id === bikeId) || !riderList.rows.some(r => r.id === riderId)) return false;
    return saveTask(() => adminApi.createSwapTask({ bikeId, riderId, notes }));
  }, [db.bikes, riderList.rows, saveTask]);

  const updateTask = useCallback((id: string, status: AdminTaskStatus) => {
    if (isAdmin) void updateAdminTask(id, status);
    else toast("warning", "Task unchanged", "Use the authorized delivery request workflow.");
  }, [isAdmin, updateAdminTask, toast]);

  const updatePartStock = useCallback(
    (id: string, delta: number) => {
      setDb((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p)) }));
      void runAdminSync(async () => {
        const updated = await adminApi.adjustPartStock(id, delta);
        setDb((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.id === id ? updated : p)) }));
      });
    },
    [runAdminSync],
  );

  const restockPart = useCallback(
    (id: string, quantity = 10) => {
      const part = db.parts.find((p) => p.id === id);
      setDb((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.id === id ? { ...p, stock: p.stock + quantity } : p)) }));
      toast("success", "Stock replenished", `${quantity} units of ${part?.name || id} added to inventory.`);
      void runAdminSync(async () => {
        const updated = await adminApi.restockPart(id, quantity);
        setDb((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.id === id ? updated : p)) }));
      });
    },
    [db.parts, runAdminSync, toast],
  );

  const addPart = useCallback(
    (input: { name: string; category: string; sku: string; stock: number; reorder: number; price: number; supplier: string }) => {
      const tempId = `PRT-${String(db.parts.length + 1).padStart(3, "0")}`;
      setDb((prev) => ({ ...prev, parts: [{ ...input, id: tempId, stock: Math.max(0, input.stock), reorder: Math.max(0, input.reorder) }, ...prev.parts] }));
      toast("success", "Part added", `${input.name} added to inventory.`);
      void runAdminSync(async () => {
        const created = await adminApi.addPart(input);
        setDb((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.id === tempId ? created : p)) }));
      });
    },
    [db.parts.length, runAdminSync, toast],
  );

  const saveBike = useCallback(
    (bike: Bike) => {
      setDb((prev) => {
        const exists = prev.bikes.some((b) => b.id === bike.id);
        return { ...prev, bikes: exists ? prev.bikes.map((b) => (b.id === bike.id ? bike : b)) : [bike, ...prev.bikes] };
      });
      toast("success", "Fleet saved", `${bike.name} (${bike.id}) has been saved.`);
      void runAdminSync(async () => {
        const saved = await adminApi.saveBike(bike);
        setDb((prev) => {
          const exists = prev.bikes.some((b) => b.id === saved.id || b.id === bike.id);
          return {
            ...prev,
            bikes: exists
              ? prev.bikes.map((b) => (b.id === bike.id || b.id === saved.id ? saved : b))
              : [saved, ...prev.bikes],
          };
        });
      });
    },
    [runAdminSync, toast],
  );

  const updateBikeStatus = useCallback(
    (id: string, status: Bike["status"]) => {
      setDb((prev) => ({ ...prev, bikes: prev.bikes.map((b) => (b.id === id ? { ...b, status } : b)) }));
      toast("success", "Status updated", `${id} is now ${status}.`);
      void runAdminSync(async () => {
        const updated = await adminApi.updateBikeStatus(id, status);
        setDb((prev) => ({ ...prev, bikes: prev.bikes.map((b) => (b.id === id ? updated : b)) }));
      });
    },
    [runAdminSync, toast],
  );

  const chargeBike = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, bikes: prev.bikes.map((b) => (b.id === id ? { ...b, battery: 100 } : b)) }));
      toast("success", "Charge logged", `${id} marked as fully charged.`);
      void runAdminSync(async () => {
        const updated = await adminApi.chargeBike(id);
        setDb((prev) => ({ ...prev, bikes: prev.bikes.map((b) => (b.id === id ? updated : b)) }));
      });
    },
    [runAdminSync, toast],
  );

  const deleteBike = useCallback(
    (id: string) => {
      const bike = db.bikes.find((b) => b.id === id);
      if (!bike) return { ok: false, error: "Vehicle not found." };
      if (bike.status === "Rented") return { ok: false, error: "An actively rented bike cannot be deleted." };
      setDb((prev) => ({ ...prev, bikes: prev.bikes.filter((b) => b.id !== id) }));
      toast("success", "Vehicle removed", `${bike.name} removed from the fleet.`);
      void runAdminSync(
        async () => {
          await adminApi.deleteBike(id);
        },
        () => {
          setDb((prev) => ({ ...prev, bikes: [bike, ...prev.bikes] }));
        },
      );
      return { ok: true };
    },
    [db.bikes, runAdminSync, toast],
  );

  const updateHub = useCallback(
    (id: string, patch: Partial<Hub>) => {
      setDb((prev) => ({ ...prev, hubs: prev.hubs.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
      toast("success", "Hub updated", `${id} details saved.`);
      void runAdminSync(async () => {
        const updated = await adminApi.updateHub(id, patch);
        setDb((prev) => ({ ...prev, hubs: prev.hubs.map((h) => (h.id === id ? updated : h)) }));
      });
    },
    [runAdminSync, toast],
  );

  const rebalanceHub = useCallback(
    (id: string) => {
      const hub = db.hubs.find((h) => h.id === id);
      setDb((prev) => ({
        ...prev,
        hubs: prev.hubs.map((h) => (h.id === id ? { ...h, swapAvailable: Math.min(h.batteryStock, h.swapAvailable + 2), chargingPoints: Math.min(h.totalPoints, h.chargingPoints + 1) } : h)),
      }));
      toast("success", "Stock rebalanced", `${hub?.name || id} now has more swap-ready batteries.`);
      void runAdminSync(async () => {
        const updated = await adminApi.rebalanceHub(id);
        setDb((prev) => ({ ...prev, hubs: prev.hubs.map((h) => (h.id === id ? updated : h)) }));
      });
    },
    [db.hubs, runAdminSync, toast],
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

  const refreshRiders = useCallback(async () => {
    if (!isAdmin) return;
    const token = getAuthToken();
    if (!token) return logout();
    riderRequest.current?.abort();
    const controller = new AbortController();
    riderRequest.current = controller;
    const current = () => !controller.signal.aborted && token === getAuthToken();
    setRiderList({ rows: [], loading: true });
    try {
      const rows = await adminApi.getAdminRiders(AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]));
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
      setRiderList({ rows: [], loading: false, error });
    }
  }, [isAdmin, logout, toast]);

  useEffect(() => {
    if (!isAdmin) {
      setRiderList({ rows: [], loading: true });
      return;
    }
    const timer = window.setTimeout(() => void refreshRiders(), 0);
    return () => { clearTimeout(timer); riderRequest.current?.abort(); };
  }, [isAdmin, session?.userId, refreshRiders]);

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

  const markNotification = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
      void runAdminSync(async () => {
        await adminApi.markNotificationRead(id);
      });
    },
    [runAdminSync],
  );

  const markAllRead = useCallback(() => {
    setDb((prev) => ({ ...prev, notifications: prev.notifications.map((n) => ({ ...n, read: true })) }));
    toast("success", "All caught up", "All notifications marked as read.");
    void runAdminSync(async () => {
      await adminApi.markAllNotificationsRead();
    });
  }, [runAdminSync, toast]);

  const sendNotice = useCallback(
    (input: { title: string; body: string; audience: NoticeAudience }) => {
      const tempId = `NT-${Date.now()}`;
      setDb((prev) => ({
        ...prev,
        notifications: [{ id: tempId, title: input.title, body: input.body, type: "System", time: "Just now", read: false, audience: input.audience }, ...prev.notifications],
      }));
      toast("success", "Notification sent", `Delivered to ${input.audience} audience.`);
      void runAdminSync(async () => {
        const created = await adminApi.sendNotification(input);
        setDb((prev) => ({ ...prev, notifications: prev.notifications.map((n) => (n.id === tempId ? created : n)) }));
      });
    },
    [runAdminSync, toast],
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      const merged = { ...db.settings, ...patch };
      setDb((prev) => ({ ...prev, settings: merged }));
      toast("success", "Settings saved", "Platform settings updated.");
      void runAdminSync(async () => {
        const saved = await adminApi.updateSettings(merged);
        setDb((prev) => ({ ...prev, settings: saved }));
      });
    },
    [db.settings, runAdminSync, toast],
  );

  const exportAdminData = useCallback(async () => {
    if (isAdminConnected()) {
      try {
        const data = await adminApi.exportAll();
        return { ...data, customers: db.customers };
      } catch {
        /* fallback to current state */
      }
    }
    return db;
  }, [db, isAdminConnected]);

  const resetDemo = useCallback(() => {
    ++loginAttempt.current;
    const wasAdmin = isAdminConnected();
    if (wasAdmin) {
      void adminApi.resetDatabase().catch(() => undefined);
    }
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
        ? { ...db, payments: [], riders: [], tasks: [], notifications: db.notifications.filter(n => n.type !== "Payment") }
        : deliverySession && session?.role === "delivery"
        ? { ...db, riders: [deliverySession.profile], tasks: [] }
        : db,
      delivery: deliverySession && {
        profile: deliverySession.profile, dashboard: deliverySession.dashboard, expiresAt: deliverySession.expiresAt,
      },
      loadDeliveryTasks, setDb, session, theme, toggleTheme, toasts, toast, dismissToast,
      adminRiders: { ...riderList, saving: savingRider, refresh: refreshRiders },
      adminCustomers: { loading, error, related, saving }, loginWithBackend, logout, refreshAdminData, cancelBooking, completeReturn, payBooking,
      markPaymentPaid, refundPayment, extendBooking,
      addComplaint, addRequest, updateRequest, reviewComplaint, resolveComplaint, submitKyc, approveKyc, syncAdminKyc,
      setMembership, assignMembership, createOffer, toggleOffer,
      addInspection, addRepair, updateRepair, updateTask,
      adminAttendance: { ...attendance, refresh:refreshAttendance },
      adminTasks: { ...taskList, saving: savingTask, refresh: refreshTasks, update: updateAdminTask, createSwap: createSwapTask },
      updatePartStock, restockPart, addPart, saveBike, updateBikeStatus, chargeBike, deleteBike,
      updateHub, rebalanceHub, addCustomer, updateAdminCustomer, updateCustomer, inviteRider, changeRiderStatus,
      markNotification, markAllRead, sendNotice, updateSettings, exportAdminData, resetDemo, online, installApp,
      canInstall: Boolean(installPrompt), routeUser,
    }),
    [db, attendance, refreshAttendance, taskList, savingTask, refreshTasks, updateAdminTask, riderList, savingRider, refreshRiders, deliverySession, loadDeliveryTasks, session, theme, toasts, toggleTheme, toast, dismissToast, loading, error, related, saving, loginWithBackend, logout, refreshAdminData, cancelBooking, completeReturn, payBooking, markPaymentPaid, refundPayment, extendBooking, addComplaint, addRequest, updateRequest, reviewComplaint, resolveComplaint, submitKyc, approveKyc, syncAdminKyc, setMembership, assignMembership, createOffer, toggleOffer, addInspection, addRepair, updateRepair, updateTask, createSwapTask, updatePartStock, restockPart, addPart, saveBike, updateBikeStatus, chargeBike, deleteBike, updateHub, rebalanceHub, addCustomer, updateAdminCustomer, updateCustomer, inviteRider, changeRiderStatus, markNotification, markAllRead, sendNotice, updateSettings, exportAdminData, resetDemo, online, installApp, installPrompt, routeUser],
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
