import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapMarkerType = "technician" | "hub" | "available" | "rented" | "rider" | "customer" | "maintenance" | "reserved" | "bike";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  type?: MapMarkerType;
  href?: string;
  linkLabel?: string;
  details?: string[];
  image?: string;
}

const pinLabels: Record<MapMarkerType, string> = {
  technician: "Service technician", reserved: "Reserved bike", bike: "Bike", hub: "Charging hub", available: "Available bike", rented: "Rented bike", rider: "Delivery rider", customer: "Customer point", maintenance: "Maintenance",
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c] as string);

export default function MapView({
  markers, height = 380, center = [17.4435, 78.39], zoom = 12, route, className = "", compact = false, onSelect, fleetView = false, resetView,
}: {
  fleetView?: boolean;
  resetView?: number;
  onSelect?: (lat:number, lng:number) => void;
  markers: MapMarker[]; height?: number | string; center?: [number, number]; zoom?: number; route?: [number, number][]; className?: string; compact?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      center: fleetView && markers.length ? [markers[0].lat, markers[0].lng] : center,
      zoom,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: true,
    });
    mapRef.current = map;
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    return () => {
      try {
        map.stop();
        map.off();
        map.remove();
      } catch {
        /* Leaflet may already be disposed during a route transition. */
      }
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onSelect) return;
    const choose = ({ latlng }: L.LeafletMouseEvent) => {
      const point = latlng.wrap();
      onSelect(+point.lat.toFixed(6), +point.lng.toFixed(6));
    };
    map.on("click", choose);
    return () => { map.off("click", choose); };
  }, [onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;
    group.clearLayers();
    const bounds: L.LatLngExpression[] = [];
    markers.forEach((m) => {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng) || Math.abs(m.lat) > 90 || Math.abs(m.lng) > 180) return;
      const type = m.type || "hub";
      const icon = L.divIcon({
        className: "ev-map-marker",
        html: `<div class="map-pin map-pin-${type}" title="${esc(pinLabels[type])}"><span></span></div>`,
        iconSize: [28, 34],
        iconAnchor: [14, 34],
        popupAnchor: [0, -30],
      });
      const directions = `https://www.openstreetmap.org/directions?to=${m.lat}%2C${m.lng}`;
      const popup = `
        <div class="map-popup">
          <div class="map-popup-type"><span class="map-popup-dot pin-bg-${type}"></span>${esc(pinLabels[type])}</div>
          <strong>${esc(m.title)}</strong>
          ${m.subtitle ? `<p>${esc(m.subtitle)}</p>` : ""}
          ${m.image && /^(?:https?:\/\/|\/images\/)/i.test(m.image) ? `<img src="${esc(m.image)}" alt="" referrerpolicy="no-referrer" />` : ""}
          ${m.details?.map(line => `<div>${esc(line)}</div>`).join("") ?? ""}
          <div class="map-popup-links">
            <a href="${directions}" target="_blank" rel="noopener noreferrer">Directions ↗</a>
            ${m.href ? `<a href="${esc(m.href)}">${esc(m.linkLabel || "View details")}</a>` : ""}
          </div>
        </div>`;
      L.marker([m.lat, m.lng], { icon, title: m.title }).bindPopup(popup, fleetView ? { maxHeight: 290, maxWidth: 245 } : {}).addTo(group);
      bounds.push([m.lat, m.lng]);
    });
    if (route && route.length > 1) {
      L.polyline(route, { color: "#EAB308", weight: 4, opacity: 0.9, dashArray: "8 9" }).addTo(group);
      route.forEach((p) => bounds.push(p));
    }
    if (bounds.length && !onSelect) map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 14, animate: false });
    else if (fleetView && !bounds.length) map.setView(center, zoom, { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers, route, onSelect, resetView, fleetView]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (markers.length && !onSelect) return;
    map.setView(center, zoom, { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center[0], center[1], zoom]);

  return (
    <div className={`map-frame ${compact ? "compact" : ""} ${className}`} style={{ height }}>
      <div ref={containerRef} className="leaflet-map" aria-label="Interactive location map" />
      <div hidden={!!onSelect} style={onSelect ? {display:"none"} : undefined} className="map-legend">
        <span><i className="lg-yellow" /> Hub</span>
        <span><i className="lg-green" /> Available</span>
        {fleetView ? <>
          <span><i className="pin-bg-rented" /> Rented</span>
          <span><i className="pin-bg-reserved" /> Reserved</span>
          <span><i className="lg-red" /> Maintenance</span>
          <span><i className="pin-bg-bike" /> Unknown</span>
        </> : <>
          <span><i className="lg-dark" /> Rented</span>
          <span><i className="lg-red" /> Attention</span>
        </>}
      </div>
    </div>
  );
}
