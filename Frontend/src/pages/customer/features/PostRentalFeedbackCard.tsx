import { useState } from "react";
import { CheckCircle2, Star } from "lucide-react";
import { BikeImage } from "../../../components/bikes";
import { formatDate, useApp } from "../../../context/AppContext";
import type { BillingBooking } from "../../../services/customerApi";

const dismissedKey = (userId: string) => `evhub_fb_dismissed_${userId}`;

function getDismissed(userId?: string | null): string[] {
  if (!userId) return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(dismissedKey(userId)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function PostRentalFeedbackCard({
  booking,
  bikeName,
  bikeImage,
}: {
  booking: BillingBooking;
  bikeName?: string | null;
  bikeImage?: string | null;
}) {
  const { session, toast } = useApp();
  const userId = session?.role === "customer" ? session.userId : null;
  const [dismissed, setDismissed] = useState(() =>
    getDismissed(userId).includes(booking.id),
  );
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [copied, setCopied] = useState(false);

  if (dismissed || booking.status !== "Completed") return null;

  const dismiss = () => {
    setDismissed(true);
    if (!userId) return;
    try {
      const next = [...new Set([...getDismissed(userId), booking.id])];
      localStorage.setItem(dismissedKey(userId), JSON.stringify(next));
    } catch {
      /* Ignore storage errors. */
    }
  };

  const handleCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) {
      toast("error", "Add a rating", "Please choose 1 to 5 stars.");
      return;
    }
    const text = `Ride Feedback (${booking.id} · ${bikeName ?? booking.bikeId}): ${rating}/5${comment ? " — " + comment : ""}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast(
        "info",
        "Feedback copied",
        "Online feedback endpoint is not connected yet — paste to Support to share.",
      );
    } catch {
      toast("warning", "Copy unavailable", "Please share your feedback via Help & Support.");
    }
  };

  return (
    <section className="card cw-fb-card" aria-labelledby="last-ride-fb-heading">
      <div className="card-head">
        <div>
          <h3 id="last-ride-fb-heading">How Was Your Last Ride?</h3>
          <p>
            Completed booking {booking.id}
            {booking.end ? ` · ${formatDate(booking.end)}` : ""}
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={dismiss}>
          Maybe Later
        </button>
      </div>
      <div className="card-body">
        <div className="cw-fb-bike">
          {bikeImage && (
            <div className="cw-fb-thumb">
              <BikeImage src={bikeImage} alt={bikeName ?? "Bike"} />
            </div>
          )}
          <div>
            <strong>{bikeName ?? booking.bikeName ?? booking.bikeId}</strong>
            <small className="muted" style={{ display: "block" }}>
              Booking ID: {booking.id}
            </small>
          </div>
        </div>

        {copied ? (
          <div className="cw-fb-done">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>
              Feedback copied to clipboard. Online submission is unavailable until the
              feedback API is enabled.
            </span>
          </div>
        ) : (
          <form onSubmit={handleCopy} className="stack" style={{ gap: 10 }}>
            <div className="row">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Rate ${n} out of 5`}
                  aria-pressed={rating === n}
                  onClick={() => setRating(n)}
                  style={{
                    border: 0,
                    background: "none",
                    padding: 2,
                    color: n <= rating ? "var(--yellow-dark)" : "var(--border)",
                  }}
                >
                  <Star size={26} fill={n <= rating ? "currentColor" : "none"} />
                </button>
              ))}
              <span className="muted small">{rating ? `${rating}/5` : "Tap to rate"}</span>
            </div>
            <textarea
              rows={2}
              className="input-control"
              placeholder="Optional comment about battery, comfort, or handover..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <div className="row">
              <button type="submit" className="btn btn-primary btn-sm">
                Copy Feedback for Support
              </button>
              <span className="muted tiny">
                Direct API submission is currently unavailable.
              </span>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
