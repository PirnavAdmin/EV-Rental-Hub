import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bike,
  FileCheck2,
  KeyRound,
  LocateFixed,
  MessageCircle,
  Phone,
  Plug,
  ShieldCheck,
  UserPlus,
  Trash2,
} from "lucide-react";
import { Field, Modal } from "../components/ui";
import {
  apiFetch,
  customerConnection,
  getAuthToken,
} from "../services/adminApi";
import { message, readDamage } from "../services/bikeService";
import "./safety.css";

type Contact = { id: string; name: string; phone: string };
type SafetyData = {
  contacts: Contact[];
  rides: { id: string; bikeName: string; status: string }[];
  support?: string;
  categories: string[];
};
async function safety<T>(path = "", body?: object, signal?: AbortSignal) {
  const token = getAuthToken();
  if (!token) throw Error("Please sign in again.");
  const result = await apiFetch<T>(
    "/customer/safety" + path,
    {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
        : AbortSignal.timeout(30000),
    },
    { ...customerConnection, token },
  );
  if (!result || typeof result !== "object" || getAuthToken() !== token)
    throw Error("Safety service unavailable.");
  return result;
}

function SharePosition({
  contact,
  close,
}: {
  contact: Contact;
  close: () => void;
}) {
  const [position, setPosition] = useState(""),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  function locate() {
    setError("");
    setPosition("");
    if (!navigator.geolocation) {
      setError("Location unavailable. Use a phone call instead.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        setLoading(false);
        setPosition(
          "My EV Rental Hub trip location at " +
            new Date(timestamp).toLocaleString("en-IN") +
            " (one-time snapshot): https://www.google.com/maps?q=" +
            coords.latitude.toFixed(5) +
            "," +
            coords.longitude.toFixed(5),
        );
      },
      () => {
        setError(
          "Could not get your location. Check permissions or call your contact.",
        );
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }
  return (
    <div className="safe-panel">
      <strong>
        Share with {contact.name} · {contact.phone}
      </strong>
      <p>
        Your position stays on this device until you open a messaging app.
        Review the message there before sending. This is not continuous
        tracking.
      </p>
      <button className="btn btn-secondary" onClick={locate} disabled={loading}>
        <LocateFixed size={16} />
        {loading
          ? "Locating…"
          : position
            ? "Refresh position"
            : "Get current position"}
      </button>
      {error && <p role="alert">{error}</p>}
      {position && (
        <>
          <p className="safe-preview">{position}</p>
          <div className="safe-row">
            <a
              className="btn btn-primary"
              rel="noreferrer"
              target="_blank"
              href={
                "https://wa.me/" +
                contact.phone.slice(1) +
                "?text=" +
                encodeURIComponent(position)
              }
            >
              Open WhatsApp
            </a>
            <a
              className="btn btn-secondary"
              href={
                "sms:" + contact.phone + "?body=" + encodeURIComponent(position)
              }
            >
              Open SMS
            </a>
          </div>
        </>
      )}
      <button className="link-btn" onClick={close}>
        Discard
      </button>
    </div>
  );
}

export default function Safety({
  close,
  onReport,
  language = "en",
}: {
  close?: () => void;
  onReport?: (id: string) => void;
  language?: string;
}) {
  const [data, setData] = useState<SafetyData>(),
    [version, setVersion] = useState(0),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [share, setShare] = useState<Contact>(),
    [remove, setRemove] = useState<Contact>(),
    [category, setCategory] = useState(""),
    [photos, setPhotos] = useState<string[]>([]),
    [reading, setReading] = useState(false),
    [fileError, setFileError] = useState(""),
    [receipt, setReceipt] = useState("");
  const lock = useRef(false);
  const reload = () => setVersion((n) => n + 1);
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      safety<SafetyData>("", undefined, ctrl.signal)
        .then((d) => {
          if (!Array.isArray(d.contacts))
            throw Error("Safety service unavailable.");
          if (!ctrl.signal.aborted) setData(d);
        })
        .catch((e) => {
          if (!ctrl.signal.aborted) setError(message(e));
        })
        .finally(() => {
          if (!ctrl.signal.aborted) setLoading(false);
        });
    }, 0);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [version]);
  async function act(
    path: string,
    body: object,
    success: (id: string) => void,
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await safety<{ id: string }>(path, body);
      if (!result.id) throw Error("Confirmation unavailable.");
      success(result.id);
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const replace = category.endsWith("replacement");
  const rides =
    data?.rides.filter((b) => !replace || b.status === "Active") ?? [];
  const required = replace || category === "Insurance claim request";
  const icons = [
    AlertTriangle,
    ShieldCheck,
    Bike,
    KeyRound,
    Plug,
    Bike,
    FileCheck2,
    ShieldCheck,
  ];
  return (
    <div className="safety" lang="en">
      <section className="safe-panel safe-call">
        <h3>Need urgent help?</h3>
        <p>
          In India, call 112 for emergency assistance. Reports go to rental
          support. They do not dispatch emergency services.
        </p>
        <div className="safe-row">
          <a className="btn btn-danger" href="tel:112">
            <Phone size={16} />
            Call 112
          </a>
          {data?.support && (
            <a
              className="btn btn-secondary"
              href={"tel:" + data.support.replace(/[^+0-9]/g, "")}
            >
              Call rental support
            </a>
          )}
          <Link
            className="btn btn-secondary"
            onClick={close}
            to="/customer/tracking"
          >
            Roadside repair
          </Link>
        </div>
      </section>
      {loading && <p role="status">Loading contacts…</p>}
      {error && !category && !remove && (
        <p role="alert">
          {error}{" "}
          <button className="link-btn" onClick={reload}>
            Retry
          </button>
        </p>
      )}
      {data && (
        <section className="safe-panel">
          <h3>Trusted contacts</h3>
          {!data.contacts.length && <p>No contacts saved yet.</p>}
          {data.contacts.map((c) => (
            <div className="safe-row" key={c.id}>
              <div>
                <strong>{c.name}</strong>
                <p>{c.phone}</p>
              </div>
              <a
                className="btn btn-secondary btn-sm"
                href={"tel:" + c.phone}
                aria-label={"Call " + c.name}
              >
                <Phone size={15} />
                Call
              </a>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setShare(c)}
              >
                <MessageCircle size={15} />
                Share location
              </button>
              {!close && (
                <button
                  className="icon-btn"
                  aria-label={"Remove " + c.name}
                  onClick={() => {
                    setRemove(c);
                    setError("");
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          {share && (
            <SharePosition
              key={share.id}
              contact={share}
              close={() => setShare(undefined)}
            />
          )}
          {!close && (
            <form
              className="safe-row"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form);
                let phone = String(f.get("phone")).replace(/[ ()-]/g, "");
                if (/^\d{10}$/.test(phone)) phone = "+91" + phone;
                if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
                  setError(
                    "Use a 10-digit Indian mobile number or include the country code with +.",
                  );
                  return;
                }
                void act(
                  "/contacts",
                  { name: String(f.get("name")).trim(), phone },
                  () => {
                    form.reset();
                    reload();
                  },
                );
              }}
            >
              <Field label="Contact name">
                <input name="name" maxLength={60} required />
              </Field>
              <Field label="Phone with country code">
                <input
                  type="tel"
                  name="phone"
                  placeholder="+91"
                  maxLength={24}
                  required
                />
              </Field>
              <button disabled={busy} className="btn btn-secondary">
                <UserPlus size={16} />
                Save contact
              </button>
            </form>
          )}
        </section>
      )}
      {close ? (
        <Link className="btn btn-primary" onClick={close} to="/customer/safety">
          Manage contacts & report an incident
        </Link>
      ) : (
        data && (
          <section className="safe-panel">
            <h3>Report an incident or request help</h3>
            <div className="safe-grid">
              {data.categories.map((label, i) => {
                const Icon = icons[i] ?? ShieldCheck;
                return (
                  <button
                    className="btn btn-secondary"
                    key={label}
                    onClick={() => {
                      setCategory(label);
                      setError("");
                      setPhotos([]);
                      setFileError("");
                      setReceipt("");
                    }}
                  >
                    <Icon size={17} />
                    {label}
                  </button>
                );
              })}
            </div>
            {receipt && (
              <p role="status">
                Report received · {receipt}. Follow updates below.
              </p>
            )}
          </section>
        )
      )}
      {remove && (
        <Modal
          open
          title={"Remove " + remove.name + "?"}
          onClose={() => setRemove(undefined)}
        >
          {error && <p role="alert">{error}</p>}
          <button
            className="btn btn-danger"
            disabled={busy}
            onClick={() =>
              act("/contacts/" + remove.id + "/remove", {}, () => {
                setShare(undefined);
                setRemove(undefined);
                reload();
              })
            }
          >
            Remove trusted contact
          </button>
        </Modal>
      )}
      {category && (
        <Modal
          open
          title={category}
          onClose={() => {
            if (!busy && !reading) setCategory("");
          }}
        >
          <form
            className="safety"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                time = f.get("occurred");
              void act(
                "/incidents",
                {
                  category,
                  language,
                  booking: f.get("booking") || null,
                  description: f.get("description"),
                  place: f.get("place"),
                  occurred: time ? new Date(String(time)).toISOString() : null,
                  photos,
                },
                (id) => {
                  setCategory("");
                  setPhotos([]);
                  setReceipt(id);
                  onReport?.(id);
                },
              );
            }}
          >
            <p>
              Rental support will review your request. This does not file a
              police report or an insurer claim, approve a replacement, or
              dispatch help.
            </p>
            <Field
              label={
                required ? "Affected rental *" : "Affected rental (optional)"
              }
            >
              <select name="booking" required={required}>
                <option value="">Select rental</option>
                {rides.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.bikeName} · {r.id} · {r.status}
                  </option>
                ))}
              </select>
            </Field>
            {required && !rides.length && (
              <p role="alert">
                {replace
                  ? "An active rental is required."
                  : "No eligible rental found."}{" "}
                Contact support for help.
              </p>
            )}
            <Field label="When it happened (local time)">
              <input name="occurred" type="datetime-local" />
            </Field>
            <Field label="Location or landmark (optional)">
              <input name="place" maxLength={150} />
            </Field>
            <Field label="What happened? *">
              <textarea name="description" required maxLength={700} rows={4} />
            </Field>
            <Field label="Photos · up to 3 JPEG or PNG files, 1 MB each">
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png"
                disabled={reading || busy}
                onChange={async (e) => {
                  setReading(true);
                  setPhotos([]);
                  setFileError("");
                  try {
                    setPhotos(await readDamage(e.target.files));
                  } catch (err) {
                    setFileError(message(err));
                  } finally {
                    setReading(false);
                  }
                }}
              />
            </Field>
            <small>
              Photos are shared with rental support and may contain embedded
              location information.
            </small>
            <div className="safe-row">
              {photos.map((url, i) => (
                <img
                  key={i}
                  width={86}
                  src={url}
                  alt={"Attachment " + (i + 1)}
                />
              ))}
            </div>
            {(error || fileError) && <p role="alert">{fileError || error}</p>}
            <button
              className="btn btn-primary"
              disabled={
                busy || reading || !!fileError || (required && !rides.length)
              }
            >
              {busy ? "Submitting…" : "Submit to rental support"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
