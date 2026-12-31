import { cardPhotos, cataloguePageSize } from "../../utils/cataloguePhotos";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BatteryCharging, Bike as BikeIcon, Filter, GitCompareArrows, Heart, MapPin, Route, Search, SlidersHorizontal, X, Zap } from "lucide-react";
import { useApp, currency } from "../../context/AppContext";
import { useRentalFleet, BikeCard, CompareBar, CompareModal } from "../../components/bikes";
import { EmptyState, Modal, SearchInput, StatusBadge } from "../../components/ui";
import { money } from "../../context/CustomerPaymentsContext";
import { useLastBikeSearch } from "../customer/features/useLastBikeSearch";
import { canRentBike } from "../../services/customerApi";
import { PageHero } from "../../layouts/PublicLayout";

const options = (values: string[]) => [...new Set(values.filter(Boolean))].sort();

function useBikeFilters() {
  const fleet = useRentalFleet();
  const { bikes } = fleet;
  const [params] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") || "");
  const [area, setArea] = useState(params.get("area") || "All");
  const [hub, setHub] = useState(params.get("hub") || "");
  const [availableOnly, setAvailableOnly] = useState(params.get("available") === "1");
  const [price, setPrice] = useState<number | null>(() => {
    const raw = params.get("maxPrice");
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  });
  const [minBattery, setMinBattery] = useState(0);
  const [sort, setSort] = useState(params.get("sort") || "recommended");
  const categories = options(bikes.map(b => b.category));
  const allAreas = options(bikes.map(b => b.area));
  const hubs = options(bikes.map(b => b.hubId));
  const ceiling = Math.ceil(bikes.reduce((max, b) => Math.max(max, b.daily ?? 0), 0));
  const maxPrice = price == null ? ceiling : Math.min(price, ceiling);
  const setMaxPrice = (v: number) => setPrice(v >= ceiling ? null : v);
  useEffect(() => {
    setArea(params.get("area") || "All");
    setSearch(params.get("q") || "");
    setHub(params.get("hub") || "");
    setAvailableOnly(params.get("available") === "1");
    setSort(params.get("sort") || "recommended");
    const raw = params.get("maxPrice");
    const n = raw ? Number(raw) : NaN;
    setPrice(Number.isFinite(n) && n > 0 ? n : null);
  }, [params]);
  const list = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = bikes.filter(b =>
      (!query || [b.name, b.brand, b.model, b.area, b.regNo, b.category, b.id, b.hubId].join(" ").toLowerCase().includes(query)) &&
      (area === "All" || b.area === area) && (!hub || b.hubId === hub) &&
      (!availableOnly || canRentBike(b)) &&
      (price == null || (b.daily != null && b.daily <= price)) &&
      (!minBattery || (b.battery != null && b.battery >= minBattery)));
    const compare = (a: number | null, b: number | null, direction = -1) =>
      a == null || b == null ? Number(a == null) - Number(b == null) : direction * (a - b);
    return matches.sort((a, b) => {
      switch (sort) {
        case "price-low": return compare(a.daily, b.daily, 1);
        case "price-high": return compare(a.daily, b.daily);
        case "battery": return compare(a.battery, b.battery);
        case "range": return compare(a.range, b.range);
        case "rating": return compare(a.rating, b.rating);
        default: return Number(canRentBike(b)) - Number(canRentBike(a)) || compare(a.rating, b.rating);
      }
    });
  }, [bikes, search, area, hub, availableOnly, price, minBattery, sort]);

  const hubFilter = hubs.length > 0 && <select aria-label="Pickup hub" value={hub} onChange={e => setHub(e.target.value)} style={{ maxWidth: "100%" }}>
    <option value="">All hubs</option>{hubs.map(id => <option key={id}>{id}</option>)}
  </select>;
  const sortFilter = <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort bikes">
    <option value="recommended">Recommended</option>
    {ceiling > 0 && <><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></>}
    {bikes.some(b => b.battery != null) && <option value="battery">Battery level</option>}
    {bikes.some(b => b.range != null) && <option value="range">Maximum range</option>}
    {bikes.some(b => b.rating != null) && <option value="rating">Top rated</option>}
  </select>;
  const priceFilter = ceiling > 0 && <div className="filter-group">
    <h4>Maximum daily price</h4>
    <input aria-label="Maximum daily price" className="price-range" type="range" min={0} max={ceiling} value={maxPrice} onChange={e => setMaxPrice(Number(e.target.value))} />
    <div className="filter-price-labels"><span>Any</span><b>{currency(maxPrice)}</b></div>
  </div>;
  const batteryFilter = bikes.some(b => b.battery != null) && <div className="filter-group">
    <h4>Minimum battery</h4>
    <input aria-label="Minimum battery" className="price-range" type="range" min={0} max={100} value={minBattery} onChange={e => setMinBattery(Number(e.target.value))} />
    <div className="filter-price-labels"><span>Any</span><b>{minBattery}%</b></div>
  </div>;
  function reset() {
    setSearch(""); setArea("All"); setHub(""); setPrice(null); setMinBattery(0); setAvailableOnly(false); setSort("recommended");
  }
  return { ...fleet, search, setSearch, area, setArea, hub, hubs, categories, allAreas, list, availableOnly, setAvailableOnly,
    price, maxPrice, ceiling, minBattery, sort, hubFilter, sortFilter, priceFilter, batteryFilter, reset };
}

export default function Bikes() {
  const { bikes, notice, refreshButton, search, setSearch, area, setArea, hub, hubs, categories, allAreas,
    list, availableOnly, setAvailableOnly, maxPrice, ceiling, minBattery, sort, hubFilter, sortFilter, priceFilter,
    batteryFilter, reset } = useBikeFilters();
  const [brands, setBrands] = useState<string[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [minRange, setMinRange] = useState(0);
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const { toast } = useApp();
  const pageSize = cataloguePageSize;

  const allBrands = options(bikes.map(b => b.brand));
  const filtered = list.filter(b => (!brands.length || brands.includes(b.brand)) &&
    (!cats.length || cats.includes(b.category)) && (!minRange || (b.range != null && b.range >= minRange)));

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [bikes, search, brands, cats, area, hub, availableOnly, maxPrice, minBattery, minRange, sort]);
  const activeCount = [brands.length > 0, cats.length > 0, area !== "All", availableOnly, hub, maxPrice < ceiling, minBattery > 0, minRange > 0].filter(Boolean).length;
  const compareBikes = bikes.filter((b) => compareIds.includes(b.id));

  const toggle = (list: string[], set: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const toggleCompare = (id: string) => {
    if (compareIds.includes(id)) { setCompareIds(compareIds.filter((i) => i !== id)); return; }
    if (compareIds.length >= 3) { toast("warning", "Compare limit reached", "Select up to three bikes at a time."); return; }
    setCompareIds([...compareIds, id]);
  };

  const clearAll = () => {
    reset(); setBrands([]); setCats([]); setMinRange(0);
  };

  const filters = (
    <div className={`filter-panel ${filterOpen ? "open" : ""}`}>
      <div className="filter-head">
        <h3><SlidersHorizontal size={14} /> Filters {activeCount > 0 && <span>{activeCount}</span>}</h3>
        {activeCount > 0 && <button className="link-btn" onClick={clearAll}>Clear all</button>}
      </div>
      <div className="filter-group">
        <h4>Availability</h4>
        <label className="check-row"><input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} /> Available now <b>{bikes.filter(canRentBike).length}</b></label>
      </div>
      <div className="filter-group">
        <h4>Category</h4>
        <div className="filter-options">
          {categories.map((c) => (
            <label className="check-row" key={c}><input type="checkbox" checked={cats.includes(c)} onChange={() => toggle(cats, setCats, c)} /> {c} <b>{bikes.filter((b) => b.category === c).length}</b></label>
          ))}
        </div>
      </div>
      <div className="filter-group">
        <h4>Brand</h4>
        <div className="filter-options">
          {allBrands.map((b) => (
            <label className="check-row" key={b}><input type="checkbox" checked={brands.includes(b)} onChange={() => toggle(brands, setBrands, b)} /> {b} <b>{bikes.filter((x) => x.brand === b).length}</b></label>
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
      {hubFilter && <div className="filter-group"><h4>Pickup hub</h4>{hubFilter}</div>}
      {priceFilter}
      {batteryFilter}
      <div className="filter-group">
        <h4>Minimum range</h4>
        <div className="filter-chips">
          {[0, 80, 100, 120].map((r) => <button key={r} className={minRange === r ? "active" : ""} onClick={() => setMinRange(r)}>{r === 0 ? "Any" : `${r}+ km`}</button>)}
        </div>
      </div>
      <button className="btn btn-primary btn-block btn-sm" onClick={() => setFilterOpen(false)}>Show {filtered.length} bikes</button>
    </div>
  );

  if (notice) return notice;
  return (
    <div>
      <PageHero
        eyebrow="The fleet"
        title="Find your electric ride"
        subtitle="Compare bikes, available tariffs and current battery levels."
        meta={<>
          <span><BikeIcon size={13} /> {bikes.length} bikes</span>
          <span><Zap size={13} /> {bikes.filter(canRentBike).length} available now</span>
          <span><MapPin size={13} /> {hubs.length} pickup hubs</span>

        </>}
      />
      <div className="container listing-layout">
        {filters}
        <div>
          <div className="listing-top">
            <h2>{filtered.length} {filtered.length === 1 ? "bike" : "bikes"} found <span>Live fleet</span></h2>
            <div className="listing-tools">
              <SearchInput value={search} onChange={setSearch} placeholder="Search model, brand, reg no…" />
              {sortFilter}
              {refreshButton}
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
              <div className="bike-grid">{cardPhotos(visible).map((bike, i) => (
                <div className="reveal" style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }} key={bike.id}>
                  <BikeCard fleet={bikes} bike={bike} compareActive={compareIds.includes(bike.id)} onCompare={toggleCompare} compact holographic />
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
            <span><b>Live fleet details.</b> Review the estimated rental and security deposit before booking.</span>
          </div>
          <div className="grid-3" style={{ marginTop: 16 }}>
            {[
              { icon: BatteryCharging, title: "Battery information", text: "Check the reported charge and range." },
              { icon: MapPin, title: "Pickup hubs", text: "Filter the fleet by hub ID and area." },
              { icon: BikeIcon, title: "Availability", text: "Availability is checked again before booking." },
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

export function ExploreBikesEmbedded({
  favoriteIds,
  onToggleFavorite,
}: {
  favoriteIds?: string[];
  onToggleFavorite?: (id: string) => void;
} = {}) {
  const { bikes, notice, refreshButton, search, setSearch, area, setArea, hub, hubs, categories, allAreas,
    list: matches, availableOnly, setAvailableOnly, price, sort, hubFilter, sortFilter, priceFilter, reset } = useBikeFilters();
  const [params] = useSearchParams();
  const [category, setCategory] = useState(params.get("category") || "All");
  useEffect(() => {
    const c = params.get("category");
    if (c) setCategory(c);
  }, [params]);
  const [savedOnly, setSavedOnly] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [pickSavedOpen, setPickSavedOpen] = useState(false);
  const [savedPickIds, setSavedPickIds] = useState<string[]>([]);
  const { session, toast } = useApp();
  const customerId = session?.role === "customer" ? session.userId : null;
  const { saveLastSearch } = useLastBikeSearch(customerId);

  // Persist customer's most recently selected pickup area & supported filters.
  useEffect(() => {
    if (!customerId || !area || area === "All") return;
    saveLastSearch({
      area,
      query: search,
      category,
      hub,
      availableOnly,
      maxPrice: price,
      sort,
    });
  }, [customerId, area, search, category, hub, availableOnly, price, sort, saveLastSearch]);

  const savedSet = useMemo(() => new Set(favoriteIds ?? []), [favoriteIds]);
  const savedBikes = useMemo(
    () => bikes.filter((b) => savedSet.has(b.id)),
    [bikes, savedSet],
  );
  const handleCompareSaved = () => {
    if (savedBikes.length < 2) return;
    if (savedBikes.length <= 3) {
      setCompareIds(savedBikes.map((b) => b.id));
      setCompareOpen(true);
      return;
    }
    setSavedPickIds(savedBikes.slice(0, 3).map((b) => b.id));
    setPickSavedOpen(true);
  };
  const toggleSavedPick = (id: string) => {
    setSavedPickIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        toast("warning", "Compare limit reached", "Select up to three saved bikes.");
        return prev;
      }
      return [...prev, id];
    });
  };
  const addToCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) || prev.length >= 3 ? prev : [...prev, id],
    );
  };
  const list = matches.filter(b =>
    (category === "All" || b.category === category) &&
    (!savedOnly || savedSet.has(b.id)));
  const [page, setPage] = useState(1);
  const resultIds = list.map(b => b.id).join(",");
  useEffect(() => setPage(1), [resultIds]);
  const pages = Math.ceil(list.length / cataloguePageSize);
  const pageBikes = list.slice((page - 1) * cataloguePageSize, page * cataloguePageSize);

  const toggleCompare = (id: string) => {
    if (compareIds.includes(id)) { setCompareIds(compareIds.filter((i) => i !== id)); return; }
    if (compareIds.length >= 3) { toast("warning", "Compare limit reached", "Select up to three bikes."); return; }
    setCompareIds([...compareIds, id]);
  };

  if (notice) return notice;
  return (
    <>
      <div className="toolbar">
        <div className="toolbar-left" style={{ flexWrap: "wrap", maxWidth: "100%" }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Search bikes…" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="All">All categories</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area">
            <option value="All">All areas</option>
            {allAreas.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          {hubFilter}{sortFilter}{refreshButton}
          <button className={`btn btn-sm ${availableOnly ? "btn-secondary" : "btn-ghost"}`} onClick={() => setAvailableOnly((v) => !v)}><Zap size={13} /> Available only</button>
          {onToggleFavorite && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${savedOnly ? "btn-primary" : "btn-ghost"}`}
                aria-pressed={savedOnly}
                onClick={() => setSavedOnly((v) => !v)}
              >
                <Heart size={13} fill={savedOnly ? "currentColor" : "none"} /> Saved Bikes ({savedBikes.length})
              </button>
              {savedBikes.length === 1 && (
                <span className="cw-cmp-saved-hint">Save one more bike to compare.</span>
              )}
              {savedBikes.length >= 2 && (
                <button
                  type="button"
                  className="btn btn-green btn-sm cw-cmp-saved-btn"
                  onClick={handleCompareSaved}
                  aria-label={`Compare ${Math.min(3, savedBikes.length)} saved bikes`}
                >
                  <GitCompareArrows size={14} aria-hidden="true" />
                  Compare Saved ({Math.min(3, savedBikes.length)})
                </button>
              )}
            </>
          )}
        </div>
        <span className="muted tiny">{list.length} bikes · {hubs.length} hubs</span>
      </div>
      {priceFilter}
      {list.length ? <div className="dashboard-bike-grid">{cardPhotos(pageBikes).map((b) => <BikeCard fleet={bikes} key={b.id} bike={b} compareActive={compareIds.includes(b.id)} onCompare={toggleCompare} favoriteActive={onToggleFavorite ? savedSet.has(b.id) : undefined} onToggleFavorite={onToggleFavorite} compact />)}</div> : <div className="empty-grid"><EmptyState title={savedOnly ? "No saved bikes yet" : "No matching bikes"} message={savedOnly ? "Tap the heart icon on any bike to save it here." : "Adjust your search or category filter."} icon={savedOnly ? Heart : BikeIcon} action={<button className="btn btn-ghost btn-sm" onClick={() => { reset(); setCategory("All"); setSavedOnly(false); }}>Reset filters</button>} /></div>}
      {pages > 1 && (
        <div className="pagination-row">
          {Array.from({ length: pages }, (_, i) => (
            <button key={i} className={page === i + 1 ? "active" : ""}
              aria-current={page === i + 1 ? "page" : undefined}
              onClick={() => { setPage(i + 1); window.scrollTo(0, 0); }}>
              {i + 1}
            </button>
          ))}
        </div>
      )}
      <CompareBar bikes={bikes.filter((b) => compareIds.includes(b.id))} onClear={() => setCompareIds([])} onCompare={() => setCompareOpen(true)} onRemove={(id) => setCompareIds((prev) => prev.filter((i) => i !== id))} />
      <CompareModal
        bikes={bikes.filter((b) => compareIds.includes(b.id))}
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        onRemove={(id) => setCompareIds((prev) => prev.filter((i) => i !== id))}
        allBikes={bikes}
        onAdd={addToCompare}
      />
      {pickSavedOpen && (
        <Modal
          open
          onClose={() => setPickSavedOpen(false)}
          title="Select up to 3 saved bikes"
          subtitle="Choose which saved bikes you want to compare side by side."
          size="md"
          icon={GitCompareArrows}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setPickSavedOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-green"
                disabled={savedPickIds.length < 2}
                onClick={() => {
                  setCompareIds(savedPickIds);
                  setPickSavedOpen(false);
                  setCompareOpen(true);
                }}
              >
                <GitCompareArrows size={14} aria-hidden="true" /> Compare ({savedPickIds.length})
              </button>
            </>
          }
        >
          <div className="cw-saved-picker-list">
            {savedBikes.map((b) => {
              const checked = savedPickIds.includes(b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-pressed={checked}
                  className={`cw-saved-picker-item ${checked ? "is-selected" : ""}`}
                  onClick={() => toggleSavedPick(b.id)}
                >
                  <input type="checkbox" readOnly checked={checked} tabIndex={-1} aria-hidden="true" />
                  <div>
                    <strong>{b.name}</strong>
                    <small>{b.brand} {b.model} · {money(b.daily)}/day</small>
                  </div>
                  <StatusBadge status={b.status} />
                </button>
              );
            })}
          </div>
        </Modal>
      )}
    </>
  );
}
