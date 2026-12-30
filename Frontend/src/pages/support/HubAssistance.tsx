import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BatteryCharging, Clock3, MapPin, Navigation, Phone } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { translate, type Language } from "../helpText";

export function HubAssistance({ lang }: { lang: Language }) {
  const { db } = useApp();
  const t = translate(lang);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(db.hubs[0]?.id ?? "");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return db.hubs;
    return db.hubs.filter((h) =>
      `${h.name} ${h.area} ${h.address}`.toLowerCase().includes(q),
    );
  }, [db.hubs, query]);

  const hub =
    filtered.find((h) => h.id === selectedId) ?? filtered[0] ?? db.hubs[0];

  if (!db.hubs.length) return null;

  return (
    <section className="card card-pad sup-hub-section" aria-labelledby="sup-hub-heading">
      <div className="sup-section-head">
        <div>
          <h3 id="sup-hub-heading">
            <MapPin size={16} aria-hidden="true" /> {t("hubHelpTitle")}
          </h3>
          <small>
            Prototype hub directory — confirm live operating hours &amp; swap stock before
            travelling.
          </small>
        </div>
        <input
          type="search"
          className="input-control sup-hub-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Hyderabad hub or area..."
          aria-label="Search nearby EV hub"
        />
      </div>

      {filtered.length > 0 ? (
        <div className="sup-hub-picker">
          <select
            className="input-control"
            aria-label="Select Hyderabad hub"
            value={hub?.id ?? ""}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {filtered.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} · {h.area}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="muted small">No hubs match &ldquo;{query}&rdquo;.</p>
      )}

      {hub && (
        <div className="sup-hub-card">
          <div className="sup-hub-info">
            <strong>
              <BatteryCharging size={15} aria-hidden="true" /> {hub.name}
            </strong>
            <p>{hub.address}</p>
            <div className="sup-hub-meta">
              <span>
                <Phone size={12} aria-hidden="true" /> {hub.contact}
              </span>
              <span>
                <Clock3 size={12} aria-hidden="true" /> {hub.hours}
              </span>
              <span>Demo swap count: {hub.swapAvailable}</span>
            </div>
          </div>

          <div className="sup-hub-actions">
            <a
              href={`tel:${hub.contact.replace(/\s+/g, "")}`}
              className="btn btn-primary btn-sm"
            >
              <Phone size={13} aria-hidden="true" /> {t("callHub")}
            </a>
            <a
              href={`https://www.openstreetmap.org/directions?to=${hub.lat}%2C${hub.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost btn-sm"
            >
              <Navigation size={13} aria-hidden="true" /> {t("directions")}
            </a>
            <Link to="/customer/hubs" className="btn btn-ghost btn-sm">
              {t("hubDetails")}
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
