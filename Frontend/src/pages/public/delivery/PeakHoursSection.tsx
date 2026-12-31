import { useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";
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
  const prefersReduced = useReducedMotion() ?? false;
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
    <section className="dp-card" id="peak-hours" aria-label="Peak delivery earning hours">
      <div className="dp-card-head">
        <div>
          <h2>Peak delivery earning hours</h2>
          <p>
            General suggested shift windows across food, grocery, parcel, and
            courier deliveries
          </p>
        </div>

        {activeWindow && date === todayKey && (
          <span className="dp-tag dp-tag-open dp-tabular">
            Now · {activeWindow.range}
          </span>
        )}
      </div>

      <div className="dp-peak-controls">
        <div
          className="dp-chip-scroll"
          role="group"
          aria-label="Filter peak hours by category"
        >
          {categoryOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              className={`dp-mini-pill ${category === opt ? "is-active" : ""}`}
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

      <div className="dp-note-bar">
        <Info size={16} strokeWidth={1.5} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          These are <strong>general suggested delivery windows</strong>, not verified
          live order demand. Actual surge hours and incentives vary by zone inside
          each rider app.
        </span>
      </div>

      <div className="dp-peak-grid">
        <div>
          <div className="dp-chart-box">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={filtered}
                margin={{ top: 10, right: 8, left: -24, bottom: 6 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--dp-line)"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--dp-text-3)", fontSize: 11 }}
                  axisLine={{ stroke: "var(--dp-line)" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tick={{ fill: "var(--dp-text-3)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--dp-line)" }}
                  contentStyle={{
                    background: "var(--dp-card)",
                    border: "1px solid var(--dp-line-strong)",
                    borderRadius: 8,
                    color: "var(--dp-text-1)",
                    fontSize: 12,
                  }}
                  formatter={() => ["Suggested window", "Type"]}
                  labelFormatter={(label) => `Window: ${label}`}
                />
                <Bar
                  dataKey="relativeIndex"
                  radius={[6, 6, 2, 2]}
                  maxBarSize={44}
                  isAnimationActive={!prefersReduced}
                  animationDuration={500}
                >
                  {filtered.map((entry) => {
                    const isCurrent =
                      date === todayKey && activeWindow?.id === entry.id;
                    return (
                      <Cell
                        key={entry.id}
                        fill={
                          isCurrent
                            ? "#FACC15"
                            : entry.relativeIndex >= 80
                              ? "var(--dp-text-2)"
                              : "var(--dp-line-strong)"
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
              <i style={{ background: "#FACC15" }} /> Current IST window
            </span>
            <span>
              <i style={{ background: "var(--dp-text-2)" }} /> Higher typical focus
            </span>
            <span>
              <i style={{ background: "var(--dp-line-strong)" }} /> Standard window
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
                  <span className="dp-timeline-time-left">
                    <Clock3 size={14} strokeWidth={1.5} aria-hidden="true" />
                    <span>
                      {w.label} · {w.range}
                    </span>
                  </span>
                  {isNow && <span className="dp-timeline-now">Now</span>}
                </div>
                <p>{w.opportunity}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
