import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowLeftRight, BatteryCharging, Building2, CheckCircle2, Clock3,
  Loader2, MapPin, PlugZap, PowerOff, RefreshCcw, Settings as SettingsIcon,
} from "lucide-react";
import MapView, { type MapMarker } from "../../components/MapView";
import { EmptyState, Field, Modal, PageHeader, SearchInput, StatCard, StatusBadge } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { adminApi, ApiError, getAuthToken, hubStatuses, type AdminHub, type UpdateHubRequest } from "../../services/adminApi";

const activeStatuses = new Set(["open", "active", "busy"]);
const inactiveStatuses = new Set(["closed", "inactive", "offline"]);

function hubRequestError(err: unknown) {
  if (err instanceof TypeError) {
    return "Cannot reach the hub service. Check your network, API tunnel and CORS settings.";
  }
  if (err instanceof Error && err.name === "TimeoutError") {
    return "The hubs request timed out. Check your connection and try again.";
  }
  if (err instanceof ApiError) {
    if (err.status === 401) return "Administrator session expired. Sign in again.";
    if (err.status === 403) return "Access denied. Administrator access is required to view hubs.";
    if (err.status === 404) return "Hub service not found. Check the API URL and try again.";
    if (err.status >= 500) return "The hub server returned an error. Try again shortly.";
    return err.message || "Could not load hubs.";
  }
  return err instanceof Error && err.message ? err.message : "Could not load hubs.";
}

function rebalanceError(err: unknown) {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400: return err.message || "The server rejected the rebalance request.";
      case 401: return "Administrator session expired. Sign in again.";
      case 403: return "You do not have permission to rebalance hubs.";
      case 404: return "Hub not found. Refresh the hub list.";
      case 409: return err.message || "Rebalance conflict. Refresh the hub list.";
    }
  }
  return "The rebalance could not be confirmed. Refresh hubs to check stock before trying again.";
}

function hasCoordinates(hub: AdminHub) {
  return Number.isFinite(hub.lat) && Number.isFinite(hub.lng);
}

function countLabel(value: number | null) {
  return value === null ? "Not provided" : value.toLocaleString("en-IN");
}

function shortCount(value: number | null) {
  return value === null ? "—" : value.toLocaleString("en-IN");
}

function chargingCompact(hub: AdminHub) {
  if (hub.chargingPoints === null && hub.totalPoints === null) return "—";
  if (hub.chargingPoints !== null && hub.totalPoints !== null) {
    return `${hub.chargingPoints}/${hub.totalPoints}`;
  }
  return String(hub.chargingPoints ?? hub.totalPoints);
}

function chargingDetail(hub: AdminHub) {
  if (hub.chargingPoints === null && hub.totalPoints === null) return "Not provided";
  if (hub.chargingPoints !== null && hub.totalPoints !== null) {
    return `${hub.totalPoints} total · ${hub.chargingPoints} active`;
  }
  return hub.totalPoints !== null ? `${hub.totalPoints} total` : `${hub.chargingPoints} active`;
}

function sumCount(rows: AdminHub[], key: "totalPoints" | "swapAvailable") {
  const values = rows.map(row => row[key]).filter((value): value is number => value !== null);
  return values.length === rows.length ? values.reduce((total, value) => total + value, 0) : null;
}

function readHubForm(data: FormData): UpdateHubRequest {
  const text = (key: keyof UpdateHubRequest) => String(data.get(key) ?? "").trim();
  const count = (key: keyof UpdateHubRequest) => {
    const raw = text(key);
    const value = Number(raw);
    if (!raw || !Number.isInteger(value) || value < 0 || value > 2147483647) {
      throw new Error("Enter whole numbers from 0 to 2,147,483,647 for all counts.");
    }
    return value;
  };
  const status = hubStatuses.find(option => option === text("status"));
  if (!status) throw new Error("Select a valid hub status.");
  const request = {
    name: text("name"), address: text("address"), area: text("area"),
    hours: text("hours"), contact: text("contact"), manager: text("manager"), status,
    chargingPoints: count("chargingPoints"), totalPoints: count("totalPoints"),
    batteryStock: count("batteryStock"), swapAvailable: count("swapAvailable"),
  };
  if (!request.name || !request.area || !request.address) throw new Error("Enter a hub name, area and address.");
  if (!request.totalPoints) throw new Error("Enter at least one total charging point.");
  if (request.chargingPoints > request.totalPoints) throw new Error("Charging points cannot exceed total points.");
  if (request.swapAvailable > request.batteryStock) throw new Error("Available swaps cannot exceed battery stock.");
  return request;
}

function EditHubModal({ hub, close, saved }: { hub: AdminHub; close: () => void; saved: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    setError("");
    const token = getAuthToken();
    try {
      const request = readHubForm(new FormData(event.currentTarget));
      setSaving(true);
      await adminApi.updateHub(hub.id, request);
      if (token === getAuthToken()) saved();
      else setError("Your session changed. Refresh hubs before editing again.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) setError("You do not have permission to update hubs.");
      else if (err instanceof ApiError && err.status === 404) setError("Hub not found. Refresh the hub list.");
      else setError(hubRequestError(err));
    } finally {
      setSaving(false);
    }
  };
  const numberField = (key: "chargingPoints" | "totalPoints" | "batteryStock" | "swapAvailable", label: string) => (
    <Field label={label} required>
      <input name={key} type="number" min={key === "totalPoints" ? 1 : 0} max={2147483647}
        step={1} required defaultValue={hub[key] ?? ""} />
    </Field>
  );
  return (
    <Modal open title="Edit Hub" subtitle={hub.id} icon={SettingsIcon} onClose={() => { if (!saving) close(); }}
      footer={<>
        <button className="btn btn-ghost" disabled={saving} onClick={close}>Cancel</button>
        <button className="btn btn-primary" type="submit" form="edit-hub" disabled={saving}>
          {saving ? <><Loader2 size={15} className="spin" /> Updating hub...</> : "Save Changes"}
        </button>
      </>}>
      <form id="edit-hub" onSubmit={submit} aria-busy={saving}>
        <fieldset disabled={saving} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <div className="form-row">
            <Field label="Hub name" required><input name="name" required maxLength={120} defaultValue={hub.name} /></Field>
            <Field label="Area" required><input name="area" required maxLength={80} defaultValue={hub.area} /></Field>
          </div>
          <Field label="Address" required><input name="address" required maxLength={250} defaultValue={hub.address} /></Field>
          <div className="form-row">
            <Field label="Opening hours"><input name="hours" maxLength={60} required={!!hub.hours} pattern=".*\S.*" defaultValue={hub.hours} /></Field>
            <Field label="Status" required>
              <select name="status" required defaultValue={hubStatuses.find(s => s === hub.status) ?? ""}>
                <option disabled value="">Select status</option>
                {hubStatuses.map(status => <option key={status}>{status}</option>)}
              </select>
            </Field>
          </div>
          <div className="form-row">
            <Field label="Contact number"><input type="tel" name="contact" maxLength={30} required={!!hub.contact} pattern=".*\S.*" defaultValue={hub.contact} /></Field>
            <Field label="Hub manager"><input name="manager" maxLength={100} required={!!hub.manager} pattern=".*\S.*" defaultValue={hub.manager} /></Field>
          </div>
          <div className="form-row">
            {numberField("chargingPoints", "Charging points")}
            {numberField("totalPoints", "Total points")}
          </div>
          <div className="form-row">
            {numberField("batteryStock", "Battery stock")}
            {numberField("swapAvailable", "Available swaps")}
          </div>
        </fieldset>
        {error && <p className="form-error boxed" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}

function HubsLoading() {
  return (
    <div aria-busy="true">
      <div className="skeleton-loader" role="status">
        <Loader2 size={18} className="spin" /> Loading hubs...
      </div>
      <div className="stat-grid stat-grid-5 hub-skeleton-stats" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => <div className="skeleton-card" key={i} />)}
      </div>
      <div className="hub-grid hub-grid-2 hub-skeleton-cards" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => <div className="skeleton-card" key={i} />)}
      </div>
    </div>
  );
}

type HubsState = {
  owner?: string;
  rows: AdminHub[] | null;
  loading: boolean;
  error: string;
};

const initialHubsState: HubsState = { rows: null, loading: true, error: "" };

export function AdminHubs() {
  const { session, logout, toast, syncAdminSection } = useApp();
  const owner = session?.role === "admin" ? session.userId : undefined;
  const [state, setState] = useState<HubsState>(initialHubsState);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [locationFilter, setLocationFilter] = useState("All");
  const [selectedId, setSelectedId] = useState("");
  const [editing, setEditing] = useState<AdminHub | null>(null);
  const [target, setTarget] = useState<AdminHub | null>(null);
  const [rebalancing, setRebalancing] = useState(false);
  const [rebalanceMessage, setRebalanceMessage] = useState("");

  const refresh = useCallback(() => setRevision(value => value + 1), []);

  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    const token = getAuthToken();
    let active = true;
    setState(prev => ({
      owner,
      rows: prev.owner === owner ? prev.rows : null,
      loading: true,
      error: "",
    }));
    adminApi.getAdminHubs(controller.signal).then(rows => {
      if (!active || token !== getAuthToken()) return;
      setState({ owner, rows, loading: false, error: "" });
      syncAdminSection("hubs", rows);
    }).catch((err: unknown) => {
      if (!active || token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view hubs.");
      }
      setState(prev => ({
        owner,
        rows: prev.owner === owner ? prev.rows : null,
        loading: false,
        error: hubRequestError(err),
      }));
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [owner, revision, logout, toast, syncAdminSection]);

  const rows = state.owner === owner ? state.rows : null;
  const loading = state.owner === owner ? state.loading : true;
  const error = state.owner === owner ? state.error : "";
  const loaded = rows !== null;
  const hubs = useMemo(() => rows ?? [], [rows]);

  const statusOptions = useMemo(
    () => [...new Set(hubs.map(hub => hub.status).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [hubs],
  );
  const locationOptions = useMemo(
    () => [...new Set(hubs.map(hub => hub.area).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [hubs],
  );
  const activeStatus = statusOptions.includes(statusFilter) ? statusFilter : "All";
  const activeLocation = locationOptions.includes(locationFilter) ? locationFilter : "All";

  const query = search.trim().toLowerCase();
  const visible = useMemo(() => hubs.filter(hub => {
    if (activeStatus !== "All" && hub.status !== activeStatus) return false;
    if (activeLocation !== "All" && hub.area !== activeLocation) return false;
    if (!query) return true;
    return [hub.id, hub.name, hub.address, hub.area]
      .some(value => value.toLowerCase().includes(query));
  }), [hubs, activeStatus, activeLocation, query]);

  const selected = visible.find(hub => hub.id === selectedId) ?? visible[0] ?? null;
  const openRebalance = () => {
    setRebalanceMessage("");
    setTarget(selected);
  };
  const closeRebalance = () => {
    if (!rebalancing) setTarget(null);
  };
  const confirmRebalance = async () => {
    if (!target || rebalancing) return;
    const token = getAuthToken();
    setRebalancing(true);
    setRebalanceMessage("");
    try {
      await adminApi.rebalanceHub(target.id);
      if (token !== getAuthToken()) {
        setRebalanceMessage("Your session changed. Refresh hubs to check the current stock.");
        return;
      }
      setTarget(null);
      setSelectedId(target.id);
      toast("success", "Hub rebalanced successfully.", target.name || target.id);
      refresh();
    } catch (err) {
      setRebalanceMessage(rebalanceError(err));
    } finally {
      setRebalancing(false);
    }
  };
  const markers = useMemo<MapMarker[]>(() => visible.filter(hasCoordinates).map(hub => ({
    id: hub.id,
    lat: hub.lat,
    lng: hub.lng,
    title: hub.name || hub.id,
    subtitle: [
      hub.area,
      hub.status,
      hub.swapAvailable !== null ? `${hub.swapAvailable} available batteries` : "",
    ].filter(Boolean).join(" · "),
    type: "hub",
  })), [visible]);

  const activeCount = hubs.filter(hub => activeStatuses.has(hub.status.toLowerCase())).length;
  const inactiveCount = hubs.filter(hub => inactiveStatuses.has(hub.status.toLowerCase())).length;
  const swapAvailable = sumCount(hubs, "swapAvailable");
  const chargingStations = sumCount(hubs, "totalPoints");
  const filtering = query !== "" || activeStatus !== "All" || activeLocation !== "All";
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("All");
    setLocationFilter("All");
  };

  const header = (
    <PageHeader
      eyebrow="Fleet operations"
      title="Hub management"
      subtitle="Live hub locations, charging capacity and battery stock from the admin hub directory."
      actions={<>
        <button className="btn btn-primary btn-sm" disabled={!selected || loading || !!target} onClick={openRebalance}>
          <BatteryCharging size={14} /> Rebalance stock
        </button>
        <button className="btn btn-ghost btn-sm" disabled={loading || !!target} onClick={refresh}>
          <RefreshCcw size={14} className={loading ? "spin" : ""} /> Refresh Hubs
        </button>
      </>}
    />
  );

  if (!loaded && !error) return <>{header}<HubsLoading /></>;

  if (!loaded || (!hubs.length && error)) {
    return (
      <>
        {header}
        <div className="card card-pad hub-error-panel" role="alert">
          <div className="row">
            <span className="hub-error-icon"><AlertTriangle size={20} /></span>
            <div>
              <strong>Could not load hubs</strong>
              <p className="muted tiny">{error}</p>
            </div>
          </div>
          <button className="btn btn-primary btn-sm" disabled={loading} onClick={refresh}>
            <RefreshCcw size={14} className={loading ? "spin" : ""} /> Retry
          </button>
        </div>
      </>
    );
  }

  const summary = (
    <div className="stat-grid stat-grid-5">
      <StatCard label="Total Hubs" value={hubs.length} icon={Building2} />
      <StatCard label="Active Hubs" value={activeCount} icon={CheckCircle2} accent="green" />
      <StatCard label="Inactive Hubs" value={inactiveCount} icon={PowerOff} accent="red" />
      <StatCard
        label="Available Batteries"
        value={swapAvailable === null ? "—" : swapAvailable.toLocaleString("en-IN")}
        hint={swapAvailable === null ? "Not provided by hubs API" : undefined}
        icon={BatteryCharging}
        accent="green"
      />
      <StatCard
        label="Total Charging Stations"
        value={chargingStations === null ? "—" : chargingStations.toLocaleString("en-IN")}
        hint={chargingStations === null ? "Not provided by hubs API" : undefined}
        icon={PlugZap}
        accent="blue"
      />
    </div>
  );

  if (!hubs.length && loading) return <>{header}<HubsLoading /></>;

  if (!hubs.length) {
    return (
      <>
        {header}
        {summary}
        <div className="card">
          <EmptyState
            icon={Building2}
            title="No hubs available"
            message="The backend returned no hub records. Refresh to check again."
            action={
              <button className="btn btn-primary btn-sm" disabled={loading} onClick={refresh}>
                <RefreshCcw size={14} className={loading ? "spin" : ""} /> Refresh Hubs
              </button>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      {loading && (
        <div role="status" className="row muted tiny hub-refreshing">
          <Loader2 size={14} className="spin" /> Refreshing hubs...
        </div>
      )}
      {error && (
        <div className="info-strip hub-error-strip" role="alert">
          <AlertTriangle size={15} />
          <span>{error}</span>
          <button className="btn btn-ghost btn-sm" disabled={loading} onClick={refresh}>Retry</button>
        </div>
      )}
      {summary}
      <div className="toolbar">
        <div className="toolbar-left">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search hub name, ID, area or address"
          />
          <select aria-label="Filter by status" value={activeStatus} onChange={e => setStatusFilter(e.target.value)}>
            <option value="All">All statuses</option>
            {statusOptions.map(status => <option key={status} value={status}>{status}</option>)}
          </select>
          <select aria-label="Filter by location" value={activeLocation} onChange={e => setLocationFilter(e.target.value)}>
            <option value="All">All locations</option>
            {locationOptions.map(location => <option key={location} value={location}>{location}</option>)}
          </select>
          {filtering && <button className="btn btn-ghost btn-sm" onClick={clearFilters}>Clear filters</button>}
        </div>
        <span className="muted tiny">{visible.length} of {hubs.length} hubs</span>
      </div>

      {!visible.length || !selected ? (
        <div className="card">
          <EmptyState
            icon={Building2}
            title="No matching hubs"
            message="No hubs match your search or filters. Clear the filters to see all hubs."
            action={<button className="btn btn-primary btn-sm" onClick={clearFilters}>Clear filters</button>}
          />
        </div>
      ) : (
        <div className="grid-main-side">
          <div>
            <div className="hub-grid hub-grid-2">
              {visible.map(hub => {
                const isSelected = hub.id === selected.id;
                return (
                  <div
                    className={`hub-card${isSelected ? " selected" : ""}`}
                    key={hub.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(hub.id)}
                    onKeyDown={event => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedId(hub.id);
                      }
                    }}
                  >
                    <div className="hub-top">
                      <span className="hub-mark"><MapPin size={17} /></span>
                      <div>
                        <h3>{hub.name || hub.id}</h3>
                        <small>{hub.id}{hub.area ? ` · ${hub.area}` : ""}</small>
                      </div>
                      <StatusBadge status={hub.status || "Unknown"} />
                    </div>
                    <p className="hub-address"><MapPin size={12} /> <span>{hub.address || "Address not provided"}</span></p>
                    <div className="hub-metrics">
                      <div><small>Charging</small><b>{chargingCompact(hub)}</b></div>
                      <div><small>Available batteries</small><b className="green">{shortCount(hub.swapAvailable)}</b></div>
                      <div><small>Battery stock</small><b>{shortCount(hub.batteryStock)}</b></div>
                    </div>
                    <div className="hub-foot">
                      <span className="hub-hours"><Clock3 size={11} /> {hub.hours || "Hours not provided"}</span>
                      <span className="text-link">{isSelected ? "Selected" : "View details"}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <aside className="stack">
            <div className="card">
              <div className="card-head">
                <div>
                  <h3>Hub locations</h3>
                  <p>{markers.length} mapped of {visible.length} filtered hubs</p>
                </div>
                <MapPin size={16} className="muted" />
              </div>
              <div className="card-body" style={{ padding: 10 }}>
                {markers.length ? (
                  <MapView
                    markers={markers}
                    height={260}
                    center={hasCoordinates(selected) ? [selected.lat, selected.lng] : [markers[0].lat, markers[0].lng]}
                    zoom={12}
                  />
                ) : (
                  <div className="hub-map-empty">
                    <MapPin size={22} />
                    <span>No map coordinates are available for these hubs.</span>
                  </div>
                )}
              </div>
            </div>
            <div className="card">
              <div className="card-head">
                <div>
                  <h3>{selected.name || selected.id}</h3>
                  <p>{selected.id}{selected.area ? ` · ${selected.area}` : ""}</p>
                </div>
                <StatusBadge status={selected.status || "Unknown"} />
              </div>
              <div className="card-body" style={{ borderTop: "1px solid var(--border)" }}>
                <div className="detail-list hub-details">
                  <div><span>Hub ID</span><b>{selected.id}</b></div>
                  <div><span>Address</span><b>{selected.address || "Not provided"}</b></div>
                  <div><span>Area</span><b>{selected.area || "Not provided"}</b></div>
                  <div><span>Total bike capacity</span><b>Not provided</b></div>
                  <div><span>Available bikes</span><b>Not provided</b></div>
                  <div><span>Charging stations</span><b>{chargingDetail(selected)}</b></div>
                  <div><span>Available batteries</span><b>{countLabel(selected.swapAvailable)}</b></div>
                  <div><span>Battery stock</span><b>{countLabel(selected.batteryStock)}</b></div>
                  <div><span>Hub manager</span><b>{selected.manager || "Not provided"}</b></div>
                  <div><span>Contact number</span><b>{selected.contact || "Not provided"}</b></div>
                  <div><span>Hub status</span><b>{selected.status || "Not provided"}</b></div>
                  <div><span>Latitude</span><b>{hasCoordinates(selected) ? selected.lat.toFixed(6) : "Not provided"}</b></div>
                  <div><span>Longitude</span><b>{hasCoordinates(selected) ? selected.lng.toFixed(6) : "Not provided"}</b></div>
                  <div><span>Opening hours</span><b>{selected.hours || "Not provided"}</b></div>
                </div>
                <div className="row" style={{ marginTop: 10 }}>
                  <button className="btn btn-primary btn-sm" disabled={loading || !!target} onClick={openRebalance}>
                    <ArrowLeftRight size={12} /> Rebalance
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={loading} onClick={() => setEditing(selected)}>
                    <SettingsIcon size={12} /> Edit Hub
                  </button>
                </div>
              </div>
            </div>
            <div className="info-strip">
              <MapPin size={15} />
              <span>Hub records come from the backend. Fields not returned by the hubs API show as “Not provided”.</span>
            </div>
          </aside>
        </div>
      )}
      {target && (
        <Modal open title="Rebalance Hub" icon={ArrowLeftRight} onClose={closeRebalance}
          subtitle="Are you sure you want to rebalance this hub?"
          footer={<>
            <button className="btn btn-ghost" disabled={rebalancing} onClick={closeRebalance}>Cancel</button>
            {rebalanceMessage ? (
              <button className="btn btn-primary" onClick={() => { closeRebalance(); refresh(); }}>
                <RefreshCcw size={15} /> Refresh Hubs
              </button>
            ) : (
              <button className="btn btn-primary" disabled={rebalancing} onClick={confirmRebalance}>
                {rebalancing ? <><Loader2 size={15} className="spin" /> Rebalancing hub...</>
                  : <><ArrowLeftRight size={15} /> Rebalance</>}
              </button>
            )}
          </>}>
          <div className="detail-list hub-details" aria-busy={rebalancing}>
            <div><span>Hub ID</span><b>{target.id}</b></div>
            <div><span>Hub name</span><b>{target.name || "Not provided"}</b></div>
            <div><span>Area</span><b>{target.area || "Not provided"}</b></div>
            <div><span>Charging points</span><b>{countLabel(target.chargingPoints)}</b></div>
            <div><span>Total points</span><b>{countLabel(target.totalPoints)}</b></div>
            <div><span>Battery stock</span><b>{countLabel(target.batteryStock)}</b></div>
            <div><span>Swap availability</span><b>{countLabel(target.swapAvailable)}</b></div>
          </div>
          {rebalanceMessage && <p role="alert" className="form-error boxed">{rebalanceMessage}</p>}
        </Modal>
      )}
      {editing && <EditHubModal hub={editing} close={() => setEditing(null)} saved={() => {
        setSelectedId(editing.id);
        setEditing(null);
        toast("success", "Hub updated successfully.");
        refresh();
      }} />}
    </>
  );
}
