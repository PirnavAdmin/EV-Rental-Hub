import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, BatteryCharging, Bike as BikeIcon, Clock3, Compass, MapPin, Navigation, Phone, Search, ShieldCheck, Sparkles, Truck, Zap,
} from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import MapView from "../../components/MapView";
import { DemoNotice, EmptyState, SearchInput, StatusBadge } from "../../components/ui";
import { PageHero } from "../../layouts/PublicLayout";

export default function Hubs() {
  const { db, session, requestSwap, toast } = useApp();
  const [type, setType] = useState<"hubs" | "bikes" | "all">("all");
  const [area, setArea] = useState("All");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(db.hubs[0]?.id || "");
  const [swapHub, setSwapHub] = useState(db.hubs[0]?.id || "");
  const [swapBike, setSwapBike] = useState(
    () => db.bikes.find((b) => b.status === "Rented")?.id || db.bikes[0]?.id || "",
  );

  const areas = useMemo(() => ["All", ...new Set(db.hubs.map((h) => h.area))], [db.hubs]);
  const filteredHubs = useMemo(() => db.hubs.filter((h) => {
    if (area !== "All" && h.area !== area) return false;
    if (search && !`${h.name} ${h.id} ${h.area} ${h.address}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [db.hubs, area, search]);
  const activeHub = db.hubs.find((h) => h.id === selected) || filteredHubs[0] || db.hubs[0];

  const markers = useMemo(() => {
    const list: { id: string; lat: number; lng: number; title: string; subtitle?: string; type?: "hub" | "available" | "rented" | "rider" | "customer" | "maintenance"; href?: string }[] = [];
    if (type === "hubs" || type === "all") {
      filteredHubs.forEach((h) => list.push({ id: h.id, lat: h.lat, lng: h.lng, title: h.name, subtitle: `${h.swapAvailable} packs ready · ${h.hours}`, type: "hub", href: `/hubs` }));
    }
    if (type === "bikes" || type === "all") {
      db.bikes.filter((b) => b.status === "Available").slice(0, 8).forEach((b) => list.push({ id: b.id, lat: b.lat + 0.0017, lng: b.lng + 0.0012, title: b.name, subtitle: `${b.regNo} · ${b.area} · ${currency(b.daily)}/day`, type: "available", href: `/bikes/${b.id}` }));
    }
    return list;
  }, [db.bikes, filteredHubs, type]);

  const submitSwap = (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) { toast("info", "Sign in to request a swap", "Use the customer demo account to raise a doorstep battery swap."); return; }
    requestSwap(swapBike, session.name);
  };

  return (
    <div>
      <PageHero eyebrow="Battery network" title="Charge less. Ride more." subtitle="Seven battery swapping and charging hubs across Hyderabad's commute and delivery corridors. Every location below is demonstration data on OpenStreetMap." meta={<>
        <span><MapPin size={13} /> {db.hubs.length} hubs</span><span><BatteryCharging size={13} /> {db.hubs.reduce((n, h) => n + h.swapAvailable, 0)} packs ready</span><span><Clock3 size={13} /> 24×7 at selected hubs</span><span><Zap size={13} /> 3-minute average swap</span>
      </>} />
      <div className="container" style={{ paddingTop: 24, paddingBottom: 50 }}>
        <div className="grid-side-main">
          <aside>
            <div className="card" style={{ position: "sticky", top: 90 }}>
              <div className="card-head"><div><h3>Hub finder</h3><p>Filter demonstration locations</p></div><Compass size={16} className="muted" /></div>
              <div className="card-body">
                <div className="stack" style={{ gap: 8, marginBottom: 12 }}>
                  <SearchInput value={search} onChange={setSearch} placeholder="Search hub, ID or area…" />
                  <select value={area} onChange={(e) => setArea(e.target.value)} style={{ minHeight: 38, borderRadius: 9, border: "1px solid var(--border)", background: "var(--surface)", padding: "0 10px", fontSize: 11.5 }}>
                    {areas.map((a) => <option key={a} value={a}>{a === "All" ? "All areas" : a}</option>)}
                  </select>
                  <div className="filter-chips">
                    {([{ id: "all", label: "All" }, { id: "hubs", label: "Charging hubs" }, { id: "bikes", label: "Available bikes" }] as const).map((t) => (
                      <button key={t.id} className={type === t.id ? "active" : ""} onClick={() => setType(t.id)}>{t.label}</button>
                    ))}
                  </div>
                </div>
                <div className="hub-list-mini">
                  {filteredHubs.map((h) => (
                    <button key={h.id} className={h.id === activeHub?.id ? "active" : ""} onClick={() => setSelected(h.id)}>
                      <span className="hub-mark" style={{ width: 27, height: 27, borderRadius: 7 }}><BatteryCharging size={13} /></span>
                      <div><strong>{h.name}</strong><small>{h.id} · {h.area}</small></div>
                      <b>{h.swapAvailable}</b>
                    </button>
                  ))}
                  {!filteredHubs.length && <EmptyState title="No hubs found" message="Try a different area or search term." icon={Search} />}
                </div>
                <div className="demo-notice compact" style={{ marginTop: 11 }}><ShieldCheck size={13} /><span>Map coordinates, battery stock and operating hours are prototype values.</span></div>
              </div>
            </div>
          </aside>
          <div>
            <div className="card" style={{ overflow: "visible", marginBottom: 14 }}>
              <div className="card-body" style={{ padding: 10 }}>
                <div className="map-toolbar">
                  <div className="row"><span className="eyebrow" style={{ margin: 0 }}>Live hub map</span><span className="mini-tag">{markers.length} markers</span></div>
                  <div className="row">
                    <span className="map-legend" style={{ position: "static" }}><span><i className="lg-yellow" /> Hubs</span><span><i className="lg-green" /> Bikes</span></span>
                    <a className="btn btn-ghost btn-sm" href={activeHub ? `https://www.openstreetmap.org/directions?to=${activeHub.lat}%2C${activeHub.lng}` : "https://www.openstreetmap.org"} target="_blank" rel="noopener noreferrer"><Navigation size={13} /> Directions</a>
                  </div>
                </div>
                <MapView markers={markers} height={420} center={activeHub ? [activeHub.lat, activeHub.lng] : undefined} zoom={12} />
              </div>
            </div>
            {activeHub && (
              <div className="hub-card" style={{ marginBottom: 16 }}>
                <div className="hub-top">
                  <span className="hub-mark"><MapPin size={18} /></span>
                  <div><h3>{activeHub.name}</h3><small>{activeHub.id} · {activeHub.manager}</small></div>
                  <StatusBadge status={activeHub.status} />
                </div>
                <p className="hub-address"><MapPin size={13} /> {activeHub.address}</p>
                <div className="hub-metrics" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
                  <div><small>Charging points</small><b>{activeHub.chargingPoints}/{activeHub.totalPoints}</b></div>
                  <div><small>Battery stock</small><b>{activeHub.batteryStock}</b></div>
                  <div><small>Swap ready</small><b className="green">{activeHub.swapAvailable}</b></div>
                  <div><small>Hours</small><b style={{ fontSize: 9.5 }}>{activeHub.hours}</b></div>
                </div>
                <div className="hub-foot">
                  <a href={`tel:${activeHub.contact.replace(/\s/g, "")}`} className="hub-hours"><Phone size={11} /> {activeHub.contact}</a>
                  <div className="row"><Link to={`/bikes?area=${encodeURIComponent(activeHub.area)}`} className="btn btn-ghost btn-sm">Bikes here <ArrowRight size={11} /></Link><a href={`https://www.openstreetmap.org/directions?to=${activeHub.lat}%2C${activeHub.lng}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">Directions <Navigation size={11} /></a></div>
                </div>
              </div>
            )}
            <div className="hub-grid">
              {filteredHubs.map((h) => (
                <article className="hub-card" key={h.id} onMouseEnter={() => setSelected(h.id)}>
                  <div className="hub-top">
                    <span className="hub-mark"><BatteryCharging size={18} /></span>
                    <div><h3>{h.name}</h3><small>{h.id} · {h.area}</small></div>
                    <StatusBadge status={h.status} />
                  </div>
                  <p className="hub-address"><MapPin size={13} /> {h.address}</p>
                  <div className="hub-metrics">
                    <div><small>Charging</small><b>{h.chargingPoints}/{h.totalPoints}</b></div>
                    <div><small>Battery stock</small><b>{h.batteryStock}</b></div>
                    <div><small>Swap ready</small><b className="green">{h.swapAvailable}</b></div>
                  </div>
                  <div className="hub-foot"><span className="hub-hours"><Clock3 size={11} /> {h.hours}</span><button className="btn btn-ghost" onClick={() => setSelected(h.id)}>Show on map</button></div>
                </article>
              ))}
            </div>
            <div className="grid-2" style={{ marginTop: 16 }}>
              <div className="card">
                <div className="card-head"><div><h3>Request a doorstep battery swap</h3><p>Simulated rider dispatch · no real booking</p></div><BatteryCharging size={17} style={{ color: "var(--green)" }} /></div>
                <div className="card-body">
                  <form onSubmit={submitSwap}>
                    <label className="field"><span className="field-label">Select your bike</span>
                      <select value={swapBike} onChange={(e) => setSwapBike(e.target.value)}>{db.bikes.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.regNo} · {b.battery}%</option>)}</select>
                    </label>
                    <label className="field"><span className="field-label">Preferred hub</span>
                      <select value={swapHub} onChange={(e) => setSwapHub(e.target.value)}>{db.hubs.map((h) => <option key={h.id} value={h.id}>{h.name} · {h.swapAvailable} ready</option>)}</select>
                    </label>
                    <div className="info-strip" style={{ marginBottom: 11 }}><Truck size={15} /><span>Swap fee {currency(99)} · estimated arrival 30–45 min in a live deployment.</span></div>
                    <button className="btn btn-primary btn-block" type="submit">{session ? "Request swap" : "Sign in to request swap"} <ArrowRight size={15} /></button>
                  </form>
                </div>
              </div>
              <div className="card">
                <div className="card-head"><div><h3>How battery swapping works</h3><p>Ready in three simple steps</p></div><Sparkles size={17} style={{ color: "var(--yellow-dark)" }} /></div>
                <div className="card-body">
                  {[{ n: "01", title: "Ride in to any hub", text: "Check available packs on the hub map before you arrive." }, { n: "02", title: "Hand over your depleted pack", text: "Our technician checks the health and logs the swap in the demo system." }, { n: "03", title: "Ride out fully charged", text: "Get a verified pack in minutes — no waiting for a charge." }].map((s) => (
                    <div className="activity-item" key={s.n}>
                      <span className="activity-icon yellow"><Zap size={13} /></span>
                      <div className="activity-copy"><strong>{s.n} · {s.title}</strong><p>{s.text}</p></div>
                    </div>
                  ))}
                  <div className="info-strip green" style={{ marginTop: 10 }}><BikeIcon size={15} /><span><b>{db.hubs.reduce((n, h) => n + h.swapAvailable, 0)} batteries ready</b> across the demo network right now.</span></div>
                  <Link to="/bikes" className="btn btn-ghost btn-sm" style={{ marginTop: 10 }}>Find a bike to start <ArrowRight size={13} /></Link>
                </div>
              </div>
            </div>
            <div style={{ marginTop: 16 }}><DemoNotice /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
