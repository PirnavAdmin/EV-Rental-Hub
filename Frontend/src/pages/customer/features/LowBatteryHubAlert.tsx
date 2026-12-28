import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BatteryCharging,
  Clock3,
  MapPin,
  Navigation,
} from "lucide-react";
import { useApp } from "../../../context/AppContext";
import type { Hub } from "../../../data/seed";

function distKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function LowBatteryHubAlert({
  battery,
  ratedRange,
  fallbackHubId,
}: {
  battery?: number | null;
  ratedRange?: number | null;
  fallbackHubId?: string | null;
}) {
  const { db } = useApp();
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [manualArea, setManualArea] = useState("");
  const [denied, setDenied] = useState(false);

  const hubAreas = useMemo(
    () => [...new Set(db.hubs.map((h) => h.area))],
    [db.hubs],
  );

  const nearest = useMemo<{ hub: Hub; km: number | null } | null>(() => {
    if (!db.hubs.length) return null;
    if (coords) {
      let best = db.hubs[0];
      let bestDist = distKm(coords.lat, coords.lng, best.lat, best.lng);
      for (const h of db.hubs.slice(1)) {
        const d = distKm(coords.lat, coords.lng, h.lat, h.lng);
        if (d < bestDist) {
          best = h;
          bestDist = d;
        }
      }
      return { hub: best, km: bestDist };
    }
    if (manualArea) {
      const h = db.hubs.find((x) => x.area === manualArea);
      if (h) return { hub: h, km: null };
    }
    if (fallbackHubId) {
      const h = db.hubs.find(
        (x) =>
          x.id.toLowerCase() === fallbackHubId.toLowerCase() ||
          x.area.toLowerCase() === fallbackHubId.toLowerCase(),
      );
      if (h) return { hub: h, km: null };
    }
    return { hub: db.hubs[0], km: null };
  }, [db.hubs, coords, manualArea, fallbackHubId]);

  if (battery == null || battery >= 30) return null;

  const isCritical = battery < 15;
  const estRange =
    ratedRange && ratedRange > 0 ? Math.round((ratedRange * battery) / 100) : null;

  const askLocation = () => {
    if (!navigator.geolocation) {
      setDenied(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setDenied(false);
      },
      () => setDenied(true),
      { timeout: 6000 },
    );
  };

  return (
    <div
      className={`cw-lowbat-alert ${isCritical ? "is-critical" : ""}`}
      role="alert"
    >
      <div className="cw-lowbat-head">
        <span className="cw-lowbat-icon" aria-hidden="true">
          <AlertTriangle size={18} />
        </span>
        <div>
          <h3>{isCritical ? "Critical Battery Alert" : "Battery Running Low"}</h3>
          <p>
            Your reported battery level is <strong>{battery}%</strong>
            {estRange != null ? ` (est. ~${estRange} km remaining)` : ""}.{" "}
            {isCritical
              ? "Stop in a safe location and arrange charging or support rather than continuing to ride."
              : "Consider visiting a nearby compatible EV battery swap hub."}
          </p>
        </div>
      </div>

      {nearest && (
        <div className="cw-lowbat-hub">
          <div>
            <strong>
              <BatteryCharging size={13} aria-hidden="true" /> {nearest.hub.name}
            </strong>
            <small>
              <MapPin size={11} aria-hidden="true" /> {nearest.hub.address}
            </small>
            <small>
              <Clock3 size={11} aria-hidden="true" /> {nearest.hub.hours}
              {nearest.km != null
                ? ` · ~${nearest.km.toFixed(1)} km away`
                : " · Demo hub data — confirm live availability"}
            </small>
          </div>
          <div className="cw-lowbat-actions">
            <a
              href={`https://www.openstreetmap.org/directions?to=${nearest.hub.lat}%2C${nearest.hub.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-sm"
            >
              <Navigation size={13} aria-hidden="true" /> Get Directions
            </a>
            <Link to="/customer/hubs" className="btn btn-ghost btn-sm">
              Explore Hubs
            </Link>
            {!coords && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={askLocation}
              >
                Use My Location
              </button>
            )}
          </div>
        </div>
      )}

      {denied && (
        <label className="cw-lowbat-manual">
          <span>Location unavailable — select area manually:</span>
          <select
            value={manualArea}
            onChange={(e) => setManualArea(e.target.value)}
          >
            <option value="">Choose area</option>
            {hubAreas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
