import { getDeliveryRequests, loginDeliveryPerson, type DeliveryRequest } from "../services/deliveryApi";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  seedData, planRate, type Bike, type Booking, type Customer, type DB,
  type Hub, type Offer, type Role, type Session, type Settings,
} from "../data/seed";
import { adminApi, ApiError, clearAuthToken, getAuthToken, setAuthToken } from "../services/adminApi";

type DeliverySession = Awaited<ReturnType<typeof loginDeliveryPerson>>;

const DB_KEY = "evhub_db_v3";
const SESSION_KEY = "evhub_session";
const THEME_KEY = "evhub_theme";
export const DEMO_OTP = "123456";

type ToastKind = "success" | "error" | "info" | "warning";
export interface Toast { id: number; kind: ToastKind; title: string; message?: string }

interface BookingInput {
  bikeId: string;
  plan: Booking["plan"];
  startDate: string;
  quantity: number;
  fulfilment: Booking["fulfilment"];
  address: string;
  hubId: string;
  deliveryFee: number;
  promo?: string;
}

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
  login: (role: Role, phone: string, password?: string, name?: string) => { ok: boolean; error?: string; role?: Role };
  loginWithBackend: (role: Role, phone: string, password?: string, name?: string) => Promise<{ ok: boolean; error?: string; role?: Role }>;
  register: (input: { name: string; phone: string; email: string; area: string }) => { ok: boolean; error?: string };
  logout: () => void;
  refreshAdminData: () => Promise<void>;
  createBooking: (input: BookingInput) => { ok: boolean; error?: string; id?: string; otp?: string };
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
  approveKyc: (customerId: string, approve: boolean) => void;
  setMembership: (plan: string) => void;
  assignMembership: (customerId: string, plan: string) => void;
  createOffer: (offer: Omit<Offer, "id">) => void;
  toggleOffer: (id: string) => void;
  addInspection: (input: { bikeId: string; score: number; notes: string; status: "Passed" | "Needs attention" | "Failed" }) => void;
  addRepair: (input: { bikeId: string; issue: string; severity: string; cost: number }) => void;
  updateRepair: (id: string, status: "Reported" | "In repair" | "Quality check" | "Resolved") => void;
  updateTask: (id: string, status: "Accepted" | "In progress" | "Completed" | "Pending") => void;
  createSwapTask: (bikeId: string, notes?: string) => void;
  updatePartStock: (id: string, delta: number) => void;
  restockPart: (id: string, quantity?: number) => void;
  addPart: (input: { name: string; category: string; sku: string; stock: number; reorder: number; price: number; supplier: string }) => void;
  saveBike: (bike: Bike) => void;
  updateBikeStatus: (id: string, status: Bike["status"]) => void;
  chargeBike: (id: string) => void;
  deleteBike: (id: string) => { ok: boolean; error?: string };
  updateHub: (id: string, patch: Partial<Hub>) => void;
  rebalanceHub: (id: string) => void;
  addCustomer: (input: { name: string; phone: string; email: string; area: string }) => void;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  inviteRider: (input: { name: string; phone: string; zone: string; vehicle?: string }) => void;
  toggleRiderStatus: (id: string) => void;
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
  const [db, setDb] = useState<DB>(loadDb);
  const [session, setSession] = useState<Session | null>(() => {
    const saved = readSession();
    return saved?.role === "delivery" ? null : saved;
  });
  const [deliverySession, setDeliverySession] = useState<DeliverySession | null>(null);
  const loginAttempt = useRef(0);
  const [theme, setTheme] = useState<"light" | "dark">(initialTheme);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      /* storage may be full */
    }
  }, [db]);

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

  const refreshAdminData = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const remoteDb = await adminApi.getBootstrap();
      setDb(remoteDb);
    } catch {
      /* keep local cache if backend is offline */
    }
  }, []);

  useEffect(() => {
    if (session?.role === "admin" && getAuthToken()) {
      void refreshAdminData();
    }
  }, [session?.role, refreshAdminData]);

  const notify = useCallback((title: string, body: string, audience: NoticeAudience = "all", type: "Rental" | "Payment" | "System" | "Offer" = "System") => {
    setDb((prev) => ({
      ...prev,
      notifications: [{ id: `NT-${Date.now()}`, title, body, type, time: "Just now", read: false, audience }, ...prev.notifications],
    }));
  }, []);

  const toggleTheme = useCallback(() => setTheme((t) => (t === "light" ? "dark" : "light")), []);

  const login = useCallback(
    (role: Role, phoneInput: string, password?: string, nameInput?: string) => {
      const phone = phoneInput.replace(/\s+/g, "");
      if (role === "admin") {
        const admin = db.admins.find((a) => a.phone === phone);
        if (!admin) return { ok: false, error: "No admin account found for this number. Use a demo account." };
        if (password !== admin.password) return { ok: false, error: "Incorrect password. Demo password: admin123" };
        setSession({ role, userId: admin.id, name: admin.name, phone: admin.phone, email: admin.email });
        return { ok: true, role };
      }
      if (role === "delivery") return { ok: false, error: "Delivery requires online sign-in." };
      let customer = db.customers.find((c) => c.phone === phone);
      if (!customer) {
        customer = {
          id: `C-${String(db.customers.length + 1).padStart(3, "0")}`,
          name: nameInput?.trim() || "New Rider",
          phone,
          email: "rider@example.in",
          area: "Hyderabad",
          joined: new Date().toISOString().slice(0, 10),
          kycStatus: "Pending",
          membership: "None",
          trips: 0,
          spend: 0,
          status: "Active",
          documents: [],
        };
        const newCustomer = customer;
        setDb((prev) => ({ ...prev, customers: [newCustomer, ...prev.customers] }));
      }
      setSession({ role, userId: customer.id, name: customer.name, phone: customer.phone, email: customer.email });
      return { ok: true, role };
    },
    [db],
  );

  const loginWithBackend = useCallback(
    async (role: Role, phoneInput: string, password?: string, nameInput?: string) => {
      const attempt = ++loginAttempt.current;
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
        if (res.token) setAuthToken(res.token);
        else clearAuthToken();
        setSession(res.session);
        if (role === "admin") {
          const remoteDb = await adminApi.getBootstrap();
          setDb(remoteDb);
        }
        return { ok: true, role };
      } catch (err) {
        if (err instanceof ApiError) {
          return { ok: false, error: err.message };
        }
        clearAuthToken();
        return login(role, phoneInput, password, nameInput);
      }
    },
    [login],
  );

  const register = useCallback(
    (input: { name: string; phone: string; email: string; area: string }) => {
      const phone = input.phone.replace(/\s+/g, "");
      if (db.customers.some((c) => c.phone === phone)) return { ok: false, error: "This phone number is already registered. Please sign in." };
      const customer: Customer = {
        id: `C-${String(db.customers.length + 1).padStart(3, "0")}`,
        name: input.name,
        phone,
        email: input.email,
        area: input.area,
        joined: new Date().toISOString().slice(0, 10),
        kycStatus: "Pending",
        membership: "None",
        trips: 0,
        spend: 0,
        status: "Active",
        documents: [],
      };
      setDb((prev) => ({ ...prev, customers: [customer, ...prev.customers] }));
      const attempt = ++loginAttempt.current;
      clearAuthToken();
      setSession({ role: "customer", userId: customer.id, name: customer.name, phone: customer.phone, email: customer.email });
      notify("Welcome to EV Rental Hub", `${customer.name}, your rider account is ready. Complete KYC to unlock bookings.`, "customer");
      void adminApi.register(input).then(res => {
        if (attempt !== loginAttempt.current || !res.ok || !res.token || res.session?.role !== "customer") return;
        setAuthToken(res.token);
        setSession(res.session);
      }).catch(() => undefined);
      return { ok: true };
    },
    [db, notify],
  );

  const logout = useCallback(() => {
    ++loginAttempt.current;
    setDeliverySession(null);
    clearAuthToken();
    setSession(null);
  }, []);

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

  const loadDeliveryTasks = useCallback(async (history: boolean) => {
    if (!deliverySession) throw new Error("Sign in to access delivery requests.");
    const attempt = loginAttempt.current;
    try {
      const { token, profile } = deliverySession;
      return await getDeliveryRequests(token, profile.id, history);
    } catch (err) {
      if (attempt === loginAttempt.current && err instanceof ApiError && [401, 403].includes(err.status)) {
        logout();
        toast("error", "Delivery access ended", err.message);
      }
      throw err;
    }
  }, [deliverySession, logout, toast]);

  const routeUser = session ? rolePath[session.role] : "/login";

  const createBooking = useCallback(
    (input: BookingInput) => {
      const bike = db.bikes.find((b) => b.id === input.bikeId);
      if (!bike) return { ok: false, error: "Bike not found." };
      if (bike.status !== "Available") return { ok: false, error: "This bike is no longer available. Please choose another." };
      if (!session || session.role !== "customer") return { ok: false, error: "Please sign in as a customer to book." };
      const duplicate = db.bookings.some(
        (b) => b.bikeId === bike.id && ["Active", "Upcoming"].includes(b.status),
      );
      if (duplicate) return { ok: false, error: "This bike already has an active or upcoming booking." };
      if (!input.startDate) return { ok: false, error: "Choose a pickup date." };
      if (input.quantity < 1) return { ok: false, error: "Rental duration must be at least 1 unit." };
      if (input.fulfilment === "Doorstep delivery" && input.address.trim().length < 10) return { ok: false, error: "Enter a complete delivery address (minimum 10 characters)." };

      const subtotal = planRate(bike, input.plan) * input.quantity;
      const gst = Math.round(subtotal * 0.18);
      const promoOff = input.promo === "RIDEFIRST" ? Math.round(subtotal * 0.2) : input.promo === "DELIVERMORE" ? 500 : input.promo === "RIDER2026" ? 250 : input.promo === "WEEKEND15" ? Math.round(subtotal * 0.15) : 0;
      const amount = Math.max(0, subtotal + gst + input.deliveryFee - promoOff);
      const start = new Date(input.startDate + "T09:00:00");
      const end = new Date(start);
      if (input.plan === "Monthly") end.setDate(end.getDate() + input.quantity * 30);
      else if (input.plan === "Weekly") end.setDate(end.getDate() + input.quantity * 7);
      else if (input.plan === "Hourly") end.setHours(end.getHours() + input.quantity);
      else end.setDate(end.getDate() + input.quantity);
      const bookingId = `BK-${1043 + db.bookings.filter((b) => b.id.startsWith("BK-")).length}`;
      const booking: Booking = {
        id: bookingId,
        customerId: session.userId,
        customerName: session.name,
        bikeId: bike.id,
        bikeName: bike.name,
        bikeImage: bike.image,
        start: input.startDate,
        end: end.toISOString().slice(0, 10),
        plan: input.plan,
        amount,
        deposit: bike.deposit,
        status: input.startDate > new Date().toISOString().slice(0, 10) ? "Upcoming" : "Active",
        paymentStatus: "Pending",
        fulfilment: input.fulfilment,
        address: input.address || `${db.hubs.find((h) => h.id === input.hubId)?.name || "Hub"}, Hyderabad`,
        hubId: input.hubId,
        otp: String(Math.floor(1000 + Math.random() * 8999)),
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setDb((prev) => ({
        ...prev,
        bookings: [booking, ...prev.bookings],
        bikes: prev.bikes.map((b) => (b.id === bike.id ? { ...b, status: booking.status === "Active" ? "Rented" : "Reserved" } : b)),
        notifications: [
          { id: `NT-${Date.now()}`, title: "Booking confirmed", body: `${bike.name} · ${input.plan} plan · OTP ${booking.otp}. This is a simulated booking.`, type: "Rental", time: "Just now", read: false, audience: "customer" },
          ...prev.notifications,
        ],
      }));
      return { ok: true, id: bookingId, otp: booking.otp };
    },
    [db, session],
  );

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

  const approveKyc = useCallback(
    (customerId: string, approve: boolean) => {
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === customerId
            ? { ...c, kycStatus: approve ? "Verified" : "Rejected", documents: c.documents.map((d) => ({ ...d, status: approve ? "Verified" : "Rejected" })) }
            : c,
        ),
      }));
      toast("success", approve ? "KYC approved" : "KYC rejected", `${customerId} documentation updated.`);
      void runAdminSync(async () => {
        const updated = await adminApi.decideKyc(customerId, approve);
        setDb((prev) => ({ ...prev, customers: prev.customers.map((c) => (c.id === customerId ? updated : c)) }));
      });
    },
    [runAdminSync, toast],
  );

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

  const assignMembership = useCallback(
    (customerId: string, planName: string) => {
      setDb((prev) => {
        const planData = prev.membershipPlans.find((m) => m.name === planName);
        return {
          ...prev,
          customers: prev.customers.map((c) => (c.id === customerId ? { ...c, membership: planName as Customer["membership"] } : c)),
          payments: planData
            ? [{ id: `PAY-${5060 + prev.payments.length}`, customer: prev.customers.find((c) => c.id === customerId)?.name || "Customer", bookingId: `MEM-${Date.now().toString().slice(-3)}`, amount: planData.price, method: "UPI", status: "Paid", date: new Date().toISOString().slice(0, 10), type: "Membership" }, ...prev.payments]
            : prev.payments,
        };
      });
      toast("success", "Membership assigned", `${planName} assigned to ${customerId}.`);
      void runAdminSync(async () => {
        const res = await adminApi.assignMembership(customerId, planName);
        setDb((prev) => ({
          ...prev,
          customers: prev.customers.map((c) => (c.id === customerId ? res.customer : c)),
          payments: res.payment ? [res.payment, ...prev.payments.slice(1)] : prev.payments,
        }));
      });
    },
    [runAdminSync, toast],
  );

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

  const updateTask = useCallback(
    (id: string, status: "Accepted" | "In progress" | "Completed" | "Pending") => {
      setDb((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status } : t)),
        riders: session?.role === "delivery" ? prev.riders.map((r) => (r.id === session.userId ? { ...r, status: status === "In progress" || status === "Accepted" ? "On task" : "Online" } : r)) : prev.riders,
      }));
      toast(status === "Completed" ? "success" : "info", `Task ${status.toLowerCase()}`, `${id} updated.`);
      void runAdminSync(async () => {
        const updated = await adminApi.updateTaskStatus(id, status);
        setDb((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === id ? updated : t)) }));
      });
    },
    [runAdminSync, session, toast],
  );

  const createSwapTask = useCallback(
    (bikeId: string, notes?: string) => {
      const bike = db.bikes.find((b) => b.id === bikeId) || db.bikes[0];
      if (!bike) return;
      const tempId = `TSK-${320 + db.tasks.length}`;
      setDb((prev) => ({
        ...prev,
        tasks: [{ id: tempId, type: "Swap", customer: "Fleet Dispatch", phone: "9849000000", address: `${bike.area}, Hyderabad`, bikeName: bike.name, riderId: "D-01", status: "Pending", time: "Today · ASAP", amount: 99, otp: String(Math.floor(1000 + Math.random() * 8999)), notes: notes || "Battery swap scheduled from admin console." }, ...prev.tasks],
      }));
      toast("success", "Swap task created", `Battery swap task scheduled for ${bike.name}.`);
      void runAdminSync(async () => {
        const created = await adminApi.createSwapTask({ bikeId: bike.id, notes });
        setDb((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === tempId ? created : t)) }));
      });
    },
    [db.bikes, db.tasks.length, runAdminSync, toast],
  );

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

  const addCustomer = useCallback(
    (input: { name: string; phone: string; email: string; area: string }) => {
      const tempId = `C-${String(db.customers.length + 1).padStart(3, "0")}`;
      const customer: Customer = {
        id: tempId,
        name: input.name,
        phone: input.phone.replace(/\s+/g, ""),
        email: input.email,
        area: input.area,
        joined: new Date().toISOString().slice(0, 10),
        kycStatus: "Pending",
        membership: "None",
        trips: 0,
        spend: 0,
        status: "Active",
        documents: [],
      };
      setDb((prev) => ({ ...prev, customers: [...prev.customers, customer] }));
      toast("success", "Customer added", `${customer.name} has been added.`);
      void runAdminSync(
        async () => {
          const created = await adminApi.createCustomer(input);
          setDb((prev) => ({ ...prev, customers: prev.customers.map((c) => (c.id === tempId ? created : c)) }));
        },
        () => {
          setDb((prev) => ({ ...prev, customers: prev.customers.filter((c) => c.id !== tempId) }));
        },
      );
    },
    [db.customers.length, runAdminSync, toast],
  );

  const updateCustomer = useCallback(
    (id: string, patch: Partial<Customer>) => {
      setDb((prev) => ({ ...prev, customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
      if (session?.userId === id) {
        setSession((s) => (s ? { ...s, name: patch.name || s.name, email: patch.email || s.email } : s));
      }
      toast("success", "Profile updated", "Changes saved.");
      void runAdminSync(async () => {
        const updated = await adminApi.updateCustomer(id, patch);
        setDb((prev) => ({ ...prev, customers: prev.customers.map((c) => (c.id === id ? updated : c)) }));
      });
    },
    [runAdminSync, session, toast],
  );

  const inviteRider = useCallback(
    (input: { name: string; phone: string; zone: string; vehicle?: string }) => {
      const tempId = `D-${String(db.riders.length + 1).padStart(2, "0")}`;
      setDb((prev) => ({
        ...prev,
        riders: [...prev.riders, { id: tempId, name: input.name, phone: input.phone, zone: input.zone, rating: 4.8, status: "Online", tasksDone: 0, earningsToday: 0, deliveriesToday: 0, vehicle: input.vehicle || "EV Lite · Assigned", joined: new Date().toISOString().slice(0, 10) }],
      }));
      toast("success", "Rider added", `${input.name} added to delivery team.`);
      void runAdminSync(
        async () => {
          const created = await adminApi.createRider(input);
          setDb((prev) => ({ ...prev, riders: prev.riders.map((r) => (r.id === tempId ? created : r)) }));
        },
        () => {
          setDb((prev) => ({ ...prev, riders: prev.riders.filter((r) => r.id !== tempId) }));
        },
      );
    },
    [db.riders.length, runAdminSync, toast],
  );

  const toggleRiderStatus = useCallback(
    (id: string) => {
      const rider = db.riders.find((r) => r.id === id);
      if (!rider) return;
      const nextStatus: "Online" | "Offline" = rider.status === "Offline" ? "Online" : "Offline";
      setDb((prev) => ({ ...prev, riders: prev.riders.map((x) => (x.id === id ? { ...x, status: nextStatus } : x)) }));
      toast("success", "Rider status updated", `${rider.name} is now ${nextStatus}.`);
      void runAdminSync(async () => {
        const updated = await adminApi.updateRiderStatus(id, nextStatus);
        setDb((prev) => ({ ...prev, riders: prev.riders.map((x) => (x.id === id ? updated : x)) }));
      });
    },
    [db.riders, runAdminSync, toast],
  );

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
        return await adminApi.exportAll();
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
    setDb(seedData());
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
      login, loginWithBackend, register, logout, refreshAdminData, createBooking, cancelBooking, completeReturn, payBooking,
      markPaymentPaid, refundPayment, extendBooking,
      addComplaint, addRequest, updateRequest, reviewComplaint, resolveComplaint, submitKyc, approveKyc,
      setMembership, assignMembership, createOffer, toggleOffer,
      addInspection, addRepair, updateRepair, updateTask, createSwapTask,
      updatePartStock, restockPart, addPart, saveBike, updateBikeStatus, chargeBike, deleteBike,
      updateHub, rebalanceHub, addCustomer, updateCustomer, inviteRider, toggleRiderStatus,
      markNotification, markAllRead, sendNotice, updateSettings, exportAdminData, resetDemo, online, installApp,
      canInstall: Boolean(installPrompt), routeUser,
    }),
    [db, deliverySession, loadDeliveryTasks, session, theme, toasts, toggleTheme, toast, dismissToast, login, loginWithBackend, register, logout, refreshAdminData, createBooking, cancelBooking, completeReturn, payBooking, markPaymentPaid, refundPayment, extendBooking, addComplaint, addRequest, updateRequest, reviewComplaint, resolveComplaint, submitKyc, approveKyc, setMembership, assignMembership, createOffer, toggleOffer, addInspection, addRepair, updateRepair, updateTask, createSwapTask, updatePartStock, restockPart, addPart, saveBike, updateBikeStatus, chargeBike, deleteBike, updateHub, rebalanceHub, addCustomer, updateCustomer, inviteRider, toggleRiderStatus, markNotification, markAllRead, sendNotice, updateSettings, exportAdminData, resetDemo, online, installApp, installPrompt, routeUser],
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
