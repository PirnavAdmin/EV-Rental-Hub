import { useEffect, useRef, useState } from "react";
import { Modal } from "../../components/ui";
import { AgreementSections } from "./RentalAgreement";
import { useEntrance } from "../../components/motion";
import { agreementVersion } from "../../data/rentalAgreement";
import { useApp } from "../../context/AppContext";
import { Navigate, Link, useLocation, useParams } from "react-router-dom";
import {
  BadgeCheck,
  ArrowLeft,
  BatteryCharging,
  ChevronDown,
  MapPin,
  Route,
  LockKeyhole,
  Loader2,
  Save,
  Upload,
  ChevronRight,
} from "lucide-react";
import {
  estimateCustomerBooking,
  getCustomerProfile,
  getCustomerBikeById,
  type BookingEstimateResponse,
  type CustomerBike,
} from "../../services/customerApi";
import {
  age,
  licenceFileError,
  dailyEstimateInput,
  bookingFields,
  canSubmitApplication,
  addresses,
  errors,
  labels,
  relationships,
  rental,
  steps,
  upload,
  type Application,
  type Fields,
} from "../../services/rental";
import { BikeImage } from "../../components/bikes";
import { ReviewCards, Preview } from "./RentalList";
import "./rental.css";

const currency = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    amount,
  );
const consent = [
  "I agree to the rental terms.",
  "I accept the damage and late return policy.",
  "I confirm my details are accurate.",
  "I acknowledge the privacy notice.",
  "I consent to verification for this rental.",
];
function Summary({
  bike,
  price,
  estimating,
}: {
  bike: CustomerBike;
  price?: BookingEstimateResponse;
  estimating: boolean;
}) {
  const [expanded, setExpanded] = useState(() => window.matchMedia("(min-width: 1051px)").matches);
  return (
    <aside className="rv-card rv-summary">
      <div className="ride-photo">
        <BikeImage src={bike.image} alt={bike.name} />
      </div>
      <h3>{bike.name}</h3>
      <p>
        {bike.brand} · {bike.model} · {bike.regNo}
      </p>
      <p>
        <MapPin size={16} aria-hidden /> {bike.area} · Hub {bike.hubId}
      </p>
      <div className="ride-specs">
        {bike.battery != null && (
          <span>
            <BatteryCharging size={17} aria-hidden />
            {bike.battery}% charge
          </span>
        )}
        {bike.range != null && (
          <span>
            <Route size={16} aria-hidden />
            {bike.range} km range
          </span>
        )}
      </div>
      <details open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}>
        <summary>
          Rental estimate {price && !estimating && currency(price.totalPayable)} <ChevronDown size={18} aria-hidden />
        </summary>
        {estimating ? <div role="status" className="estimate-loader">Checking estimate...</div> : price ? (
          <>
            {Object.entries({
              Rental: price.bikeRentalAmount,
              Deposit: price.depositAmount,
              Delivery: price.deliveryFee,
              ...(price.driverCharge ? { Driver: price.driverCharge } : {}),
              ...(price.discountAmount
                ? { Discount: -price.discountAmount }
                : {}),
              GST: price.gstAmount,
              Total: price.totalPayable,
            }).map(([k, v]) => (
              <div key={k} className="rv-line">
                <span>{k}</span>
                <strong key={v} className="quote-value">{currency(v)}</strong>
              </div>
            ))}
          </>
        ) : (
          <p>
            Choose a rental period in step 5 to check rates and availability.
          </p>
        )}
      </details>
    </aside>
  );
}
export function RentalForm() {
  const { bikeId, id } = useParams();
  const { state } = useLocation();
  const { session } = useApp();
  if (
    bikeId &&
    (state?.accepted !== true ||
      state?.version !== agreementVersion ||
      state?.bikeId !== bikeId ||
      (state.customerId && state.customerId !== session?.userId))
  ) {
    return <Navigate replace to={"/agreement/" + encodeURIComponent(bikeId)} />;
  }
  return <RentalLoader key={id || bikeId} id={id} bikeId={bikeId} />;
}
function RentalLoader({ id, bikeId }: { id?: string; bikeId?: string }) {
  const initial = useLocation().state;
  const [data, setData] = useState<Application>();
  const [bike, setBike] = useState<CustomerBike>();
  const [error, setError] = useState("");
  const request = useRef<Promise<Application> | null>(null);
  useEffect(() => {
    let active = true;
    request.current ??= id
      ? rental("/" + encodeURIComponent(id))
      : rental("/bike/" + encodeURIComponent(bikeId!), "POST", {
          version: agreementVersion,
          accepted: true,
        });
    request.current
      .then(async (a) => {
        const b = await getCustomerBikeById(a.bikeId);
        if (active) {
          setBike(b);
          setData(a);
        }
      })
      .catch(async (e) => {
        if (!active) return;
        if (bikeId) {
          try {
            const [b, p] = await Promise.all([
              getCustomerBikeById(bikeId),
              getCustomerProfile(),
            ]);
            if (active) {
              setBike(b);
              setData({
                id: "",
                revision: 0,
                customerId: p.id,
                bikeId,
                state: "Draft",
                step: 0,
                fields: {
                  name: p.name,
                  email: p.email,
                  phone: p.phone.replace(/^\+91/, ""),
                },
                minimum: 0,
                licence: null,
                ids: [],
                required: [],
                files: {},
                phoneVerified: false,
                emailVerified: false,
                eligible: false,
                reason: e.message,
                paise: 0,
              });
            }
            return;
          } catch {
            /* Show the original application error. */
          }
        }
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [bikeId, id]);
  return error ? (
    <div className="rv-card" role="alert">
      <LockKeyhole />
      {error} <Link to="/customer/kyc">My applications</Link>
    </div>
  ) : data && bike ? (
    <Wizard original={data} bike={bike} initial={initial} />
  ) : (
    <p role="status" className="rv-card estimate-loader">
      Loading your booking…
    </p>
  );
}
function Wizard({
  original,
  bike,
  initial,
}: {
  original: Application;
  bike: CustomerBike;
  initial?: {
    pickupDate?: string;
    returnDate?: string;
    days?: number;
    plan?: string;
  };
}) {
  const [a, setA] = useState(original);
  const [f, setF] = useState<Fields>(() => ({
    plan:
      initial?.plan ||
      (initial?.days === 7
        ? "Weekly"
        : initial?.days === 30
          ? "Monthly"
          : "Daily"),
    pickup: initial?.pickupDate ? initial.pickupDate + "T10:00" : "",
    return: initial?.returnDate ? initial.returnDate + "T10:00" : "",
    delivery: "no",
    ...bookingFields(original.fields),
  }));
  const [step, setStep] = useState(() =>
    original.state === "Draft" ? Math.min(original.step, 5) : 6,
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [quote, setQuote] = useState(original.price);
  const [same, setSame] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [checked, setChecked] = useState<boolean[]>([]);
  const stepPanel = useEntrance<HTMLFieldSetElement>(step);
  const [progress, setProgress] = useState<{ name: string; percent: number }>();
  const [showAgreement, setShowAgreement] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [retry, setRetry] = useState<{ kind: string; file: File }>();
  const [localLicence, setLocalLicence] = useState<File>();
  const [licenceUrl, setLicenceUrl] = useState("");
  useEffect(() => {
    if (!localLicence) {
      setLicenceUrl("");
      return;
    }
    const url = URL.createObjectURL(localLicence);
    setLicenceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [localLicence]);
  const path = "/" + a.id;
  const issues = errors(a, f);
  const preparing = !a.id;
  const [reconnecting, setReconnecting] = useState(false);
  const [estimating, setEstimating] = useState(false);
  const [estimateError, setEstimateError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [demoSubmitted, setDemoSubmitted] = useState(false);

  const isMissingConfigErr = (msg: string) =>
    /ClamScan|MaskValidator|PrivateDirectory|PolicyVersion|TermsUrl|PrivacyUrl|DamageUrl|Missing configuration/i.test(msg);

  function buildDummyQuote(): BookingEstimateResponse {
    const daily = bike.daily ?? 299;
    const deposit = bike.deposit ?? 1000;
    const deliveryFee = f.delivery === "yes" ? 99 : 0;
    const bikeRentalAmount = daily;
    const gstAmount = Math.round(bikeRentalAmount * 0.18);
    const totalRentalAmount = bikeRentalAmount + deliveryFee + gstAmount;
    return {
      bikeId: bike.id,
      bikeName: bike.name,
      days: 1,
      bikeRentalAmount,
      gstAmount,
      deliveryFee,
      driverCharge: 0,
      discountAmount: 0,
      depositAmount: deposit,
      totalRentalAmount,
      appliedPromoCode: null,
      totalPayable: totalRentalAmount + deposit,
    };
  }

  function fillDummyTestData() {
    const tomorrow = new Date(Date.now() + 86400000);
    const after = new Date(Date.now() + 2 * 86400000);
    const fmt = (d: Date) => d.toISOString().slice(0, 10) + "T10:00";
    const dummyFiles: Application["files"] = { ...a.files };
    for (const k of [...a.required, "identity", "photo", "licenceFront"]) {
      if (!dummyFiles[k]) {
        dummyFiles[k] = {
          mime: "image/jpeg",
          size: 102400,
          uploaded: new Date().toISOString().slice(0, 19),
        };
      }
    }
    const nextFields: Fields = {
      ...f,
      name: f.name?.trim() || "Test Rider",
      dob: f.dob || "1998-05-15",
      phone: f.phone || "9876543210",
      email: f.email || "test.rider@evrentalhub.test",
      permanentHouse: f.permanentHouse || "Plot 24",
      permanentCity: f.permanentCity || "Hyderabad",
      permanentDistrict: f.permanentDistrict || "Rangareddy",
      permanentState: f.permanentState || "Telangana",
      permanentPin: f.permanentPin || "500081",
      currentHouse: f.currentHouse || "Plot 24",
      currentCity: f.currentCity || "Hyderabad",
      currentDistrict: f.currentDistrict || "Rangareddy",
      currentState: f.currentState || "Telangana",
      currentPin: f.currentPin || "500081",
      idType: f.idType || a.ids[0] || "Aadhaar",
      aadhaarLast4: f.aadhaarLast4 || "4321",
      pan: f.pan || "ABCDE1234F",
      licence: f.licence || "TS0920250012345",
      expiry: f.expiry || "2028-12-31",
      contact: f.contact || "Test Emergency Contact",
      relationship: f.relationship || "Friend",
      contactPhone: f.contactPhone || "9123456780",
      plan: f.plan || "Daily",
      pickup: f.pickup || fmt(tomorrow),
      return: f.return || fmt(after),
      delivery: f.delivery || "no",
    };
    setTestMode(true);
    setF(nextFields);
    setA((prev) => ({
      ...prev,
      files: dummyFiles,
      version: prev.version || "demo-test-v1",
      terms: prev.terms || "https://example.com/terms",
      privacy: prev.privacy || "https://example.com/privacy",
      damage: prev.damage || "https://example.com/damage-policy",
      phoneVerified: true,
      emailVerified: true,
      eligible: true,
    }));
    setLocalLicence(undefined);
    setChecked(consent.map(() => true));
    if (!quote) setQuote(buildDummyQuote());
    setError("");
    setNotice("Testing Mode enabled with dummy data. Review any step and submit a simulated test booking.");
  }
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function reconnect() {
    setReconnecting(true);
    setError("");
    try {
      const result = await rental<Application>(
        "/bike/" + encodeURIComponent(bike.id),
        "POST",
        { version: agreementVersion, accepted: true },
      );
      if (
        !result?.id ||
        result.customerId !== a.customerId ||
        result.bikeId !== bike.id
      )
        throw Error("Unable to confirm this application.");
      setA(result);
      setQuote(result.price);
      setChecked([]);
      if (
        result.state !== "Draft" ||
        result.step > 0 ||
        Object.keys(result.files).length
      ) {
        setF(bookingFields(result.fields));
        setDirty(false);
      }
      move(result.state === "Draft" ? 0 : 6);
      setNotice("Connected. Check your details before continuing.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection failed.");
    } finally {
      setReconnecting(false);
    }
  }
  useEffect(() => {
    if (step !== 4 || issues[4]) return;
    const input = dailyEstimateInput(bike.id, f);
    if (preparing && !input) return;
    const controller = new AbortController();
    let active = true;
    setEstimateError("");
    setEstimating(true);
    const timer = setTimeout(async () => {
      try {
        const price =
          preparing && input
            ? await estimateCustomerBooking(input, controller.signal)
            : await rental<BookingEstimateResponse>(
                path + "/estimate",
                "POST",
                { revision: a.revision, fields: f, step },
              );
        if (active) setQuote(price);
      } catch (e) {
        if (active) {
          setQuote(undefined);
          setEstimateError(
            e instanceof Error ? e.message : "Unable to get estimate.",
          );
        }
      } finally {
        if (active) setEstimating(false);
      }
    }, 450);
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
      setEstimating(false);
    };
  }, [step, f, a.revision, bike.id, path, preparing, issues[4], attempt]);
  const complete = (i: number) =>
    !preparing &&
    !issues[i] &&
    (i !== 2 || !localLicence) &&
    (i !== 4 || (!!quote && !estimating));
  const editable = ["Draft", "Rejected", "Resubmission Required"].includes(
    a.state,
  );
  async function run(fn: () => Promise<void>) {
    if (busy || !a.id) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
      setProgress(undefined);
      setSavingDraft(false);
    }
  }
  function change(k: string, v: string) {
    setDirty(true);
    setEstimateError("");
    const next = { ...f, [k]: v };
    if (same && k.startsWith("permanent"))
      next[k.replace("permanent", "current")] = v;
    if (k === "delivery" && v === "no") next.address = "";
    setF(next);
    setChecked([]);
    setError("");
    setNotice("");
    if (step === 4) setQuote(undefined);
  }
  async function save() {
    const res = await rental<Application>(path, "PUT", {
      fields: f,
      revision: a.revision,
      step: Math.min(step, 5),
    });
    setA(res);
    setDirty(false);
    return res;
  }
  async function refresh() {
    const updated = await rental<Application>(path);
    setA(updated);
    setQuote(updated.price);
    setF(bookingFields(updated.fields));
  }
  function field(
    k: string,
    type = "text",
    optional = false,
    options?: string[],
    label = labels[k] || k,
  ) {
    return (
      <label key={k}>
        {label}
        {optional ? " (optional)" : " *"}
        {options ? (
          <select
            value={f[k] || ""}
            onChange={(e) => change(k, e.target.value)}
          >
            <option value="">Choose</option>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : (
          <input
            type={type}
            maxLength={type === "tel" ? 10 : k.endsWith("Pin") ? 6 : 150}
            required={!optional}
            value={f[k] || ""}
            onChange={(e) => change(k, e.target.value)}
          />
        )}
      </label>
    );
  }
  function sendFile(kind: string, file?: File) {
    if (!file || busy) return;
    if (kind === "licenceFront") {
      const problem = licenceFileError(file);
      if (problem) {
        setError(problem);
        return;
      }
      setLocalLicence(file);
      setError("");
      setNotice("");
      if (preparing) return;
    }
    void run(async () => {
      if (
        !/\.(png|jpe?g|pdf)$/i.test(file.name) ||
        !["image/png", "image/jpeg", "application/pdf"].includes(file.type) ||
        file.size > 5242880 ||
        !file.size
      )
        throw Error("Select a JPG, PNG or PDF up to 5 MB.");
      setRetry({ kind, file });
      const saved = await save();
      try {
        setA(
          await upload(
            path + "/documents/" + kind + "?revision=" + saved.revision,
            file,
            (n) => setProgress({ name: file.name, percent: n }),
          ),
        );
        if (kind === "licenceFront") setLocalLicence(undefined);
        setNotice(file.name + " uploaded.");
        setRetry(undefined);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (testMode || isMissingConfigErr(msg)) {
          setTestMode(true);
          setA((prev) => ({
            ...prev,
            files: {
              ...prev.files,
              [kind]: {
                mime: file.type || "image/jpeg",
                size: file.size || 102400,
                uploaded: new Date().toISOString().slice(0, 19),
              },
            },
          }));
          if (kind === "licenceFront") setLocalLicence(undefined);
          setRetry(undefined);
          setNotice(file.name + " accepted locally in Testing Mode (not scanned by ClamAV).");
          return;
        }
        throw err;
      }
    });
  }
  function move(n: number) {
    setStep(n);
    setNotice("");
    setError("");
    window.scrollTo(0, 0);
  }
  const policies = [a.terms, a.damage, a.privacy];
  return (
    <div className="rv ride-page">
      <div className="rv-line ride-heading">
        <h1>Book your ride</h1>
        <Link to="/customer/browse">
          <ArrowLeft size={16} aria-hidden /> Browse bikes
        </Link>
      </div>
      <nav className="rv-steps" aria-label="Booking progress">
        {steps.map((label, i) => (
          <span key={label} aria-current={i === step ? "step" : undefined}>
            <b className={i < step && complete(i) ? "rv-done" : ""}>
              {i < step && complete(i) ? <BadgeCheck size={18} /> : i + 1}
            </b>
            {label}
          </span>
        ))}
      </nav>
      <div className="rv-layout">
        <section className="rv-card">
          <div className="rv-line" style={{ flexWrap: "wrap", gap: 8 }}>
            <small>STEP {step + 1} OF 7</small>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              {step < 6 && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={fillDummyTestData}
                >
                  {testMode ? "Refill dummy data" : "Fill dummy test data"}
                </button>
              )}
              <Link to="/customer/kyc">My applications</Link>
            </div>
          </div>
          {testMode && (
            <div className="rv-offline" role="status" style={{ borderColor: "var(--yellow-dark)" }}>
              <strong>Testing / Demo Mode active</strong>
              <p>
                Dummy data, local file placeholders, and simulated policies are
                enabled for testing only. No real KYC scan or payment occurs.
              </p>
            </div>
          )}
          {step !== 4 && (
            <h2 aria-live="polite">
              {
                [
                  "Personal details",
                  "Address details",
                  "Identity verification",
                  "Emergency contact",
                  "",
                  "Review and declaration",
                  "Verification and payment",
                ][step]
              }
            </h2>
          )}
          {preparing && (
            <div className="rv-offline" role="status">
              <strong>Booking service unavailable</strong>
              <p>
                You can prepare your details and check daily prices. Changes
                stay on this page only. Verification, uploads and payment
                require a connection.
              </p>
              <button
                className="btn btn-ghost"
                disabled={reconnecting}
                onClick={reconnect}
              >
                {reconnecting ? "Connecting…" : "Retry connection"}
              </button>
            </div>
          )}
          <fieldset ref={stepPanel} disabled={busy || reconnecting}
            onDragOver={e => {
              const target = (e.target as Element).closest(".rv-file");
              if (target?.querySelector('input[type="file"]:enabled')) target.classList.add("drag-over");
            }}
            onDragLeave={e => (e.target as Element).closest(".rv-file")?.classList.remove("drag-over")}
            onDropCapture={e => (e.target as Element).closest(".rv-file")?.classList.remove("drag-over")}>
            {progress && <label className="upload-meter">
              <span>{progress.name} - {progress.percent}%</span>
              <progress value={progress.percent} max={100} />
            </label>}
            {step === 0 && (
              <>
                <p>
                  Use the name on your ID. Required fields are marked *.{" "}
                  {!preparing && "Drafts expire after 30 days."}{" "}
                  {a.privacy?.startsWith("https://") && (
                    <a href={a.privacy} target="_blank" rel="noreferrer">
                      Privacy notice
                    </a>
                  )}
                </p>
                <div className="rv-grid">
                  {field("name")}
                  {field("dob", "date")}
                  <p>Age · {f.dob ? age(f.dob) : "—"}</p>
                  {field("phone", "tel")}
                  {field("email", "email")}
                  {field("alternate", "tel", true)}
                </div>
              </>
            )}
            {step === 1 &&
              ["permanent", "current"].map((p) => (
                <section key={p}>
                  <h3>
                    {p === "permanent"
                      ? "Permanent address"
                      : "Current address"}
                  </h3>
                  {p === "current" && (
                    <label>
                      <input
                        type="checkbox"
                        checked={same}
                        onChange={(e) => {
                          setDirty(true);
                          setChecked([]);
                          setSame(e.target.checked);
                          if (e.target.checked)
                            setF({
                              ...f,
                              ...Object.fromEntries(
                                addresses.map((k) => [
                                  "current" + k,
                                  f["permanent" + k] || "",
                                ]),
                              ),
                            });
                        }}
                      />{" "}
                      Same as permanent address
                    </label>
                  )}
                  {!(p === "current" && same) && (
                    <div className="rv-grid">
                      {addresses.map((k) =>
                        field(p + k, "text", false, undefined, labels[k] || k),
                      )}
                    </div>
                  )}
                </section>
              ))}
            {step === 2 && (
              <>
                <div className="rv-grid">
                  <label>
                    Aadhaar Number <small>Last 4 digits only</small>
                    <input
                      type="text"
                      autoComplete="off"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="Last 4 digits"
                      value={f.aadhaarLast4 || ""}
                      onPaste={(e) => {
                        if (
                          !/^\d{1,4}$/.test(e.clipboardData.getData("text"))
                        ) {
                          e.preventDefault();
                          setError("Paste only the last four digits.");
                        }
                      }}
                      onChange={(e) =>
                        change(
                          "aadhaarLast4",
                          e.target.value.replace(/\D/g, "").slice(0, 4),
                        )
                      }
                    />
                  </label>
                  <label>
                    PAN Card Number
                    <input
                      type="text"
                      autoComplete="off"
                      maxLength={10}
                      placeholder="AAAAA9999A"
                      value={f.pan || ""}
                      onChange={(e) =>
                        change(
                          "pan",
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, "")
                            .slice(0, 10),
                        )
                      }
                    />
                  </label>
                </div>
                {a.licence !== false && (
                  <div
                    className="rv-file"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      sendFile("licenceFront", e.dataTransfer.files[0]);
                    }}
                  >
                    <strong>
                      <Upload size={16} /> Driving Licence Image{" "}
                      {a.licence ? "*" : ""}
                    </strong>
                    <label>
                      {localLicence || a.files.licenceFront
                        ? "Replace"
                        : "Upload"}{" "}
                      · JPG, PNG or PDF · Max 5 MB
                      <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.pdf"
                        onChange={(e) => {
                          sendFile("licenceFront", e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {localLicence && (
                      <>
                        <p>
                          {localLicence.name} ·{" "}
                          {Math.ceil(localLicence.size / 1024)} KB ·{" "}
                          {busy ? "Uploading" : "Not uploaded"}
                        </p>
                        {licenceUrl &&
                          (localLicence.type === "application/pdf" ? (
                            <iframe
                              title="Licence preview"
                              sandbox=""
                              src={licenceUrl}
                            />
                          ) : (
                            <img src={licenceUrl} alt="Licence preview" />
                          ))}
                        <button
                          className="btn btn-ghost"
                          onClick={() => {
                            setLocalLicence(undefined);
                            setRetry(undefined);
                            setError("");
                          }}
                        >
                          Remove
                        </button>
                        {!preparing && (
                          <button
                            className="btn btn-ghost"
                            onClick={() =>
                              sendFile("licenceFront", localLicence)
                            }
                          >
                            Retry upload
                          </button>
                        )}
                      </>
                    )}
                    {!localLicence && a.files.licenceFront && (
                      <>
                        <Preview a={a} kind="licenceFront" />
                        <button
                          className="btn btn-ghost"
                          onClick={() =>
                            run(async () =>
                              setA(
                                await rental<Application>(
                                  path +
                                    "/documents/licenceFront?revision=" +
                                    a.revision,
                                  "DELETE",
                                ),
                              ),
                            )
                          }
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                )}
                {!preparing && field("idType", "text", false, a.ids)}
                {!preparing && f.idType !== a.fields.idType && (
                  <button
                    className="btn btn-ghost"
                    onClick={() =>
                      run(async () => {
                        await save();
                      })
                    }
                  >
                    Save ID selection
                  </button>
                )}
                {a.licence && (
                  <div className="rv-grid">
                    {field("licence")}
                    {field("expiry", "date")}
                  </div>
                )}
                {f.idType &&
                  f.idType === a.fields.idType &&
                  a.required
                    .filter((k) => k !== "photo" && k !== "licenceFront")
                    .map((k) => (
                      <div
                        className="rv-file"
                        key={k}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          sendFile(k, e.dataTransfer.files[0]);
                        }}
                      >
                        <strong>
                          <Upload size={16} /> {labels[k]} *
                        </strong>
                        <label>
                          {a.files[k] ? "Replace" : "Drop or browse"} · JPG,
                          PNG, PDF up to 5 MB
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            onChange={(e) => sendFile(k, e.target.files?.[0])}
                          />
                        </label>
                        {a.files[k] && (
                          <>
                            <Preview a={a} kind={k} />
                            <button
                              className="btn btn-ghost"
                              onClick={() =>
                                run(async () =>
                                  setA(
                                    await rental<Application>(
                                      path +
                                        "/documents/" +
                                        k +
                                        "?revision=" +
                                        a.revision,
                                      "DELETE",
                                    ),
                                  ),
                                )
                              }
                            >
                              Remove
                            </button>
                          </>
                        )}
                        {retry?.kind === k && !busy && (
                          <button onClick={() => sendFile(k, retry.file)}>
                            Retry upload
                          </button>
                        )}
                      </div>
                    ))}

              </>
            )}
            {step === 3 && (
              <>
                <p>
                  Choose someone we can reach if you need help during the
                  rental.
                </p>
                <div className="rv-grid">
                  {field("contact")}
                  {field("relationship", "text", false, relationships)}
                  {field("contactPhone", "tel")}
                  {field("contactAlt", "tel", true)}
                </div>
              </>
            )}
            {step === 4 && (
              <>
                <div className="rv-grid">
                  {field("plan", "text", false, [
                    "Hourly",
                    "Daily",
                    "Weekly",
                    "Monthly",
                  ])}
                  {field("pickup", "datetime-local")}
                  {field("return", "datetime-local")}
                  <label>
                    Handover
                    <select
                      value={f.delivery}
                      onChange={(e) => change("delivery", e.target.value)}
                    >
                      <option value="no">Hub pickup · {bike.area}</option>
                      <option value="yes">Home delivery</option>
                    </select>
                  </label>
                  {f.delivery === "yes" && field("address")}
                </div>
                <button
                  className="btn btn-ghost"
                  disabled={
                    estimating ||
                    !!issues[4] ||
                    (preparing && !dailyEstimateInput(bike.id, f))
                  }
                  onClick={() => {
                    setQuote(undefined);
                    setAttempt((n) => n + 1);
                  }}
                >
                  {estimating
                    ? "Checking price…"
                    : "Check availability and price"}
                </button>
                {estimateError && <p role="alert">{estimateError}</p>}
                {preparing && (
                  <p>
                    Daily estimates require the same pickup and return time on
                    different days. Other rates and exact availability require
                    the updated booking service.
                  </p>
                )}
                {quote && (
                  <p>
                    Estimated for{" "}
                    {Math.round(
                      (Date.parse(f.return + "+05:30") -
                        Date.parse(f.pickup + "+05:30")) /
                        60000,
                    ) / 60}{" "}
                    hours · {currency(quote.totalPayable)}. Availability is
                    checked again at checkout.
                  </p>
                )}
              </>
            )}
            {step === 5 && (
              <>
                {submitAttempted && (
                  <div role="alert">
                    {issues.map((issue, i) =>
                      issue ? <p key={i}>{steps[i]}: {issue}</p> : null,
                    )}
                    {localLicence && <p>Finish uploading your driving licence.</p>}
                    {!quote && <p>Get a rental estimate before submitting.</p>}
                    {!consent.every((_, i) => checked[i]) && (
                      <p>Accept all declarations before submitting.</p>
                    )}
                  </div>
                )}
                <ReviewCards a={{ ...a, fields: f }} edit={move} />
                <button type="button" className="btn btn-ghost" onClick={() => setShowAgreement(true)}>
                  Read rental agreement
                </button>
                <Modal open={showAgreement} onClose={() => setShowAgreement(false)}
                  title="Rental agreement" subtitle={"Version " + agreementVersion} size="lg">
                  <article className="agreement agreement-preview"><AgreementSections /></article>
                </Modal>
                {!preparing &&
                  !testMode &&
                  (!a.version ||
                    policies.some((p) => !p?.startsWith("https://"))) && (
                    <div className="rv-offline" role="alert">
                      <p>Rental policies are unavailable. Submission stays locked.</p>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ marginTop: 8 }}
                        onClick={fillDummyTestData}
                      >
                        Use dummy data (Testing Mode)
                      </button>
                    </div>
                  )}
                {policies.map(
                  (p, i) =>
                    p?.startsWith("https://") && (
                      <a key={i} href={p} target="_blank" rel="noreferrer">
                        {["Rental terms", "Damage policy", "Privacy notice"][i]}{" "}
                        ↗{" "}
                      </a>
                    ),
                )}
                {!preparing &&
                  consent.map((c, i) => (
                    <label key={i}>
                      <input
                        type="checkbox"
                        checked={!!checked[i]}
                        onChange={(e) =>
                          setChecked(
                            consent.map((_, j) =>
                              i === j ? e.target.checked : !!checked[j],
                            ),
                          )
                        }
                      />{" "}
                      {c}
                    </label>
                  ))}
                {!quote && (
                  <button className="btn btn-ghost" onClick={() => move(4)}>
                    Refresh estimate
                  </button>
                )}
                <button
                  className="btn btn-primary"
                  disabled={preparing && !testMode}
                  onClick={() => {
                    if (testMode) {
                      const finalQuote = quote ?? buildDummyQuote();
                      if (!quote) setQuote(finalQuote);
                      setDemoSubmitted(true);
                      setA((prev) => ({
                        ...prev,
                        id: prev.id || "DEMO-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
                        state: "Pending",
                        submitted: new Date().toISOString().slice(0, 19),
                      }));
                      move(6);
                      return;
                    }
                    setSubmitAttempted(true);
                    if (localLicence || !canSubmitApplication(a, f, quote, checked))
                      return;
                    run(async () => {
                      const saved = await save();
                      const updated = await rental<Application>(
                        path + "/submit",
                        "POST",
                        {
                          revision: saved.revision,
                          version: a.version,
                          rental: checked[0],
                          damage: checked[1],
                          accurate: checked[2],
                          privacy: checked[3],
                          consent: checked[4],
                          estimate: quote!.totalPayable,
                        },
                      );
                      setA(updated);
                      move(6);
                    });
                  }}
                >
                  {testMode ? "Submit test booking (Demo)" : "Submit for verification"}
                </button>
              </>
            )}
            {step === 6 && (
              <>
                <h3>
                  {a.state} · {a.id}
                </h3>
                <p>
                  {a.submitted && new Date(a.submitted + "Z").toLocaleString()}
                </p>
                {demoSubmitted ? (
                  <div className="rv-offline" role="status" style={{ borderColor: "var(--green)" }}>
                    <strong>Demo test booking submitted!</strong>
                    <p>
                      Bike: <b>{bike.name}</b> ({bike.id}) · Reference:{" "}
                      <b>{a.id}</b>
                      <br />
                      Dates: {f.pickup || "—"} to {f.return || "—"}
                      <br />
                      Estimated total: <b>{quote ? currency(quote.totalPayable) : "—"}</b>
                    </p>
                    <p style={{ marginTop: 6 }}>
                      This is a simulated testing submission only — nothing was
                      charged or sent to production.
                    </p>
                    <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => { setDemoSubmitted(false); move(0); }}
                      >
                        Test again
                      </button>
                      <Link to="/customer/browse" className="btn btn-ghost btn-sm">
                        Browse bikes
                      </Link>
                    </div>
                  </div>
                ) : ["Pending", "Under Review"].includes(a.state) && (
                  <p>
                    Your documents have been submitted successfully. Please wait
                    for verification.
                  </p>
                )}
                {editable && (
                  <>
                    <p>{a.comment}</p>
                    <button
                      className="btn btn-primary"
                      onClick={() => {
                        setChecked([]);
                        move(2);
                      }}
                    >
                      Correct and resubmit documents
                    </button>
                  </>
                )}
                {a.state === "Approved" && (
                  <p>Your KYC verification is successful.</p>
                )}
                {a.state === "Confirmed" && (
                  <>
                    <p>
                      {f.delivery === "yes"
                        ? "Meet your delivery agent at the specified address."
                        : "Collect your bike at " + bike.area}{" "}
                      · {f.pickup}
                    </p>
                    <button
                      className="btn btn-primary"
                      onClick={() =>
                        run(async () => {
                          const url = URL.createObjectURL(
                            await rental<Blob>(
                              path + "/receipt",
                              "GET",
                              undefined,
                              false,
                              true,
                            ),
                          );
                          const link = document.createElement("a");
                          link.href = url;
                          link.download = a.id + ".txt";
                          link.click();
                          setTimeout(() => URL.revokeObjectURL(url), 10000);
                        })
                      }
                    >
                      Download receipt
                    </button>
                    <Link to="/customer/bookings">View booking</Link> ·{" "}
                    <Link to="/customer">Dashboard</Link> ·{" "}
                    <Link to="/customer/history">History</Link>
                  </>
                )}
                <button className="btn btn-ghost" onClick={() => run(refresh)}>
                  Refresh status
                </button>
              </>
            )}
            {submitAttempted && issues[step] && (
              <p role="status">{issues[step]}</p>
            )}
            {step < 6 && (
              <div className="rv-actions">
                {step > 0 && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => move(step - 1)}
                  >
                    Previous
                  </button>
                )}
                <button
                  disabled={preparing || testMode}
                  className="btn btn-ghost"
                  onClick={() =>
                    run(async () => {
                      setSavingDraft(true);
                      await save();
                      setNotice("Draft saved. Resume in My applications.");
                    })
                  }
                >
                  {savingDraft ? <><Loader2 className="spin" size={16} /> Saving...</> : <><Save size={16} /> Save draft</>}
                </button>
                {step < 5 && (
                  <button
                    className="btn btn-primary"
                    onClick={() => move(step + 1)}
                  >
                    {preparing ? "Next section" : "Next"}{" "}
                    <ChevronRight size={16} />
                  </button>
                )}
              </div>
            )}
          </fieldset>
          {busy && <p role="status">Checking with server…</p>}
          {error && <p role="alert">{error}</p>}
          {notice && <p className="draft-notice" role="status">{notice}</p>}
          {a.state !== "Confirmed" && (
            <div className="rv-lock">
              <button disabled className="btn btn-ghost">
                <LockKeyhole size={15} /> Proceed to payment
              </button>
              <p>
                {step === 6
                  ? a.reason || "Secure checkout is unavailable."
                  : "Complete all steps and obtain KYC approval to unlock payment."}
              </p>
            </div>
          )}
        </section>
        <Summary bike={bike} price={quote} estimating={estimating} />
      </div>
    </div>
  );
}
