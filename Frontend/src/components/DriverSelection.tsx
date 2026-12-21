import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Loader2, Phone, RefreshCcw, Star, Truck } from "lucide-react";
import { useDrivers } from "../context/CustomerDrivers";
import { SearchInput, StatusBadge } from "./ui";

import { useApp } from "../context/AppContext";
import { ApiError, TOKEN_KEY } from "../services/adminApi";
import { driverAvailable, getCustomerDriverById, type CustomerDriverDetails } from "../services/customerApi";
import { Modal } from "./ui";

function DriverDetails({ id, close, selectable = false }: { id: string; close: () => void; selectable?: boolean }) {
  const { session, logout, toast } = useApp();
  const directory = useDrivers();
  const [driver, setDriver] = useState<CustomerDriverDetails>();
  const [error, setError] = useState("");
  const [revision, retry] = useState(0);
  const selected = directory?.selected?.id === id;
  const select = directory?.select;
  useEffect(() => {
    if (session?.role !== "customer") return;
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = window.setTimeout(() => {
      controller.abort();
      setError("Driver request timed out. Please retry.");
    }, 15000);
    const changed = (event: StorageEvent) => {
      if (event.key === TOKEN_KEY || event.key === null) {
        controller.abort();
        clearTimeout(timeout);
        setDriver(undefined);
        setError("Account changed. Reload to continue.");
      }
    };
    window.addEventListener("storage", changed);
    // Skip the discarded development StrictMode mount.
    queueMicrotask(async () => {
      if (signal.aborted) return;
      try {
        const row = await getCustomerDriverById(id, signal);
        if (signal.aborted) return;
        setDriver(row);
      } catch (err) {
        if (signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          logout();
          toast("warning", "Session expired", "Sign in again to view drivers.");
          return;
        }
        setError(err instanceof Error ? err.message : "Driver details are unavailable.");
      } finally {
        clearTimeout(timeout);
      }
    });
    return () => {
      clearTimeout(timeout);
      controller.abort();
      window.removeEventListener("storage", changed);
    };
  }, [id, revision, session?.role, logout, toast]);
  useEffect(() => {
    if (selected && driver && !driverAvailable(driver)) select?.("");
  }, [selected, driver, select]);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.stopImmediatePropagation(); close(); }
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [close]);
  if (session?.role !== "customer") return null;
  const eligible = driver && driverAvailable(driver) && !directory?.loading &&
    directory?.drivers.some(d => d.id === id && driverAvailable(d));
  return <Modal open onClose={close} title="Driver details" size="sm" icon={Truck} footer={<>
    <button type="button" className="btn btn-ghost" onClick={close}>Close</button>
    {error && <button type="button" className="btn btn-primary" onClick={() => { setError(""); retry(n => n + 1); }}>Retry</button>}
    {selectable && <button type="button" className="btn btn-primary" disabled={!eligible || selected}
      onClick={() => { if (eligible) { select?.(id); close(); } }}>{selected ? "Selected" : "Select driver"}</button>}
  </>}>
    {error ? <div role="alert" className="form-error boxed">{error}</div> : !driver ?
      <div role="status"><Loader2 className="spin" size={15}/> Loading driver details...</div> :
      <div className="rider-profile-card" style={{ overflowWrap: "anywhere" }}>
        <div className="rider-top"><span className="avatar green">{driver.name[0]}</span>
          <div><h3>{driver.name}</h3><p>{driver.id}</p></div>
          {driver.rating != null && <span className="rider-rating"><Star size={11}/>{driver.rating}</span>}
        </div>
        <div className="detail-list">
          <div><span>Status</span><StatusBadge status={driver.status}/></div>
          <div><span>Available</span><b>{driver.isAvailable ? "Yes" : "No"}</b></div>
          <div><span>Working zone</span><b>{driver.zone ?? "Not available"}</b></div>
          <div><span>Vehicle</span><b>{driver.vehicle ?? "Not available"}</b></div>
          <div><span>Employment</span><b>{driver.employmentType ?? "Not available"}</b></div>
          {driver.dailyCharge != null && <div><span>Daily charge</span><b>{driver.dailyCharge.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b></div>}
          {driver.phone && <div><span>Contact</span><a className="link-btn" href={"tel:" + driver.phone.replace(/[ -]/g, "")}><Phone size={12}/> {driver.phone}</a></div>}
        </div>
      </div>}
  </Modal>;
}

export function AssignedDriverDetails({ id }: { id?: string | null }) {
  const [open, setOpen] = useState(false);
  if (!id?.trim()) return null;
  return <>
    <button type="button" className="link-btn" onClick={() => setOpen(true)}>View driver details</button>
    {open && <DriverDetails key={id} id={id} close={() => setOpen(false)}/>}
  </>;
}

export function DriverSelection({ compact = false, booking = false }: { compact?: boolean; booking?: boolean }) {
  const directory = useDrivers();
  const subscribe = directory?.subscribe;
  useEffect(() => subscribe?.(), [subscribe]);
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [rating, setRating] = useState("");
  const [details, setDetails] = useState("");
  const [employment, setEmployment] = useState("");
  const [limit, setLimit] = useState(compact ? 2 : 8);
  if (!directory) return null;
  const { drivers, selected, select, loading, error, updated, refresh } = directory;
  const zones = [...new Set(drivers.flatMap(d => d.zone ? [d.zone] : []))].sort();
  const vehicles = [...new Set(drivers.flatMap(d => d.vehicle ? [d.vehicle] : []))].sort();
  const query = search.trim().toLowerCase();
  const shown = drivers.filter(d =>
    (!employment || d.employmentType === employment) && (!zone || zone === d.zone) && (!vehicle || vehicle === d.vehicle) &&
    (!rating || (d.rating != null && d.rating >= Number(rating))) &&
    [d.name, d.id, d.zone, d.vehicle, d.status].some(field => field?.toLowerCase().includes(query)));
  return (
    <section className="card" aria-label="Available drivers" style={{ marginTop: 14, minWidth: 0, overflowWrap: "anywhere" }}>
      <div className="card-head" style={{ flexWrap: "wrap" }}>
        <div><h3>Available drivers</h3><p>{updated ? "Last updated " + updated.toLocaleTimeString("en-IN") : "Rental pickup and delivery"}</p></div>
        <button className="btn btn-ghost btn-sm" type="button" disabled={loading} onClick={() => void refresh()}>
          {loading ? <Loader2 size={14} className="spin" /> : <RefreshCcw size={14} />}
          {error ? "Retry" : "Refresh drivers"}
        </button>
      </div>
      <div className="card-body" aria-busy={loading}>
        {loading && updated && <p role="status" className="muted tiny">Refreshing availability…</p>}
        {error ? <div className="form-error boxed" role="alert">{error}</div> :
          !updated ? <div role="status">Loading drivers…
            <div className="grid-2">{[1, 2].map(n => <div className="rider-profile-card" key={n} style={{ position: "relative", overflow: "hidden", height: 120 }}><span className="img-skeleton" /></div>)}</div>
          </div> : !drivers.length ? <p role="status">No drivers are currently available. Please try again later.</p> : <>
            {selected && <div className="info-strip" style={{ marginBottom: 10, flexWrap: "wrap" }}>
              <Truck size={15} /><span>Selected {selected.name} · {selected.id} · {selected.zone ?? selected.vehicle}</span>
              <button type="button" className="link-btn" onClick={() => select("")}>Clear</button>
              {!booking && <Link className="link-btn" to="/customer/browse">Choose a bike</Link>}
            </div>}
            <div className="toolbar">
              <SearchInput value={search} onChange={setSearch} placeholder="Driver name or ID" />
              <select aria-label="Working zone" style={{ maxWidth: "100%" }} value={zone} onChange={e => setZone(e.target.value)}>
                <option value="">All zones</option>{zones.map(z => <option key={z}>{z}</option>)}
              </select>
              <select aria-label="Vehicle type" style={{ maxWidth: "100%" }} value={vehicle} onChange={e => setVehicle(e.target.value)}>
                <option value="">All vehicles</option>{vehicles.map(v => <option key={v}>{v}</option>)}
              </select>
              <select aria-label="Employment" style={{ maxWidth: "100%" }} value={employment} onChange={e => setEmployment(e.target.value)}>
                <option value="">All employment types</option>
                {Array.from(new Set(drivers.flatMap(d => d.employmentType ? [d.employmentType] : []))).map(t => <option key={t}>{t}</option>)}
              </select>
              <select aria-label="Minimum rating" value={rating} onChange={e => setRating(e.target.value)}>
                <option value="">All ratings</option>{[3, 4, 4.5].map(n => <option key={n} value={n}>{n}+ stars</option>)}
              </select>
            </div>
            {!shown.length && <p className="muted">No matching drivers. <button type="button" className="link-btn" onClick={() => { setZone(""); setVehicle(""); setRating(""); setSearch(""); }}>Clear filters</button></p>}
            <div className={booking ? "stack" : "grid-2"}>
              {shown.slice(0, limit).map(driver => {
                const active = driver.id === selected?.id;
                const expanded = details === driver.id;
                return <article className="rider-profile-card" key={driver.id} style={{ overflowWrap: "anywhere" }}>
                  <div className="rider-top">
                    <span className="avatar green">{driver.name.trim().split(/\s+/).slice(0, 2).map(n => n[0]).join("").toUpperCase()}</span>
                    <div><h3>{driver.name}</h3><p>{driver.id}</p></div>
                    {driver.rating != null && <span className="rider-rating"><Star size={11} />{driver.rating}</span>}
                  </div>
                  <div className="detail-list">
                    <div><span>Working zone</span><b>{driver.zone ?? "—"}</b></div>
                    <div><span>Vehicle</span><b>{driver.vehicle ?? "—"}</b></div>
                    <div><span>Availability</span><StatusBadge status={driver.status} /></div>

                  </div>
                  <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>
                    <button className="btn btn-ghost btn-sm" type="button" aria-expanded={expanded} onClick={() => setDetails(expanded ? "" : driver.id)}>{expanded ? "Hide details" : "View details"}</button>
                    <button className="btn btn-primary btn-sm" type="button" disabled={loading || active} onClick={() => setDetails(driver.id)}>{active ? <><Check size={12} /> Selected</> : "Select driver"}</button>
                  </div>
                </article>;
              })}
            </div>
            {shown.length > limit && <button className="btn btn-ghost btn-sm" type="button" onClick={() => setLimit(n => n + 8)}>Show more drivers</button>}
            <p className="muted tiny" style={{ marginTop: 10 }}>Selection is temporary. A driver is assigned only after a rental booking is confirmed.</p>
          </>}
      </div>
    {details && <DriverDetails key={details} id={details} selectable close={() => setDetails("")}/>}
    </section>
  );
}
