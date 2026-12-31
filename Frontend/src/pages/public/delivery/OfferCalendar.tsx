import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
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

const TAB_SPRING = {
  type: "spring" as const,
  stiffness: 380,
  damping: 30,
};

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
  const prefersReduced = useReducedMotion() ?? false;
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
          [
            "swiggy",
            "zomato",
            "blinkit",
            "zepto",
            "amazon-flex",
            "shadowfax",
          ].includes(p.id),
      ),
    [platforms],
  );

  const shiftMonth = (delta: number) => {
    if (viewMode === "week") {
      const next = addDaysToDateKey(selectedKey, delta * 7);
      setSelectedKey(next);
      const [ny, nm] = next.split("-").map(Number);
      setCursorYear(ny);
      setCursorMonth(nm - 1);
      return;
    }
    const dt = new Date(Date.UTC(cursorYear, cursorMonth + delta, 1));
    setCursorYear(dt.getUTCFullYear());
    setCursorMonth(dt.getUTCMonth());
  };

  const goToday = () => {
    const [y, m] = todayKey.split("-").map(Number);
    setCursorYear(y);
    setCursorMonth(m - 1);
    setSelectedKey(todayKey);
  };

  return (
    <section className="dp-card" id="offer-calendar" aria-label="Offer calendar">
      <div className="dp-card-head">
        <div>
          <h2>Offer calendar</h2>
          <p>
            Switch between monthly and weekly views to inspect verified offers by
            date (Asia/Kolkata)
          </p>
        </div>

        {/* Animata Fluid Tabs — scoped layoutId */}
        <div className="dp-fluid-tabs" role="tablist" aria-label="Calendar view">
          {(["month", "week"] as const).map((mode) => {
            const active = viewMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={active}
                className="dp-fluid-tab"
                onClick={() => setViewMode(mode)}
              >
                {active && (
                  <motion.span
                    layoutId="dp-calendar-mode-pill"
                    className="dp-fluid-tab-pill"
                    transition={prefersReduced ? { duration: 0 } : TAB_SPRING}
                  />
                )}
                <span className="dp-fluid-tab-label">
                  {mode === "month" ? "Monthly" : "Weekly"}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="dp-cal-layout">
        <div>
          <div className="dp-cal-inner-head">
            <div className="dp-cal-nav">
              <button
                type="button"
                className="dp-icon-btn"
                aria-label={viewMode === "month" ? "Previous month" : "Previous week"}
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
              <h3>{monthLabel}</h3>
              <button
                type="button"
                className="dp-icon-btn"
                aria-label={viewMode === "month" ? "Next month" : "Next week"}
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              className="dp-btn dp-btn-secondary dp-btn-sm"
              onClick={goToday}
            >
              Today
            </button>
          </div>

          <div className="dp-cal-weekdays" aria-hidden="true">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {viewMode === "month" ? (
              <motion.div
                key={`month-${cursorYear}-${cursorMonth}`}
                className="dp-cal-grid"
                role="grid"
                aria-label={monthLabel}
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {monthCells.map((cell) => {
                  const dayOffers = offersByDate.get(cell.dateKey) ?? [];
                  const isToday = cell.dateKey === todayKey;
                  const isSelected = cell.dateKey === selectedKey;
                  const dots = [...new Set(dayOffers.map((o) => o.platformId))].slice(
                    0,
                    3,
                  );

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedKey(cell.dateKey)}
                      aria-label={`${formatDateKeyLabel(cell.dateKey)}${
                        dayOffers.length
                          ? `, ${dayOffers.length} verified offers`
                          : ", no verified offers"
                      }`}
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
                      <span>{cell.day}</span>
                      {dayOffers.length > 0 ? (
                        <div className="dp-cal-meta">
                          <span className="dp-cal-count">{dayOffers.length}</span>
                          <span className="dp-cal-dots">
                            {dots.map((pid) => {
                              const pf = platforms.find((p) => p.id === pid);
                              return (
                                <i
                                  key={pid}
                                  style={{
                                    background: pf?.accent ?? "var(--dp-accent)",
                                  }}
                                />
                              );
                            })}
                          </span>
                        </div>
                      ) : isToday ? (
                        <small>Today</small>
                      ) : null}
                    </button>
                  );
                })}
              </motion.div>
            ) : (
              <motion.div
                key={`week-${weekKeys[0]}`}
                className="dp-week-grid"
                initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: prefersReduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              >
                {weekKeys.map((dateKey) => {
                  const dayOffers = offersByDate.get(dateKey) ?? [];
                  const [y, m, d] = dateKey.split("-").map(Number);
                  const shortLabel = new Intl.DateTimeFormat("en-IN", {
                    timeZone: IST_TZ,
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
                      <small>
                        {dayOffers.length > 0
                          ? `${dayOffers.length} offer(s)`
                          : isToday
                            ? "Today"
                            : "0 offers"}
                      </small>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="dp-cal-legend">
            <span>Dates show verified offers only — no auto-repeated sample schedules</span>
            <span className="dp-tabular">IST (UTC+05:30)</span>
          </div>
        </div>

        <aside className="dp-cal-detail" aria-live="polite">
          <span className="dp-cal-detail-kicker">
            <CalendarIcon size={14} strokeWidth={1.5} aria-hidden="true" />
            {selectedKey === todayKey
              ? "Today · Asia/Kolkata"
              : selectedIsWeekend
                ? "Weekend · Asia/Kolkata"
                : "Selected date · Asia/Kolkata"}
          </span>

          <h3>{formatDateKeyLabel(selectedKey)}</h3>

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
                    <div className="dp-offer-meta">
                      <span>
                        <Clock3 size={13} strokeWidth={1.5} aria-hidden="true" />
                        {formatTime12h(offer.startTime)} –{" "}
                        {formatTime12h(offer.endTime)} IST
                      </span>
                    </div>
                    <button
                      type="button"
                      className="dp-btn dp-btn-secondary dp-btn-sm"
                      onClick={() => onSelectPlatform(offer.platformId)}
                    >
                      View details
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <>
              <p>
                No verified offers published for this date. Check your official
                rider app for personalized surge bonuses and shift guarantees.
              </p>
              <div className="dp-quick-links" style={{ paddingTop: 12 }}>
                {quickCheckPlatforms.map((pf) => (
                  <a
                    key={pf.id}
                    href={pf.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dp-quick-link"
                  >
                    <PlatformLogo platform={pf} size="sm" />
                    <span>{pf.name}</span>
                    <ExternalLink size={12} strokeWidth={1.5} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

export { toDateKey };
