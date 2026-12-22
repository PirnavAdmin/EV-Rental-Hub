import { BookingCancellationProvider } from "../components/BookingCancellation";
import { useMatch, useLocation } from "react-router-dom";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiError, getAuthToken, TOKEN_KEY } from "../services/adminApi";
import { verifiedCustomerProfile, type CustomerProfile, loadCustomerBilling, type BillingBooking, type CustomerPayment } from "../services/customerApi";
import { useApp } from "./AppContext";

type Ledger = Awaited<ReturnType<typeof loadCustomerBilling>>;
type State = {
  ledger?: Ledger;
  profile?: CustomerProfile;
  bookings?: BillingBooking[];
  loading: boolean;
  error?: string;
  updated?: Date;
};
const Billing = createContext<(State & { syncPayment: (payment: CustomerPayment) => void; refresh: () => void; checkout: string | null; setCheckout: (id: string | null) => void }) | null>(null);
const formatter = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
export const money = (amount?: number | null) => amount == null ? "—" : formatter.format(amount);
export const isPaid = (row: CustomerPayment) => row.status === "Paid" || row.status === "Successful";

export function total(rows: ReadonlyArray<{ amount: number | null }>) {
  if (!rows.length || rows.some(row => row.amount == null)) return null;
  const paise = rows.reduce((sum, row) => sum + Math.round(row.amount! * 100), 0);
  return Number.isSafeInteger(paise) ? paise / 100 : null;
}

export function CustomerBillingProvider({ children }: { children: ReactNode }) {
  const { session } = useApp();
  if (session?.role !== "customer") return null;
  return <AccountBilling key={session.userId + (getAuthToken() ? "-online" : "-offline")} id={session.userId}>{children}</AccountBilling>;
}

function AccountBilling({ id, children }: { id: string; children: ReactNode }) {
  const { logout, toast, takeLoginProfile } = useApp();
  const history = !!useMatch("/customer/history");
  // Never render the all-bookings snapshot while the history request is in flight, or vice versa.
  const [state, setState] = useState<State & { history: boolean }>({ loading: true, history });
  const [checkout, setCheckout] = useState<string | null>(null);
  const { pathname } = useLocation();
  const needsBilling = !!checkout || /^\/customer\/(bookings|active|history|tracking|payments|membership|notifications|profile)\/?$/.test(pathname);
  const [revision, setRevision] = useState(0);
  const [profile, setProfile] = useState<CustomerProfile>();
  const [requested, setRequested] = useState("");
  const refresh = useCallback(() => { setRequested(pathname); setRevision(n => n + 1); }, [pathname]);
  const includeLedger = needsBilling || requested === pathname;
  useEffect(() => {
    if (!includeLedger || checkout) return;
    const visible = () => { if (!document.hidden) refresh(); };
    window.addEventListener("customer-billing-updated", refresh);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("customer-billing-updated", refresh);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [includeLedger, checkout, refresh]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setState({ history, loading: false, error: "Sign in with a backend customer account to see bookings and payments." });
      return;
    }
    const controller = new AbortController();
    let active = true;
    let timeout: number | undefined;
    let expiry: number | undefined;
    function expire() {
      if (!active) return;
      active = false;
      controller.abort();
      logout();
      toast("warning", "Session expired", "Sign in again to view bookings and payments.");
    }
    // Expiry is only a UI timeout. The API validates the signed token and role.
    try {
      const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const { exp } = JSON.parse(atob(part));
      const delay = exp * 1000 - Date.now();
      if (Number.isFinite(delay) && delay < 2147483647) expiry = window.setTimeout(expire, Math.max(0, delay));
    } catch { /* leave authentication decisions to the backend */ }

    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY || e.key === null) {
        active = false;
        controller.abort();
        window.location.reload();
      }
    };
    window.addEventListener("storage", onStorage);
    setState(previous => ({ history, loading: true, updated: previous.updated }));
    // StrictMode cleans up the first effect before any network request starts.
    const start = window.setTimeout(async () => {
      if (!active) return;
      timeout = window.setTimeout(() => controller.abort(), 20000);
      try {
        if (!includeLedger) {
          const profile = takeLoginProfile(id) ?? await verifiedCustomerProfile(id, controller.signal);
          if (active) { setProfile(profile); setState({ history, loading: false }); }
          return;
        }
        const ledger = await loadCustomerBilling(id, controller.signal, bookings => {
          if (active) setState({ history, loading: true, bookings });
        }, history, profile => { if (active) setProfile(profile); });
        if (active) setState({ history, loading: false, ledger, bookings: [...ledger.bookings.values()], updated: new Date() });
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) return expire();
        const error = controller.signal.aborted ? "Customer data request timed out."
          : err instanceof ApiError && err.status === 403 ? "Access denied for this account."
          : err instanceof TypeError ? "Could not connect to the API. Check the network, CORS or API tunnel."
          : err instanceof Error ? err.message : "Could not retrieve payments.";
        if (!includeLedger) toast("warning", "Profile unavailable", error);
        setState(previous => ({ history, loading: false, bookings: previous.bookings, updated: previous.updated, error }));
      } finally {
        window.clearTimeout(timeout);
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(start);
      window.clearTimeout(timeout);
      window.clearTimeout(expiry);
      controller.abort();
      window.removeEventListener("storage", onStorage);
    };
  }, [id, revision, logout, toast, history, includeLedger, takeLoginProfile]);

  const syncPayment = useCallback((payment: CustomerPayment) => {
    setState(previous => {
      const ledger = previous.ledger;
      if (!ledger || ledger.customerName !== payment.customer ||
          !ledger.payments.some(p => p.id === payment.id && p.bookingId === payment.bookingId)) return previous;
      const payments = ledger.payments.map(p => p.id === payment.id ? payment : p)
        .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || b.id.localeCompare(a.id));
      const blocked = new Set(ledger.blocked);
      if (payment.status !== "Failed") blocked.add(payment.bookingId);
      else if (ledger.complete && !payments.some(p => p.bookingId === payment.bookingId && p.status !== "Failed")) {
        blocked.delete(payment.bookingId);
      }
      return { ...previous, ledger: { ...ledger, payments, blocked } };
    });
  }, []);

  const current = state.history === history ? state : { loading: true };
  return <Billing.Provider value={{ ...current, profile, syncPayment, refresh, checkout, setCheckout }}><BookingCancellationProvider>{children}</BookingCancellationProvider></Billing.Provider>;
}

export const useBookingBilling = () => useContext(Billing);

export function useCustomerPayments() {
  const state = useContext(Billing);
  if (!state) throw new Error("Customer billing provider missing.");
  return useMemo(() => {
    const { ledger } = state;
    const rows = ledger?.payments ?? [];
    const complete = Boolean(ledger?.complete);
    const classified = complete && rows.every(p => p.status);
    const paid = rows.filter(isPaid);
    const pending = rows.filter(p => p.status === "Pending" &&
      !(p.type === "Rental" && ledger?.bookings.get(p.bookingId)?.status === "Cancelled"));
    const sum = (subset: CustomerPayment[]) => classified ? total(subset) : null;
    const bookingPayments = (id: string) => rows.filter(p => p.bookingId === id);
    return {
      ...state, rows, complete, classified, paid, pending, sum, bookingPayments,
      paidAmount: sum(paid), pendingAmount: sum(pending),
      bookingPaid: (id: string) => sum(bookingPayments(id).filter(isPaid)),
    };
  }, [state]);
}
