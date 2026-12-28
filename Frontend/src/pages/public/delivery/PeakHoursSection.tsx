import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Clock3, Info } from "lucide-react";
import type { DeliveryCategory, PeakWindow } from "./types";

const categoryOptions: ("All" | DeliveryCategory)[] = [
  "All",
  "Food Delivery",
  "Grocery & Quick Commerce",
  "E-Commerce & Parcel",
  "Courier & Logistics",
];

export function PeakHoursSection({
  windows,
  currentHourIst,
  todayKey,
}: {
  windows: PeakWindow[];
  currentHourIst: number;
  todayKey: string;
}) {
  const [category, setCategory] = useState<"All" | DeliveryCategory>("All");
  const [date, setDate] = useState(todayKey);

  const filtered = useMemo(
    () =>
      category === "All"
        ? windows
        : windows.filter((w) => w.categories.includes(category)),
    [windows, category],
  );

  const activeWindow = windows.find(
    (w) => currentHourIst >= w.startHour && currentHourIst < w.endHour,
  );

  return (
    <div className="dp-peak-shell">
      <div className="dp-peak-controls">
        <div className="dp-chip-scroll" role="group" aria-label="Filter peak hours by category">
          {categoryOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`dp-filter-chip ${category === opt ? "is-active" : ""}`}
              aria-pressed={category === opt}
              onClick={() => setCategory(opt)}
            >
              {opt}
            </button>
          ))}
        </div>
        <label className="dp-date-picker">
          <span>Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Select date for suggested windows"
          />
        </label>
      </div>

      <div className="dp-peak-note">
        <Info size={14} aria-hidden="true" />
        <span>
          These are <strong>general suggested delivery windows</strong>, not verified live
          order demand. Actual surge hours and incentives vary by zone inside each rider app.
        </span>
      </div>

      <div className="dp-peak-grid">
        <div className="dp-chart-card">
          <div className="dp-chart-head">
            <div>
              <h3>24-Hour Typical Delivery Windows</h3>
              <p>Relative schedule activity guide · {date}</p>
            </div>
            {activeWindow && date === todayKey && (
              <span className="dp-now-pill">
                <Clock3 size={12} aria-hidden="true" /> Now: {activeWindow.label}
              </span>
            )}
          </div>

          <div className="dp-chart-box">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={filtered}
                margin={{ top: 12, right: 8, left: -24, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  axisLine={{ stroke: "var(--border)" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--surface-2)", opacity: 0.6 }}
                  contentStyle={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    color: "var(--text)",
                    fontSize: 12,
                  }}
                  formatter={() => ["Suggested window", "Type"]}
                  labelFormatter={(label) => `Window: ${label}`}
                />
                <Bar dataKey="relativeIndex" radius={[8, 8, 2, 2]} maxBarSize={52}>
                  {filtered.map((entry) => {
                    const isCurrent =
                      date === todayKey && activeWindow?.id === entry.id;
                    return (
                      <Cell
                        key={entry.id}
                        fill={
                          isCurrent
                            ? "#16a34a"
                            : entry.relativeIndex >= 80
                              ? "#eab308"
                              : "#64748b"
                        }
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="dp-chart-legend">
            <span>
              <i style={{ background: "#16a34a" }} /> Current IST window
            </span>
            <span>
              <i style={{ background: "#eab308" }} /> Higher typical focus
            </span>
            <span>
              <i style={{ background: "#64748b" }} /> Standard window
            </span>
          </div>
        </div>

        <ol className="dp-timeline-list" aria-label="Suggested daily delivery windows">
          {filtered.map((w) => {
            const isNow = date === todayKey && activeWindow?.id === w.id;
            return (
              <li
                key={w.id}
                className={`dp-timeline-item ${isNow ? "is-now" : ""}`}
              >
                <div className="dp-timeline-time">
                  <Clock3 size={13} aria-hidden="true" />
                  <strong>{w.label}</strong>
                  {isNow && <span className="dp-mini-live">Now</span>}
                </div>
                <p>{w.opportunity}</p>
                <div className="dp-timeline-tags">
                  {w.categories.map((cat) => (
                    <span key={cat}>{cat.replace(" & Quick Commerce", "").replace(" & Parcel", "").replace(" & Logistics", "")}</span>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
