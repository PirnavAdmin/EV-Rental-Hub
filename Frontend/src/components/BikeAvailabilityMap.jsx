import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const HYDERABAD_CENTER = [17.438, 78.43];

export default function BikeAvailabilityMap({
  bikes,
  selectedBikeId,
  onSelect,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: HYDERABAD_CENTER,
      zoom: 11,
      scrollWheelZoom: false,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;
    markersRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!markersRef.current || !mapRef.current) return;
    markersRef.current.clearLayers();

    bikes.forEach((bike) => {
      const latitude = Number(bike.latitude);
      const longitude = Number(bike.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

      const isSelected = bike.id === selectedBikeId;
      const marker = L.marker([latitude, longitude], {
        icon: L.divIcon({
          className: "",
          html: `<div class="bike-map-marker${isSelected ? " selected" : ""}" aria-hidden="true"></div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 30],
          popupAnchor: [0, -28],
        }),
      });
      const popup = L.DomUtil.create("div", "availability-map-popup");
      const title = L.DomUtil.create("strong", "", popup);
      title.textContent = `${bike.brand} ${bike.model}`;
      const details = L.DomUtil.create("span", "", popup);
      details.textContent = `${bike.location} · ${bike.battery}% battery`;
      marker.bindPopup(popup);
      marker.on("click", () => onSelect(bike.id));
      marker.addTo(markersRef.current);
    });

    if (bikes.length) {
      const points = bikes
        .filter(
          (bike) =>
            Number.isFinite(Number(bike.latitude)) &&
            Number.isFinite(Number(bike.longitude)),
        )
        .map((bike) => [Number(bike.latitude), Number(bike.longitude)]);
      if (points.length > 1) {
        mapRef.current.fitBounds(points, { padding: [28, 28], maxZoom: 13 });
      } else if (points.length === 1) {
        mapRef.current.setView(points[0], 13);
      }
    }
  }, [bikes, onSelect, selectedBikeId]);

  return (
    <div
      ref={containerRef}
      className="availability-map"
      role="region"
      aria-label="Map of sample available bike locations in Hyderabad"
    />
  );
}
