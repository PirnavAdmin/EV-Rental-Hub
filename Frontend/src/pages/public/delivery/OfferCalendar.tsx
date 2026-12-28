import { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Info,
} from "lucide-react";
import type { DeliveryOffer, DeliveryPlatform } from "./types";
import {
  addDaysToDateKey,
  formatDateKeyLabel,
  formatTime12h,
  getDayOfWeekFromDateKey,
  getMonthCalendarDays,
  getWeekDates,
  IST_TZ,
  toDateKey,
} from "./timeUtils";
import { PlatformLogo } from "./PlatformLogo";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function OfferCalendar({
  todayKey,
  offers,
  platforms,
  onSelectPlatform,
}: {
  todayKey: string;
  offers: DeliveryOffer[];
  platforms: DeliveryPlatform[];
  onSelectPlatform: (platformId: string) => void;
}) {
  const [initY, initM] = todayKey.split("-").map(Number);
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [cursorYear, setCursorYear] = useState(initY);
  const [cursorMonth, setCursorMonth] = useState(initM - 1);
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const monthLabel = useMemo(() => {
    const dt = new Date(Date.UTC(cursorYear, cursorMonth, 15));
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TZ,
      month: "long",
      year: "numeric",
    }).format(dt);
  }, [cursorYear, cursorMonth]);

  const monthCells = useMemo(
    () => getMonthCalendarDays(cursorYear, cursorMonth),
    [cursorYear, cursorMonth],
  );

  const weekKeys = useMemo(() => getWeekDates(selectedKey), [selectedKey]);

  const offersByDate = useMemo(() => {
    const map = new Map<string, DeliveryOffer[]>();
    for (const offer of offers) {
      if (offer.verificationStatus !== "verified") continue;
      let cur = offer.startDate;
      let guard = 0;
      while (cur <= offer.endDate && guard < 62) {
        const list = map.get(cur) ?? [];
        list.push(offer);
        map.set(cur, list);
        cur = addDaysToDateKey(cur, 1);
        guard++;
      }
    }
    return map;
  }, [offers]);

  const selectedOffers = offersByDate.get(selectedKey) ?? [];
  const selectedIsWeekend = [0, 6].includes(getDayOfWeekFromDateKey(selectedKey));
  const quickCheckPlatforms = useMemo(
    () =>
      platforms.filter(
        (p) =>
          p.hyderabadAvailable &&
          p.registrationMode === "direct" &&
          ["swiggy", "zomato", "blinkit", "zepto", "amazon-flex", "shadowfax"].includes(p.id),
      ),
    [platforms],
  );

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(cursorYear, cursorMonth + delta, 1));
    setCursorYear(dt.getUTCFullYear());
    setCursorMonth(dt.getUTCMonth());
    if (viewMode === "week") {
      const next = addDaysToDateKey(selectedKey, delta * 7);
      setSelectedKey(next);
      const [ny, nm] = next.split("-").map(Number);
      setCursorYear(ny);
      setCursorMonth(nm - 1);
    }
  };

  const goToday = () => {
    const [y, m] = todayKey.split("-").map(Number);
    setCursorYear(y);
    setCursorMonth(m - 1);
    setSelectedKey(todayKey);
  };

  return (
    <div className="dp-calendar-layout">
      <div className="dp-calendar-card">
        <div className="dp-calendar-toolbar">
          <div className="dp-calendar-nav">
            <button
              type="button"
              className="icon-btn"
              aria-label={viewMode === "month" ? "Previous month" : "Previous week"}
              onClick={() => shiftMonth(-1)}
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <h3>{monthLabel}</h3>
            <button
              type="button"
              className="icon-btn"
              aria-label={viewMode === "month" ? "Next month" : "Next week"}
              onClick={() => shiftMonth(1)}
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={goToday}
            >
              Today
            </button>
          </div>

          <div className="dp-segmented" role="group" aria-label="Calendar view">
            <button
              type="button"
              className={viewMode === "month" ? "is-active" : ""}
              aria-pressed={viewMode === "month"}
              onClick={() => setViewMode("month")}
            >
              Monthly
            </button>
            <button
              type="button"
              className={viewMode === "week" ? "is-active" : ""}
              aria-pressed={viewMode === "week"}
              onClick={() => setViewMode("week")}
            >
              Weekly
            </button>
          </div>
        </div>

        <div className="dp-calendar-weekdays" aria-hidden="true">
          {WEEKDAYS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        {viewMode === "month" ? (
          <div className="dp-calendar-grid" role="grid" aria-label={monthLabel}>
            {monthCells.map((cell) => {
              const dayOffers = offersByDate.get(cell.dateKey) ?? [];
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedKey;
              const maxAmount = dayOffers.reduce(
                (max, o) => Math.max(max, o.additionalIncentiveAmount ?? o.basePayout ?? 0),
                0,
              );
              const dots = [...new Set(dayOffers.map((o) => o.platformId))].slice(0, 4);

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedKey(cell.dateKey)}
                  aria-label={`${formatDateKeyLabel(cell.dateKey)}${dayOffers.length ? `, ${dayOffers.length} verified offers` : ", no verified offers"}`}
                  aria-pressed={isSelected}
                  className={[
                    "dp-cal-cell",
                    !cell.inMonth && "is-outside",
                    isToday && "is-today",
                    isSelected && "is-selected",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span className="dp-cal-day">{cell.day}</span>
                  {dayOffers.length > 0 && (
                    <div className="dp-cal-meta">
                      <span className="dp-cal-count">{dayOffers.length}</span>
                      <div className="dp-cal-dots">
                        {dots.map((pid) => {
                          const pf = platforms.find((p) => p.id === pid);
                          return (
                            <i
                              key={pid}
                              style={{ background: pf?.accent ?? "var(--yellow-dark)" }}
                            />
                          );
                        })}
                      </div>
                      {maxAmount > 0 && (
                        <small className="dp-cal-max">₹{maxAmount}</small>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="dp-week-grid">
            {weekKeys.map((dateKey) => {
              const dayOffers = offersByDate.get(dateKey) ?? [];
              const [y, m, d] = dateKey.split("-").map(Number);
              const shortLabel = new Intl.DateTimeFormat("en-IN", {
                timeZone: IST_TZ,
                weekday: "short",
                day: "numeric",
                month: "short",
              }).format(new Date(Date.UTC(y, m - 1, d, 6, 30, 0)));
              const isToday = dateKey === todayKey;
              const isSelected = dateKey === selectedKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => {
                    setSelectedKey(dateKey);
                    setCursorYear(y);
                    setCursorMonth(m - 1);
                  }}
                  aria-pressed={isSelected}
                  className={[
                    "dp-week-cell",
                    isToday && "is-today",
                    isSelected && "is-selected",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <strong>{shortLabel}</strong>
                  {dayOffers.length > 0 ? (
                    <span>{dayOffers.length} verified offer(s)</span>
                  ) : (
                    <small>No verified offers</small>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="dp-cal-legend">
          <span>
            <i style={{ background: "#FC8019" }} /> Food
          </span>
          <span>
            <i style={{ background: "#9333EA" }} /> Grocery
          </span>
          <span>
            <i style={{ background: "#2874F0" }} /> E-Commerce
          </span>
          <span>
            <i style={{ background: "#0D9488" }} /> Courier / 3PL
          </span>
          <span className="dp-cal-legend-note">
            <Info size={12} aria-hidden="true" /> Dates show verified offers only — no auto-repeated sample schedules.
          </span>
        </div>
      </div>

      <aside className="dp-cal-detail" aria-live="polite">
        <div className="dp-cal-detail-head">
          <span className="dp-cal-detail-icon" aria-hidden="true">
            <CalendarIcon size={18} />
          </span>
          <div>
            <small>
              {selectedKey === todayKey
                ? "Today · Asia/Kolkata"
                : selectedIsWeekend
                  ? "Weekend · Asia/Kolkata"
                  : "Selected date · Asia/Kolkata"}
            </small>
            <h3>{formatDateKeyLabel(selectedKey)}</h3>
          </div>
        </div>

        {selectedOffers.length > 0 ? (
          <ul className="dp-cal-offer-list">
            {selectedOffers.map((offer) => {
              const pf = platforms.find((p) => p.id === offer.platformId);
              return (
                <li key={offer.offerId} className="dp-cal-offer-item">
                  <div className="dp-cal-offer-top">
                    {pf && <PlatformLogo platform={pf} size="sm" />}
                    <div>
                      <strong>{offer.offerTitle}</strong>
                      <span>
                        {offer.platformName} · {offer.incentiveLabel}
                      </span>
                    </div>
                  </div>
                  <div className="dp-cal-offer-time">
                    <Clock3 size={12} aria-hidden="true" />
                    {formatTime12h(offer.startTime)} – {formatTime12h(offer.endTime)} IST
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onSelectPlatform(offer.platformId)}
                  >
                    View details
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="dp-cal-empty">
            <p className="dp-cal-empty-title">
              No verified offers published for this date.
            </p>
            <p className="dp-cal-empty-text">
              Check your official rider app for personalized offers, surge bonuses,
              and shift guarantees available in your Hyderabad zone.
            </p>
            <div className="dp-cal-quick-links">
              <small>Quick-check active direct apps:</small>
              <div className="dp-quick-chip-row">
                {quickCheckPlatforms.map((pf) => (
                  <a
                    key={pf.id}
                    href={pf.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dp-quick-chip"
                  >
                    <PlatformLogo platform={pf} size="sm" />
                    <span>{pf.name}</span>
                    <ExternalLink size={11} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

// Re-export helper so callers never need redundant imports
export { toDateKey };
