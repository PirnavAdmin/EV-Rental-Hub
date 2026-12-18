import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { adminApi, ApiError, getAuthToken } from "../services/adminApi";
import type { Bike } from "../data/seed";

interface Fleet {
  owner?: string;
  rows: Bike[];
  loading: boolean;
  error?: string;
  expired?: boolean;
}
const empty: Fleet = { rows: [], loading: true };

export function useAdminFleet(owner?: string) {
  const [state, setState] = useState(empty);
  const request = useRef<AbortController | null>(null);
  // Share only a refresh signal. Each tab loads records with its own credentials.
  const changes = useRef<BroadcastChannel | null>(null);
  const notifyChange = useCallback(() => changes.current?.postMessage("refresh"), []);
  const refreshRelated = useCallback(async () => {
    window.dispatchEvent(new Event("customer-fleet-changed"));
    notifyChange();
    const results = await Promise.allSettled([
      adminApi.getOverview(), adminApi.getAdminReports(), adminApi.getAdminHubs(),
    ]);
    return results.every(result => result.status === "fulfilled");
  }, [notifyChange]);

  // Detail merges must not trigger another detail read. Only fleet reloads advance this counter.
  const [revision, setRevision] = useState(0);
  const mergeBike = useCallback((bike: Bike) => {
    setState(prev => prev.owner !== owner || prev.loading || prev.error ? prev : {
      ...prev, rows: prev.rows.map(row => row.id === bike.id ? bike : row),
    });
  }, [owner]);
  const load = useCallback(async (verify: boolean, initial?: Bike[]) => {
    if (!owner) return;
    const token = getAuthToken();
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (!initial) setRevision(n => n + 1);
    const current = () => !controller.signal.aborted && token === getAuthToken();
    setState(previous => ({ owner, rows: previous.owner === owner ? previous.rows : [], loading: true }));
    try {
      const rows = initial ?? await adminApi.getAdminBikes(controller.signal,verify);
      if (current()) {
        setState({ owner, rows, loading: false });
        return rows;
      }
    } catch (err) {
      if (!current()) return;
      const error = err instanceof TypeError ? "Cannot reach bikes. Check your network, CORS and API tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "The fleet request timed out."
        : err instanceof Error ? err.message : "Fleet unavailable.";
      const denied = err instanceof ApiError && (err.status === 401 || err.status === 403);
      setState(previous => ({
        owner, rows: !denied && previous.owner === owner ? previous.rows : [],
        loading: false, error, expired: err instanceof ApiError && err.status === 401,
      }));
    }
  }, [owner]);
  const refresh = useCallback(() => load(false), [load]);
  const initialize = useCallback((rows: Bike[]) => load(false, rows), [load]);
  const verifyFleet = useCallback(() => load(true), [load]);
  useEffect(() => {
    if (!owner) setState(empty);
    const channel = owner && typeof BroadcastChannel === "function" ? new BroadcastChannel("evhub-bookings") : null;
    const fleetChannel = owner && typeof BroadcastChannel === "function" ? new BroadcastChannel("evhub-fleet") : null;
    changes.current = fleetChannel;
    if (fleetChannel) fleetChannel.onmessage = ({data}) => {
      if (data === "refresh") void refresh();
    };
    if (channel) channel.onmessage = ({data}) => {
      if (data === "cancelled" || data === "returned") void refresh();
    };
    return () => {
      channel?.close();
      fleetChannel?.close();
      changes.current = null;
      request.current?.abort();
    };
  }, [owner, refresh]);
  return useMemo(() => ({ ...(owner && state.owner === owner ? state : empty), refresh, initialize, verifyFleet, mergeBike, revision, notifyChange, refreshRelated }),
    [owner, state, refresh, initialize, verifyFleet, mergeBike, revision, notifyChange, refreshRelated]);
}
