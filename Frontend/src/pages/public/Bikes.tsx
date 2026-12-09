import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BatteryCharging, Bike as BikeIcon, Filter, MapPin, Route, Search, SlidersHorizontal, X, Zap } from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import { BikeCard, CompareBar, CompareModal } from "../../components/bikes";
import { EmptyState, SearchInput } from "../../components/ui";
import type { Bike } from "../../data/seed";
import { PageHero } from "../../layouts/PublicLayout";

const categories = ["Standard", "Premium", "Cargo", "Commuter"] as const;

export default function Bikes() {
  const { db } = useApp();
  const [params] = useSearchParams();
  const initialArea = params.get("area") || "All";
  const [search, setSearch] = useState(params.get("q") || "");
  const [brands, setBrands] = useState<string[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [area, setArea] = useState(initialArea);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(650);
  const [minBattery, setMinBattery] = useState(0);
  const [minRange, setMinRange] = useState(0);
  const [sort, setSort] = useState("recommended");
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const { toast } = useApp();
  const pageSize = 9;

  const allBrands = useMemo(() => [...new Set(db.bikes.map((b) => b.brand))], [db.bikes]);
  const allAreas = useMemo(() => [...new Set(db.bikes.map((b) => b.area))], [db.bikes]);

  useEffect(() => { setArea(params.get("area") || "All"); setSearch(params.get("q") || ""); }, [params]);

  const filtered = useMemo(() => {
    let list = db.bikes.filter((b) => {
      if (search) {
        const q = search.toLowerCase();
        if (!`${b.name} ${b.brand} ${b.model} ${b.area} ${b.regNo} ${b.category}`.toLowerCase().includes(q)) return false;
      }
      if (brands.length && !brands.includes(b.brand)) return false;
      if (cats.length && !cats.includes(b.category)) return false;
      if (area !== "All" && b.area !== area) return false;
      if (availableOnly && b.status !== "Available") return false;
      if (b.daily > maxPrice) return false;
      if (b.battery < minBattery) return false;
      if (b.range < minRange) return false;
      return true;
    });
    if (sort === "price-low") list = [...list].sort((a, b) => a.daily - b.daily);
    if (sort === "price-high") list = [...list].sort((a, b) => b.daily - a.daily);
    if (sort === "battery") list = [...list].sort((a, b) => b.battery - a.battery);
    if (sort === "range") list = [...list].sort((a, b) => b.range - a.range);
    if (sort === "rating") list = [...list].sort((a, b) => b.rating - a.rating);
    if (sort === "recommended") list = [...list].sort((a, b) => Number(b.status === "Available") - Number(a.status === "Available") || b.rating - a.rating);
    return list;
  }, [db.bikes, search, brands, cats, area, availableOnly, maxPrice, minBattery, minRange, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [search, brands, cats, area, availableOnly, maxPrice, minBattery, minRange, sort]);
  const activeCount = [brands.length > 0, cats.length > 0, area !== "All", availableOnly, maxPrice < 650, minBattery > 0, minRange > 0].filter(Boolean).length;
  const compareBikes = db.bikes.filter((b) => compareIds.includes(b.id));

  const toggle = (list: string[], set: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const toggleCompare = (id: string) => {
    if (compareIds.includes(id)) { setCompareIds(compareIds.filter((i) => i !== id)); return; }
    if (compareIds.length >= 3) { toast("warning", "Compare limit reached", "Select up to three bikes at a time."); return; }
    setCompareIds([...compareIds, id]);
  };

  const clearAll = () => {
    setSearch(""); setBrands([]); setCats([]); setArea("All"); setAvailableOnly(false); setMaxPrice(650); setMinBattery(0); setMinRange(0); setSort("recommended");
  };

  const filters = (
    <div className={`filter-panel ${filterOpen ? "open" : ""}`}>
      <div className="filter-head">
        <h3><SlidersHorizontal size={14} /> Filters {activeCount > 0 && <span>{activeCount}</span>}</h3>
        {activeCount > 0 && <button className="link-btn" onClick={clearAll}>Clear all</button>}
      </div>
      <div className="filter-group">
        <h4>Availability</h4>
        <label className="check-row"><input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} /> Available now <b>{db.bikes.filter((b) => b.status === "Available").length}</b></label>
      </div>
      <div className="filter-group">
        <h4>Category</h4>
        <div className="filter-options">
          {categories.map((c) => (
            <label className="check-row" key={c}><input type="checkbox" checked={cats.includes(c)} onChange={() => toggle(cats, setCats, c)} /> {c} <b>{db.bikes.filter((b) => b.category === c).length}</b></label>
          ))}
        </div>
      </div>
      <div className="filter-group">
        <h4>Brand</h4>
        <div className="filter-options">
          {allBrands.map((b) => (
            <label className="check-row" key={b}><input type="checkbox" checked={brands.includes(b)} onChange={() => toggle(brands, setBrands, b)} /> {b} <b>{db.bikes.filter((x) => x.brand === b).length}</b></label>
          ))}
        </div>
      </div>
      <div className="filter-group">
        <h4>Pickup area</h4>
        <select value={area} onChange={(e) => setArea(e.target.value)} style={{ width: "100%", minHeight: 35, borderRadius: 7, border: "1px solid var(--border)", background: "var(--surface)", padding: "0 8px", fontSize: 11 }}>
          <option value="All">All areas</option>
          {allAreas.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <div className="filter-group">
        <h4>Maximum daily price</h4>
        <input className="price-range" type="range" min={200} max={650} step={10} value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} />
        <div className="filter-price-labels"><span>₹200</span><b>{currency(maxPrice)}</b></div>
      </div>
      <div className="filter-group">
        <h4>Minimum battery</h4>
        <input className="price-range" type="range" min={0} max={100} step={10} value={minBattery} onChange={(e) => setMinBattery(Number(e.target.value))} />
        <div className="filter-price-labels"><span>Any</span><b>{minBattery}%</b></div>
      </div>
      <div className="filter-group">
        <h4>Minimum range</h4>
        <div className="filter-chips">
          {[0, 80, 100, 120].map((r) => <button key={r} className={minRange === r ? "active" : ""} onClick={() => setMinRange(r)}>{r === 0 ? "Any" : `${r}+ km`}</button>)}
        </div>
      </div>
      <button className="btn btn-primary btn-block btn-sm" onClick={() => setFilterOpen(false)}>Show {filtered.length} bikes</button>
    </div>
  );

  return (
    <div>
      <PageHero
        eyebrow="The fleet"
        title="Find your electric ride"
        subtitle="Every bike in our Hyderabad demo fleet is inspected, charged and ready for flexible daily, weekly or monthly rental."
        meta={<>
          <span><BikeIcon size={13} /> {db.bikes.length} bikes</span>
          <span><Zap size={13} /> {db.bikes.filter((b) => b.status === "Available").length} available now</span>
          <span><MapPin size={13} /> {db.hubs.length} pickup hubs</span>
          <span><BatteryCharging size={13} /> Free battery swaps</span>
        </>}
      />
      <div className="container listing-layout">
        {filters}
        <div>
          <div className="listing-top">
            <h2>{filtered.length} {filtered.length === 1 ? "bike" : "bikes"} found <span>Demo fleet · Hyderabad</span></h2>
            <div className="listing-tools">
              <SearchInput value={search} onChange={setSearch} placeholder="Search model, brand, reg no…" />
              <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort bikes">
                <option value="recommended">Recommended</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="battery">Battery level</option>
                <option value="range">Maximum range</option>
                <option value="rating">Top rated</option>
              </select>
              <button className="btn btn-ghost btn-sm mobile-filter-btn" onClick={() => setFilterOpen((v) => !v)}><Filter size={14} /> Filters {activeCount > 0 && `(${activeCount})`}</button>
            </div>
          </div>
          {activeCount > 0 && (
            <div className="active-filters">
              {area !== "All" && <span className="chip">{area} <button onClick={() => setArea("All")}><X size={11} /></button></span>}
              {brands.map((b) => <span className="chip" key={b}>{b} <button onClick={() => toggle(brands, setBrands, b)}><X size={11} /></button></span>)}
              {cats.map((c) => <span className="chip" key={c}>{c} <button onClick={() => toggle(cats, setCats, c)}><X size={11} /></button></span>)}
              {availableOnly && <span className="chip">Available <button onClick={() => setAvailableOnly(false)}><X size={11} /></button></span>}
              <button className="link-btn" onClick={clearAll}>Clear filters</button>
            </div>
          )}
          {visible.length ? (
            <>
              <div className="bike-grid">{visible.map((bike, i) => (
                <div className="reveal" style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }} key={bike.id}>
                  <BikeCard bike={bike} compareActive={compareIds.includes(bike.id)} onCompare={toggleCompare} compact />
                </div>
              ))}</div>
              {pages > 1 && (
                <div className="pagination-row">
                  {Array.from({ length: pages }).map((_, i) => <button key={i} className={page === i + 1 ? "active" : ""} onClick={() => { setPage(i + 1); window.scrollTo({ top: 220, behavior: "smooth" }); }}>{i + 1}</button>)}
                </div>
              )}
            </>
          ) : (
            <div className="empty-grid">
              <EmptyState title="No bikes match those filters" message="Try widening your price range, choosing another area, or clearing the availability filter." action={<button className="btn btn-primary btn-sm" onClick={clearAll}>Reset all filters</button>} icon={Search} />
            </div>
          )}
          <div className="info-strip" style={{ marginTop: 18 }}>
            <Route size={15} />
            <span><b>Unlimited kilometres on every plan.</b> Battery percentage and availability shown above are live demo values from local storage. Rental prices exclude a refundable ₹1,500 security deposit.</span>
          </div>
          <div className="grid-3" style={{ marginTop: 16 }}>
            {[
              { icon: BatteryCharging, title: "Battery health verified", text: "Every pack is tested before handover." },
              { icon: MapPin, title: "Seven hubs, no range anxiety", text: "Swap packs across Hyderabad." },
              { icon: BikeIcon, title: "Free cancellation window", text: "Cancel eligible trips before pickup." },
            ].map((c) => (
              <div className="card card-pad" key={c.title}><div className="row"><span className="feature-icon" style={{ margin: 0, width: 34, height: 34 }}><c.icon size={16} /></span><div><strong style={{ fontSize: 11.5 }}>{c.title}</strong><p className="muted tiny">{c.text}</p></div></div></div>
            ))}
          </div>
        </div>
      </div>
      <CompareBar bikes={compareBikes} onClear={() => setCompareIds([])} onCompare={() => setCompareOpen(true)} onRemove={(id) => setCompareIds((prev) => prev.filter((i) => i !== id))} />
      <CompareModal bikes={compareBikes} open={compareOpen} onClose={() => setCompareOpen(false)} onRemove={(id) => setCompareIds((prev) => prev.filter((i) => i !== id))} />
    </div>
  );
}

export function ExploreBikesEmbedded() {
  const { db } = useApp();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [area, setArea] = useState("All");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const { toast } = useApp();

  const list = db.bikes.filter((b) => {
    if (search && !`${b.name} ${b.brand} ${b.regNo} ${b.area}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (category !== "All" && b.category !== category) return false;
    if (area !== "All" && b.area !== area) return false;
    if (availableOnly && b.status !== "Available") return false;
    return true;
  });

  const toggleCompare = (id: string) => {
    if (compareIds.includes(id)) { setCompareIds(compareIds.filter((i) => i !== id)); return; }
    if (compareIds.length >= 3) { toast("warning", "Compare limit reached", "Select up to three bikes."); return; }
    setCompareIds([...compareIds, id]);
  };

  return (
    <>
      <div className="toolbar">
        <div className="toolbar-left">
          <SearchInput value={search} onChange={setSearch} placeholder="Search bikes…" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="All">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area">
            <option value="All">All areas</option>
            {allAreasStatic(db.bikes).map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <button className={`btn btn-sm ${availableOnly ? "btn-secondary" : "btn-ghost"}`} onClick={() => setAvailableOnly((v) => !v)}><Zap size={13} /> Available only</button>
        </div>
        <span className="muted tiny">{list.length} bikes · {db.hubs.length} hubs</span>
      </div>
      {list.length ? <div className="dashboard-bike-grid">{list.map((b) => <BikeCard key={b.id} bike={b} compareActive={compareIds.includes(b.id)} onCompare={toggleCompare} compact />)}</div> : <div className="empty-grid"><EmptyState title="No matching bikes" message="Adjust your search or category filter." icon={BikeIcon} action={<button className="btn btn-ghost btn-sm" onClick={() => { setSearch(""); setCategory("All"); setArea("All"); setAvailableOnly(false); }}>Reset filters</button>} /></div>}
      <CompareBar bikes={db.bikes.filter((b) => compareIds.includes(b.id))} onClear={() => setCompareIds([])} onCompare={() => setCompareOpen(true)} onRemove={(id) => setCompareIds((prev) => prev.filter((i) => i !== id))} />
      <CompareModal bikes={db.bikes.filter((b) => compareIds.includes(b.id))} open={compareOpen} onClose={() => setCompareOpen(false)} onRemove={(id) => setCompareIds((prev) => prev.filter((i) => i !== id))} />
    </>
  );
}

const allAreasStatic = (bikes: Bike[]) => [...new Set(bikes.map((b) => b.area))];
