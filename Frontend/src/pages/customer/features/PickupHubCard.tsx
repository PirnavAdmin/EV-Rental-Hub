import { useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Navigation, Phone, Clock3 } from "lucide-react";
import { useApp } from "../../../context/AppContext";
import MapView from "../../../components/MapView";
import type { Hub } from "../../../data/seed";

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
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

export function PickupHubCard({
  hubId,
  pickupDate,
  compact = false,
}: {
  hubId?: string | null;
  pickupDate?: string | null;
  compact?: boolean;
}) {
  const { db } = useApp();
  const [showMap, setShowMap] = useState(false);
  const [dist, setDist] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  const hub: Hub | undefined = hubId
    ? db.hubs.find(
        (h) =>
          h.id.toLowerCase() === hubId.toLowerCase() ||
          h.area.toLowerCase() === hubId.toLowerCase(),
      )
    : undefined;

  if (!hub) {
    return hubId ? (
      <div className="cw-hub-fallback">
        <MapPin size={14} aria-hidden="true" />
        <span>Hub {hubId} — detailed hub coordinates unavailable.</span>
      </div>
    ) : null;
  }

  const directionsUrl = `https://www.openstreetmap.org/directions?to=${hub.lat}%2C${hub.lng}`;

  const checkDistance = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDist(
          distanceKm(
            pos.coords.latitude,
            pos.coords.longitude,
            hub.lat,
            hub.lng,
          ),
        );
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 6000 },
    );
  };

  return (
    <div className={`cw-hub-card ${compact ? "is-compact" : ""}`}>
      <div className="cw-hub-top">
        <div>
          <small className="cw-hub-eyebrow">Pickup & Return Hub</small>
          <strong>{hub.name}</strong>
          <p className="cw-hub-addr">
            <MapPin size={12} aria-hidden="true" /> {hub.address}
          </p>
        </div>
        {dist != null && (
          <span className="cw-hub-dist">{dist.toFixed(1)} km away</span>
        )}
      </div>

      <div className="cw-hub-meta">
        <span>
          <Phone size={12} aria-hidden="true" /> {hub.contact}
        </span>
        <span>
          <Clock3 size={12} aria-hidden="true" /> {hub.hours}
        </span>
        {pickupDate && <span>Pickup: {pickupDate}</span>}
      </div>

      <div className="cw-hub-actions">
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary btn-sm"
        >
          <Navigation size={13} aria-hidden="true" /> Get Directions
        </a>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setShowMap((v) => !v)}
        >
          <MapPin size={13} aria-hidden="true" />{" "}
          {showMap ? "Hide Map" : "View on Map"}
        </button>
        {dist == null && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={locating}
            onClick={checkDistance}
          >
            {locating ? "Locating..." : "Distance"}
          </button>
        )}
        <Link to="/customer/hubs" className="link-btn">
          All hubs
        </Link>
      </div>

      {showMap && (
        <div className="cw-hub-map">
          <MapView
            markers={[
              {
                id: hub.id,
                lat: hub.lat,
                lng: hub.lng,
                title: hub.name,
                subtitle: hub.address,
                type: "hub",
              },
            ]}
            center={[hub.lat, hub.lng]}
            zoom={14}
            height={220}
            compact
          />
        </div>
      )}
    </div>
  );
}
