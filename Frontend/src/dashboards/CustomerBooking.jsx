import { lazy, Suspense, useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BatteryCharging,
  Bike,
  CalendarDays,
  Check,
  Clock3,
  Info,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  WalletCards,
  Zap,
  Crown,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { Badge, BikeImg, Modal } from "../components/ui";
import { HOME_LINEUP_IMAGES } from "../data/bikes";
import { getMembership, MEMBERSHIP_PLANS } from "../data/membership";

const BikeAvailabilityMap = lazy(
  () => import("../components/BikeAvailabilityMap"),
);

const PURPOSES = [
  "Office Transportation",
  "College Transportation",
  "Personal Use",
  "Business Purpose",
  "Food Delivery",
  "Parcel Delivery",
  "Other",
];

const localDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const returnDateFor = (pickup, duration, plan = "Weekly") => {
  if (!pickup) return "";
  const date = new Date(`${pickup}T12:00:00`);
  const days =
    plan === "Daily"
      ? Number(duration) || 1
      : plan === "Monthly"
        ? (Number(duration) || 1) * 30
        : (Number(duration) || 1) * 7;
  date.setDate(date.getDate() + days);
  return localDate(date);
};

const formatDate = (value) => {
  if (!value) return "Choose a pickup date";
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatPrice = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

export default function CustomerBooking({ view }) {
  const {
    bikes,
    setBikes,
    hubs,
    bookings,
    setBookings,
    swapReservations,
    setSwapReservations,
    customers,
    memberships,
    user,
    toast,
  } = useApp();
  const [searchParams] = useSearchParams();
  const me = customers.find((customer) => customer.id === user.cid);
  const today = localDate(new Date());
  const membership = getMembership(memberships, user.cid);
  const memberPlan = MEMBERSHIP_PLANS[membership.plan];
  const available = bikes.filter((bike) => bike.status === "Available");
  const requestedBike = searchParams.get("bikeId");
  const defaultBike = available.some((bike) => bike.id === requestedBike)
    ? requestedBike
    : "";
  const [area, setArea] = useState("All areas");
  const [query, setQuery] = useState("");
  const [maxWeekly, setMaxWeekly] = useState("");
  const [minBattery, setMinBattery] = useState(0);
  const [minRange, setMinRange] = useState(0);
  const [sortBy, setSortBy] = useState("recommended");
  const [tripDistance, setTripDistance] = useState(25);
  const [cancel, setCancel] = useState(null);
  const [compareOne, setCompareOne] = useState("");
  const [compareTwo, setCompareTwo] = useState("");
  const [swapHubId, setSwapHubId] = useState("");
  const [swapDate, setSwapDate] = useState(() => localDate(new Date()));
  const [swapTime, setSwapTime] = useState("09:00 AM");
  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      bikeId: defaultBike,
      pickup: localDate(new Date()),
      plan: "Weekly",
      duration: 1,
      purpose: PURPOSES[0],
    },
  });
  const selectedBikeId = watch("bikeId");
  const pickup = watch("pickup");
  const plan = watch("plan") || "Weekly";
  const duration = Number(watch("duration")) || 1;
  const bike = bikes.find((entry) => entry.id === selectedBikeId);
  const returnDate = returnDateFor(pickup, duration, plan);
  const unitRate = bike
    ? plan === "Daily"
      ? bike.weekly / 7
      : plan === "Monthly"
        ? bike.weekly * 4
        : bike.weekly
    : 0;
  const rent = bike ? Math.round(duration * unitRate) : 0;
  const discountedRent = Math.round(rent * (1 - memberPlan.discount / 100));
  const discountedDeposit = bike
    ? Math.round(bike.deposit * (1 - memberPlan.depositDiscount / 100))
    : 0;
  const total = bike ? discountedRent + discountedDeposit : 0;
  const mine = bookings.filter((booking) => booking.cid === user.cid);
  const areas = [...new Set(available.map((entry) => entry.location))].sort();
  const visibleBikes = available
    .filter((entry) => {
      const matchesArea = area === "All areas" || entry.location === area;
      const matchesQuery = `${entry.brand} ${entry.model} ${entry.reg}`
        .toLowerCase()
        .includes(query.trim().toLowerCase());
      const matchesBudget =
        maxWeekly === "" || entry.weekly <= Number(maxWeekly);
      return (
        matchesArea &&
        matchesQuery &&
        matchesBudget &&
        entry.battery >= Number(minBattery) &&
        entry.battery >= Number(minRange)
      );
    })
    .sort((first, second) => {
      if (sortBy === "price-low") return first.weekly - second.weekly;
      if (sortBy === "price-high") return second.weekly - first.weekly;
      if (sortBy === "battery") return second.battery - first.battery;
      return 0;
    });
  const rangeFor = (entry) =>
    Math.round(Math.max(0, Math.min(100, Number(entry.battery) || 0)));
  const estimatedRange = bike ? rangeFor(bike) : 0;
  const estimatedBatteryUse = Math.ceil(tripDistance);
  const tripRecommendations = [...visibleBikes]
    .sort((first, second) => {
      const firstRange = rangeFor(first);
      const secondRange = rangeFor(second);
      const firstFits = firstRange >= tripDistance;
      const secondFits = secondRange >= tripDistance;
      if (firstFits !== secondFits) return firstFits ? -1 : 1;
      if (firstFits) return first.weekly - second.weekly;
      return secondRange - firstRange || first.weekly - second.weekly;
    })
    .slice(0, 3);
  const hubTargetArea = bike?.location || (area !== "All areas" ? area : "");
  const swapHubs = hubs
    .filter((hub) => hub.status !== "Closed" && Number(hub.stock) > 0)
    .sort((first, second) => {
      const firstMatches = first.area === hubTargetArea;
      const secondMatches = second.area === hubTargetArea;
      if (firstMatches !== secondMatches) return firstMatches ? -1 : 1;
      return Number(second.stock) - Number(first.stock);
    });
  const selectedSwapHub =
    swapHubs.find((hub) => hub.id === swapHubId) || swapHubs[0];
  const mineSwapReservations = swapReservations.filter(
    (reservation) => reservation.cid === user.cid,
  );

  const chooseBike = useCallback(
    (bikeId) =>
      setValue("bikeId", bikeId, { shouldValidate: true, shouldDirty: true }),
    [setValue],
  );

  const reserveSwap = () => {
    if (!bike) return toast("Choose a bike before requesting a swap slot");
    if (!selectedSwapHub)
      return toast("There are no sample swap hubs available to select");
    if (swapDate < today)
      return toast("Swap date cannot be in the past");
    const alreadyRequested = swapReservations.some(
      (reservation) =>
        reservation.cid === user.cid &&
        reservation.hubId === selectedSwapHub.id &&
        reservation.date === swapDate &&
        reservation.time === swapTime &&
        ["Requested", "Confirmed"].includes(reservation.status),
    );
    if (alreadyRequested)
      return toast("You already have a request for this hub and time");

    setSwapReservations((current) => [
      {
        id: `SW-${Date.now()}`,
        cid: user.cid,
        bikeId: bike.id,
        bikeLabel: `${bike.brand} ${bike.model}`,
        hubId: selectedSwapHub.id,
        hubName: selectedSwapHub.name,
        hubArea: selectedSwapHub.area,
        date: swapDate,
        time: swapTime,
        charge: Number(selectedSwapHub.charge) || 0,
        status: "Requested",
        createdAt: new Date().toISOString(),
      },
      ...current,
    ]);
    toast("Battery swap request sent for admin review");
  };

  const cancelSwapRequest = (reservationId) => {
    setSwapReservations((current) =>
      current.map((reservation) =>
        reservation.id === reservationId
          ? { ...reservation, status: "Cancelled" }
          : reservation,
      ),
    );
    toast("Swap request cancelled");
  };

  const submit = (data) => {
    const fresh = bikes.find((entry) => entry.id === data.bikeId);
    if (!fresh || fresh.status !== "Available")
      return toast("That bike is no longer available");
    if (
      new Date(`${data.pickup}T00:00:00`) <
      new Date(`${localDate(new Date())}T00:00:00`)
    ) {
      return toast("Pickup date cannot be in the past");
    }
    if (
      bookings.some(
        (booking) =>
          booking.bikeId === data.bikeId && booking.status === "Pending",
      )
    ) {
      return toast("Duplicate booking blocked");
    }

    const rentalDuration = Number(data.duration);
    const rentalPlan = data.plan;
    const rentalWeeks = Math.ceil(
      (rentalPlan === "Daily"
        ? rentalDuration
        : rentalPlan === "Monthly"
          ? rentalDuration * 30
          : rentalDuration * 7) / 7,
    );
    const estimatedReturn = returnDateFor(
      data.pickup,
      rentalDuration,
      rentalPlan,
    );
    const rate =
      rentalPlan === "Daily"
        ? fresh.weekly / 7
        : rentalPlan === "Monthly"
          ? fresh.weekly * 4
          : fresh.weekly;
    const grossRent = Math.round(rentalDuration * rate);
    const memberRent = Math.round(
      grossRent * (1 - memberPlan.discount / 100),
    );
    const memberDeposit = Math.round(
      fresh.deposit * (1 - memberPlan.depositDiscount / 100),
    );
    const estimatedTotal = memberRent + memberDeposit;
    setBookings([
      ...bookings,
      {
        id: `BK-${Date.now() % 100000}`,
        cid: user.cid,
        ...data,
        plan: rentalPlan,
        duration: rentalDuration,
        weeks: rentalWeeks,
        reg: fresh.reg,
        brand: fresh.brand,
        model: fresh.model,
        location: fresh.location,
        weekly: fresh.weekly,
        rent: memberRent,
        originalRent: grossRent,
        memberDiscount: grossRent - memberRent,
        deposit: memberDeposit,
        originalDeposit: fresh.deposit,
        priority: memberPlan.priorityBooking,
        membershipPlan: memberPlan.name,
        returnDate: estimatedReturn,
        total: estimatedTotal,
        status: "Pending",
      },
    ]);
    setBikes(
      bikes.map((entry) =>
        entry.id === data.bikeId ? { ...entry, status: "Booked" } : entry,
      ),
    );
    toast(
      memberPlan.priorityBooking
        ? "Priority booking request submitted"
        : "Booking request submitted",
    );
    reset({
      bikeId: "",
      pickup: localDate(new Date()),
      plan: "Weekly",
      duration: 1,
      purpose: PURPOSES[0],
    });
  };

  const confirmCancel = () => {
    setBookings(
      bookings.map((booking) =>
        booking.id === cancel.id
          ? { ...booking, status: "Cancelled", cancelledAt: today }
          : booking,
      ),
    );
    const hasOtherHold = bookings.some(
      (booking) =>
        booking.id !== cancel.id &&
        booking.bikeId === cancel.bikeId &&
        ["Pending", "Confirmed", "Active"].includes(booking.status),
    );
    if (!hasOtherHold)
      setBikes(
        bikes.map((entry) =>
          entry.id === cancel.bikeId && entry.status === "Booked"
            ? { ...entry, status: "Available" }
            : entry,
        ),
      );
    toast("Booking cancelled");
    setCancel(null);
  };
  const comparedBikes = [compareOne, compareTwo]
    .map((id) => bikes.find((entry) => entry.id === id))
    .filter(Boolean);

  return (
    <div className="booking-page">
      {view !== "bookings" && (
        <>
          <header className="booking-hero">
            <div className="booking-hero-copy">
              <span className="booking-eyebrow">
                <Zap size={14} fill="currentColor" /> YOUR NEXT RIDE STARTS HERE
              </span>
              <h1>Book your electric ride.</h1>
              <p>
                Pick a bike, choose your dates, and we’ll prepare a clear
                estimate before you send your request.
              </p>
              <div className="booking-trust-row">
                <span>
                  <ShieldCheck size={15} /> Secure demo flow
                </span>
                <span>
                  <WalletCards size={15} /> No online payment
                </span>
              </div>
            </div>
            <div className="booking-hero-mark" aria-hidden="true">
              <Bike size={62} strokeWidth={1.2} />
              <span>EV</span>
            </div>
          </header>

          <div className="booking-stepper" aria-label="Booking steps">
            <div className="booking-step active">
              <span>01</span>
              <div>
                <b>Choose a bike</b>
                <small>Explore available rides</small>
              </div>
            </div>
            <i />
            <div className={`booking-step ${bike ? "active" : ""}`}>
              <span>02</span>
              <div>
                <b>Set your dates</b>
                <small>Pick a duration</small>
              </div>
            </div>
            <i />
            <div className={`booking-step ${bike ? "active" : ""}`}>
              <span>03</span>
              <div>
                <b>Review estimate</b>
                <small>Send your request</small>
              </div>
            </div>
            <div className="booking-kyc">
              <span>KYC status</span>
              <Badge s={me?.kyc || "Pending"} />
            </div>
          </div>

          <section className="booking-choose">
            <div className="booking-section-heading">
              <div>
                <span className="section-kicker">STEP 01 · YOUR RIDE</span>
                <h2>Choose your bike</h2>
                <p>Select a ride to see its rental estimate.</p>
              </div>
              <span className="booking-count">
                <Bike size={15} /> {visibleBikes.length} available
              </span>
            </div>

            <div className="booking-filters">
              <label className="booking-search">
                <Search size={16} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search brand, model or plate"
                  aria-label="Search available bikes"
                />
              </label>
              <label className="booking-area-filter">
                <MapPin size={16} />
                <select
                  value={area}
                  onChange={(event) => setArea(event.target.value)}
                  aria-label="Filter by pickup area"
                >
                  <option>All areas</option>
                  {areas.map((location) => (
                    <option key={location}>{location}</option>
                  ))}
                </select>
              </label>
              <label className="booking-filter-control">
                <SlidersHorizontal size={15} />
                <span>Up to</span>
                <select
                  value={maxWeekly}
                  onChange={(event) => setMaxWeekly(event.target.value)}
                  aria-label="Maximum weekly budget"
                >
                  <option value="">Any budget</option>
                  <option value="1500">₹1,500 / week</option>
                  <option value="2000">₹2,000 / week</option>
                  <option value="2500">₹2,500 / week</option>
                </select>
              </label>
              <label className="booking-filter-control">
                <BatteryCharging size={15} />
                <span>Battery</span>
                <select
                  value={minBattery}
                  onChange={(event) => setMinBattery(event.target.value)}
                  aria-label="Minimum battery level"
                >
                  <option value="0">Any level</option>
                  <option value="50">50% or more</option>
                  <option value="80">80% or more</option>
                  <option value="90">90% or more</option>
                </select>
              </label>
              <label className="booking-filter-control">
                <Zap size={14} />
                <span>Range*</span>
                <select
                  value={minRange}
                  onChange={(event) => setMinRange(event.target.value)}
                  aria-label="Minimum estimated range in kilometers"
                >
                  <option value="0">Any range</option>
                  <option value="50">50 km or more</option>
                  <option value="80">80 km or more</option>
                  <option value="90">90 km or more</option>
                </select>
              </label>
              <label className="booking-filter-control booking-sort-filter">
                <span>Sort</span>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  aria-label="Sort available bikes"
                >
                  <option value="recommended">Recommended</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                  <option value="battery">Battery: highest</option>
                </select>
              </label>
            </div>
            <p className="booking-filter-note">
              * Range filters use the same rough demo estimate shown below.
            </p>

            <div className="booking-map-estimator">
              <section className="booking-map-panel">
                <div className="booking-map-heading">
                  <div>
                    <span className="section-kicker">MAP VIEW · DEMO DATA</span>
                    <h3>Nearby available bikes</h3>
                  </div>
                  <span>{visibleBikes.length} shown</span>
                </div>
                {visibleBikes.length ? (
                  <Suspense
                    fallback={
                      <div className="booking-map-empty">Loading map...</div>
                    }
                  >
                    <BikeAvailabilityMap
                      bikes={visibleBikes}
                      selectedBikeId={selectedBikeId}
                      onSelect={chooseBike}
                    />
                  </Suspense>
                ) : (
                  <div className="booking-map-empty">
                    Adjust your filters to see available bikes on the map.
                  </div>
                )}
                <p className="booking-map-note">
                  Sample coordinates and availability only; not live vehicle
                  tracking. Map tiles require an internet connection.
                </p>
              </section>
              <section className="booking-range-panel">
                <span className="section-kicker">PLAN YOUR JOURNEY</span>
                <h3>Find a bike for your distance</h3>
                <label className="booking-trip-input">
                  Planned trip distance
                  <span>
                    <input
                      type="number"
                      min="1"
                      max="300"
                      value={tripDistance}
                      onChange={(event) =>
                        setTripDistance(
                          Math.min(
                            300,
                            Math.max(1, Number(event.target.value) || 1),
                          ),
                        )
                      }
                    />
                    km
                  </span>
                </label>
                {tripRecommendations.length ? (
                  <div className="booking-recommendations">
                    <b>Best matches for your trip</b>
                    {tripRecommendations.map((entry) => {
                      const range = rangeFor(entry);
                      return (
                        <button
                          type="button"
                          className={`booking-recommendation${entry.id === selectedBikeId ? " selected" : ""}`}
                          key={entry.id}
                          onClick={() => chooseBike(entry.id)}
                        >
                          <span>
                            <strong>
                              {entry.brand} {entry.model}
                            </strong>
                            <small>
                              {range >= tripDistance
                                ? `${range - tripDistance} km estimated range remaining`
                                : `Needs a swap · ${range} km estimated range`}
                            </small>
                          </span>
                          <span className="booking-recommendation-fit">
                            {range >= tripDistance ? "Fits trip" : "Swap"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p>No available bikes match the current filters.</p>
                )}
                {bike ? (
                  <>
                    <p>
                      Current selection: <b>{bike.brand} {bike.model}</b>
                    </p>
                    <div className="booking-range-stat">
                      <BatteryCharging size={18} />
                      <strong>~{estimatedRange} km</strong>
                      <span>estimated range remaining</span>
                    </div>
                    <div
                      className={`booking-range-result${tripDistance <= estimatedRange ? " in-range" : " out-of-range"}`}
                      role="status"
                    >
                      {tripDistance <= estimatedRange
                        ? "Estimated within range"
                        : "Trip may need a battery swap"}
                      <small>
                        About {estimatedBatteryUse}% of the notional 100 km
                        full-charge range
                      </small>
                    </div>
                  </>
                ) : (
                  <p>Select a recommendation or a bike below to check its range.</p>
                )}
                <small className="booking-range-disclaimer">
                  Rough demo estimate: 100 km at full charge, scaled by the
                  displayed battery percentage. Actual range varies by model,
                  rider, route, and conditions.
                </small>
              </section>
            </div>

            <section className="booking-swap-panel">
              <div className="booking-swap-heading">
                <div>
                  <span className="section-kicker">BATTERY SWAP · DEMO REQUEST</span>
                  <h3>Reserve a swap slot</h3>
                  <p>
                    {hubTargetArea
                      ? `Hubs in ${hubTargetArea} are listed first where available.`
                      : "Choose a bike to prioritize hubs in its pickup area."}
                  </p>
                </div>
                <BatteryCharging size={22} />
              </div>
              <div className="booking-swap-fields">
                <label>
                  Swap hub
                  <select
                    value={selectedSwapHub?.id || ""}
                    onChange={(event) => setSwapHubId(event.target.value)}
                    disabled={!swapHubs.length}
                  >
                    {!swapHubs.length && (
                      <option value="">No sample hub slots</option>
                    )}
                    {swapHubs.map((hub) => (
                      <option key={hub.id} value={hub.id}>
                        {hub.area}
                        {hub.area === hubTargetArea ? " · pickup area" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    min={today}
                    value={swapDate}
                    onChange={(event) => setSwapDate(event.target.value)}
                  />
                </label>
                <label>
                  Time slot
                  <select
                    value={swapTime}
                    onChange={(event) => setSwapTime(event.target.value)}
                  >
                    {[
                      "09:00 AM",
                      "11:00 AM",
                      "01:00 PM",
                      "03:00 PM",
                      "05:00 PM",
                      "07:00 PM",
                    ].map((time) => (
                      <option key={time}>{time}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="btn primary"
                  onClick={reserveSwap}
                  disabled={!bike || !selectedSwapHub}
                >
                  Request swap slot <ArrowRight size={15} />
                </button>
              </div>
              {selectedSwapHub && (
                <p className="booking-swap-hub-note">
                  {selectedSwapHub.name} · {selectedSwapHub.hours} · Sample
                  charge ₹{selectedSwapHub.charge}/swap
                </p>
              )}
              <p className="booking-swap-disclaimer">
                Requests are saved in this browser for admin review. Hub stock
                and slots are sample data; no battery is held or confirmed.
              </p>
            </section>

            {visibleBikes.length ? (
              <div className="booking-bike-grid">
                {visibleBikes.map((entry, index) => {
                  const isSelected = entry.id === selectedBikeId;
                  const lineupImage =
                    HOME_LINEUP_IMAGES[index % HOME_LINEUP_IMAGES.length];
                  return (
                    <button
                      type="button"
                      key={entry.id}
                      className={`booking-bike-card${isSelected ? " selected" : ""}`}
                      onClick={() => chooseBike(entry.id)}
                      aria-pressed={isSelected}
                    >
                      <span className="booking-select-indicator">
                        {isSelected && <Check size={13} />}
                      </span>
                      <BikeImg
                        src={lineupImage.src}
                        label={lineupImage.label}
                      />
                      <span className="booking-bike-info">
                        <span className="booking-bike-topline">
                          <small>{entry.brand}</small>
                          <span>
                            <BatteryCharging size={13} /> {entry.battery}%
                          </span>
                        </span>
                        <b>{entry.model}</b>
                        <span className="booking-bike-location">
                          <MapPin size={13} /> {entry.location}
                        </span>
                        <span className="booking-bike-price">
                          <strong>{formatPrice(entry.weekly)}</strong>
                          <small> / week</small>
                          <span>{formatPrice(entry.deposit)} deposit</span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="booking-empty">
                <Search size={22} />
                <b>No bikes match that search</b>
                <span>Try another model or pickup area.</span>
                <button
                  type="button"
                  onClick={() => {
                    setArea("All areas");
                    setQuery("");
                    setMaxWeekly("");
                    setMinBattery(0);
                    setMinRange(0);
                    setSortBy("recommended");
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
            {errors.bikeId && (
              <p className="err booking-error">{errors.bikeId.message}</p>
            )}
            {visibleBikes.length > 0 && (
              <div className="customer-compare">
                <label>
                  Compare a bike
                  <select
                    value={compareOne}
                    onChange={(event) => setCompareOne(event.target.value)}
                  >
                    <option value="">Select a bike</option>
                    {available.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.brand} {entry.model} · {entry.reg}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  With
                  <select
                    value={compareTwo}
                    onChange={(event) => setCompareTwo(event.target.value)}
                  >
                    <option value="">Select a bike</option>
                    {available
                      .filter((entry) => entry.id !== compareOne)
                      .map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.brand} {entry.model} · {entry.reg}
                        </option>
                      ))}
                  </select>
                </label>
              </div>
            )}
            {comparedBikes.length > 0 && (
              <div className="card tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Bike</th>
                      <th>Registration</th>
                      <th>Battery</th>
                      <th>Condition</th>
                      <th>Weekly rent</th>
                      <th>Deposit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparedBikes.map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          {entry.brand} {entry.model}
                        </td>
                        <td>{entry.reg}</td>
                        <td>{entry.battery}%</td>
                        <td>{entry.status}</td>
                        <td>{formatPrice(entry.weekly)}</td>
                        <td>{formatPrice(entry.deposit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <form className="booking-details" onSubmit={handleSubmit(submit)}>
            <div className="booking-form-main">
              <div className="booking-section-heading">
                <div>
                  <span className="section-kicker">STEP 02 · YOUR PLAN</span>
                  <h2>Set up your rental</h2>
                  <p>Choose when you need the bike and how long you’ll ride.</p>
                </div>
              </div>

              <input
                type="hidden"
                {...register("bikeId", {
                  required: "Choose a bike to continue",
                })}
              />

              <div className="booking-fields">
                <label className="booking-field">
                  <span>
                    <CalendarDays size={15} /> Pickup date
                  </span>
                  <input
                    type="date"
                    min={localDate(new Date())}
                    {...register("pickup", {
                      required: "Choose a pickup date",
                      validate: (value) =>
                        value >= localDate(new Date()) ||
                        "Pickup date cannot be in the past",
                    })}
                  />
                  {errors.pickup && (
                    <small className="err">{errors.pickup.message}</small>
                  )}
                </label>
                <label className="booking-field">
                  <span>
                    <Clock3 size={15} /> Rental plan
                  </span>
                  <select
                    {...register("plan", { required: "Choose a rental plan" })}
                  >
                    <option>Daily</option>
                    <option>Weekly</option>
                    <option>Monthly</option>
                  </select>
                </label>
                <label className="booking-field">
                  <span>
                    <Clock3 size={15} /> Rental duration
                  </span>
                  <span className="booking-weeks-input">
                    <input
                      type="number"
                      min="1"
                      max={
                        plan === "Daily" ? 180 : plan === "Monthly" ? 12 : 26
                      }
                      {...register("duration", {
                        required: "Choose a rental duration",
                        valueAsNumber: true,
                        min: {
                          value: 1,
                          message: "Minimum rental is one unit",
                        },
                        max: {
                          value:
                            plan === "Daily"
                              ? 180
                              : plan === "Monthly"
                                ? 12
                                : 26,
                          message: "Rental duration exceeds the allowed limit",
                        },
                      })}
                    />
                    <small>
                      {plan === "Daily"
                        ? "days"
                        : plan === "Monthly"
                          ? "months"
                          : "weeks"}
                    </small>
                  </span>
                  {errors.duration && (
                    <small className="err">{errors.duration.message}</small>
                  )}
                </label>
                <label className="booking-field booking-purpose">
                  <span>
                    <Bike size={15} /> What will you use it for?
                  </span>
                  <select
                    {...register("purpose", {
                      required: "Choose a rental purpose",
                    })}
                  >
                    {PURPOSES.map((purpose) => (
                      <option key={purpose}>{purpose}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="booking-pickup-note">
                <MapPin size={16} />
                <span>
                  <b>Pickup area</b>
                  <small>
                    {bike?.location || "Choose a bike to see its pickup area"}
                  </small>
                </span>
                <span className="booking-note-tag">
                  Pickup details confirmed after request
                </span>
              </div>
              {memberPlan.priorityBooking && (
                <div className="booking-member-note">
                  <Crown size={16} />
                  <span>
                    <b>{memberPlan.name} priority booking</b>
                    <small>Your request will be flagged for priority handling.</small>
                  </span>
                </div>
              )}
              <div className="booking-demo-notice">
                <Info size={16} />
                <span>
                  Demo booking only. Your request is saved in this browser; no
                  payment is collected.
                </span>
              </div>
            </div>

            <aside className="booking-summary">
              <span className="section-kicker">STEP 03 · YOUR ESTIMATE</span>
              <h3>Booking summary</h3>
              {bike ? (
                <div className="booking-summary-bike">
                  <div>
                    <b>
                      {bike.brand} {bike.model}
                    </b>
                    <small>
                      {bike.reg} · {bike.location}
                    </small>
                  </div>
                  <span>
                    <Check size={14} /> Selected
                  </span>
                </div>
              ) : (
                <p className="booking-summary-placeholder">
                  Select a bike above to see your estimate.
                </p>
              )}
              <div className="booking-summary-dates">
                <span>
                  <small>PICKUP</small>
                  <b>{formatDate(pickup)}</b>
                </span>
                <ArrowRight size={15} />
                <span>
                  <small>EST. RETURN</small>
                  <b>{formatDate(returnDate)}</b>
                </span>
              </div>
              <div className="booking-cost-lines">
                <span>
                  <small>
                    Rent · {duration}{" "}
                    {plan === "Daily"
                      ? duration === 1
                        ? "day"
                        : "days"
                      : plan === "Monthly"
                        ? duration === 1
                          ? "month"
                          : "months"
                        : duration === 1
                          ? "week"
                          : "weeks"}
                  </small>
                  <b>{formatPrice(discountedRent)}</b>
                </span>
                {memberPlan.discount > 0 && (
                  <span className="booking-member-discount">
                    <small>{memberPlan.name} member discount ({memberPlan.discount}%)</small>
                    <b>−{formatPrice(rent - discountedRent)}</b>
                  </span>
                )}
                <span>
                  <small>Refundable deposit</small>
                  <b>{formatPrice(discountedDeposit)}</b>
                </span>
                {memberPlan.depositDiscount > 0 && (
                  <span className="booking-member-discount">
                    <small>Member deposit reduction ({memberPlan.depositDiscount}%)</small>
                    <b>−{formatPrice((bike?.deposit || 0) - discountedDeposit)}</b>
                  </span>
                )}
              </div>
              <div className="booking-total">
                <span>
                  <b>Estimated total</b>
                  <small>Due at pickup · demo estimate</small>
                </span>
                <strong>{formatPrice(total)}</strong>
              </div>
              <button
                type="submit"
                className="btn primary booking-submit"
                disabled={!bike || isSubmitting}
              >
                Send booking request <ArrowRight size={16} />
              </button>
              <p className="booking-summary-footnote">
                <ShieldCheck size={14} /> No payment required to request a bike.
              </p>
            </aside>
          </form>
        </>
      )}

      {view !== "browse" && (
        <section className="booking-history">
          <div className="booking-section-heading">
            <div>
              <span className="section-kicker">YOUR ACTIVITY</span>
              <h2>My booking requests</h2>
              <p>Track the requests you’ve sent from this demo account.</p>
            </div>
            <span className="booking-count">
              {mine.length} {mine.length === 1 ? "request" : "requests"}
            </span>
          </div>
          {mine.length === 0 ? (
            <div className="booking-history-empty">
              <span>
                <CalendarDays size={20} />
              </span>
              <div>
                <b>No bookings yet</b>
                <small>
                  Your booking requests will appear here after you submit one.
                </small>
              </div>
            </div>
          ) : (
            <div className="booking-history-list">
              {[...mine].reverse().map((booking) => (
                <article className="booking-history-card" key={booking.id}>
                  <span className="booking-history-icon">
                    <Bike size={18} />
                  </span>
                  <div className="booking-history-name">
                    <b>
                      {booking.brand
                        ? `${booking.brand} ${booking.model}`
                        : booking.reg}
                    </b>
                    <small>
                      {booking.id} · {booking.reg}
                    </small>
                    {booking.priority && (
                      <small className="booking-priority-tag">
                        <Crown size={11} /> {booking.membershipPlan} priority
                      </small>
                    )}
                  </div>
                  <div className="booking-history-dates">
                    <small>RENTAL DATES</small>
                    <b>
                      {formatDate(booking.pickup)} –{" "}
                      {formatDate(booking.returnDate)}
                    </b>
                    <small>
                      {booking.plan || "Weekly"} ·{" "}
                      {booking.duration || booking.weeks || 1}
                    </small>
                  </div>
                  <div className="booking-history-price">
                    <small>ESTIMATE</small>
                    <b>{formatPrice(booking.total)}</b>
                  </div>
                  <Badge s={booking.status} />
                  {booking.status === "Pending" && booking.pickup >= today && (
                    <button
                      className="btn sm danger"
                      onClick={() => setCancel(booking)}
                    >
                      Cancel booking
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
      {view !== "browse" && (
        <section className="booking-history">
          <div className="booking-section-heading">
            <div>
              <span className="section-kicker">BATTERY SWAP ACTIVITY</span>
              <h2>My swap requests</h2>
              <p>Check the review status of your sample hub requests.</p>
            </div>
            <span className="booking-count">
              {mineSwapReservations.length}{" "}
              {mineSwapReservations.length === 1 ? "request" : "requests"}
            </span>
          </div>
          {mineSwapReservations.length ? (
            <div className="booking-swap-list">
              {mineSwapReservations.map((reservation) => (
                <article className="booking-swap-reservation" key={reservation.id}>
                  <span className="booking-history-icon">
                    <BatteryCharging size={18} />
                  </span>
                  <div>
                    <b>{reservation.hubName || reservation.hubArea}</b>
                    <small>
                      {reservation.bikeLabel} · {reservation.id}
                    </small>
                  </div>
                  <div>
                    <small>SWAP SLOT</small>
                    <b>
                      {formatDate(reservation.date)} · {reservation.time}
                    </b>
                  </div>
                  <div>
                    <small>DEMO CHARGE</small>
                    <b>{formatPrice(reservation.charge)}</b>
                  </div>
                  <Badge s={reservation.status} />
                  {["Requested", "Confirmed"].includes(reservation.status) &&
                    reservation.date >= today && (
                      <button
                        className="btn sm danger"
                        onClick={() => cancelSwapRequest(reservation.id)}
                      >
                        Cancel request
                      </button>
                    )}
                </article>
              ))}
            </div>
          ) : (
            <div className="booking-history-empty">
              <span>
                <BatteryCharging size={20} />
              </span>
              <div>
                <b>No swap requests yet</b>
                <small>
                  Choose a bike and request a sample hub time slot from Browse
                  bikes.
                </small>
              </div>
            </div>
          )}
        </section>
      )}
      {cancel && (
        <Modal title="Cancel booking" onClose={() => setCancel(null)}>
          <p>
            Cancel your request for{" "}
            <b>
              {cancel.brand} {cancel.model}
            </b>{" "}
            on {cancel.reg}? This releases the bike if no other booking is
            holding it.
          </p>
          <div className="row">
            <button className="btn danger" onClick={confirmCancel}>
              Confirm cancellation
            </button>
            <button className="btn" onClick={() => setCancel(null)}>
              Keep booking
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
