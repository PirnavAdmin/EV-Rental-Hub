import MapView from "../components/MapView";
import { latLng } from "leaflet";
import { readDamage } from "../services/bikeService";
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
  worker?: boolean;
  submit: Submit;
  busy: boolean;
  error: string;
};

export function ServiceHistory({
  ticket,
  data,
  admin,
  worker = false,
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
  const staff = admin || worker;
  const [code, setCode] = useState("");
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState<string[]>([]);
  const [gps, setGps] = useState<{ lat: number; lng: number }>();
  const [lines, setLines] = useState(d.items ?? []);
  const hasLocation = d.latitude != null && d.longitude != null && d.located;
  const recent =
    hasLocation && Date.now() - Date.parse(d.located + "+05:30") < 300000;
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
        t.active &&
        t.available &&
        !t.busy &&
        t.id !== v.technicianId &&
        covers(t, v.pin),
    );
  const labels: Record<string, string> = {
    advance:
      d.stage === 1
        ? "Accept request"
        : d.stage === 4
          ? "Start repair"
          : "Record " + data.stages[d.stage + 1],
    reassign: worker ? "Decline request" : "Request Another Technician",
    reject: "Reject charges",
    inspect: "Record inspection",
    before: "Upload before photos",
    after: "Upload after photos",
    finish: d.codeSent ? "Resend OTP" : "Complete repair & send OTP",
    verify: "Verify completion OTP",
    location: "Share location & ETA",
    assign: "Reassign technician",
    cancel: "Cancel request",
    parts: "Update parts quote",
    approve: "Approve charges",
    rate: "Rate technician",
    paid: "Record verified payment",
    earnings: "Record technician earnings",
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
  async function loadPhotos(kind = "damage") {
    setFailure("");
    setFetching(true);
    try {
      setIndex(0);
      setPhotos(
        await serviceApi<string[]>(admin, "/" + ticket.id + "/images/" + kind),
      );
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
          {d.stage < 6 && d.reassign
            ? "Reassignment requested"
            : d.stage === 5 && d.codeSent
              ? "Awaiting OTP"
              : data.stages[d.stage]}
        </span>
      </div>
      <h3>{v.issue}</h3>
      <p>
        {r.bike} · {r.regNo} · {r.id}
      </p>
      <p className="muted">
        {v.scheduled ? "Scheduled" : v.doorstep ? "Doorstep" : "Roadside"} ·{" "}
        {localTime(d.serviceTime)}
      </p>
      <div className="svc-note">
        <strong>
          {d.technician} · {v.technicianId}
        </strong>
        <p>
          {d.contact} ·{" "}
          {d.approved
            ? payment
            : d.rejected
              ? "Charges rejected"
              : "Awaiting customer approval"}
        </p>
        <p>
          Service{" "}
          {cancelled ? "cancelled" : d.labour ? rupees(d.labour) : "free"} ·
          Parts {rupees(d.parts)} · Total {rupees(charge)}
        </p>
        {!cancelled &&
          d.items?.map((part, i) => (
            <p className="between" key={i}>
              <span>{part.name}</span>
              <strong>{rupees(part.amount)}</strong>
            </p>
          ))}
        {!d.items?.length && d.note && !cancelled && <p>Parts: {d.note}</p>}
      </div>
      <details open={!done && !cancelled}>
        <summary>Service details &amp; timeline</summary>
        {staff && (
          <p>
            {r.name} · <a href={"tel:" + r.phone}>{r.phone}</a> · Rental started{" "}
            {localTime(r.start)}
          </p>
        )}
        {staff && !cancelled && (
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
        {d.photos > 0 && (
          <button
            className="btn btn-ghost btn-sm"
            disabled={fetching}
            onClick={() => loadPhotos()}
          >
            <Images size={14} /> View {d.photos} photos
          </button>
        )}
        {d.inspection && <p>Inspection · {d.inspection}</p>}
        {d.repair && <p>Repair · {d.repair}</p>}
        {d.review && <p>Feedback · {d.review}</p>}
        {(["before", "after"] as const).map(
          (kind) =>
            d[kind] && (
              <button
                key={kind}
                className="btn btn-sm btn-ghost"
                disabled={fetching}
                onClick={() => loadPhotos(kind)}
              >
                {kind} photos · {localTime(d[kind]!)}
              </button>
            ),
        )}
        {(d.stage === 2 || d.stage === 3) && !d.reassign && (
          <div className="svc-note">
            {recent ? (
              <>
                <MapView
                  height={210}
                  markers={[
                    {
                      id: "tech",
                      lat: d.latitude!,
                      lng: d.longitude!,
                      title: d.technician,
                      type: "technician",
                    },
                    ...(v.lat != null && v.lng != null
                      ? [
                          {
                            id: "visit",
                            lat: v.lat,
                            lng: v.lng,
                            title: "Service location",
                          },
                        ]
                      : []),
                  ]}
                />
                {v.lat != null && v.lng != null && (
                  <p>
                    {(
                      latLng(v.lat, v.lng).distanceTo(
                        latLng(d.latitude!, d.longitude!),
                      ) / 1000
                    ).toFixed(2)}{" "}
                    km straight-line distance
                  </p>
                )}
              </>
            ) : (
              <p>Current technician location unavailable</p>
            )}
            {d.located && <p>Last shared · {localTime(d.located)}</p>}
            <p>
              {recent && d.eta && Date.parse(d.eta + "+05:30") > Date.now()
                ? "Technician ETA · " + localTime(d.eta)
                : "Arrival estimate unavailable"}
            </p>
          </div>
        )}
        {d.stage === 5 && d.codeSent && (
          <p>
            OTP requested {localTime(d.codeSent)} · Valid for 10 minutes. Share
            only after checking the repair.
          </p>
        )}
        {!staff && import.meta.env.DEV && d.stage === 5 && d.codeSent && (
          <button
            className="link-btn"
            onClick={() =>
              serviceApi<{ code: string }>(
                false,
                "/" + ticket.id + "/development-code",
              )
                .then((r) => setCode(r.code))
                .catch((e) => setFailure(message(e)))
            }
          >
            Development OTP {code}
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
        {!admin && d.stage < 6 && (
          <>
            <Call phone={worker ? r.phone : d.contact} />
            <a
              className="btn btn-sm btn-secondary"
              target="_blank"
              rel="noreferrer"
              href={
                "https://wa.me/" +
                ((worker ? r.phone : d.contact).replace(/\D/g, "").length === 10
                  ? "91"
                  : "") +
                (worker ? r.phone : d.contact).replace(/\D/g, "")
              }
            >
              WhatsApp
            </a>
          </>
        )}
        {admin && before && button("assign", !candidates.length)}
        {!admin && before && !d.reassign && button("reassign")}
        {staff && !d.reassign && before && (
          <>
            {button("parts")}
            {d.stage === 4 && !d.before && button("before")}
            {d.stage === 4 && !d.inspection
              ? button("inspect")
              : button("advance", d.stage === 4 && !d.approved)}
            {worker && (d.stage === 2 || d.stage === 3) && button("location")}
          </>
        )}
        {staff && d.stage === 5 && (
          <>
            {!d.after && !d.codeSent && button("after")}
            {worker ||
            !data.technicians.find((x) => x.info.id === v.technicianId)?.info
              .account ? (
              button("finish")
            ) : (
              <p>Completion handled by assigned technician</p>
            )}
            {d.codeSent &&
              (worker ||
                !data.technicians.find((x) => x.info.id === v.technicianId)
                  ?.info.account) &&
              button("verify")}
          </>
        )}
        {!staff && !d.approved && !d.rejected && before && (
          <>
            {button("approve")}
            {button("reject")}
          </>
        )}
        {!worker && before && button("cancel")}
        {done && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => invoice(ticket, true)}
          >
            View Invoice
          </button>
        )}
        {done && (
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => invoice(ticket)}
          >
            <Download size={15} /> Download PDF
          </button>
        )}
        {done && !staff && !d.stars && button("rate")}
        {done && admin && d.earnings == null && button("earnings")}
        {staff && d.earnings != null && (
          <p>Technician earnings {rupees(d.earnings)}</p>
        )}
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
        title={"Repair photos · " + (index + 1) + " / " + photos.length}
        onClose={() => setPhotos([])}
      >
        <img src={photos[index]} alt={"Repair photo " + (index + 1)} />
        <div className="svc-actions">
          <button
            className="btn btn-secondary"
            disabled={!index}
            onClick={() => setIndex(index - 1)}
          >
            Previous
          </button>
          <button
            className="btn btn-secondary"
            disabled={index + 1 >= photos.length}
            onClick={() => setIndex(index + 1)}
          >
            Next
          </button>
        </div>
      </Modal>
      <Modal
        open={!!action}
        title={labels[action] || "Service request"}
        onClose={() => {
          if (!busy) {
            setAction("");
            setGps(undefined);
            setPreview([]);
            setFailure("");
          }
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
                items: action === "parts" ? lines : undefined,
                code: form.get("code"),
                earnings: Number(form.get("earnings")),
                images: preview.length ? preview : undefined,
                ...gps,
                eta: form.get("eta"),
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
            <div className="svc-wide">
              {lines.map((line, i) => (
                <div key={i} className="svc-part">
                  <input
                    required
                    aria-label="Part and quantity"
                    placeholder="Part and quantity"
                    maxLength={80}
                    value={line.name}
                    onChange={(e) =>
                      setLines(
                        lines.map((x, j) =>
                          i === j ? { ...x, name: e.target.value } : x,
                        ),
                      )
                    }
                  />
                  <input
                    aria-label="Amount in INR"
                    required
                    type="number"
                    value={line.amount || ""}
                    min=".01"
                    step=".01"
                    placeholder="INR"
                    onChange={(e) =>
                      setLines(
                        lines.map((x, j) =>
                          i === j
                            ? { ...x, amount: Number(e.target.value) }
                            : x,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setLines(lines.filter((_, j) => j !== i))}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                className="btn btn-secondary"
                type="button"
                disabled={lines.length >= 20}
                onClick={() => setLines([...lines, { name: "", amount: 0 }])}
              >
                Add part
              </button>
              <p>
                Total including service{" "}
                {rupees(lines.reduce((n, i) => n + i.amount, d.labour))}.
                Sending replaces all parts and requires fresh approval.
              </p>
            </div>
          )}
          {action === "location" && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  navigator.geolocation
                    ? navigator.geolocation.getCurrentPosition(
                        (p) =>
                          setGps({
                            lat: p.coords.latitude,
                            lng: p.coords.longitude,
                          }),
                        () => setFailure("Location permission unavailable."),
                        { timeout: 12000 },
                      )
                    : setFailure("Location unavailable")
                }
              >
                {gps ? "Position ready" : "Use current position"}
              </button>
              <Field label="Technician ETA (IST, optional)">
                <input name="eta" type="datetime-local" />
              </Field>
              <p className="svc-wide">
                Confirm to share this position once with the customer and
                administrator.
              </p>
            </>
          )}
          {(action === "before" || action === "after") && (
            <div className="svc-wide">
              <Field label="Select 1–3 JPEG or PNG images, up to 1 MB each">
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  required
                  onChange={async (e) => {
                    setPreview([]);
                    setFailure("");
                    try {
                      setPreview(await readDamage(e.target.files));
                    } catch (err) {
                      setFailure(message(err));
                    }
                  }}
                />
              </Field>
              <div className="svc-actions">
                {preview.map((src, i) => (
                  <img
                    key={i}
                    width={100}
                    alt={"Preview " + (i + 1)}
                    src={src}
                  />
                ))}
              </div>
              {busy && <progress aria-label="Uploading images" />}
            </div>
          )}
          {action === "cancel" && (
            <Field label="Cancellation reason">
              <select name="note" required>
                <option value="">Choose a reason</option>
                {[
                  "Technician taking too long",
                  "Problem resolved",
                  "Incorrect location",
                  "Technician unavailable",
                  "Service no longer required",
                  "Other",
                ].map((reason) => (
                  <option key={reason}>{reason}</option>
                ))}
              </select>
            </Field>
          )}
          {action === "verify" && (
            <Field label="Customer completion code">
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                name="code"
                pattern="[0-9]{6}"
                required
              />
            </Field>
          )}
          {(action === "inspect" ||
            action === "rate" ||
            action === "reassign" ||
            (action === "finish" && !d.codeSent)) && (
            <Field
              label={
                action === "rate"
                  ? "Public review (avoid personal details)"
                  : action === "inspect"
                    ? "Inspection notes"
                    : action === "reassign"
                      ? "Reason"
                      : "Completed repair and replaced parts"
              }
            >
              <textarea
                maxLength={500}
                name="note"
                required={action !== "rate"}
              />
            </Field>
          )}
          {failure && <p role="alert">{failure}</p>}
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
          {action === "earnings" && (
            <Field label="Verified earnings in INR (records only, no transfer)">
              <input
                type="number"
                name="earnings"
                required
                min="0.01"
                max="1000000"
                step="0.01"
              />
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
          <button
            className="btn btn-primary svc-wide"
            disabled={
              busy ||
              (action === "location" && !gps) ||
              (["before", "after"].includes(action) && !preview.length)
            }
          >
            {busy ? "Saving..." : "Confirm"}
          </button>
        </form>
      </Modal>
    </article>
  );
}
