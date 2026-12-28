import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Clock3, Headphones } from "lucide-react";

const IST = "Asia/Kolkata";

function parseIstDate(raw?: string | null, isEnd = false): number | null {
  if (!raw) return null;
  const value = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const ms = Date.parse(`${value}T${isEnd ? "23:59:59" : "00:00:00"}+05:30`);
    return Number.isFinite(ms) ? ms : null;
  }
  const hasOffset = /[zZ]|[+-]\d{2}:?\d{2}$/.test(value);
  const ms = Date.parse(hasOffset ? value : `${value}+05:30`);
  return Number.isFinite(ms) ? ms : null;
}

function formatIst(raw?: string | null) {
  const ms = parseIstDate(raw);
  if (ms == null) return "Unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(ms));
}

export function ActiveRentalCountdown({
  start,
  end,
  status,
  detailsTo,
}: {
  start?: string | null;
  end?: string | null;
  status?: string | null;
  detailsTo?: string;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const startMs = parseIstDate(start, false);
  const endMs = parseIstDate(end, true);
  if (endMs == null) return null;

  const remainingMs = endMs - now;
  const isCompleted = status === "Completed";
  const isOverdue = !isCompleted && remainingMs <= 0;
  const totalMs =
    startMs != null && endMs > startMs ? endMs - startMs : null;
  const progress =
    totalMs != null
      ? Math.min(100, Math.max(0, Math.round(((now - startMs!) / totalMs) * 100)))
      : null;

  const absMinutes = Math.floor(Math.abs(remainingMs) / 60000);
  const days = Math.floor(absMinutes / 1440);
  const hours = Math.floor((absMinutes % 1440) / 60);
  const mins = absMinutes % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  if (hours > 0 || days > 0)
    parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
  parts.push(`${mins} ${mins === 1 ? "minute" : "minutes"}`);
  const formattedSpan = parts.join(", ");

  const tone = isCompleted
    ? "completed"
    : isOverdue
      ? "overdue"
      : days === 0 && hours < 24
        ? "today"
        : days <= 1
          ? "soon"
          : "active";

  const label = isCompleted
    ? "Rental Completed"
    : isOverdue
      ? "Rental Overdue"
      : days === 0
        ? "Return Due Today"
        : days <= 1
          ? "Return Due Soon"
          : "Active Rental";

  return (
    <div className={`cw-countdown cw-countdown--${tone}`}>
      <div className="cw-countdown-top">
        <span className="cw-countdown-pill">
          <Clock3 size={12} aria-hidden="true" /> {label}
        </span>
        <span className="cw-countdown-tz">IST (Asia/Kolkata)</span>
      </div>

      <p className="cw-countdown-main" aria-live="polite">
        {isCompleted
          ? `Completed on ${formatIst(end)}`
          : isOverdue
            ? `Overdue by ${formattedSpan}`
            : `Return due in ${formattedSpan}`}
      </p>

      <div className="cw-countdown-dates">
        <span>
          <CalendarDays size={12} aria-hidden="true" /> Start: {formatIst(start)}
        </span>
        <span>
          <CalendarDays size={12} aria-hidden="true" /> Return: {formatIst(end)}
        </span>
      </div>

      {progress != null && (
        <div className="cw-countdown-bar" aria-label={`Rental progress ${progress}%`}>
          <div className="cw-countdown-track">
            <i style={{ width: `${progress}%` }} />
          </div>
          <small>{progress}% elapsed</small>
        </div>
      )}

      <div className="cw-countdown-actions">
        <Link
          to="/customer/support"
          className="btn btn-ghost btn-sm"
          title="Contact support to request a rental extension"
        >
          <Headphones size={13} aria-hidden="true" /> Request Extension
        </Link>
        {detailsTo && (
          <Link to={detailsTo} className="btn btn-ghost btn-sm">
            View Rental Details
          </Link>
        )}
      </div>
    </div>
  );
}
