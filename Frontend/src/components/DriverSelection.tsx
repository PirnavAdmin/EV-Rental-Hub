import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Loader2, Phone, RefreshCcw, Star, Truck } from "lucide-react";
import { useDrivers } from "../context/CustomerDrivers";
import { SearchInput, StatusBadge } from "./ui";

export function DriverSelection({ compact = false, booking = false }: { compact?: boolean; booking?: boolean }) {
  const directory = useDrivers();
  const subscribe = directory?.subscribe;
  useEffect(() => subscribe?.(), [subscribe]);
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [rating, setRating] = useState("");
  const [details, setDetails] = useState("");
  const [limit, setLimit] = useState(compact ? 2 : 8);
  if (!directory) return null;
  const { drivers, selected, select, loading, error, updated, refresh } = directory;
  const zones = [...new Set(drivers.flatMap(d => d.zone ? [d.zone] : []))].sort();
  const vehicles = [...new Set(drivers.flatMap(d => d.vehicle ? [d.vehicle] : []))].sort();
  const query = search.trim().toLowerCase();
  const shown = drivers.filter(d =>
    (!zone || zone === d.zone) && (!vehicle || vehicle === d.vehicle) &&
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
                    {expanded && <>
                      <div><span>Employment</span><b>{driver.employmentType ?? "—"}</b></div>
                      {driver.phone && <div><span>Contact</span><a className="link-btn" href={"tel:" + driver.phone.replace(/[ -]/g, "")}><Phone size={12} /> {driver.phone}</a></div>}
                    </>}
                  </div>
                  <div className="row" style={{ marginTop: 10, flexWrap: "wrap" }}>
                    <button className="btn btn-ghost btn-sm" type="button" aria-expanded={expanded} onClick={() => setDetails(expanded ? "" : driver.id)}>{expanded ? "Hide details" : "View details"}</button>
                    <button className="btn btn-primary btn-sm" type="button" disabled={loading || active} onClick={() => select(driver.id)}>{active ? <><Check size={12} /> Selected</> : "Select driver"}</button>
                  </div>
                </article>;
              })}
            </div>
            {shown.length > limit && <button className="btn btn-ghost btn-sm" type="button" onClick={() => setLimit(n => n + 8)}>Show more drivers</button>}
            <p className="muted tiny" style={{ marginTop: 10 }}>Selection is temporary. A driver is assigned only after a rental booking is confirmed.</p>
          </>}
      </div>
    </section>
  );
}
