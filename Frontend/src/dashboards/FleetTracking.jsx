import { useMemo, useState } from "react";
import {
  BatteryCharging,
  Bike,
  MapPin,
  Navigation,
  Search,
  UserRound,
  Zap,
} from "lucide-react";
import { Battery, Badge, BikeImg } from "../components/ui";
import { customers, deliveryPersons } from "../data/people";
import { useApp } from "../context/AppContext";

const MAP_BOUNDS = { west: 78.3, east: 78.61, south: 17.36, north: 17.55 };
const FILTERS = [
  "All bikes",
  "Available",
  "Rented",
  "Booked",
  "Charging",
  "Needs attention",
];

const pinPosition = (bike) => {
  const longitude = Number(bike.longitude) || MAP_BOUNDS.west;
  const latitude = Number(bike.latitude) || MAP_BOUNDS.south;
  return {
    left: `${((longitude - MAP_BOUNDS.west) / (MAP_BOUNDS.east - MAP_BOUNDS.west)) * 100}%`,
    top: `${((MAP_BOUNDS.north - latitude) / (MAP_BOUNDS.north - MAP_BOUNDS.south)) * 100}%`,
  };
};

const mapLink = (bike) =>
  `https://www.openstreetmap.org/?mlat=${bike.latitude}&mlon=${bike.longitude}#map=14/${bike.latitude}/${bike.longitude}`;

export default function FleetTracking() {
  const { bikes } = useApp();
  const [filter, setFilter] = useState("All bikes");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");

  const annotatedBikes = useMemo(
    () =>
      bikes.map((bike) => {
        const customer = bike.renterCid
          ? customers.find((entry) => entry.id === bike.renterCid)
          : null;
        const attendant = deliveryPersons.find(
          (entry) => entry.id === bike.rider,
        );
        return {
          ...bike,
          person: customer || attendant,
          personLabel: customer ? "Current renter" : "Assigned fleet contact",
          personName: customer?.name || attendant?.name || "Not assigned",
          personMobile: customer?.mobile || attendant?.mobile || "",
        };
      }),
    [bikes],
  );

  const displayedBikes = annotatedBikes.filter((bike) => {
    const matchesFilter =
      filter === "All bikes" ||
      (filter === "Needs attention"
        ? bike.battery < 25 ||
          bike.status === "Under Maintenance" ||
          bike.status === "Battery Replacement Required"
        : bike.status === filter);
    const searchText =
      `${bike.id} ${bike.reg} ${bike.brand} ${bike.model} ${bike.location} ${bike.personName}`.toLowerCase();
    return matchesFilter && searchText.includes(query.trim().toLowerCase());
  });
  const selectedBike =
    displayedBikes.find((bike) => bike.id === selectedId) || displayedBikes[0];
  const availableCount = bikes.filter(
    (bike) => bike.status === "Available",
  ).length;
  const rentedCount = bikes.filter((bike) => bike.status === "Rented").length;
  const lowBatteryCount = bikes.filter((bike) => bike.battery < 25).length;
  const fleetKmPerDay = bikes.length
    ? Math.round(
        bikes.reduce((sum, bike) => sum + (Number(bike.avgKmPerDay) || 0), 0) /
          bikes.length,
      )
    : 0;

  return (
    <div className="fleet-tracking">
      <header className="fleet-heading">
        <div>
          <span className="fleet-eyebrow">
            <MapPin size={14} /> FLEET OPERATIONS · HYDERABAD
          </span>
          <h1>Bike location & usage</h1>
          <p>
            Review bike availability, approximate location, battery, and demo
            usage details.
          </p>
        </div>
        <span className="fleet-demo-label">
          <Zap size={14} /> SAMPLE DATA · NOT LIVE GPS
        </span>
      </header>

      <section className="fleet-stats" aria-label="Fleet overview">
        <article>
          <span className="fleet-stat-icon">
            <Bike size={17} />
          </span>
          <span>
            <b>{bikes.length}</b>
            <small>Total fleet</small>
          </span>
        </article>
        <article>
          <span className="fleet-stat-icon available">
            <MapPin size={17} />
          </span>
          <span>
            <b>{availableCount}</b>
            <small>Available for rent</small>
          </span>
        </article>
        <article>
          <span className="fleet-stat-icon rented">
            <UserRound size={17} />
          </span>
          <span>
            <b>{rentedCount}</b>
            <small>Currently rented</small>
          </span>
        </article>
        <article>
          <span className="fleet-stat-icon battery">
            <BatteryCharging size={17} />
          </span>
          <span>
            <b>{lowBatteryCount}</b>
            <small>Low battery (&lt;25%)</small>
          </span>
        </article>
        <article>
          <span className="fleet-stat-icon distance">
            <Navigation size={17} />
          </span>
          <span>
            <b>
              {fleetKmPerDay} <small>km</small>
            </b>
            <small>Avg fleet km / day</small>
          </span>
        </article>
      </section>

      <section className="fleet-map-section">
        <div className="fleet-section-title">
          <div>
            <h2>Fleet map</h2>
            <p>
              Area-level sample positions. Select a marker or use a bike card’s
              map button for details.
            </p>
          </div>
          <a
            className="fleet-map-link"
            href="https://www.openstreetmap.org/#map=12/17.44/78.44"
            target="_blank"
            rel="noreferrer"
          >
            Open map <Navigation size={13} />
          </a>
        </div>
        <div className="fleet-map">
          <iframe
            title="OpenStreetMap centered on Hyderabad"
            src="https://www.openstreetmap.org/export/embed.html?bbox=78.30%2C17.36%2C78.61%2C17.55&layer=mapnik"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
          <div className="fleet-map-pins" aria-label="Bike positions on map">
            {displayedBikes.map((bike, index) => (
              <button
                type="button"
                key={bike.id}
                className={`fleet-map-pin${bike.id === selectedBike?.id ? " active" : ""}${bike.status === "Available" ? " pin-available" : ""}`}
                style={{ ...pinPosition(bike), "--pin-order": index }}
                onClick={() => setSelectedId(bike.id)}
                aria-label={`${bike.reg}, ${bike.status}, ${bike.battery}% battery, ${bike.location}`}
                title={`${bike.reg} · ${bike.location}`}
              >
                <BatteryCharging size={13} />
              </button>
            ))}
          </div>
          {selectedBike && (
            <div className="fleet-map-selection">
              <span>
                <MapPin size={14} /> SELECTED BIKE
              </span>
              <b>{selectedBike.reg}</b>
              <small>
                {selectedBike.location} · {selectedBike.battery}% battery
              </small>
            </div>
          )}
          <div className="fleet-map-attribution">
            Map ©{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              OpenStreetMap contributors
            </a>{" "}
            · Approximate demo positions
          </div>
        </div>
      </section>

      <section className="fleet-bike-section">
        <div className="fleet-section-title fleet-list-title">
          <div>
            <h2>Bike details</h2>
            <p>Person assignments and operating metrics are sample data.</p>
          </div>
          <span className="fleet-result-count">
            {displayedBikes.length} bikes shown
          </span>
        </div>
        <div className="fleet-controls">
          <label className="fleet-search">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search bike number, location or person"
              aria-label="Search fleet"
            />
          </label>
          <div className="fleet-filter-list" aria-label="Filter bikes">
            {FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                className={filter === option ? "active" : ""}
                onClick={() => setFilter(option)}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {displayedBikes.length ? (
          <div className="fleet-bike-grid">
            {displayedBikes.map((bike) => (
              <article
                className={`fleet-bike-card${selectedBike?.id === bike.id ? " selected" : ""}`}
                key={bike.id}
              >
                <BikeImg src={bike.image} label={bike.imageLabel} />
                <div className="fleet-bike-card-head">
                  <button
                    type="button"
                    className="fleet-bike-card-select"
                    onClick={() => setSelectedId(bike.id)}
                    aria-label={`Select ${bike.reg} on map`}
                  >
                    <small>{bike.id}</small>
                    <b>{bike.reg}</b>
                  </button>
                  <Badge s={bike.status} />
                </div>
                <div className="fleet-bike-model">
                  {bike.brand} <b>{bike.model}</b>
                </div>
                <div className="fleet-bike-battery">
                  <div>
                    <span>
                      <BatteryCharging size={14} /> Battery charge
                    </span>
                    <b>{bike.battery}%</b>
                  </div>
                  <Battery pct={bike.battery} />
                </div>
                <div className="fleet-bike-location">
                  <MapPin size={14} />
                  <span>
                    <small>LAST REPORTED AREA</small>
                    <b>{bike.location}</b>
                  </span>{" "}
                  <a
                    href={mapLink(bike)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open map near ${bike.location}`}
                  >
                    <Navigation size={14} />
                  </a>
                </div>
                <div className="fleet-person">
                  <span className="fleet-person-avatar">
                    <UserRound size={15} />
                  </span>
                  <span>
                    <small>{bike.personLabel}</small>
                    <b>{bike.personName}</b>
                    <a
                      href={
                        bike.personMobile
                          ? `tel:${bike.personMobile.replace(/[^\d+]/g, "")}`
                          : undefined
                      }
                    >
                      {bike.personMobile || "No contact assigned"}
                    </a>
                  </span>
                </div>
                <div className="fleet-metrics">
                  <div>
                    <span className="swap-metric">
                      <BatteryCharging size={14} />
                    </span>
                    <b>{Number(bike.batterySwaps) || 0}</b>
                    <small>
                      Battery swaps
                      <br />
                      demo total
                    </small>
                  </div>
                  <div>
                    <span className="km-metric">
                      <Navigation size={14} />
                    </span>
                    <b>
                      {Number(bike.avgKmPerDay) || 0} <small>km</small>
                    </b>
                    <small>
                      Average distance
                      <br />
                      per day
                    </small>
                  </div>
                  <div>
                    <span className="odo-metric">
                      <Bike size={14} />
                    </span>
                    <b>{Number(bike.odo || 0).toLocaleString("en-IN")}</b>
                    <small>
                      Odometer
                      <br />
                      sample total km
                    </small>
                  </div>
                </div>
                <button
                  type="button"
                  className="fleet-card-map-action"
                  onClick={() => setSelectedId(bike.id)}
                >
                  <MapPin size={13} /> Show on map
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="fleet-empty">
            <Search size={21} />
            <b>No bikes match these filters</b>
            <span>Try a different status or search term.</span>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilter("All bikes");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>
      <p className="fleet-disclaimer">
        Operational fields, rider details, swap totals, daily distance, and map
        coordinates are illustrative demo data. They are not live tracking,
        verified rental assignments, or real-time measurements.
      </p>
    </div>
  );
}
