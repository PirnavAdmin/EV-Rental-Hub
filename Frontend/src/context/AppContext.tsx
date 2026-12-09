import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { seedData, planRate, type Bike, type Booking, type DB, type Role, type Session, type Settings, type Customer } from "../data/seed";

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

interface AppContextValue {
  db: DB;
  setDb: React.Dispatch<React.SetStateAction<DB>>;
  session: Session | null;
  theme: "light" | "dark";
  toggleTheme: () => void;
  toasts: Toast[];
  toast: (kind: ToastKind, title: string, message?: string) => void;
  dismissToast: (id: number) => void;
  login: (role: Role, phone: string, password?: string, name?: string) => { ok: boolean; error?: string; role?: Role };
  register: (input: { name: string; phone: string; email: string; area: string }) => { ok: boolean; error?: string };
  logout: () => void;
  createBooking: (input: BookingInput) => { ok: boolean; error?: string; id?: string; otp?: string };
  cancelBooking: (id: string) => void;
  completeReturn: (id: string) => void;
  payBooking: (bookingId: string) => void;
  extendBooking: (id: string, days: number) => void;
  addComplaint: (input: { subject: string; category: string; priority: string; description: string; customer?: string; bikeName?: string }) => void;
  addRequest: (input: { type: string; detail: string }) => void;
  updateRequest: (id: string, status: "Approved" | "Declined") => void;
  resolveComplaint: (id: string) => void;
  submitKyc: (docType: string, fileName: string) => void;
  approveKyc: (customerId: string, approve: boolean) => void;
  setMembership: (plan: string) => void;
  addInspection: (input: { bikeId: string; score: number; notes: string; status: "Passed" | "Needs attention" | "Failed" }) => void;
  addRepair: (input: { bikeId: string; issue: string; severity: string; cost: number }) => void;
  updateRepair: (id: string, status: "Reported" | "In repair" | "Quality check" | "Resolved") => void;
  updateTask: (id: string, status: "Accepted" | "In progress" | "Completed" | "Pending") => void;
  requestSwap: (bikeId: string, customer: string) => void;
  updatePartStock: (id: string, delta: number) => void;
  saveBike: (bike: Bike) => void;
  deleteBike: (id: string) => { ok: boolean; error?: string };
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  markNotification: (id: string) => void;
  markAllRead: () => void;
  sendNotice: (input: { title: string; body: string; audience: NoticeAudience }) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetDemo: () => void;
  online: boolean;
  installApp: () => Promise<void>;
  canInstall: boolean;
  routeUser: string;
}

type NoticeAudience = "all" | "customer" | "delivery" | "admin";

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
  const [session, setSession] = useState<Session | null>(readSession);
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
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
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
      if (role === "delivery") {
        const rider = db.riders.find((r) => r.phone === phone);
        if (!rider) return { ok: false, error: "No delivery account found for this number. Use the demo account." };
        setSession({ role, userId: rider.id, name: rider.name, phone: rider.phone });
        return { ok: true, role };
      }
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
      setSession({ role: "customer", userId: customer.id, name: customer.name, phone: customer.phone, email: customer.email });
      notify("Welcome to EV Rental Hub", `${customer.name}, your rider account is ready. Complete KYC to unlock bookings.`, "customer");
      return { ok: true };
    },
    [db, notify],
  );

  const logout = useCallback(() => setSession(null), []);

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
        paymentStatus: "Paid",
        fulfilment: input.fulfilment,
        address: input.address || `${db.hubs.find((h) => h.id === input.hubId)?.name || "Hub"}, Hyderabad`,
        hubId: input.hubId,
        otp: String(Math.floor(1000 + Math.random() * 8999)),
        createdAt: new Date().toISOString().slice(0, 10),
      };
      const rider = db.riders.find((r) => r.status !== "Offline") || db.riders[0];
      setDb((prev) => ({
        ...prev,
        bookings: [booking, ...prev.bookings],
        payments: [
          { id: `PAY-${5020 + prev.payments.length}`, customer: session.name, bookingId, amount: amount + bike.deposit, method: "UPI", status: "Paid", date: new Date().toISOString().slice(0, 10), type: "Rental" },
          ...prev.payments,
        ],
        bikes: prev.bikes.map((b) => (b.id === bike.id ? { ...b, status: booking.status === "Active" ? "Rented" : "Reserved" } : b)),
        tasks: [
          {
            id: `TSK-${310 + prev.tasks.length}`,
            type: input.fulfilment === "Doorstep delivery" ? "Delivery" : "Pickup",
            customer: session.name,
            phone: session.phone,
            address: booking.address,
            bikeName: bike.name,
            riderId: rider.id,
            status: "Pending",
            time: `${input.startDate} · 09:00 AM`,
            amount: input.deliveryFee,
            otp: booking.otp,
            notes: "Simulated assignment. Handover requires OTP.",
          },
          ...prev.tasks,
        ],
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
        bookings: prev.bookings.map((b) => (b.id === id ? { ...b, status: "Cancelled", paymentStatus: b.paymentStatus === "Paid" ? "Refunded" : b.paymentStatus } : b)),
        bikes: prev.bikes.map((b) => (b.id === booking?.bikeId ? { ...b, status: "Available" } : b)),
        payments: prev.payments.map((p) => (p.bookingId === id ? { ...p, status: "Refunded" } : p)),
        notifications: [{ id: `NT-${Date.now()}`, title: "Booking cancelled", body: `${booking?.bikeName || "Rental"} ${id} cancelled. Refund is simulated.`, type: "Rental", time: "Just now", read: false, audience: "customer" } as any, ...prev.notifications],
      }));
      toast("success", "Booking cancelled", `Refund simulation initiated for ${id}.`);
    },
    [db.bookings, toast],
  );

  const completeReturn = useCallback(
    (id: string) => {
      const booking = db.bookings.find((b) => b.id === id);
      setDb((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => (b.id === id ? { ...b, status: "Completed", paymentStatus: "Paid" } : b)),
        bikes: prev.bikes.map((bike) => (bike.id === booking?.bikeId ? { ...bike, status: "Available" } : bike)),
        notifications: [{ id: `NT-${Date.now()}`, title: "Return completed", body: `${booking?.bikeName || "Vehicle"} returned successfully. Final bill settled.`, type: "Rental", time: "Just now", read: false, audience: "customer" } as any, ...prev.notifications],
      }));
      toast("success", "Return completed", "Final billing simulation completed. Thank you for riding.");
    },
    [db.bookings, toast],
  );

  const payBooking = useCallback(
    (bookingId: string) => {
      setDb((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => (b.id === bookingId ? { ...b, paymentStatus: "Paid" } : b)),
        payments: prev.payments.map((p) => (p.bookingId === bookingId ? { ...p, status: "Paid", date: new Date().toISOString().slice(0, 10) } : p)),
      }));
      toast("success", "Payment simulated", "Payment recorded in demo mode. No money was collected.");
    },
    [toast],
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
        payments: [{ id: `PAY-${5030 + prev.payments.length}`, customer: booking.customerName, bookingId: id, amount: extra, method: "UPI", status: "Paid", date: new Date().toISOString().slice(0, 10), type: "Rental" }, ...prev.payments],
      }));
      toast("success", "Rental extended", `${days} day(s) added. Simulated payment of ₹${extra.toLocaleString("en-IN")} recorded.`);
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
    },
    [toast],
  );

  const resolveComplaint = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, complaints: prev.complaints.map((c) => (c.id === id ? { ...c, status: "Resolved" } : c)) }));
      toast("success", "Complaint resolved", `${id} marked as resolved.`);
    },
    [toast],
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
    },
    [toast],
  );

  const setMembership = useCallback(
    (planName: string) => {
      if (!session) return;
      const plan = db.membershipPlans.find((p) => p.name === planName);
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === session.userId ? { ...c, membership: planName as Customer["membership"] } : c)),
        payments: [{ id: `PAY-${5040 + prev.payments.length}`, customer: session.name, bookingId: `MEM-${Date.now().toString().slice(-3)}`, amount: plan?.price || 0, method: "UPI", status: "Paid", date: new Date().toISOString().slice(0, 10), type: "Membership" }, ...prev.payments],
      }));
      toast("success", "Membership activated", `${planName} is active in demo mode.`);
    },
    [db.membershipPlans, session, toast],
  );

  const addInspection = useCallback(
    (input: { bikeId: string; score: number; notes: string; status: "Passed" | "Needs attention" | "Failed" }) => {
      const bike = db.bikes.find((b) => b.id === input.bikeId);
      setDb((prev) => ({
        ...prev,
        inspections: [{ id: `INS-${906 + prev.inspections.length}`, bikeId: input.bikeId, bikeName: bike?.name || "Vehicle", inspector: session?.name || "Inspector", date: new Date().toISOString().slice(0, 10), score: input.score, notes: input.notes, status: input.status }, ...prev.inspections],
      }));
      toast("success", "Inspection submitted", `${bike?.name || "Vehicle"} received a score of ${input.score}/100.`);
    },
    [db.bikes, session, toast],
  );

  const addRepair = useCallback(
    (input: { bikeId: string; issue: string; severity: string; cost: number }) => {
      const bike = db.bikes.find((b) => b.id === input.bikeId);
      setDb((prev) => ({
        ...prev,
        repairs: [{ id: `REP-${209 + prev.repairs.length}`, bikeId: input.bikeId, bikeName: bike?.name || "Vehicle", issue: input.issue, severity: input.severity as "Low" | "Medium" | "High", assigned: "Hub workshop Madhapur", status: "Reported", cost: Math.max(0, input.cost), date: new Date().toISOString().slice(0, 10) }, ...prev.repairs],
      }));
      toast("success", "Repair logged", "Maintenance team has been notified in the demo workflow.");
    },
    [db.bikes, toast],
  );

  const updateRepair = useCallback(
    (id: string, status: "Reported" | "In repair" | "Quality check" | "Resolved") => {
      setDb((prev) => ({ ...prev, repairs: prev.repairs.map((r) => (r.id === id ? { ...r, status } : r)) }));
      toast("success", "Repair updated", `${id} moved to ${status}.`);
    },
    [toast],
  );

  const updateTask = useCallback(
    (id: string, status: "Accepted" | "In progress" | "Completed" | "Pending") => {
      setDb((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, status } : t)),
        riders: session?.role === "delivery" ? prev.riders.map((r) => (r.id === session.userId ? { ...r, status: status === "In progress" || status === "Accepted" ? "On task" : "Online" } : r)) : prev.riders,
      }));
      toast(status === "Completed" ? "success" : "info", `Task ${status.toLowerCase()}`, `${id} updated. OTP handover is simulated.`);
    },
    [session, toast],
  );

  const requestSwap = useCallback(
    (bikeId: string, customer: string) => {
      const bike = db.bikes.find((b) => b.id === bikeId);
      setDb((prev) => ({
        ...prev,
        tasks: [{ id: `TSK-${320 + prev.tasks.length}`, type: "Swap", customer, phone: "9849000000", address: "Customer location, Hyderabad", bikeName: bike?.name || "EV", riderId: "D-01", status: "Pending", time: "Today · ASAP", amount: 99, otp: String(Math.floor(1000 + Math.random() * 8999)), notes: "Battery swap requested from dashboard." }, ...prev.tasks],
      }));
      toast("success", "Swap requested", "A rider will be assigned in the demo workflow.");
    },
    [db.bikes, toast],
  );

  const updatePartStock = useCallback(
    (id: string, delta: number) => {
      setDb((prev) => ({ ...prev, parts: prev.parts.map((p) => (p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p)) }));
    },
    [],
  );

  const saveBike = useCallback(
    (bike: Bike) => {
      setDb((prev) => {
        const exists = prev.bikes.some((b) => b.id === bike.id);
        return { ...prev, bikes: exists ? prev.bikes.map((b) => (b.id === bike.id ? bike : b)) : [bike, ...prev.bikes] };
      });
      toast("success", "Fleet saved", `${bike.name} (${bike.id}) has been saved.`);
    },
    [toast],
  );

  const deleteBike = useCallback(
    (id: string) => {
      const bike = db.bikes.find((b) => b.id === id);
      if (!bike) return { ok: false, error: "Vehicle not found." };
      if (bike.status === "Rented") return { ok: false, error: "An actively rented bike cannot be deleted." };
      setDb((prev) => ({ ...prev, bikes: prev.bikes.filter((b) => b.id !== id) }));
      toast("success", "Vehicle removed", `${bike.name} removed from the demo fleet.`);
      return { ok: true };
    },
    [db.bikes, toast],
  );

  const updateCustomer = useCallback(
    (id: string, patch: Partial<Customer>) => {
      setDb((prev) => ({ ...prev, customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
      if (session?.userId === id) {
        setSession((s) => (s ? { ...s, name: patch.name || s.name, email: patch.email || s.email } : s));
      }
      toast("success", "Profile updated", "Your changes have been saved locally.");
    },
    [session, toast],
  );

  const markNotification = useCallback((id: string) => {
    setDb((prev) => ({ ...prev, notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
  }, []);

  const markAllRead = useCallback(() => {
    setDb((prev) => ({ ...prev, notifications: prev.notifications.map((n) => ({ ...n, read: true })) }));
    toast("success", "All caught up", "All notifications marked as read.");
  }, [toast]);

  const sendNotice = useCallback(
    (input: { title: string; body: string; audience: NoticeAudience }) => {
      notify(input.title, input.body, input.audience, "System");
      toast("success", "Notification sent", `Delivered to ${input.audience} audience in demo mode.`);
    },
    [notify, toast],
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      setDb((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
      toast("success", "Settings saved", "Platform settings are stored locally.");
    },
    [toast],
  );

  const resetDemo = useCallback(() => {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(THEME_KEY);
    setDb(seedData());
    setSession(null);
    setTheme("light");
    toast("success", "Demo reset", "Sample data has been restored to its original state.");
  }, [toast]);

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
      db, setDb, session, theme, toggleTheme, toasts, toast, dismissToast,
      login, register, logout, createBooking, cancelBooking, completeReturn, payBooking, extendBooking,
      addComplaint, addRequest, updateRequest, resolveComplaint, submitKyc, approveKyc, setMembership,
      addInspection, addRepair, updateRepair, updateTask, requestSwap, updatePartStock, saveBike, deleteBike,
      updateCustomer, markNotification, markAllRead, sendNotice, updateSettings, resetDemo, online, installApp,
      canInstall: Boolean(installPrompt), routeUser,
    }),
    [db, session, theme, toasts, toggleTheme, toast, dismissToast, login, register, logout, createBooking, cancelBooking, completeReturn, payBooking, extendBooking, addComplaint, addRequest, updateRequest, resolveComplaint, submitKyc, approveKyc, setMembership, addInspection, addRepair, updateRepair, updateTask, requestSwap, updatePartStock, saveBike, deleteBike, updateCustomer, markNotification, markAllRead, sendNotice, updateSettings, resetDemo, online, installApp, installPrompt, routeUser],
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
