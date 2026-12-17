import { useEffect, useRef, useState } from "react";
import { BatteryCharging, Loader2 } from "lucide-react";
import { BikeImage } from "../../components/AdminBikeImage";
import { Modal, ProgressBar } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import type { Bike } from "../../data/seed";
import { adminApi, ApiError, getAuthToken } from "../../services/adminApi";
import { lowBattery, percent } from "../../utils/fleet";

function failure(err: unknown) {
  if (err instanceof TypeError) return "Cannot reach the bike service. Check your network and API connection.";
  if (err instanceof Error && err.name === "TimeoutError") return "The charge request timed out. Refresh the bike list before retrying.";
  if (err instanceof ApiError) {
    if (err.status === 401) return "Administrator session expired. Sign in again.";
    if (err.status === 403) return "Access denied. Check administrator permissions.";
    if (err.status === 404) return err.message || "Bike not found. Refresh the bike list before retrying.";
    if (err.status >= 500) return err.message || "Server error. Try again later.";
    return err.message || "Could not complete the charge request.";
  }
  return err instanceof Error ? err.message : "Could not complete the charge request.";
}

export function ChargeBike({ bike, close, onBusyChange }: { bike: Bike; close: () => void; onBusyChange?: (busy: boolean) => void }) {
  const { adminFleet, logout, toast } = useApp();
  const { mergeBike, refresh: refreshFleet } = adminFleet;
  const [progress, setProgress] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const active = useRef(true);

  useEffect(() => () => { active.current = false; }, []);

  async function confirm() {
    if (locked.current) return;
    const token = getAuthToken();
    if (!token) { logout(); return; }
    locked.current = true;
    setError("");
    setProgress(true);
    onBusyChange?.(true);
    try {
      const result = await adminApi.chargeBike(bike.id);
      if (token !== getAuthToken()) return;
      if (result.bike) mergeBike(result.bike);
      // Refresh the fleet through GET /admin/bikes so the table shows backend data.
      const rows = await refreshFleet();
      if (token !== getAuthToken()) return;
      const refreshed = rows?.find(row => row.id === bike.id);
      if (refreshed) mergeBike(refreshed);
      toast("success", "Bike charge request completed successfully.");
      if (!rows) toast("warning", "Bike list refresh failed", "Refresh the bike list to see the latest battery reading.");
      if (active.current) close();
    } catch (err) {
      if (token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to charge a bike.");
        return;
      }
      if (active.current) setError(failure(err));
    } finally {
      locked.current = false;
      onBusyChange?.(false);
      if (active.current) setProgress(false);
    }
  }

  const dismiss = () => { if (!locked.current) close(); };
  return <Modal open title="Charge Bike?" subtitle={bike.id} icon={BatteryCharging} onClose={dismiss} size="md"
    footer={<>
      <button type="button" className="btn btn-ghost" disabled={progress} onClick={dismiss}>Cancel</button>
      <button type="button" className="btn btn-primary" disabled={progress} onClick={confirm}>
        {progress ? <><Loader2 size={15} className="spin"/> Processing charge request...</>
          : <><BatteryCharging size={15}/> Confirm Charge</>}
      </button>
    </>}>
    <p className="modal-message">Send a charge request for this bike?</p>
    {progress && <div role="status" className="row"><Loader2 size={16} className="spin"/>Processing charge request...</div>}
    <div className="row" style={{ flexWrap: "wrap", marginTop: 12 }}>
      <BikeImage path={bike.image} name={bike.name || bike.id} />
      <div style={{ overflowWrap: "anywhere" }}>
        <strong>{bike.name || "Name unavailable"}</strong>
        <p>{bike.id}</p>
      </div>
    </div>
    <dl className="bike-facts">
      <div><dt>Bike name</dt><dd>{bike.name || "—"}</dd></div>
      <div><dt>Registration number</dt><dd>{bike.regNo || "—"}</dd></div>
      <div><dt>Current battery</dt><dd>{percent(bike.battery)}</dd></div>
    </dl>
    {Number.isFinite(bike.battery) && <div aria-label="Current battery percentage" style={{ marginTop: 10 }}>
      <ProgressBar value={bike.battery} tone={bike.battery < lowBattery ? "red" : "green"} />
    </div>}
    {error && <p role="alert" style={{ marginTop: 12, overflowWrap: "anywhere" }}>{error}</p>}
  </Modal>;
}
