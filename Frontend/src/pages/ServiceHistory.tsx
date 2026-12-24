import { useState } from "react";
import { CheckCircle2, Download, Images, Star } from "lucide-react";
import { Field, Modal } from "../components/ui";
import {
  covers,
  invoice,
  localTime,
  message,
  rupees,
  serviceApi,
  type ServiceData,
  type Ticket,
} from "../services/bikeService";
import { Call, type Submit } from "./ServiceForms";

type Props = {
  ticket: Ticket;
  data: ServiceData;
  admin: boolean;
  submit: Submit;
  busy: boolean;
  error: string;
};

export function ServiceHistory({
  ticket,
  data,
  admin,
  submit,
  busy,
  error,
}: Props) {
  const d = ticket.detail,
    v = d.visit,
    r = d.rental;
  const [action, setAction] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [failure, setFailure] = useState("");
  const [fetching, setFetching] = useState(false);
  const charge = d.parts + d.labour;
  const before = d.stage < 5;
  const done = d.stage === 6;
  const cancelled = d.stage === 7;
  const payment = !charge
    ? "Nothing due"
    : d.paid
      ? "Paid"
      : done
        ? "Payment pending"
        : "Not billed";
  const candidates = data.technicians
    .map((x) => x.info)
    .filter(
      (t) =>
        t.active && t.available && t.id !== v.technicianId && covers(t, v.pin),
    );
  const labels: Record<string, string> = {
    advance: "Record: " + data.stages[d.stage + 1],
    assign: "Reassign technician",
    cancel: "Cancel request",
    parts: "Update parts quote",
    approve: "Approve charges",
    rate: "Rate technician",
    paid: "Record verified payment",
  };
  const button = (id: string, disabled = false) => (
    <button
      className={
        "btn btn-sm " + (id === "cancel" ? "btn-ghost" : "btn-secondary")
      }
      disabled={busy || disabled}
      onClick={() => setAction(id)}
    >
      {labels[id]}
    </button>
  );
  async function loadPhotos() {
    setFailure("");
    setFetching(true);
    try {
      setPhotos(await serviceApi<string[]>(true, "/" + ticket.id + "/images"));
    } catch (e) {
      setFailure(message(e));
    } finally {
      setFetching(false);
    }
  }
  return (
    <article className="card card-pad svc-history">
      <div className="between">
        <span className="mono tiny">{ticket.id}</span>
        <span
          className={
            "status " +
            (done
              ? "status-success"
              : cancelled
                ? "status-neutral"
                : "status-warning")
          }
        >
          {data.stages[d.stage]}
        </span>
      </div>
      <h3>{v.issue}</h3>
      <p>
        {r.bike} · {r.regNo} · {r.id}
      </p>
      <p className="muted">
        {v.scheduled ? "Scheduled" : "Roadside"} · {localTime(d.serviceTime)}
      </p>
      <div className="svc-note">
        <strong>
          {d.technician} · {v.technicianId}
        </strong>
        <p>
          {d.contact} · {d.approved ? payment : "Awaiting customer approval"}
        </p>
        <p>
          Service{" "}
          {cancelled ? "cancelled" : d.labour ? rupees(d.labour) : "free"} ·
          Parts {rupees(d.parts)} · Total {rupees(charge)}
        </p>
        {d.note && !cancelled && <p>Parts: {d.note}</p>}
      </div>
      <details open={!done && !cancelled}>
        <summary>Service details &amp; timeline</summary>
        {admin && (
          <p>
            {r.name} · <a href={"tel:" + r.phone}>{r.phone}</a> · Rental started{" "}
            {localTime(r.start)}
          </p>
        )}
        {admin && !cancelled && (
          <p>
            Service eligibility:{" "}
            {d.labour
              ? "Standard daily charge"
              : "Free period or already covered for this service day"}
          </p>
        )}
        <p>{v.description}</p>
        <p>{[v.address, v.landmark, v.pin].filter(Boolean).join(", ")}</p>
        {v.lat != null && v.lng != null && (
          <a
            className="link-btn"
            target="_blank"
            rel="noreferrer"
            href={
              "https://www.openstreetmap.org/?mlat=" + v.lat + "&mlon=" + v.lng
            }
          >
            View shared location
          </a>
        )}
        {admin && d.photos > 0 && (
          <button
            className="btn btn-ghost btn-sm"
            disabled={fetching}
            onClick={loadPhotos}
          >
            <Images size={14} /> View {d.photos} photos
          </button>
        )}
        {failure && <p role="alert">{failure}</p>}
        <ol className="svc-events">
          {d.events.map((e, i) => (
            <li key={i}>
              <CheckCircle2 size={16} />
              <div>
                {e.label}
                <small>{localTime(e.time)}</small>
              </div>
            </li>
          ))}
        </ol>
      </details>
      <div className="svc-actions">
        {!admin && d.stage < 6 && <Call phone={d.contact} />}
        {admin && before && (
          <>
            {button("assign", !candidates.length)}
            {button("parts")}
          </>
        )}
        {admin &&
          d.stage < 6 &&
          button("advance", d.stage === 4 && !d.approved)}
        {!admin && !d.approved && before && button("approve")}
        {before && button("cancel")}
        {done && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => invoice(ticket)}
          >
            <Download size={15} /> Download invoice
          </button>
        )}
        {done && !admin && !d.stars && button("rate")}
        {done && admin && !d.paid && charge > 0 && button("paid")}
        {d.stars > 0 && (
          <span className="chip">
            <Star size={14} />
            {d.stars}/5
          </span>
        )}
      </div>
      <Modal
        open={!!photos.length}
        title="Damage photos"
        onClose={() => setPhotos([])}
      >
        {photos.map((src, i) => (
          <img key={i} src={src} alt={"Damage photo " + (i + 1)} />
        ))}
      </Modal>
      <Modal
        open={!!action}
        title={labels[action] || "Service request"}
        onClose={() => {
          if (!busy) setAction("");
        }}
      >
        <form
          className="svc-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void submit(
              "/" + ticket.id,
              {
                revision: ticket.revision,
                action,
                technicianId: form.get("tech"),
                parts: Number(form.get("parts")),
                note: form.get("note"),
                stars: Number(form.get("stars")),
              },
              "Service request updated",
            );
          }}
        >
          <p className="svc-wide">
            {r.bike} · {v.issue} · {d.technician}
          </p>
          {action === "assign" && (
            <Field label="Available in this PIN">
              <select name="tech" required>
                {candidates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} · {t.id}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {action === "parts" && (
            <>
              <Field label="Total parts charge (INR)">
                <input
                  name="parts"
                  type="number"
                  required
                  min="0"
                  max="1000000"
                  step="0.01"
                  defaultValue={d.parts}
                />
              </Field>
              <Field label="Parts and quantities">
                <input
                  name="note"
                  maxLength={500}
                  required
                  defaultValue={d.note || ""}
                />
              </Field>
              <p className="svc-wide">
                The customer must approve the updated total before work starts.
              </p>
            </>
          )}
          {action === "approve" && (
            <p className="svc-note svc-wide">
              Service {rupees(d.labour)} + parts {rupees(d.parts)} (
              {d.note || "No parts"}) = {rupees(charge)}
            </p>
          )}
          {action === "rate" && (
            <Field label="Rating">
              <select name="stars" required>
                <option value="">Choose</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </Field>
          )}
          {action === "paid" && (
            <Field label={"External payment reference for " + rupees(charge)}>
              <input name="note" required maxLength={100} />
            </Field>
          )}
          {action === "advance" && (
            <p className="svc-wide">
              Confirm this update only after the technician reports it. The API
              checks the actual service day before work begins.
            </p>
          )}
          {error && (
            <p role="alert" className="form-error svc-wide">
              {error}
            </p>
          )}
          <button className="btn btn-primary svc-wide" disabled={busy}>
            {busy ? "Saving..." : "Confirm"}
          </button>
        </form>
      </Modal>
    </article>
  );
}
