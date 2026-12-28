import { useRef, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { useApp } from "../../../context/AppContext";

interface CalendarEventSpec {
  uid: string;
  summary: string;
  startRaw: string;
  defaultHour: string;
  location: string;
  description: string;
}

function escapeIcs(text: string) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatIcsLocal(dateRaw: string, defaultTime: string) {
  const clean = dateRaw.trim();
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, hh, mm] = m;
  const [dh, dm] = defaultTime.split(":");
  const hour = hh ?? dh;
  const min = mm ?? dm;
  return {
    start: `${y}${mo}${d}T${hour}${min}00`,
    end: `${y}${mo}${d}T${String(Math.min(23, Number(hour) + 1)).padStart(2, "0")}${min}00`,
  };
}

function buildIcs(events: CalendarEventSpec[], reminderMinutes: number) {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EV Rental Hub//Customer Workspace//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-TIMEZONE:Asia/Kolkata",
  ];

  for (const ev of events) {
    const dt = formatIcsLocal(ev.startRaw, ev.defaultHour);
    if (!dt) continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeIcs(ev.uid)}@evrentalhub.local`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;TZID=Asia/Kolkata:${dt.start}`,
      `DTEND;TZID=Asia/Kolkata:${dt.end}`,
      `SUMMARY:${escapeIcs(ev.summary)}`,
      `LOCATION:${escapeIcs(ev.location)}`,
      `DESCRIPTION:${escapeIcs(ev.description)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcs(ev.summary)}`,
      `TRIGGER:-PT${reminderMinutes}M`,
      "END:VALARM",
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function CalendarExportButton({
  bookingId,
  bikeName,
  start,
  end,
  hubName,
  hubAddress,
}: {
  bookingId: string;
  bikeName?: string | null;
  start?: string | null;
  end?: string | null;
  hubName?: string | null;
  hubAddress?: string | null;
}) {
  const { toast } = useApp();
  const [reminder, setReminder] = useState(60);
  const lastDownload = useRef(0);

  if (!start && !end) return null;

  const location = [hubName, hubAddress].filter(Boolean).join(", ") || "EV Rental Hub, Hyderabad";
  const safeBike = bikeName || "EV Bike";

  const exportMode = (mode: "pickup" | "return" | "both") => {
    const now = Date.now();
    if (now - lastDownload.current < 1200) return;
    lastDownload.current = now;

    const events: CalendarEventSpec[] = [];
    if ((mode === "pickup" || mode === "both") && start) {
      events.push({
        uid: `pickup-${bookingId}`,
        summary: `EV Pickup: ${safeBike} (${bookingId})`,
        startRaw: start,
        defaultHour: "10:00",
        location,
        description: `Booking ID: ${bookingId}\nBike: ${safeBike}\nLocation: ${location}\nNote: OTPs and sensitive credentials are omitted.`,
      });
    }
    if ((mode === "return" || mode === "both") && end) {
      events.push({
        uid: `return-${bookingId}`,
        summary: `EV Return: ${safeBike} (${bookingId})`,
        startRaw: end,
        defaultHour: "18:00",
        location,
        description: `Booking ID: ${bookingId}\nBike: ${safeBike}\nLocation: ${location}\nNote: Return on or before scheduled time.`,
      });
    }

    if (!events.length) {
      toast("warning", "Date unavailable", "Valid pickup or return dates are required.");
      return;
    }

    const ics = buildIcs(events, reminder);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ev-rental-${bookingId}-${mode}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast(
      "success",
      "Calendar file downloaded",
      "Open or import the .ics file in Google, Apple, or Outlook Calendar to activate reminders.",
    );
  };

  return (
    <div className="cw-cal-export">
      <div className="cw-cal-export-head">
        <span>
          <CalendarPlus size={14} aria-hidden="true" /> Add to Calendar (.ics · IST)
        </span>
        <select
          aria-label="Reminder time before event"
          value={reminder}
          onChange={(e) => setReminder(Number(e.target.value))}
        >
          <option value={30}>30 min before</option>
          <option value={60}>1 hour before</option>
          <option value={1440}>1 day before</option>
        </select>
      </div>
      <div className="cw-cal-export-btns">
        {start && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => exportMode("pickup")}
          >
            Add Pickup
          </button>
        )}
        {end && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => exportMode("return")}
          >
            Add Return
          </button>
        )}
        {start && end && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => exportMode("both")}
          >
            Add Both
          </button>
        )}
      </div>
      <small className="cw-cal-export-note">
        Open or import the downloaded <code>.ics</code> file to enable reminders. No OTPs
        or sensitive account details are included.
      </small>
    </div>
  );
}
