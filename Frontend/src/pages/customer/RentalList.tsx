import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  age,
  groups,
  labels,
  rental,
  steps,
  type Application,
  type RentalRow,
} from "../../services/rental";
import "./rental.css";
export function Preview({
  a,
  kind,
  admin = false,
}: {
  a: Application;
  kind: string;
  admin?: boolean;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const file = a.files[kind];
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  useEffect(() => {
    setUrl("");
  }, [file.uploaded, a.id]);
  async function show() {
    if (url) {
      setUrl("");
      return;
    }
    try {
      const data = await rental<Blob>(
        "/" + a.id + "/documents/" + kind,
        "GET",
        undefined,
        admin,
        true,
      );
      if (!["image/jpeg", "image/png", "application/pdf"].includes(data.type))
        throw Error("Unsupported file.");
      setUrl(URL.createObjectURL(data));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div>
      <button className="btn btn-ghost" onClick={show}>
        {url ? "Close preview" : "Preview"} · {Math.ceil(file.size / 1024)} KB
      </button>
      {error && <p role="alert">{error}</p>}
      {url &&
        (file.mime === "application/pdf" ? (
          <iframe sandbox="" title={kind} src={url} />
        ) : (
          <img alt={kind} src={url} />
        ))}
    </div>
  );
}
export function ReviewCards({
  a,
  edit,
}: {
  a: Application;
  edit?: (i: number) => void;
}) {
  return (
    <>
      {groups.map((keys, i) => (
        <details open className="rv-file review-group" key={i}>
          <summary>{steps[i]}</summary>
          <div className="rv-line">
            {edit && (
              <button className="link-btn" onClick={() => edit(i)}>
                Edit
              </button>
            )}
          </div>
          {keys
            .filter((k) => a.fields[k])
            .map((k) => (
              <div className="rv-line" key={k}>
                <span>
                  {labels[k] || k.replace(/^(permanent|current)/, "$1 ")}
                </span>
                <strong>
                  {k === "licence" || k === "pan"
                    ? "••••" + a.fields[k].slice(-4)
                    : a.fields[k]}
                </strong>
              </div>
            ))}
          {i === 0 && (
            <p>
              Age {a.fields.dob ? age(a.fields.dob) : "—"} · Mobile{" "}
              {a.phoneVerified ? "verified" : "pending"} · Email{" "}
              {a.emailVerified ? "verified" : "pending"}
            </p>
          )}
          {i === 2 &&
            Object.keys(a.files).map((k) => (
              <p key={k}>{labels[k]} · uploaded</p>
            ))}
        </details>
      ))}
    </>
  );
}
export function RentalList({ admin = false }: { admin?: boolean }) {
  const [rows, setRows] = useState<RentalRow[]>([]);
  const [a, setA] = useState<Application>();
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [comment, setComment] = useState("");
  const [valid, setValid] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<void>) {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function load() {
    setRows(await rental<RentalRow[]>("", "GET", undefined, admin));
  }
  useEffect(() => {
    void run(load);
  }, [admin]);
  function reset() {
    setComment("");
    setValid("");
    setChecked([]);
    setA(undefined);
  }
  const list = rows.filter(
    (r) =>
      (!filter || r.state === filter) &&
      [r.customer, r.customerId, r.id, r.name]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <section className="rv rv-card">
      <div className="rv-line">
        <h2>{admin ? "Rental verification" : "My applications"}</h2>
        <button
          className="btn btn-ghost"
          disabled={busy}
          onClick={() => run(load)}
        >
          Refresh
        </button>
      </div>
      {!admin && <Link to="/customer/browse">Choose a bike</Link>}
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Checking applications…</p>}
      <div className="rv-grid">
        <input
          aria-label="Search applications"
          placeholder="Search by name or reference"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Filter by status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {Array.from(new Set(rows.map((x) => x.state))).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {!busy && !error && !list.length && <p>No matching applications.</p>}
      {list.map((r) => (
        <div className="rv-file rv-line" key={r.id}>
          <div>
            <strong>
              {r.name} · {r.state}
            </strong>
            <p>
              {r.id} {admin && r.customer + " · " + r.customerId}
            </p>
            {r.start && (
              <p>
                {r.start} – {r.end} · ₹{r.paise / 100}
              </p>
            )}
          </div>
          {admin ? (
            <button
              disabled={busy}
              className="btn btn-ghost"
              onClick={() =>
                run(async () => {
                  reset();
                  setA(
                    await rental<Application>(
                      "/" + r.id,
                      "GET",
                      undefined,
                      true,
                    ),
                  );
                })
              }
            >
              Inspect
            </button>
          ) : (
            <>
              <Link
                className="btn btn-primary"
                to={"/customer/application/" + r.id}
              >
                {r.state === "Draft" ? "Resume" : "View"}
              </Link>
              {[
                "Draft",
                "Rejected",
                "Resubmission Required",
                "Pending",
                "Approved",
              ].includes(r.state) && (
                <button
                  className="btn btn-ghost"
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Remove this rental application?"))
                      void run(async () => {
                        await rental("/" + r.id, "DELETE");
                        await load();
                      });
                  }}
                >
                  {r.state === "Draft" ? "Delete" : "Cancel"}
                </button>
              )}
            </>
          )}
        </div>
      ))}
      {admin && a && (
        <fieldset disabled={busy}>
          <h3>
            {a.id} · {a.state}
          </h3>
          <p>{a.eligible ? "Payment eligible" : a.reason}</p>
          <ReviewCards a={a} />
          {a.history?.map((h) => (
            <p key={h.time}>
              {h.time} · {h.reviewer} · {h.from} → {h.to} · {h.comment}
            </p>
          ))}
          {["Pending", "Under Review"].includes(a.state) && (
            <>
              {[...a.required, "eligibility"].map((k) => (
                <div key={k} className="rv-file">
                  {a.files[k] && <Preview a={a} kind={k} admin />}
                  <label>
                    <input
                      type="checkbox"
                      checked={checked.includes(k)}
                      onChange={(e) =>
                        setChecked(
                          e.target.checked
                            ? [...checked, k]
                            : checked.filter((x) => x !== k),
                        )
                      }
                    />{" "}
                    Verified{" "}
                    {labels[k] || "identity, age and vehicle eligibility"}
                  </label>
                </div>
              ))}
              <label>
                Verification valid through
                <input
                  type="date"
                  value={valid}
                  onChange={(e) => setValid(e.target.value)}
                />
              </label>
              <label>
                Review comments and corrections
                <input
                  maxLength={500}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </label>
              <div className="rv-actions">
                {[
                  "Under Review",
                  "Approved",
                  "Rejected",
                  "Resubmission Required",
                ].map((decision) => (
                  <button
                    key={decision}
                    className="btn btn-ghost"
                    disabled={
                      decision === "Approved"
                        ? !valid || checked.length !== a.required.length + 1
                        : decision !== "Under Review" && !comment.trim()
                    }
                    onClick={() =>
                      run(async () => {
                        await rental(
                          "/" + a.id + "/review",
                          "POST",
                          {
                            revision: a.revision,
                            decision,
                            comment,
                            checked,
                            validUntil: valid || null,
                          },
                          true,
                        );
                        reset();
                        await load();
                      })
                    }
                  >
                    {decision}
                  </button>
                ))}
              </div>
            </>
          )}
          <button className="link-btn" onClick={reset}>
            Close
          </button>
        </fieldset>
      )}
    </section>
  );
}
