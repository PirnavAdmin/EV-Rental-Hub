import { useMemo, useState } from "react";
import { BatteryCharging, Clock3, Info, MapPin, Navigation } from "lucide-react";
import MapView, { type MapMarker } from "../../../components/MapView";
import type { Hub } from "../../../data/seed";
import type { HyderabadArea } from "./types";
import { haversineKm } from "./timeUtils";

export function HotspotsSection({
  areas,
  hubs,
  selectedAreaName,
  onSelectArea,
}: {
  areas: HyderabadArea[];
  hubs: Hub[];
  selectedAreaName: string;
  onSelectArea: (areaName: string) => void;
}) {
  const [zone, setZone] = useState("All");
  const zones = useMemo(
    () => ["All", ...new Set(areas.map((a) => a.zone))],
    [areas],
  );

  const visibleAreas = useMemo(
    () => (zone === "All" ? areas : areas.filter((a) => a.zone === zone)),
    [areas, zone],
  );

  const activeArea =
    areas.find((a) => a.name === selectedAreaName) ?? visibleAreas[0] ?? areas[0];

  const getNearestHub = (lat: number, lng: number) => {
    if (!hubs.length) return null;
    let best = hubs[0];
    let bestDist = haversineKm(lat, lng, best.lat, best.lng);
    for (const h of hubs.slice(1)) {
      const dist = haversineKm(lat, lng, h.lat, h.lng);
      if (dist < bestDist) {
        best = h;
        bestDist = dist;
      }
    }
    return { hub: best, km: bestDist };
  };

  const markers = useMemo<MapMarker[]>(() => {
    const areaMarkers: MapMarker[] = visibleAreas.map((a) => ({
      id: `area-${a.id}`,
      lat: a.lat,
      lng: a.lng,
      title: a.name,
      subtitle: `${a.zone} Hyderabad · Suggested delivery area`,
      type: a.name === activeArea?.name ? "available" : "rider",
      details: [
        `Peak windows: ${a.peakTimings}`,
        `Suggested apps: ${a.suggestedPlatforms.slice(0, 3).join(", ")}`,
      ],
    }));
    const hubMarkers: MapMarker[] = hubs.map((h) => ({
      id: `hub-${h.id}`,
      lat: h.lat,
      lng: h.lng,
      title: h.name,
      subtitle: `${h.area} · ${h.status} · EV Rental & Swap Hub`,
      type: "hub",
      href: "#/hubs",
      linkLabel: "Open hub details",
    }));
    return [...hubMarkers, ...areaMarkers];
  }, [visibleAreas, hubs, activeArea?.name]);

  return (
    <div className="dp-hotspot-shell">
      <div className="dp-peak-note">
        <Info size={14} aria-hidden="true" />
        <span>
          Real-time order demand feeds are not connected. These <strong>{areas.length} Hyderabad corridors</strong> are
          shown as <strong>suggested delivery areas</strong> alongside nearby EV Rental Hub stations.
        </span>
      </div>

      <div className="dp-chip-scroll" role="group" aria-label="Filter Hyderabad zones">
        {zones.map((z) => (
          <button
            key={z}
            type="button"
            className={`dp-filter-chip ${zone === z ? "is-active" : ""}`}
            aria-pressed={zone === z}
            onClick={() => setZone(z)}
          >
            {z === "All" ? "All Zones" : z}
          </button>
        ))}
      </div>

      <div className="dp-hotspot-map-wrap">
        <MapView
          markers={markers}
          center={[activeArea.lat, activeArea.lng]}
          zoom={12}
          height={410}
        />
        <div className="dp-map-caption">
          <span>
            <MapPin size={13} aria-hidden="true" /> Focused: <strong>{activeArea.name}</strong> ({activeArea.zone})
          </span>
          <span>
            <BatteryCharging size={13} aria-hidden="true" /> {hubs.length} EV swap hubs shown
          </span>
        </div>
      </div>

      <div className="dp-area-grid">
        {visibleAreas.map((area) => {
          const nearest = getNearestHub(area.lat, area.lng);
          const isActive = area.name === activeArea?.name;
          return (
            <article
              key={area.id}
              className={`dp-area-card ${isActive ? "is-active" : ""}`}
            >
              <div className="dp-area-top">
                <div>
                  <h3>{area.name}</h3>
                  <small>{area.zone} Hyderabad · {area.areaFocus}</small>
                </div>
                <span className="dp-suggested-pill">Suggested area</span>
              </div>

              <div className="dp-area-platforms">
                {area.suggestedPlatforms.map((name) => (
                  <span key={name}>{name}</span>
                ))}
              </div>

              <div className="dp-area-meta">
                <span>
                  <Clock3 size={12} aria-hidden="true" /> {area.peakTimings}
                </span>
                {nearest && (
                  <span>
                    <BatteryCharging size={12} aria-hidden="true" />
                    Nearest hub: {nearest.hub.area} ({nearest.km.toFixed(1)} km)
                  </span>
                )}
              </div>

              <div className="dp-area-foot">
                <span className="dp-area-demand-note">Check live demand in-app</span>
                <button
                  type="button"
                  className={`btn ${isActive ? "btn-primary" : "btn-ghost"} btn-sm`}
                  onClick={() => onSelectArea(area.name)}
                >
                  <Navigation size={12} aria-hidden="true" /> View Location
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
