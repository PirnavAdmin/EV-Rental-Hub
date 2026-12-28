import type { DeliveryOffer, OfferComputedStatus } from "./types";

export const IST_TZ = "Asia/Kolkata";

export function getIstParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((p) => [p.type, p.value]),
  );
  const hour = parts.hour === "24" ? 0 : Number(parts.hour);
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
    second: Number(parts.second),
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    timeKey: `${String(hour).padStart(2, "0")}:${parts.minute}`,
  };
}

export function formatIstDisplayDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatIstClock(date = new Date()) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDateKeyLabel(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(utc);
}

export function formatShortDateKey(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TZ,
    day: "numeric",
    month: "short",
  }).format(utc);
}

export function toDateKey(year: number, monthZeroBased: number, day: number) {
  const dt = new Date(Date.UTC(year, monthZeroBased, day));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, delta: number) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return toDateKey(y, m - 1, d + delta);
}

export function getDayOfWeekFromDateKey(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun, 6 = Sat
}

export function isWeekendDateKey(dateKey: string) {
  const day = getDayOfWeekFromDateKey(dateKey);
  return day === 0 || day === 6;
}

export function getMonthCalendarDays(year: number, monthZeroBased: number) {
  const firstDay = new Date(Date.UTC(year, monthZeroBased, 1)).getUTCDay();
  const offset = (firstDay + 6) % 7; // Monday start
  const startDate = new Date(Date.UTC(year, monthZeroBased, 1 - offset));
  const cells: { dateKey: string; day: number; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(startDate.getTime() + i * 86400000);
    cells.push({
      dateKey: toDateKey(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()),
      day: dt.getUTCDate(),
      inMonth: dt.getUTCMonth() === monthZeroBased,
    });
  }
  return cells;
}

export function getWeekDates(anchorDateKey: string) {
  const day = getDayOfWeekFromDateKey(anchorDateKey);
  const diffToMon = (day + 6) % 7;
  const monday = addDaysToDateKey(anchorDateKey, -diffToMon);
  return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(monday, i));
}

export function istDateTimeToMs(dateKey: string, timeHHmm: string) {
  return Date.parse(`${dateKey}T${timeHHmm}:00+05:30`);
}

export function computeOfferStatus(
  offer: DeliveryOffer,
  nowMs = Date.now(),
): OfferComputedStatus {
  if (offer.verificationStatus !== "verified") return "Verification Pending";
  const startMs = istDateTimeToMs(offer.startDate, offer.startTime);
  const endMs = istDateTimeToMs(offer.endDate, offer.endTime);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return "Verification Pending";
  }
  if (nowMs >= endMs) return "Expired";
  if (nowMs >= startMs) {
    return endMs - nowMs <= 60 * 60 * 1000 ? "Ending Soon" : "Live Now";
  }
  if (startMs - nowMs <= 2 * 60 * 60 * 1000) return "Starting Soon";
  return "Upcoming";
}

export function getOfferCountdownTargetMs(
  offer: DeliveryOffer,
  nowMs = Date.now(),
): number | null {
  const status = computeOfferStatus(offer, nowMs);
  if (status === "Live Now" || status === "Ending Soon") {
    return istDateTimeToMs(offer.endDate, offer.endTime);
  }
  if (status === "Starting Soon" || status === "Upcoming") {
    const startMs = istDateTimeToMs(offer.startDate, offer.startTime);
    return startMs - nowMs <= 48 * 60 * 60 * 1000 ? startMs : null;
  }
  return null;
}

export function formatCountdown(remainingMs: number) {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

export function formatTime12h(timeHHmm: string) {
  const [hStr, mStr] = timeHHmm.split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const hr12 = h % 12 || 12;
  return mStr === "00" ? `${hr12} ${suffix}` : `${hr12}:${mStr} ${suffix}`;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getOfferTimeSlot(
  startTime: string,
): "morning" | "afternoon" | "evening" | "night" {
  const hour = Number(startTime.split(":")[0]);
  if (hour >= 6 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}
