import { useApp } from "../context/AppContext";
import { Battery } from "../components/ui";

export default function BatteryMonitoring() {
  const { bikes, setBikes, toast } = useApp();
  const update = (id, v) => {
    const pct = Math.max(0, Math.min(100, +v || 0));
    setBikes(bikes.map((b) => (b.id === id ? { ...b, battery: pct } : b)));
  };
  return (
    <>
      <h2>Battery monitoring</h2>
      <p className="muted">
        Demo data entered manually. This is not live vehicle tracking.
      </p>
      <div className="grid">
        {bikes.map((b) => (
          <div key={b.id} className="card hover">
            <b>{b.reg}</b>
            <p className="muted">
              {b.brand} {b.model} · {b.location}
            </p>
            <Battery pct={b.battery} />
            <p className="muted">
              Health {b.health}% · Est. range {Math.round(b.battery * 0.8)} km ·{" "}
              {b.battery < 20
                ? "Swap needed now"
                : b.battery < 40
                  ? "Swap soon"
                  : "No swap needed"}
            </p>
            <label>Set battery %</label>
            <input
              type="number"
              min="0"
              max="100"
              value={b.battery}
              onChange={(e) => update(b.id, e.target.value)}
              onBlur={() => toast("Battery updated (demo)")}
            />
          </div>
        ))}
      </div>
    </>
  );
}
