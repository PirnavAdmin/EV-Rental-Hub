import { useEffect, useState, type FormEvent } from "react";
import { LocateFixed, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { Field, Modal } from "../components/ui";
import {
  covers,
  localTime,
  message,
  readDamage,
  rupees,
  serviceApi,
  type Point,
  type Rental,
  type ServiceData,
  type Technician,
} from "../services/bikeService";

export type Submit = (
  path: string,
  body: object,
  success: string,
) => Promise<void>;
type FormProps = {
  tech: Technician;
  close: () => void;
  submit: Submit;
  busy: boolean;
  error: string;
};

export const blankTech: Technician = {
  id: "",
  name: "",
  phone: "",
  area: "",
  pins: "",
  specialty: "",
  active: true,
  available: true,
  years: 0,
  lat: null,
  lng: null,
  revision: 0,
};

export function TechnicianForm({
  tech,
  close,
  submit,
  busy,
  error,
}: FormProps) {
  const [photo, setPhoto] = useState<string>();
  const [processing, setProcessing] = useState(false);
  const [photoError, setPhotoError] = useState("");
  async function preparePhoto(file?: File) {
    if (!file) return;
    setProcessing(true);
    setPhotoError("");
    try {
      if (
        !["image/jpeg", "image/png"].includes(file.type) ||
        file.size > 5 * 1024 * 1024
      )
        throw Error("Choose a JPG or PNG up to 5 MB.");
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 192;
      const context = canvas.getContext("2d")!;
      const side = Math.min(image.width, image.height);
      context.fillStyle = "white";
      context.fillRect(0, 0, 192, 192);
      context.drawImage(
        image,
        (image.width - side) / 2,
        (image.height - side) / 2,
        side,
        side,
        0,
        0,
        192,
        192,
      );
      image.close();
      setPhoto(canvas.toDataURL("image/jpeg", 0.85));
    } catch (e) {
      setPhotoError(message(e));
    } finally {
      setProcessing(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (processing || photoError) return;
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const lat = get("lat"),
      lng = get("lng");
    void submit(
      "/technicians",
      {
        ...tech,
        account: get("account") || null,
        opens: get("opens") || null,
        closes: get("closes") || null,
        photo,
        name: get("name"),
        phone: get("phone"),
        area: get("area"),
        pins: get("pins"),
        years: Number(get("years")),
        specialty: get("specialty"),
        lat: lat ? Number(lat) : null,
        lng: lng ? Number(lng) : null,
        active: f.has("active"),
        available: f.has("available"),
      },
      "Technician saved",
    );
  }
  return (
    <Modal
      open
      onClose={close}
      title={tech.id ? "Edit technician" : "Add technician"}
    >
      <form onSubmit={save} className="svc-form">
        <div className="svc-wide svc-portrait">
          <img
            src={(photo ?? tech.photo) || "/images/sample-avatar.jpg"}
            alt="Technician preview"
          />
          <Field label="Profile photo" hint="JPG or PNG, up to 5 MB">
            <input
              type="file"
              disabled={processing || busy}
              accept="image/jpeg,image/png"
              onChange={(e) => {
                void preparePhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </Field>
          {(photo ?? tech.photo) && (
            <button
              type="button"
              className="link-btn"
              disabled={processing}
              onClick={() => {
                setPhoto("");
                setPhotoError("");
              }}
            >
              Remove photo
            </button>
          )}
        </div>
        {photoError && (
          <p className="form-error svc-wide" role="alert">
            {photoError}
          </p>
        )}
        <Field label="Full name" required>
          <input
            name="name"
            defaultValue={tech.name}
            required
            maxLength={100}
          />
        </Field>
        <Field label="Registered mobile" required>
          <input
            name="phone"
            type="tel"
            placeholder="10-digit mobile"
            pattern="[6-9][0-9]{9}"
            required
            defaultValue={tech.phone}
          />
        </Field>
        <Field
          label="Linked customer account ID"
          hint="Optional technician access. Verify identity and matching phone before linking."
        >
          <input name="account" defaultValue={tech.account || ""} />
        </Field>
        <Field label="Daily opening (IST)">
          <input name="opens" type="time" defaultValue={tech.opens || ""} />
        </Field>
        <Field label="Daily closing (IST)">
          <input name="closes" type="time" defaultValue={tech.closes || ""} />
        </Field>
        <Field
          label="Service areas"
          hint="Separate multiple areas with commas"
          required
        >
          <input
            name="area"
            required
            maxLength={120}
            defaultValue={tech.area}
          />
        </Field>
        <Field
          label="Coverage PIN codes"
          required
          hint="Separate six-digit PINs with commas"
        >
          <input
            name="pins"
            required
            maxLength={240}
            defaultValue={tech.pins}
          />
        </Field>
        <Field label="Specialization" required>
          <input
            name="specialty"
            required
            maxLength={120}
            defaultValue={tech.specialty}
          />
        </Field>
        <Field label="Experience in years" required>
          <input
            name="years"
            type="number"
            required
            min={0}
            max={80}
            defaultValue={tech.years}
          />
        </Field>
        <p className="muted small svc-wide">
          Optional public service base. Enter both coordinates to appear on the
          customer map.
        </p>
        <Field label="Latitude">
          <input
            type="number"
            name="lat"
            min={-90}
            max={90}
            step="any"
            defaultValue={tech.lat ?? ""}
          />
        </Field>
        <Field label="Longitude">
          <input
            type="number"
            name="lng"
            min={-180}
            max={180}
            step="any"
            defaultValue={tech.lng ?? ""}
          />
        </Field>
        <label>
          <input name="active" type="checkbox" defaultChecked={tech.active} />{" "}
          Active listing
        </label>
        <label>
          <input
            name="available"
            type="checkbox"
            defaultChecked={tech.available}
          />{" "}
          Available
        </label>
        {error && (
          <p className="form-error svc-wide" role="alert">
            {error}
          </p>
        )}
        <button
          className="btn btn-primary svc-wide"
          disabled={busy || processing || !!photoError}
        >
          Save technician
        </button>
      </form>
    </Modal>
  );
}

type Quote = { when: string; labour: number; parts: number };
export function RequestForm({
  tech,
  close,
  submit,
  busy,
  error,
  rental,
  point,
  locate,
  locating,
  chat,
  claimPin,
  emergencyPin,
  data,
}: FormProps & {
  rental?: Rental;
  point?: Point;
  locate: () => void;
  locating: boolean;
  chat: boolean;
  claimPin?: string;
  emergencyPin?: string;
  data: ServiceData;
}) {
  const [issue, setIssue] = useState("");
  const [address, setAddress] = useState("");
  const [pin, setPin] = useState(claimPin ?? emergencyPin ?? "");
  const [landmark, setLandmark] = useState("");
  const [share, setShare] = useState(false);
  const [priority, setPriority] = useState("now");
  const later = priority === "later";
  const [time, setTime] = useState("");
  const [quote, setQuote] = useState<Quote>();
  const [problem, setProblem] = useState("");
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);
  const scheduled = later ? time : "";
  const booking = rental?.id;
  useEffect(() => {
    setQuote(undefined);
    setProblem("");
    if (!booking || (later && !scheduled)) return;
    const controller = new AbortController();
    const query = new URLSearchParams({
      booking,
      ...(scheduled ? { scheduled } : {}),
    });
    const timer = setTimeout(() => {
      serviceApi<Quote>(false, "/quote?" + query, undefined, controller.signal)
        .then((q) => {
          if (!controller.signal.aborted) setQuote(q);
        })
        .catch((e) => {
          if (!controller.signal.aborted) setProblem(message(e));
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [booking, chat, later, scheduled]);

  const location = [
    address,
    landmark,
    pin,
    share && point && point.lat + ", " + point.lng,
  ]
    .filter(Boolean)
    .join(", ");
  const text = [
    "Hello, I am an EV Rental Hub customer. I need immediate repair assistance.",
    (rental?.name || data.profile?.name) &&
      "Customer: " + (rental?.name || data.profile?.name),
    rental && "Bike: " + rental.bike + " (" + rental.regNo + ")",
    "Location: " + (location || "To be confirmed"),
    "Problem: " + (issue || "To be confirmed"),
    "Service eligibility: " +
      (!rental
        ? "No active rental"
        : !quote
          ? "To be confirmed"
          : quote.labour
            ? "Paid (" + rupees(quote.labour) + ")"
            : "Free service (parts separate)"),
    "Could you please come to my location and repair my bike as soon as possible?",
  ]
    .filter(Boolean)
    .join("\n");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (
      !quote ||
      !booking ||
      reading ||
      busy ||
      chat ||
      (claimPin && quote.labour)
    )
      return;
    const form = e.currentTarget;
    setReading(true);
    setFileError("");
    try {
      const formData = new FormData(form);
      const images = await readDamage(
        form.querySelector<HTMLInputElement>("input[type=file]")?.files ?? null,
      );
      await submit(
        "",
        {
          visit: {
            bookingId: booking,
            technicianId: tech.id,
            issue,
            description: formData.get("description"),
            address,
            landmark,
            pin,
            lat: share ? point?.lat : null,
            lng: share ? point?.lng : null,
            scheduled: scheduled || null,
            doorstep: priority !== "now",
          },
          images,
          expectedCharge: quote.labour,
        },
        "Service requested",
      );
    } catch (e) {
      setFileError(message(e));
    } finally {
      setReading(false);
    }
  }
  return (
    <Modal
      open
      size="lg"
      onClose={() => {
        if (!reading) close();
      }}
      title={
        chat
          ? "Review WhatsApp message"
          : claimPin
            ? "Claim Free Service"
            : "Book Service"
      }
      subtitle={tech.name + " / " + tech.area + " / " + tech.phone}
    >
      <form className="svc-form" onSubmit={send}>
        {rental && (
          <div className="svc-wide svc-note">
            <strong>
              {rental.name} · {rental.phone}
            </strong>
            <p>
              {rental.bike} · {rental.regNo} · {rental.id}
            </p>
          </div>
        )}
        <Field label="Problem category" required>
          <select
            value={issue}
            required
            onChange={(e) => setIssue(e.target.value)}
          >
            <option value="">Choose a problem</option>
            {data.issues.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field
          label="PIN code"
          required={!chat}
          hint={"Coverage: " + tech.pins}
        >
          <input
            required={!chat}
            inputMode="numeric"
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        </Field>
        <Field label="Complete service address" required={!chat}>
          <input
            maxLength={350}
            required={!chat}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </Field>
        <Field label="Nearby landmark">
          <input
            maxLength={120}
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
          />
        </Field>
        {!point && (
          <button
            className="btn btn-ghost svc-wide"
            type="button"
            disabled={locating}
            onClick={locate}
          >
            <LocateFixed size={16} />
            {locating ? "Locating..." : "Use my current location"}
          </button>
        )}
        {point && (
          <label className="svc-wide">
            <input
              type="checkbox"
              checked={share}
              onChange={(e) => setShare(e.target.checked)}
            />{" "}
            Include my location ({point.lat}, {point.lng})
          </label>
        )}
        {chat ? (
          <>
            <p className="svc-wide svc-note">{text}</p>
            <a
              className="btn btn-green svc-wide"
              target="_blank"
              rel="noreferrer"
              href={
                "https://wa.me/91" +
                tech.phone +
                "?text=" +
                encodeURIComponent(text)
              }
            >
              <MessageCircle size={16} /> Open WhatsApp to review and send
            </a>
          </>
        ) : (
          <>
            <Field label="Describe the problem" required>
              <textarea name="description" required maxLength={1200} />
            </Field>
            <Field
              label="Damage photos"
              hint="Up to 3 JPG or PNG files, 1 MB each"
            >
              <input type="file" multiple accept="image/jpeg,image/png" />
            </Field>
            <Field label="Priority">
              <select
                value={priority}
                onChange={(e) => {
                  setQuote(undefined);
                  setPriority(e.target.value);
                }}
              >
                <option value="now">Emergency roadside assistance</option>
                <option value="door">Immediate doorstep assistance</option>
                <option value="later">Scheduled doorstep service</option>
              </select>
            </Field>
            {later && (
              <Field label="Preferred date and time (IST)" required>
                <input
                  type="datetime-local"
                  required
                  value={time}
                  onChange={(e) => {
                    setQuote(undefined);
                    setTime(e.target.value);
                  }}
                />
              </Field>
            )}
            <div className="svc-wide svc-note" role="status">
              {quote ? (
                <>
                  <strong>
                    {localTime(quote.when)} ·{" "}
                    {quote.labour
                      ? rupees(quote.labour) + " service charge"
                      : "No service fee"}
                  </strong>
                  <p>
                    Parts {rupees(quote.parts)} · Total{" "}
                    {rupees(quote.parts + quote.labour)}
                  </p>
                  <p>
                    Free for the first 30 days, then {rupees(data.daily)} per
                    service day. Any additional parts or changed fees need your
                    approval before repairs.
                  </p>
                </>
              ) : (
                problem ||
                (later && !time
                  ? "Choose a service time."
                  : "Checking eligibility...")
              )}
            </div>
            {claimPin && !!quote?.labour && (
              <p className="form-error svc-wide" role="alert">
                This time is outside your free period. Choose an earlier time or
                use Book Service for a paid visit.
              </p>
            )}
            {pin.length === 6 && !covers(tech, pin) && (
              <p className="form-error svc-wide">
                This PIN is outside the selected service area.
              </p>
            )}
            {(error || fileError) && (
              <p className="form-error svc-wide" role="alert">
                {fileError || error}
              </p>
            )}
            <button
              disabled={
                !quote ||
                busy ||
                reading ||
                !covers(tech, pin) ||
                (!!claimPin && !!quote.labour)
              }
              className="btn btn-primary svc-wide"
            >
              <ShieldCheck size={16} />
              {reading ? "Submitting..." : "Confirm Service Request"}
            </button>
          </>
        )}
      </form>
    </Modal>
  );
}

export function Call({ phone }: { phone: string }) {
  return (
    <a className="btn svc-contact" href={"tel:+91" + phone}>
      <Phone size={15} /> Call Now
    </a>
  );
}
