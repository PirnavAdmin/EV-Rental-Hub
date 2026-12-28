import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  Filter,
  Flame,
  Info,
  MapPin,
  Search,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { SectionHead } from "../../components/ui";
import {
  bannerSlides,
  deliveryPlatforms,
  hyderabadAreas,
  peakWindows,
  verifiedOffers,
} from "./delivery/data";
import {
  addDaysToDateKey,
  computeOfferStatus,
  formatIstClock,
  formatIstDisplayDate,
  getIstParts,
  getOfferTimeSlot,
  isWeekendDateKey,
} from "./delivery/timeUtils";
import type {
  DateOfferFilter,
  FilterCategory,
  PayoutType,
  TimeSlotFilter,
} from "./delivery/types";
import { PlatformLogo } from "./delivery/PlatformLogo";
import { OfferCard } from "./delivery/OfferCard";
import { OfferBannerCarousel } from "./delivery/OfferBannerCarousel";
import { OfferCalendar } from "./delivery/OfferCalendar";
import { PeakHoursSection } from "./delivery/PeakHoursSection";
import { HotspotsSection } from "./delivery/HotspotsSection";
import { PlatformModal } from "./delivery/PlatformModal";
import "./DeliveryPartners.css";

const categoryFilters: FilterCategory[] = [
  "All",
  "Food Delivery",
  "Grocery Delivery",
  "E-Commerce Delivery",
  "Parcel Delivery",
  "Courier Delivery",
];

const dateFilters: { id: DateOfferFilter; label: string }[] = [
  { id: "all", label: "All dates" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "Weekend" },
  { id: "upcoming", label: "Upcoming" },
  { id: "live", label: "Live now" },
];

const slotFilters: { id: TimeSlotFilter; label: string }[] = [
  { id: "all", label: "Any time" },
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
  { id: "night", label: "Night" },
];

const payoutTabs: { id: PayoutType; label: string; help: string }[] = [
  { id: "per-order", label: "Per-order payout", help: "Compare single-order payouts only" },
  { id: "completion-bonus", label: "Completion bonus", help: "Compare target/milestone bonuses only" },
  { id: "delivery-block", label: "Delivery block", help: "Compare full shift block payouts only" },
  { id: "hourly-estimate", label: "Hourly estimate", help: "Compare estimated hourly earnings only" },
];

const scrollToId = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

export default function DeliveryPartners() {
  const { db } = useApp();
  const [now, setNow] = useState(() => new Date());
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<FilterCategory>("All");
  const [dateFilter, setDateFilter] = useState<DateOfferFilter>("all");
  const [slotFilter, setSlotFilter] = useState<TimeSlotFilter>("all");
  const [areaFilter, setAreaFilter] = useState("All areas");
  const [minIncentive, setMinIncentive] = useState("");
  const [sortBy, setSortBy] = useState<"recommended" | "name" | "areas">("recommended");
  const [selectedPayoutTab, setSelectedPayoutTab] = useState<PayoutType>("per-order");
  const [selectedPlatformId, setSelectedPlatformId] = useState<string | null>(null);
  const [selectedHotspot, setSelectedHotspot] = useState("Madhapur");

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const ist = useMemo(() => getIstParts(now), [Math.floor(now.getTime() / 60000)]);
  const todayKey = ist.dateKey;
  const tomorrowKey = useMemo(() => addDaysToDateKey(todayKey, 1), [todayKey]);
  const nowMs = now.getTime();

  const activePlatforms = useMemo(
    () => deliveryPlatforms.filter((p) => p.hyderabadAvailable),
    [],
  );
  const directPlatforms = useMemo(
    () => activePlatforms.filter((p) => p.registrationMode === "direct"),
    [activePlatforms],
  );

  const nonExpiredOffers = useMemo(
    () =>
      verifiedOffers.filter(
        (o) =>
          o.verificationStatus === "verified" &&
          computeOfferStatus(o, nowMs) !== "Expired",
      ),
    [nowMs],
  );

  const todaysOffers = useMemo(
    () =>
      nonExpiredOffers.filter(
        (o) => o.startDate <= todayKey && o.endDate >= todayKey,
      ),
    [nonExpiredOffers, todayKey],
  );

  const upcomingOffers = useMemo(
    () => nonExpiredOffers.filter((o) => o.startDate > todayKey),
    [nonExpiredOffers, todayKey],
  );

  const campaignOffers = useMemo(
    () => nonExpiredOffers.filter((o) => !!o.campaignTag),
    [nonExpiredOffers],
  );

  const topOffersByPayout = useMemo(
    () =>
      nonExpiredOffers
        .filter((o) => o.payoutType === selectedPayoutTab)
        .sort(
          (a, b) =>
            (b.additionalIncentiveAmount ?? b.basePayout ?? 0) -
            (a.additionalIncentiveAmount ?? a.basePayout ?? 0),
        ),
    [nonExpiredOffers, selectedPayoutTab],
  );

  const matchesCategory = (subTags: string[], cat: FilterCategory) => {
    if (cat === "All") return true;
    if (cat === "Food Delivery") return subTags.includes("food");
    if (cat === "Grocery Delivery") return subTags.includes("grocery");
    if (cat === "E-Commerce Delivery") return subTags.includes("ecommerce");
    if (cat === "Parcel Delivery") return subTags.includes("parcel");
    if (cat === "Courier Delivery") return subTags.includes("courier");
    return true;
  };

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minVal = Number(minIncentive) || 0;
    return nonExpiredOffers.filter((o) => {
      const pf = deliveryPlatforms.find((p) => p.id === o.platformId);
      if (pf && !matchesCategory(pf.subTags, category)) return false;
      if (dateFilter === "today" && !(o.startDate <= todayKey && o.endDate >= todayKey)) return false;
      if (dateFilter === "tomorrow" && !(o.startDate <= tomorrowKey && o.endDate >= tomorrowKey)) return false;
      if (dateFilter === "weekend" && !isWeekendDateKey(o.startDate) && !isWeekendDateKey(o.endDate)) return false;
      if (dateFilter === "upcoming" && o.startDate <= todayKey) return false;
      if (dateFilter === "live" && computeOfferStatus(o, nowMs) !== "Live Now") return false;
      if (slotFilter !== "all" && getOfferTimeSlot(o.startTime) !== slotFilter) return false;
      if (areaFilter !== "All areas" && !o.applicableAreas.includes(areaFilter)) return false;
      if (minVal > 0 && (o.additionalIncentiveAmount ?? o.basePayout ?? 0) < minVal) return false;
      if (q && !`${o.platformName} ${o.offerTitle} ${o.category} ${o.applicableAreas.join(" ")}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [nonExpiredOffers, search, category, dateFilter, slotFilter, areaFilter, minIncentive, todayKey, tomorrowKey, nowMs]);

  const filteredPlatforms = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = deliveryPlatforms.filter((p) => {
      if (!matchesCategory(p.subTags, category)) return false;
      if (slotFilter !== "all" && !p.peakSlots.includes(slotFilter)) return false;
      if (areaFilter !== "All areas" && !p.areas.includes(areaFilter)) return false;
      if (
        q &&
        !`${p.name} ${p.category} ${p.description} ${p.registrationLabel} ${p.areas.join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "name") return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === "areas") return [...list].sort((a, b) => b.areas.length - a.areas.length);
    return [...list].sort((a, b) => {
      const rank = (m: string) =>
        m === "direct" ? 0 : m === "open-network" ? 1 : m === "partner-3pl" ? 2 : 3;
      return rank(a.registrationMode) - rank(b.registrationMode);
    });
  }, [search, category, slotFilter, areaFilter, sortBy]);

  const hasFilters =
    search !== "" ||
    category !== "All" ||
    dateFilter !== "all" ||
    slotFilter !== "all" ||
    areaFilter !== "All areas" ||
    minIncentive !== "";

  const clearFilters = () => {
    setSearch("");
    setCategory("All");
    setDateFilter("all");
    setSlotFilter("all");
    setAreaFilter("All areas");
    setMinIncentive("");
    setSortBy("recommended");
  };

  const selectedPlatform = useMemo(
    () => deliveryPlatforms.find((p) => p.id === selectedPlatformId) ?? null,
    [selectedPlatformId],
  );

  const areaNames = useMemo(() => hyderabadAreas.map((a) => a.name), []);

  const quickLaunchPlatforms = useMemo(
    () =>
      deliveryPlatforms.filter((p) =>
        ["swiggy", "zomato", "blinkit", "zepto", "amazon-flex", "flipkart", "shadowfax", "porter"].includes(p.id),
      ),
    [],
  );

  return (
    <div className="dp-page">
      {/* 1. Premium Hero Banner */}
      <section className="dp-hero" aria-label="Delivery Partner Opportunities">
        <img
          src="/images/delivery/hero-hyderabad-ev.jpg"
          alt="Indian delivery riders on electric scooters along Hyderabad skyline at twilight"
          className="dp-hero-img"
        />
        <div className="dp-hero-scrim" aria-hidden="true" />
        <div className="container dp-hero-inner">
          <div className="dp-hero-copy">
            <span className="dp-hero-label">
              <Zap size={13} aria-hidden="true" />
              Delivery Partner Opportunities
            </span>
            <h1>More Deliveries. More Opportunities. Better Earnings.</h1>
            <p>
              Discover delivery apps, explore daily rider incentives, find peak
              earning hours, and make the most of your rented EV bike across Hyderabad.
            </p>
            <div className="dp-hero-ctas">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => scrollToId("todays-offers")}
              >
                Explore Today&apos;s Offers <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-lg dp-hero-ghost"
                onClick={() => scrollToId("offer-calendar")}
              >
                <CalendarDays size={16} aria-hidden="true" /> View Offer Calendar
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-lg dp-hero-ghost"
                onClick={() => scrollToId("high-demand-areas")}
              >
                <MapPin size={16} aria-hidden="true" /> Find High-Demand Areas
              </button>
              <Link to="/bikes" className="btn btn-ghost btn-lg dp-hero-ghost">
                Rent an EV Bike
              </Link>
            </div>

            <div className="dp-hero-apps" aria-label="Quick download delivery partner apps">
              <span className="dp-hero-apps-label">
                <Download size={13} aria-hidden="true" />
                Download Official Rider Apps
              </span>
              <div className="dp-hero-app-row">
                {quickLaunchPlatforms.map((pf) => (
                  <a
                    key={pf.id}
                    href={pf.playStoreUrl ?? pf.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dp-hero-app-chip"
                    title={`Download ${pf.name} app`}
                  >
                    <PlatformLogo platform={pf} size="sm" />
                    <span>{pf.name}</span>
                    <Download size={11} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Today's Date & Available Offers Summary */}
      <section className="dp-summary-band" aria-label="Today's summary">
        <div className="container dp-summary-grid">
          <div className="dp-summary-date">
            <span className="dp-summary-icon is-yellow" aria-hidden="true">
              <CalendarDays size={18} />
            </span>
            <div>
              <small>Asia/Kolkata (IST) · Live Clock</small>
              <strong>{formatIstDisplayDate(now)}</strong>
              <span className="dp-live-clock">{formatIstClock(now)}</span>
            </div>
          </div>

          <div className="dp-summary-stat">
            <small>Active Platforms</small>
            <strong>{activePlatforms.length}</strong>
            <span>{directPlatforms.length} direct rider apps</span>
          </div>

          <div className="dp-summary-stat">
            <small>Verified Offers Today</small>
            <strong>{todaysOffers.length}</strong>
            <span>{todaysOffers.length ? "Verified live feed" : "Check rider apps"}</span>
          </div>

          <div className="dp-summary-stat">
            <small>Hyderabad Corridors</small>
            <strong>{hyderabadAreas.length}</strong>
            <span>Suggested delivery zones</span>
          </div>
        </div>
      </section>

      {/* 3. Featured Delivery Offer Banner Carousel */}
      <section className="section tight">
        <div className="container">
          <div className="dp-cat-showcase" aria-label="Browse delivery categories">
            {[
              { label: "Food Delivery", filter: "Food Delivery" as FilterCategory, image: "/images/delivery/banner-food.jpg", count: deliveryPlatforms.filter((p) => p.subTags.includes("food")).length },
              { label: "Grocery & Quick Commerce", filter: "Grocery Delivery" as FilterCategory, image: "/images/delivery/banner-grocery.jpg", count: deliveryPlatforms.filter((p) => p.subTags.includes("grocery")).length },
              { label: "E-Commerce & Parcel", filter: "E-Commerce Delivery" as FilterCategory, image: "/images/delivery/banner-parcel.jpg", count: deliveryPlatforms.filter((p) => p.subTags.includes("ecommerce")).length },
              { label: "Courier & Logistics", filter: "Courier Delivery" as FilterCategory, image: "/images/delivery/banner-courier.jpg", count: deliveryPlatforms.filter((p) => p.subTags.includes("courier")).length },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                className={`dp-cat-card ${category === item.filter ? "is-active" : ""}`}
                onClick={() => {
                  setCategory(item.filter);
                  scrollToId("all-platforms");
                }}
              >
                <img src={item.image} alt={item.label} loading="lazy" />
                <div className="dp-cat-scrim" aria-hidden="true" />
                <div className="dp-cat-copy">
                  <strong>{item.label}</strong>
                  <span>{item.count} platforms</span>
                </div>
              </button>
            ))}
          </div>

          <SectionHead
            eyebrow="Featured platforms"
            title="Delivery Windows & Opportunity Highlights"
            subtitle="Swipe or browse platform highlights across food, grocery, parcel, and weekend shifts."
          />
          <OfferBannerCarousel
            slides={bannerSlides}
            platforms={deliveryPlatforms}
            offers={nonExpiredOffers}
            onViewPlatform={setSelectedPlatformId}
          />
        </div>
      </section>

      {/* 4. Today's Delivery Offers */}
      <section className="section alt" id="todays-offers">
        <div className="container">
          <SectionHead
            eyebrow={`Today · ${formatIstDisplayDate(now)}`}
            title="Today's Delivery Offers & Rider Incentives"
            subtitle="Live incentive status calculated in Asia/Kolkata (IST). Expired offers are removed automatically."
          />

          {todaysOffers.length > 0 ? (
            <div className="dp-offer-grid">
              {todaysOffers.map((offer) => (
                <OfferCard
                  key={offer.offerId}
                  offer={offer}
                  platform={deliveryPlatforms.find((p) => p.id === offer.platformId)}
                  onSelectPlatform={setSelectedPlatformId}
                  nowMs={nowMs}
                />
              ))}
            </div>
          ) : (
            <div className="dp-honest-panel dp-app-hub">
              <div className="dp-app-hub-visual">
                <img
                  src="/images/delivery/banner-rider-app.jpg"
                  alt="Indian EV delivery rider checking smartphone mounted on electric scooter"
                  loading="lazy"
                />
              </div>
              <div className="dp-app-hub-body">
                <div className="dp-honest-top">
                  <span className="dp-honest-icon" aria-hidden="true">
                    <Info size={20} />
                  </span>
                  <div>
                    <h3>Check your official rider app for personalized offers.</h3>
                    <p>
                      No live public offer feed is connected right now. Delivery payouts,
                      peak surge multipliers, and daily milestone bonuses are personalized
                      inside authenticated rider apps by city zone and shift.
                    </p>
                  </div>
                </div>
                <div className="dp-honest-links">
                  {quickLaunchPlatforms.map((pf) => (
                    <a
                      key={pf.id}
                      href={pf.playStoreUrl ?? pf.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dp-quick-chip"
                    >
                      <PlatformLogo platform={pf} size="sm" />
                      <span>{pf.name}</span>
                      <Download size={12} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 5. All Delivery Applications + Sticky Filter Toolbar */}
      <section className="section" id="all-platforms">
        <div className="container">
          <SectionHead
            eyebrow="Platform directory"
            title="All Delivery Applications in Hyderabad"
            subtitle="Explore food, grocery, quick commerce, e-commerce, parcel, and courier platforms. Direct vs third-party logistics registration is clearly noted."
          />

          <div className="dp-filter-bar" role="search" aria-label="Search and filter delivery apps and offers">
            <div className="dp-filter-row">
              <div className="search-input dp-search">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search apps, offers, or Hyderabad areas..."
                  aria-label="Search apps, offers, or Hyderabad areas"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <select
                className="input-control dp-select"
                aria-label="Filter by Hyderabad area"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
              >
                <option value="All areas">All Hyderabad areas</option>
                {areaNames.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <input
                type="number"
                min={0}
                step={10}
                className="input-control dp-min-input"
                placeholder="Min ₹ incentive"
                aria-label="Minimum incentive amount in rupees"
                value={minIncentive}
                onChange={(e) => setMinIncentive(e.target.value)}
              />

              <select
                className="input-control dp-select"
                aria-label="Sort applications"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              >
                <option value="recommended">Sort: Direct first</option>
                <option value="name">Sort: A – Z</option>
                <option value="areas">Sort: Most areas</option>
              </select>

              {hasFilters && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={clearFilters}
                >
                  <X size={13} aria-hidden="true" /> Clear all
                </button>
              )}
            </div>

            <div className="dp-filter-pills">
              <div className="dp-chip-scroll" role="group" aria-label="Category filters">
                <span className="dp-filter-tag">
                  <Filter size={12} aria-hidden="true" /> Category
                </span>
                {categoryFilters.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`dp-filter-chip ${category === c ? "is-active" : ""}`}
                    aria-pressed={category === c}
                    onClick={() => setCategory(c)}
                  >
                    {c === "All" ? "All Applications" : c}
                  </button>
                ))}
              </div>

              <div className="dp-chip-scroll" role="group" aria-label="Offer date and timing filters">
                {dateFilters.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`dp-filter-chip is-subtle ${dateFilter === d.id ? "is-active" : ""}`}
                    aria-pressed={dateFilter === d.id}
                    onClick={() => setDateFilter(d.id)}
                  >
                    {d.label}
                  </button>
                ))}
                {slotFilters.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`dp-filter-chip is-subtle ${slotFilter === s.id ? "is-active" : ""}`}
                    aria-pressed={slotFilter === s.id}
                    onClick={() => setSlotFilter(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="dp-results-meta">
            <span>
              Showing <strong>{filteredPlatforms.length}</strong> of{" "}
              {deliveryPlatforms.length} delivery platforms
              {nonExpiredOffers.length > 0 && ` · ${filteredOffers.length} matching verified offers`}
            </span>
            <span className="dp-independent-note">
              Independent directory — no official affiliation implied.
            </span>
          </div>

          {filteredPlatforms.length > 0 ? (
            <div className="dp-platform-grid">
              {filteredPlatforms.map((pf) => {
                const pfOfferCount = nonExpiredOffers.filter(
                  (o) => o.platformId === pf.id,
                ).length;
                return (
                  <article
                    key={pf.id}
                    className={`dp-platform-card ${
                      pf.registrationMode === "acquired" ? "is-acquired" : ""
                    }`}
                    style={
                      {
                        "--platform-accent": pf.accent,
                      } as React.CSSProperties
                    }
                  >
                    {pf.coverImage && (
                      <div className="dp-platform-cover">
                        <img
                          src={pf.coverImage}
                          alt={`${pf.name} — ${pf.category}`}
                          loading="lazy"
                        />
                        <div className="dp-platform-cover-scrim" aria-hidden="true" />
                        <span
                          className={`dp-reg-badge dp-reg-badge--${pf.registrationMode} dp-cover-badge`}
                        >
                          {pf.registrationLabel}
                        </span>
                      </div>
                    )}

                    <div className="dp-platform-body">
                      <div className="dp-platform-top">
                        <div className="dp-platform-head">
                          <PlatformLogo platform={pf} />
                          <div>
                            <h3>{pf.name}</h3>
                            <span className="dp-platform-cat">{pf.category}</span>
                          </div>
                        </div>
                      </div>

                      <p className="dp-platform-desc">{pf.description}</p>

                      <div className="dp-platform-info">
                        <div>
                          <small>Current rider offers</small>
                          <strong>
                            {pfOfferCount > 0
                              ? `${pfOfferCount} verified offer(s)`
                              : "Check official rider app"}
                          </strong>
                        </div>
                        <div>
                          <small>Peak earning hours</small>
                          <strong>{pf.peakWindows[0]}</strong>
                        </div>
                        <div>
                          <small>Hyderabad coverage</small>
                          <strong>{pf.availabilityNote}</strong>
                        </div>
                      </div>

                      <div className="dp-platform-stamp">
                        <span>
                          <CheckCircle2 size={12} aria-hidden="true" /> Updated{" "}
                          {pf.lastVerified}
                        </span>
                      </div>

                      <div className="dp-platform-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setSelectedPlatformId(pf.id)}
                        >
                          View Offers
                        </button>
                        {pf.playStoreUrl ? (
                          <a
                            href={pf.playStoreUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-sm"
                            title={`Download ${pf.name} on Google Play`}
                          >
                            <Download size={13} aria-hidden="true" />
                            Get App
                          </a>
                        ) : (
                          <a
                            href={pf.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-sm"
                          >
                            Official Site
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="dp-empty-box">
              <Search size={24} aria-hidden="true" />
              <h3>No delivery platforms match your filters</h3>
              <p>Try clearing the search query or selecting a broader Hyderabad area.</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={clearFilters}
              >
                Clear All Filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 6. Highest Earning Opportunities (same payout type comparison only) */}
      <section className="section alt" id="top-earning">
        <div className="container">
          <SectionHead
            eyebrow="Apples-to-apples comparison"
            title="Top Earning Opportunities Today"
            subtitle="Compare verified offers strictly within the same payout type — block payouts are never mixed with single-order payouts."
          />

          <div className="dp-payout-tabs" role="tablist" aria-label="Payout type comparison">
            {payoutTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={selectedPayoutTab === t.id}
                className={`dp-payout-tab ${selectedPayoutTab === t.id ? "is-active" : ""}`}
                onClick={() => setSelectedPayoutTab(t.id)}
              >
                <TrendingUp size={14} aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <p className="dp-tab-help">
            <Info size={13} aria-hidden="true" />{" "}
            {payoutTabs.find((t) => t.id === selectedPayoutTab)?.help}
          </p>

          {topOffersByPayout.length > 0 ? (
            <div className="dp-offer-grid">
              {topOffersByPayout.map((offer) => (
                <OfferCard
                  key={offer.offerId}
                  offer={offer}
                  platform={deliveryPlatforms.find((p) => p.id === offer.platformId)}
                  onSelectPlatform={setSelectedPlatformId}
                  nowMs={nowMs}
                />
              ))}
            </div>
          ) : (
            <div className="dp-honest-panel is-compact">
              <div className="dp-honest-top">
                <span className="dp-honest-icon" aria-hidden="true">
                  <Flame size={19} />
                </span>
                <div>
                  <h3>No verified {payoutTabs.find((t) => t.id === selectedPayoutTab)?.label.toLowerCase()} offers published yet</h3>
                  <p>
                    Check your official rider app for personalized offers. Verified
                    offers added from authorized feeds will automatically rank here.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 7. Interactive Delivery Offer Calendar */}
      <section className="section" id="offer-calendar">
        <div className="container">
          <SectionHead
            eyebrow="Plan your week"
            title="Delivery Offers Calendar"
            subtitle="Switch between monthly and weekly views to inspect verified offers by date (Asia/Kolkata time zone)."
          />
          <OfferCalendar
            todayKey={todayKey}
            offers={nonExpiredOffers}
            platforms={deliveryPlatforms}
            onSelectPlatform={setSelectedPlatformId}
          />
        </div>
      </section>

      {/* 8. Peak Delivery Earning Hours */}
      <section className="section alt" id="peak-hours">
        <div className="container">
          <SectionHead
            eyebrow="24-hour guide"
            title="Peak Delivery Earning Hours"
            subtitle="General suggested shift windows across food, grocery, parcel, and courier deliveries."
          />
          <PeakHoursSection
            windows={peakWindows}
            currentHourIst={ist.hour}
            todayKey={todayKey}
          />
        </div>
      </section>

      {/* 9. High-Demand Hyderabad Delivery Locations */}
      <section className="section" id="high-demand-areas">
        <div className="container">
          <SectionHead
            eyebrow="Hyderabad map"
            title="Find Your Next Delivery Hotspot"
            subtitle="Explore 19 suggested delivery corridors alongside nearby EV Rental Hub stations."
          />
          <HotspotsSection
            areas={hyderabadAreas}
            hubs={db.hubs}
            selectedAreaName={selectedHotspot}
            onSelectArea={setSelectedHotspot}
          />
        </div>
      </section>

      {/* 10. Weekend & Festival Offers (Hidden when no verified campaigns exist) */}
      {campaignOffers.length > 0 && (
        <section className="section alt" id="seasonal-campaigns">
          <div className="container">
            <SectionHead
              eyebrow="Special campaigns"
              title="Weekend & Festival Offers"
              subtitle="Verified seasonal and weekend delivery campaigns with confirmed dates."
            />
            <div className="dp-offer-grid">
              {campaignOffers.map((offer) => (
                <OfferCard
                  key={offer.offerId}
                  offer={offer}
                  platform={deliveryPlatforms.find((p) => p.id === offer.platformId)}
                  onSelectPlatform={setSelectedPlatformId}
                  nowMs={nowMs}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 11. Explore Upcoming Offers */}
      <section className="section alt" id="upcoming-offers">
        <div className="container">
          <SectionHead
            eyebrow="Coming up"
            title="Explore Upcoming Offers"
            subtitle="Verified offers scheduled after today in Asia/Kolkata (IST)."
          />
          {upcomingOffers.length > 0 ? (
            <div className="dp-offer-grid">
              {upcomingOffers.map((offer) => (
                <OfferCard
                  key={offer.offerId}
                  offer={offer}
                  platform={deliveryPlatforms.find((p) => p.id === offer.platformId)}
                  onSelectPlatform={setSelectedPlatformId}
                  nowMs={nowMs}
                />
              ))}
            </div>
          ) : (
            <div className="dp-honest-panel is-compact">
              <div className="dp-honest-top">
                <span className="dp-honest-icon" aria-hidden="true">
                  <Sparkles size={19} />
                </span>
                <div>
                  <h3>No verified upcoming campaigns scheduled yet</h3>
                  <p>
                    Check your official rider app for upcoming weekend boosts and
                    festival incentives in Hyderabad, or revisit the offer calendar.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => scrollToId("offer-calendar")}
                >
                  Open Calendar <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 12. Rent an EV Bike CTA */}
      <section className="section">
        <div className="container">
          <div className="contact-banner">
            <div>
              <div className="eyebrow">Ready to ride and earn?</div>
              <h2>Rent an EV Bike Built for Hyderabad Shifts</h2>
              <p>
                Browse available electric scooters and cargo-ready bikes near your
                preferred delivery corridor.
              </p>
            </div>
            <div className="row">
              <Link to="/bikes" className="btn btn-primary btn-lg">
                Rent an EV Bike <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/pricing"
                className="btn btn-ghost btn-lg dp-hero-ghost"
              >
                <Clock3 size={15} aria-hidden="true" /> View Plans
              </Link>
            </div>
          </div>
          <p className="dp-disclaimer">
            EV Rental Hub is an independent EV rental service and is not officially
            affiliated with any delivery platform listed on this page. Platform offers
            are personalized inside each official rider application.
          </p>
        </div>
      </section>

      {/* Platform Details Modal */}
      <PlatformModal
        platform={selectedPlatform}
        offers={nonExpiredOffers}
        onClose={() => setSelectedPlatformId(null)}
      />
    </div>
  );
}
