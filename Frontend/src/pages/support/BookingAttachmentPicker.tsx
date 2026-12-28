import { Paperclip, X } from "lucide-react";
import { useCustomerPayments } from "../../context/CustomerPaymentsContext";
import { formatDate } from "../../context/AppContext";
import { translate, type Language } from "../helpText";

/**
 * Rendered ONLY inside Customer Workspace (never inside Admin Support inbox).
 * Never attaches OTPs, passwords, tokens, full Aadhaar, or bank details.
 */
export function BookingAttachmentPicker({
  lang,
  value,
  onChange,
}: {
  lang: Language;
  value: string;
  onChange: (summary: string) => void;
}) {
  const t = translate(lang);
  const { bookings } = useCustomerPayments();
  const eligible = (bookings ?? []).filter((b) =>
    ["Active", "Upcoming", "Pending", "Completed"].includes(b.status ?? ""),
  );

  if (!eligible.length) return null;

  const formatSummary = (id: string) => {
    const b = eligible.find((x) => x.id === id);
    if (!b) return "";
    return [
      `Booking ID: ${b.id}`,
      b.bikeName ? `Bike: ${b.bikeName}` : b.bikeId ? `Bike ID: ${b.bikeId}` : null,
      b.start ? `Start: ${formatDate(b.start)}` : null,
      b.end ? `End: ${formatDate(b.end)}` : null,
      b.hubId ? `Pickup Hub: ${b.hubId}` : null,
      b.status ? `Status: ${b.status}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
  };

  return (
    <div className="sup-booking-attach">
      <div className="sup-attach-head">
        <span>
          <Paperclip size={13} aria-hidden="true" /> {t("attachBooking")}
        </span>
        {value && (
          <button
            type="button"
            className="link-btn"
            onClick={() => onChange("")}
          >
            <X size={12} aria-hidden="true" /> {t("removeBooking")}
          </button>
        )}
      </div>

      <select
        className="input-control"
        aria-label={t("attachBooking")}
        value=""
        onChange={(e) => {
          if (e.target.value) onChange(formatSummary(e.target.value));
        }}
      >
        <option value="">Choose a booking to attach (optional)...</option>
        {eligible.map((b) => (
          <option key={b.id} value={b.id}>
            {b.id} · {b.bikeName ?? b.bikeId ?? "EV Bike"} · {b.status}
          </option>
        ))}
      </select>

      {value && <div className="sup-attach-preview">{value}</div>}
    </div>
  );
}
