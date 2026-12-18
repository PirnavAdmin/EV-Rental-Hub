import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, getAdminComplaints, getAdminRequests, getAuthToken } from "../services/adminApi";

interface AdminSupportList<T> {
  owner?: string;
  rows: T[];
  loading: boolean;
  error?: string;
  expired?: boolean;
}

function useAdminList<T>(owner: string | undefined, load: (signal: AbortSignal) => Promise<T[]>) {
  const [state, setState] = useState<AdminSupportList<T>>({rows: [], loading: false});
  const request = useRef<AbortController | null>(null);
  const loadRows = useCallback(async (initial?: T[]) => {
    request.current?.abort();
    setState(prev => ({owner, rows: owner && prev.owner === owner ? prev.rows : [], loading: !!owner}));
    if (!owner) return;
    const token = getAuthToken();
    const controller = new AbortController();
    request.current = controller;
    const current = () => !controller.signal.aborted && token === getAuthToken();
    try {
      const rows = initial ?? await load(controller.signal);
      if (!current()) return;
      setState({owner, rows, loading: false});
      return rows;
    } catch (err) {
      if (!current()) return;
      const error = err instanceof TypeError ? "Check your network, CORS settings and API tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "The request timed out."
        : err instanceof Error ? err.message : "Records unavailable.";
      const denied = err instanceof ApiError && (err.status === 401 || err.status === 403);
      setState(prev => ({owner, rows: denied ? [] : prev.rows, loading: false, error, expired: err instanceof ApiError && err.status === 401}));
    }
  }, [owner, load]);
  const refresh = useCallback(() => loadRows(), [loadRows]);
  useEffect(() => {
    if (!owner) setState({ rows: [], loading: false });
    return () => request.current?.abort();
  }, [owner]);
  return useMemo(() => ({
    ...(owner === state.owner ? state : { owner, rows: [], loading: !!owner, error: undefined, expired: false }),
    refresh, loadRows, request,
  }), [owner, state, refresh, loadRows]);
}

export function useAdminComplaints(owner?: string) {
  return useAdminList(owner, getAdminComplaints);
}

export function useAdminRequests(owner?: string) {
  return useAdminList(owner, getAdminRequests);
}
