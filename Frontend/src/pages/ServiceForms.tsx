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
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const lat = get("lat"),
      lng = get("lng");
    void submit(
      "/technicians",
      {
        ...tech,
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
        <Field label="Service area" required>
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
        <button className="btn btn-primary svc-wide" disabled={busy}>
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
  data,
}: FormProps & {
  rental?: Rental;
  point?: Point;
  locate: () => void;
  locating: boolean;
  chat: boolean;
  data: ServiceData;
}) {
  const [issue, setIssue] = useState("");
  const [address, setAddress] = useState("");
  const [pin, setPin] = useState("");
  const [landmark, setLandmark] = useState("");
  const [share, setShare] = useState(false);
  const [later, setLater] = useState(false);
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
    if (chat || !booking || (later && !scheduled)) return;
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
    rental && "Customer: " + rental.name,
    rental && "Bike: " + rental.bike + " (" + rental.regNo + ")",
    "Location: " + (location || "To be confirmed"),
    "Problem: " + (issue || "To be confirmed"),
    "Could you please come to my location and repair my bike as soon as possible?",
  ]
    .filter(Boolean)
    .join("\n");
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quote || !booking || reading || busy || chat) return;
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
      title={chat ? "Review WhatsApp message" : "Request Service"}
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
                value={later ? "later" : "now"}
                onChange={(e) => {
                  setQuote(undefined);
                  setLater(e.target.value === "later");
                }}
              >
                <option value="now">Immediate roadside assistance</option>
                <option value="later">Schedule for later</option>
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
              disabled={!quote || busy || reading || !covers(tech, pin)}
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
    <a className="btn btn-ghost" href={"tel:+91" + phone}>
      <Phone size={15} /> Call Now
    </a>
  );
}
