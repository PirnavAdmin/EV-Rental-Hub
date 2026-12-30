import { Link } from "react-router-dom";
import { BatteryCharging, Clock3, Heart, Route, Trash2 } from "lucide-react";
import { BikeImage, measure } from "../../../components/bikes";
import { StatusBadge } from "../../../components/ui";
import { money } from "../../../context/CustomerPaymentsContext";
import type { CustomerBike } from "../../../services/customerApi";

export function RecentlyViewedBikes({
  recentIds,
  bikes,
  favoriteIds,
  onToggleFavorite,
  onClear,
}: {
  recentIds: string[];
  bikes: CustomerBike[];
  favoriteIds?: string[];
  onToggleFavorite?: (bikeId: string) => void;
  onClear: () => void;
}) {
  const items = recentIds
    .map((id) => bikes.find((b) => b.id === id))
    .filter((b): b is CustomerBike => !!b);

  if (!items.length) return null;

  const favSet = new Set(favoriteIds ?? []);

  return (
    <section className="cw-recent-section" aria-labelledby="recent-bikes-heading">
      <div className="cw-recent-head">
        <div>
          <h3 id="recent-bikes-heading">
            <Clock3 size={15} aria-hidden="true" /> Recently Viewed Bikes
          </h3>
          <small>Last {items.length} unique bikes you inspected</small>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>
          <Trash2 size={13} aria-hidden="true" /> Clear History
        </button>
      </div>

      <div className="cw-recent-grid">
        {items.map((bike) => {
          const isFav = favSet.has(bike.id);
          return (
            <article key={bike.id} className="cw-recent-card">
              <div className="cw-recent-media">
                <BikeImage src={bike.image} alt={bike.name} />
                {onToggleFavorite && (
                  <button
                    type="button"
                    className={`cw-fav-btn ${isFav ? "is-active" : ""}`}
                    aria-pressed={isFav}
                    aria-label={isFav ? `Remove ${bike.name}` : `Save ${bike.name}`}
                    onClick={() => onToggleFavorite(bike.id)}
                  >
                    <Heart size={13} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="cw-recent-body">
                <div className="between">
                  <strong>{bike.name}</strong>
                  <StatusBadge status={bike.status} />
                </div>
                <small className="muted">
                  {bike.brand} {bike.model}
                </small>
                <div className="cw-recent-meta">
                  <span>
                    <BatteryCharging size={12} aria-hidden="true" />{" "}
                    {measure(bike.battery, "%")}
                  </span>
                  <span>
                    <Route size={12} aria-hidden="true" />{" "}
                    {measure(bike.range, " km")}
                  </span>
                </div>
                <div className="between" style={{ marginTop: 4 }}>
                  <b>{money(bike.daily)}/day</b>
                  <Link
                    to={`/bikes/${encodeURIComponent(bike.id)}`}
                    className="btn btn-ghost btn-sm"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
