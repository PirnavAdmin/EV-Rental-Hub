import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, getAdminNotifications, markAdminNotificationAsRead, getAuthToken, type AdminNotification } from "../services/adminApi";
import { useApp } from "./AppContext";
import { adminBulkReadIsScoped, markAllAdminNotificationsAsRead } from "../services/adminApi";
import { ConfirmModal } from "../components/ui";

interface Feed {
  rows?: AdminNotification[];
  loading: boolean;
  error?: string;
  now: number;
}

const empty: Feed = { loading: true, now: 0 };
const Notifications = createContext<Feed & {
  inbox: AdminNotification[];
  unread: number;
  bulkBusy: boolean;
  canMarkAll: boolean;
  askMarkAll: () => void;
  soleAdmin: boolean;
  pending: ReadonlySet<string>;
  markRead: (id: string) => void;
  refresh: () => void;
}>({ ...empty, bulkBusy:false, canMarkAll:false, askMarkAll:()=>{}, soleAdmin:false, pending:new Set(), markRead: () => {}, inbox: [], unread: 0, refresh: () => {} });

export const useAdminNotifications = () => useContext(Notifications);

export function AdminNotificationsProvider({children}: {children: ReactNode}) {
  const {session} = useApp();
  if (session?.role !== "admin") return null;
  return <AdminFeed key={session.userId}>{children}</AdminFeed>;
}

function AdminFeed({children}: {children: ReactNode}) {
  const { logout, toast, session, db, adminBootstrap } = useApp();
  // Notice.Read is shared by the whole audience. Only a single-recipient admin notice is safe.
  const soleAdmin = session?.role === "admin" && adminBootstrap.initialized && !adminBootstrap.error &&
    !adminBootstrap.missing.includes("admins") &&
    db.admins.length === 1 && db.admins[0].id === session.userId;
  const locks = useRef(new Set<string>());
  const verification = useRef(new Map<string, string>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [state, setState] = useState<Feed>(empty);
  const [revision, reload] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const bulk = useRef<"idle" | "posting" | "checking">("idle");
  const generation = useRef(0);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const inbox = useMemo(() => (state.rows ?? []).filter(n => n.audience === "admin" || n.audience === "all"), [state.rows]);
  const unread = inbox.filter(n => n.read === false).length;
  const canMarkAll = adminBulkReadIsScoped && session?.role === "admin" && !!getAuthToken() &&
    unread > 0 && !state.error && !bulkBusy && !pending.size;

  async function markAll() {
    const token = getAuthToken();
    if (!token || !canMarkAll || bulk.current !== "idle" || locks.current.size) return;
    bulk.current = "posting";
    generation.current++;
    setBulkBusy(true);
    const current = () => alive.current && token === getAuthToken();
    try {
      const result = await markAllAdminNotificationsAsRead();
      if (current() && result.message) toast("success", "Notification update", result.message);
    } catch (err) {
      if (!current()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", err.message);
        return;
      }
      const reason = err instanceof TypeError ? "Network or CORS error. Check the API tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "Request timed out. Refreshing without retrying."
        : err instanceof Error ? err.message : "Update could not be confirmed.";
      toast("warning", "Checking notification status", reason);
    }
    if (!current()) return;
    bulk.current = "checking";
    reload(n => n + 1);
  }
  useEffect(() => {
    if (!adminBootstrap.initialized) return;
    const token = getAuthToken();
    const started = generation.current;
    let active = true;
    let timer: number | undefined;
    let request: AbortController | undefined;
    const current = () => active && started === generation.current && token === getAuthToken();
    async function load() {
      if (!current() || document.hidden || request || bulk.current === "posting") return;
      // Only verify writes completed before this GET began.
      const checking = new Map(verification.current);
      request = new AbortController();
      setState(prev => ({...prev, loading:true}));
      let poll = true;
      try {
        const rows = await getAdminNotifications(request.signal);
        if (!current()) return;
        setState({rows, loading:false, now:Date.now()});
        if (bulk.current === "checking") {
          bulk.current = "idle";
          setBulkBusy(false);
          const applicable = rows.filter(n => n.audience === "admin" || n.audience === "all");
          if (applicable.every(n => n.read === true)) toast("success", "Inbox refreshed", "No unread notifications.");
          else toast("warning", "Inbox refreshed", "Some notifications are unread or have unknown status.");
        }
        for (const [id, message] of checking) {
          const row = rows.find(item => item.id === id);
          if (row?.read === true) toast("success", "Marked as read", message || row.title);
          else toast("warning", "Read status unconfirmed", "The latest feed did not confirm the update.");
          verification.current.delete(id);
          locks.current.delete(id);
        }
        if (checking.size) setPending(new Set(locks.current));
      } catch (err) {
        if (!current()) return;
        if (err instanceof ApiError && err.status === 401) {
          poll = false;
          logout();
          toast("warning", "Session expired", err.message);
          return;
        }
        const forbidden = err instanceof ApiError && err.status === 403;
        if (forbidden) poll = false;
        const error = err instanceof TypeError ? "Check your connection, CORS settings and API tunnel."
          : err instanceof Error && err.name === "TimeoutError" ? "Notifications timed out."
          : err instanceof Error ? err.message : "Notifications unavailable.";
        setState(prev => ({rows:forbidden ? undefined : prev.rows, error, loading:false, now:Date.now()}));
      } finally {
        request = undefined;
        if (poll && current() && !document.hidden) timer = window.setTimeout(load, 30_000);
      }
    }
    function visibility() {
      window.clearTimeout(timer);
      if (!document.hidden) void load();
    }
    const initial = revision === 0 ? adminBootstrap.notifications : undefined;
    if (initial) setState({ rows: initial, loading: false, now: Date.now() });
    timer = window.setTimeout(load, initial ? 30_000 : 0);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active = false;
      window.clearTimeout(timer);
      request?.abort();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [logout, toast, revision, adminBootstrap.initialized, adminBootstrap.notifications]);

  const value = useMemo(() => {
    async function markRead(id: string) {
      const token = getAuthToken();
      const row = inbox.find(item => item.id === id);
      if (!token || bulk.current !== "idle" || !soleAdmin || state.error || row?.audience !== "admin" || row.read !== false || locks.current.has(id)) return;
      locks.current.add(id);
      setPending(new Set(locks.current));
      let message = "";
      try {
        const result = await markAdminNotificationAsRead(id);
        message = result.message || "";
      } catch (err) {
        if (token !== getAuthToken()) return;
        if (err instanceof ApiError && err.status === 401) {
          logout();
          toast("warning", "Session expired", err.message);
          return;
        }
        const reason = err instanceof TypeError ? "Network or CORS error. Check the connection and API tunnel."
          : err instanceof Error && err.name === "TimeoutError" ? "The notification update timed out."
          : err instanceof Error ? err.message : "Cannot verify read status.";
        toast("warning", "Checking read status", reason);
      }
      if (token !== getAuthToken()) return;
      verification.current.set(id, message);
      reload(n => n + 1);
    }
    return {...state, inbox, soleAdmin, pending, markRead, unread, bulkBusy, canMarkAll, askMarkAll: () => setConfirm(true),
      refresh: () => reload(n => n + 1)};
  }, [state, inbox, unread, bulkBusy, canMarkAll, soleAdmin, pending, logout, toast]);
  return <Notifications.Provider value={value}>{children}
    <ConfirmModal open={confirm && canMarkAll} onClose={() => setConfirm(false)} onConfirm={markAll}
      title="Mark All Notifications as Read" tone="primary" confirmLabel="Mark All as Read"
      message="Are you sure you want to mark all your applicable notifications as read?" />
  </Notifications.Provider>;
}
