import { useEffect, useRef } from "react";
import { Modal, Field } from "../components/ui";
import { serviceApi, message } from "../services/bikeService";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Headphones, Navigation, Star } from "lucide-react";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { localTime, rupees, type ServiceData } from "../services/bikeService";
import { ServiceHistory } from "./ServiceHistory";
import type { Submit } from "./ServiceForms";

type Profile = ServiceData["technicians"][number];
export function Reviews({ reviews = [] }: Pick<Profile, "reviews">) {
  const [rating, setRating] = useState(0);
  return (
    <details>
      <summary>
        <Star size={15} /> Verified service reviews ({reviews.length})
      </summary>
      <select
        aria-label="Filter reviews by rating"
        value={rating}
        onChange={(e) => setRating(Number(e.target.value))}
      >
        <option value={0}>All ratings</option>
        {[5, 4, 3, 2, 1].map((n) => (
          <option key={n} value={n}>
            {n} stars
          </option>
        ))}
      </select>
      {reviews
        .filter((r) => !rating || rating === r.stars)
        .map((r, i) => (
          <p key={i}>
            {r.stars}/5 · {r.comment || "Rating only"}
          </p>
        ))}
    </details>
  );
}

export function SupportPanel({
  data,
  empty,
  clear,
  reload,
}: {
  data: ServiceData;
  empty: boolean;
  clear: () => void;
  reload: () => void;
}) {
  const [open, setOpen] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [ticket, setTicket] = useState("");
  const phone = data.supportPhone?.replace(/[^+0-9]/g, "");
  const chat = data.supportWhatsApp?.replace(/\D/g, "");
  return (
    <section className="card card-pad svc-support">
      <h3>
        <Headphones size={19} />{" "}
        {empty
          ? "No Technicians Available Nearby"
          : "Emergency customer support"}
      </h3>
      {empty && (
        <p>
          We couldn’t find an available technician for this area. Contact
          support for assistance.
        </p>
      )}
      <div className="svc-actions">
        {phone && (
          <a className="btn btn-secondary" href={"tel:" + phone}>
            Call Customer Support
          </a>
        )}
        {chat && (
          <a
            className="btn btn-secondary"
            href={"https://wa.me/" + chat}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp Support
          </a>
        )}
        <button className="btn btn-primary" onClick={() => setOpen(true)}>
          Raise Support Ticket
        </button>
        <Modal
          title="Emergency support"
          open={open}
          onClose={() => {
            if (!pending) setOpen(false);
          }}
        >
          <form
            className="svc-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (pending) return;
              const note = new FormData(e.currentTarget).get("note");
              setError("");
              setPending(true);
              try {
                const result = await serviceApi<{ id: string }>(
                  false,
                  "/support",
                  { revision: 0, action: "support", note },
                );
                if (!result.id) throw Error("Confirmation unavailable.");
                setTicket(result.id);
                setOpen(false);
              } catch (err) {
                setError(message(err));
              } finally {
                setPending(false);
              }
            }}
          >
            <Field label="Describe the issue and your area">
              <textarea maxLength={500} name="note" required />
            </Field>
            <p>
              Do not include OTPs, passwords or payment details. A support
              ticket does not dispatch a technician.
            </p>
            {error && <p role="alert">{error}</p>}
            <button
              type="submit"
              disabled={pending}
              className="btn btn-primary svc-wide"
            >
              {pending ? "Submitting…" : "Submit ticket"}
            </button>
          </form>
        </Modal>
        {ticket && (
          <span role="status">Support request received · {ticket}</span>
        )}
        <Link className="btn btn-ghost" to="/customer/support">
          Contact support
        </Link>
        {empty && (
          <>
            <button className="btn btn-ghost" onClick={clear}>
              Search Other Areas
            </button>
            <button className="btn btn-ghost" onClick={reload}>
              Refresh Availability
            </button>
          </>
        )}
      </div>
    </section>
  );
}

export function serviceReport(data: ServiceData) {
  const doc = new jsPDF("landscape");
  doc.text("EV Rental Hub | Service report " + data.today, 14, 18);
  autoTable(doc, {
    startY: 26,
    head: [
      [
        "Request",
        "Service",
        "Technician",
        "Progress",
        "Labour INR",
        "Parts INR",
        "Payment",
      ],
    ],
    body: data.tickets.map(({ id, detail: d }) => [
      id,
      localTime(d.serviceTime),
      d.technician,
      d.reassign
        ? "Reassignment requested"
        : d.codeSent && d.stage === 5
          ? "Awaiting OTP"
          : data.stages[d.stage],
      d.labour,
      d.parts,
      d.paid ? "Paid" : d.stage === 6 && d.labour + d.parts ? "Pending" : "-",
    ]),
  });
  doc.save("service-" + data.today + ".pdf");
}

export function ServiceDesk({
  profile,
  data,
  submit,
  busy,
  error,
}: {
  profile: Profile;
  data: ServiceData;
  submit: Submit;
  busy: boolean;
  error: string;
}) {
  const t = profile.info;
  const jobs = data.jobs ?? [];
  const [history, setHistory] = useState(false);
  const recorded = jobs.filter((j) => j.detail.earnings != null);
  const earned = recorded.reduce((n, j) => n + (j.detail.earnings ?? 0), 0);
  return (
    <>
      <section className="card card-pad svc-support">
        <h2>{t.name} · Technician workspace</h2>
        <p>
          {t.area} ·{" "}
          {t.opens ? t.opens + " – " + t.closes + " IST" : "Hours not listed"} ·{" "}
          {profile.rating ?? "Unrated"}
        </p>
        <p>
          Verified earnings ·{" "}
          {recorded.length ? rupees(earned) : "No earnings recorded"} ·{" "}
          {recorded.length} jobs
        </p>
        <Reviews reviews={profile.reviews} />
        <div className="svc-actions">
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={() =>
              submit(
                "/workspace/availability",
                {
                  revision: t.revision,
                  action: t.available ? "offline" : "online",
                },
                "Availability updated",
              )
            }
          >
            {t.available ? "Go offline" : "Go online"}
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => setHistory(!history)}
          >
            {history ? "Assigned requests" : "Service history"}
          </button>
        </div>
        {!history &&
          jobs
            .filter(
              (j) => !j.detail.reassign && [2, 3].includes(j.detail.stage),
            )
            .map((j) => (
              <LivePosition
                key={j.id}
                ticket={j}
                disabled={busy || !!error}
                submit={submit}
              />
            ))}
        {error && <p role="alert">{error}</p>}
      </section>
      <div className="svc-grid">
        {jobs
          .filter((j) => j.detail.stage >= 6 === history)
          .map((j) => (
            <ServiceHistory
              key={j.id + j.revision}
              ticket={j}
              data={data}
              admin={false}
              worker
              busy={busy}
              error={error}
              submit={(path, body, text) =>
                submit("/workspace" + path, body, text)
              }
            />
          ))}
        {!jobs.some((j) => j.detail.stage >= 6 === history) && (
          <p>
            <Navigation size={16} /> No requests here.
          </p>
        )}
      </div>
    </>
  );
}

function LivePosition({
  ticket,
  disabled,
  submit,
}: {
  ticket: ServiceData["tickets"][number];
  disabled: boolean;
  submit: Submit;
}) {
  const [sharing, setSharing] = useState(false);
  const [problem, setProblem] = useState("");
  const latest = useRef({ disabled, submit, ticket });
  useEffect(() => {
    latest.current = { disabled, submit, ticket };
  }, [disabled, submit, ticket]);
  useEffect(() => {
    if (!sharing) return;
    let stopped = false,
      last = 0;
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const state = latest.current;
        if (
          stopped ||
          document.hidden ||
          state.disabled ||
          document.querySelector(".modal-root") ||
          Date.now() - last < 20000
        )
          return;
        last = Date.now();
        void state.submit(
          "/workspace/" + state.ticket.id,
          {
            revision: state.ticket.revision,
            action: "location",
            lat: coords.latitude,
            lng: coords.longitude,
          },
          "",
        );
      },
      () => {
        setSharing(false);
        setProblem("GPS unavailable. Check location permission.");
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 },
    );
    return () => {
      stopped = true;
      navigator.geolocation.clearWatch(watch);
    };
  }, [sharing]);
  return (
    <div className="svc-note">
      <p>
        {ticket.detail.rental.regNo} ·{" "}
        {sharing
          ? "Sharing your position with this customer and admin while the workspace is visible."
          : "Share GPS updates with the assigned customer and admin until arrival or leaving this workspace."}
      </p>
      <button
        disabled={!sharing && (disabled || !navigator.geolocation)}
        className="btn btn-secondary"
        onClick={() => {
          setProblem("");
          if (sharing && !disabled)
            void submit(
              "/workspace/" + ticket.id,
              { revision: ticket.revision, action: "stopSharing" },
              "Sharing stopped",
            );
          setSharing(!sharing);
        }}
      >
        {sharing ? "Stop live updates" : "Start live location sharing"}
      </button>
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
