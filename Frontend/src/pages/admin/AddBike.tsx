import { bikeChanges, mergeBikeEdits } from "../../utils/bikeUpdate";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  BatteryCharging,
  Bike,
  Check,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Plus,
  Star,
  Trash2,
  Wallet,
} from "lucide-react";
import { Field, Modal } from "../../components/ui";
import { imageUrl } from "../../utils/bikeImage";
import { BikeImage } from "../../components/AdminBikeImage";
import MapView from "../../components/MapView";
import { useApp } from "../../context/AppContext";
import {
  adminApi,
  adminBikeStatuses,
  ApiError,
  getAuthToken,
  registrationKey,
  type BikeHub,
  type CreateAdminBikeRequest,
} from "../../services/adminApi";

const categories = ["Standard", "Premium", "Cargo", "Commuter"];
const currentYear = new Date().getFullYear();
const numericFields = {
  battery: "Battery (%)",
  health: "Battery health (%)",
  range: "Riding range (km)",
  topSpeed: "Top speed (km/h)",
  odo: "Odometer (km)",
  year: "Manufacturing year",
  hourly: "Hourly (₹)",
  daily: "Daily (₹)",
  weekly: "Weekly (₹)",
  monthly: "Monthly (₹)",
  deposit: "Security deposit (₹)",
};
const prices = ["hourly", "daily", "weekly", "monthly", "deposit"] as const;
const limits = {
  name: 100,
  brand: 60,
  model: 80,
  regNo: 30,
  color: 50,
  chargingTime: 30,
  load: 40,
  area: 80,
  image: 200,
};
const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,205px),1fr))",
  columnGap: 14,
};
const section = {
  borderBottom: "1px solid var(--border)",
  marginBottom: 16,
  paddingBottom: 4,
};
const title = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginBottom: 14,
};
const validPoint = (lat: number, lng: number) =>
  Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
const message = (err: unknown) =>
  err instanceof TypeError
    ? "Check your network, CORS settings and API tunnel."
    : err instanceof Error && err.name === "TimeoutError"
      ? "The request timed out."
      : err instanceof Error
        ? err.message
        : "Bike request failed.";

function validStatuses(initial?: CreateAdminBikeRequest) {
  return initial ? [initial.status] : adminBikeStatuses;
}

function validate(
  data: CreateAdminBikeRequest,
  hubs: BikeHub[],
  initial?: CreateAdminBikeRequest,
) {
  if (
    !Number.isFinite(data.rating) ||
    data.rating < 0 ||
    data.rating > 5 ||
    !Number.isInteger(data.reviews) ||
    data.reviews < 0
  )
    return "The server must supply a valid rating and review count. Reload the bike before editing.";
  for (const key of Object.keys(
    numericFields,
  ) as (keyof typeof numericFields)[]) {
    const n = data[key];
    const price = prices.some((p) => p === key);
    if (
      !Number.isFinite(n) ||
      n < 0 ||
      (price
        ? n > 99999999.99 || Number(n.toFixed(2)) !== n
        : !Number.isInteger(n) || n > 2147483647)
    )
      return "Check " + numericFields[key] + ".";
  }
  if (
    data.year < 2001 ||
    data.year > currentYear ||
    data.daily < 100 ||
    data.range < 10 ||
    data.battery > 100 ||
    data.health > 100
  )
    return "Check the year, daily rate, range and battery readings.";
  if (
    initial &&
    (!data.hourly || !data.weekly || !data.monthly || !data.topSpeed)
  )
    return "The server replaces zero rates and top speed. Enter verified positive values for these fields.";

  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    if (
      !data[key] ||
      /^string$/i.test(data[key]) ||
      data[key].length > limits[key]
    )
      return "Complete all text fields with actual bike details.";
  }
  const plate = registrationKey(data.regNo);
  if (
    !/^[A-Z0-9 -]+$/i.test(data.regNo) ||
    !/^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{5,15}$/.test(plate)
  )
    return "Use a registration with 5–15 letters and digits. Spaces and hyphens are allowed.";
  if (
    !categories.includes(data.category) ||
    !validStatuses(initial).includes(data.status)
  )
    return "Select a category and status.";
  if (!hubs.some((h) => h.id === data.hubId)) return "Choose a current hub.";
  if (!validPoint(data.lat, data.lng))
    return "Check the latitude and longitude.";
  if (!data.lat || !data.lng)
    return "The server replaces zero coordinates. Choose a location it can preserve.";
  if (!initial && !data.health)
    return "The server replaces 0% health with 100%. A zero-health bike cannot be recorded accurately.";
  if (data.features.some((v) => /^string$/i.test(v)))
    return "Replace the placeholder feature.";
  if (
    !imageUrl(data.image) ||
    !/^(https?:\/\/|\/?images\/|\/?uploads\/)/i.test(data.image)
  )
    return "Enter an HTTP(S) image URL or a path under images/ or uploads/.";
  return "";
}

export function AddBike({
  close,
  created,
}: {
  close: () => void;
  created: () => void;
}) {
  return <BikeForm close={close} completed={created} />;
}

interface BikeFormProps {
  initial?: CreateAdminBikeRequest;
  completed: () => void;
  close: () => void;
  reload?: () => void;
}

const reading = (v?: number) => (Number.isFinite(v) ? String(v) : "");

export function BikeForm({ initial, completed, close, reload }: BikeFormProps) {
  const { session, adminFleet, logout, toast } = useApp();
  const [modified, setModified] = useState<Set<string>>(new Set());
  const [discard, setDiscard] = useState<"close" | "reload">();
  const [hubs, setHubs] = useState<BikeHub[]>([]);
  const [hubError, setHubError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, retry] = useState(0);
  const [hubId, setHubId] = useState(initial?.hubId ?? "");
  const [area, setArea] = useState(initial?.area ?? "");
  const [point, setPoint] = useState({
    lat: reading(initial?.lat),
    lng: reading(initial?.lng),
  });
  const [image, setImage] = useState(initial?.image ?? "");
  const [preview, setPreview] = useState(initial?.image ?? "");
  const [features, setFeatures] = useState<string[]>(initial?.features ?? []);
  const [feature, setFeature] = useState("");
  const [review, setReview] = useState<CreateAdminBikeRequest>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const lock = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const mounted = useRef(false);
  const hub = hubs.find((h) => h.id === hubId);
  const pick = useCallback(
    (lat: number, lng: number) =>
      setPoint({ lat: String(lat), lng: String(lng) }),
    [],
  );
  const lat = Number(point.lat),
    lng = Number(point.lng);
  const positioned = !!point.lat && !!point.lng && validPoint(lat, lng);
  const center: [number, number] | undefined = positioned
    ? [lat, lng]
    : hub && validPoint(hub.lat, hub.lng)
      ? [hub.lat, hub.lng]
      : undefined;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (session?.role !== "admin") return;
    const controller = new AbortController();
    setLoading(true);
    setHubError("");
    const timer = window.setTimeout(() => {
      adminApi
        .getAdminHubs(controller.signal)
        .then((rows) => {
          if (controller.signal.aborted) return;
          setHubs(rows);
          if (!rows.length)
            setHubError("No hubs are available for assignment.");
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          if (err instanceof ApiError && err.status === 401) return logout();
          setHubError(message(err));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [revision, session?.role, logout]);
  useEffect(() => {
    const timer = window.setTimeout(() => setPreview(image.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [image]);
  useEffect(() => {
    const body = form.current?.closest(".modal-body");
    if (body) body.scrollTop = 0;
  }, [review]);

  const pendingFeatures =
    feature.trim() && !features.includes(feature.trim())
      ? [...features, feature.trim()]
      : features;
  const dirty =
    !!initial &&
    (modified.size > 0 ||
      hubId !== initial.hubId ||
      area !== initial.area ||
      image !== initial.image ||
      point.lat !== reading(initial.lat) ||
      point.lng !== reading(initial.lng) ||
      JSON.stringify(pendingFeatures) !== JSON.stringify(initial.features));

  function track(e: FormEvent<HTMLFormElement>) {
    setError("");
    const field = e.target as HTMLInputElement;
    if (
      !initial ||
      !field.name ||
      ["lat", "lng", "hubId", "area", "image"].includes(field.name)
    )
      return;
    const original = initial[field.name as keyof CreateAdminBikeRequest];
    setModified((prev) => {
      const next = new Set(prev);
      if (field.value === String(original)) next.delete(field.name);
      else next.add(field.name);
      return next;
    });
  }

  function addFeature() {
    const value = feature.trim();
    if (value) setFeatures((prev) => [...new Set([...prev, value])]);
    setFeature("");
  }
  function prepare(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || review) return;
    const fields = new FormData(e.currentTarget);
    const text = (key: string) => String(fields.get(key) ?? "").trim();
    const num = (key: string) => Number(text(key));
    const payload: CreateAdminBikeRequest = {
      id: initial?.id ?? "",
      name: text("name"),
      brand: text("brand"),
      model: text("model"),
      category: text("category"),
      regNo:
        initial && text("regNo") === initial.regNo
          ? initial.regNo
          : text("regNo").toUpperCase().replace(/\s+/g, " "),
      color: text("color"),
      year: num("year"),
      battery: num("battery"),
      health: num("health"),
      range: num("range"),
      chargingTime: text("chargingTime"),
      topSpeed: num("topSpeed"),
      load: text("load"),
      odo: num("odo"),
      hourly: num("hourly"),
      daily: num("daily"),
      weekly: num("weekly"),
      monthly: num("monthly"),
      deposit: num("deposit"),
      area: area.trim(),
      hubId,
      status: initial?.status ?? text("status"),
      lat,
      lng,
      image: image.trim(),
      features: pendingFeatures.map((f) => f.trim()).filter(Boolean),
      rating: initial?.rating ?? 0,
      reviews: initial?.reviews ?? 0,
    };
    const reason = validate(payload, hubs, initial);
    if (initial && !bikeChanges(initial, payload).length)
      return setError("No changes to save.");
    if (reason) return setError(reason);
    if (
      adminFleet.rows.some(
        (b) =>
          b.id !== initial?.id &&
          registrationKey(b.regNo) === registrationKey(payload.regNo),
      )
    )
      return setError("That registration already exists in the fleet.");
    setError("");
    setReview(payload);
  }

  async function refreshRelated(token: string) {
    const complete = await adminFleet.refreshRelated();
    if (token === getAuthToken() && !complete)
      toast(
        "warning",
        "Refresh incomplete",
        "Check dashboard, hubs and reports for the latest data.",
      );
  }

  async function submit() {
    if (lock.current || !review || session?.role !== "admin") return;
    const token = getAuthToken();
    if (!token) return logout();
    const current = () => mounted.current && token === getAuthToken();
    lock.current = true;
    setBusy("Checking fleet and hub…");
    setError("");
    const key = registrationKey(review.regNo);
    try {
      const [before, latest] = await Promise.all([
        adminApi.getAdminBikes(),
        adminApi.getAdminHubs(),
      ]);
      if (!current()) return;
      setHubs(latest);
      if (!latest.some((h) => h.id === review.hubId)) {
        setReview(undefined);
        setHubId("");
        if (!latest.length) setHubError("No hubs are available.");
        return setError("That hub is no longer available. Choose another hub.");
      }
      if (
        before.some(
          (b) => b.id !== initial?.id && registrationKey(b.regNo) === key,
        )
      ) {
        void adminFleet.refresh();
        return setError(
          "This registration already exists. Check the fleet before continuing.",
        );
      }
      if (initial) {
        const fresh = await adminApi.getAdminBikeById(initial.id);
        if (!current()) return;
        adminFleet.mergeBike(fresh);
        const { payload, changes } = mergeBikeEdits(initial, review, fresh);
        const reason = validate(payload, latest, initial);
        if (reason) return setError(reason);
        const matches = (bike: CreateAdminBikeRequest) =>
          changes.every(
            (k) => JSON.stringify(bike[k]) === JSON.stringify(review[k]),
          );
        if (!changes.length) return setError("No changes to save.");
        if (matches(fresh)) {
          toast(
            "warning",
            "No update sent",
            "The latest record already contains your changes.",
          );
          completed();
          return;
        }
        setBusy("Saving bike…");
        let success = "";
        let uncertain = "";
        try {
          success = await adminApi.updateAdminBike(initial.id, payload);
        } catch (err) {
          if (
            err instanceof ApiError &&
            err.status >= 400 &&
            err.status < 500 &&
            err.status !== 408
          )
            throw err;
          uncertain = message(err);
        }
        if (token !== getAuthToken()) return;
        setBusy("Checking saved details…");
        const [fleet, detail] = await Promise.allSettled([
          adminFleet.refresh(),
          adminApi.getAdminBikeById(initial.id),
        ]);
        if (token !== getAuthToken()) return;
        if (detail.status === "rejected") {
          if (detail.reason instanceof ApiError && detail.reason.status === 401)
            throw detail.reason;
          return setError(
            [
              uncertain || success,
              message(detail.reason),
              "Save unconfirmed. Check the latest record before retrying.",
            ]
              .filter(Boolean)
              .join(" "),
          );
        }
        adminFleet.mergeBike(detail.value);
        if (!matches(detail.value)) {
          return setError(
            [
              uncertain || success,
              "The latest record does not match your edits. Reload the bike before continuing.",
            ]
              .filter(Boolean)
              .join(" "),
          );
        }
        if (uncertain)
          toast(
            "warning",
            "Changes verified after an uncertain response",
            uncertain,
          );
        else toast("success", "Bike updated", success || detail.value.id);
        if (fleet.status === "rejected" || !fleet.value)
          toast(
            "warning",
            "Fleet refresh incomplete",
            "Refresh Bikes to update the table.",
          );
        if (current()) completed();
        await refreshRelated(token);
        return;
      }
      setBusy("Creating bike…");
      let result:
        | Awaited<ReturnType<typeof adminApi.createAdminBike>>
        | undefined;
      let uncertain = "";
      try {
        result = await adminApi.createAdminBike(review);
      } catch (err) {
        if (
          err instanceof ApiError &&
          err.status >= 400 &&
          err.status < 500 &&
          err.status !== 408
        )
          throw err;
        uncertain = message(err);
      }
      if (token !== getAuthToken()) return;
      setBusy("Verifying fleet…");
      const rows = await adminFleet.refresh();
      if (token !== getAuthToken()) return;
      const match = rows?.find(
        (b) =>
          registrationKey(b.regNo) === key &&
          !before.some((old) => old.id === b.id) &&
          (result?.id
            ? result.id === b.id
            : b.name === review.name &&
              b.hubId === review.hubId &&
              b.brand === review.brand),
      );
      if (!match && !result?.id) {
        return setError(
          [
            uncertain || result?.message,
            "Creation unconfirmed. Check the fleet before trying again. No automatic retry was sent.",
          ]
            .filter(Boolean)
            .join(" "),
        );
      }
      const id = match?.id || result?.id;
      if (uncertain)
        toast(
          "warning",
          "Registration found after an uncertain request",
          uncertain + " Check " + id + " in the fleet.",
        );
      else toast("success", "Bike created", result?.message || id);
      if (!match)
        toast(
          "warning",
          "Refresh the fleet",
          "The new bike was not visible in the latest list.",
        );
      if (current()) completed();
      await refreshRelated(token);
    } catch (err) {
      if (token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) return logout();
      setError(message(err));
    } finally {
      lock.current = false;
      if (current()) setBusy("");
    }
  }
  function textInput(key: keyof typeof limits, label: string) {
    return (
      <Field label={label} required>
        <input
          name={key}
          defaultValue={initial?.[key]}
          required
          maxLength={limits[key]}
          pattern=".*\S.*"
        />
      </Field>
    );
  }
  function numberInput(key: keyof typeof numericFields) {
    const price = prices.some((p) => p === key);
    const min =
      key === "year" ? 2001 : key === "range" ? 10 : key === "daily" ? 100 : 0;
    const max =
      key === "year"
        ? currentYear
        : key === "battery" || key === "health"
          ? 100
          : price
            ? 99999999.99
            : 2147483647;
    return (
      <Field key={key} label={numericFields[key]} required>
        <input
          type="number"
          required
          defaultValue={reading(initial?.[key])}
          name={key}
          min={min}
          max={max}
          step={price ? 0.01 : 1}
        />
      </Field>
    );
  }
  function back() {
    if (lock.current) return;
    if (discard) setDiscard(undefined);
    else if (review) {
      setReview(undefined);
      setError("");
    } else if (dirty) setDiscard("close");
    else close();
  }
  const changedDefaults =
    review &&
    (!review.hourly || !review.weekly || !review.monthly || !review.topSpeed);
  const editing = !!initial;
  return (
    <Modal
      open
      size="lg"
      icon={Bike}
      title={
        discard
          ? "Discard unsaved changes?"
          : editing
            ? review
              ? "Confirm bike update"
              : "Edit bike"
            : review
              ? "Confirm new bike"
              : "Add new bike"
      }
      subtitle={
        discard
          ? undefined
          : editing
            ? initial.id + (dirty ? " · Unsaved changes" : "")
            : review
              ? "Check the bike, pricing and assignment before creating this record."
              : "Complete the six sections, then review the new bike."
      }
      onClose={back}
      footer={
        discard ? (
          <>
            <button className="btn btn-ghost" onClick={back}>
              Keep editing
            </button>
            <button
              className="btn btn-danger"
              onClick={() => (discard === "reload" ? reload?.() : close())}
            >
              Discard changes
            </button>
          </>
        ) : (
          <>
            {error && (
              <div
                role="alert"
                style={{
                  width: "100%",
                  color: "var(--red)",
                  overflowWrap: "anywhere",
                }}
              >
                {error}
              </div>
            )}
            {editing && error && (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={!!busy}
                onClick={() => (dirty ? setDiscard("reload") : reload?.())}
              >
                Reload bike
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost"
              disabled={!!busy}
              onClick={back}
            >
              {review ? "Back to form" : "Cancel"}
            </button>
            {review ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!!busy}
                onClick={submit}
              >
                {busy ? (
                  <Loader2 size={15} className="spin" />
                ) : (
                  <Check size={15} />
                )}
                {busy || (editing ? "Confirm & Save" : "Confirm & Create")}
              </button>
            ) : (
              <button
                className="btn btn-primary"
                type="submit"
                form="create-fleet-bike"
                disabled={loading || !!hubError || (editing && !dirty)}
              >
                {editing ? "Save changes" : "Review bike"}
              </button>
            )}
          </>
        )
      }
    >
      {discard && (
        <p>
          Your edits will be lost.{" "}
          {discard === "reload" && "The latest bike details will be retrieved."}
        </p>
      )}
      {review && !discard && (
        <div style={{ overflowWrap: "anywhere" }}>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <BikeImage large path={review.image} name={review.name} />
            <div>
              <h3>{review.name}</h3>
              <p>
                {review.brand} · {review.model} · {review.year}
              </p>
              <strong>{review.regNo}</strong>
            </div>
          </div>
          <div className="detail-list">
            {Object.entries({
              "Bike ID": review.id || "Assigned by server",
              Category: review.category,
              Colour: review.color,
              Status: review.status,
              Hub: (hub?.name || "") + " · " + review.hubId,
              Area: review.area,
              Coordinates: review.lat + ", " + review.lng,
              Battery: review.battery + "%",
              Health: review.health + "%",
              Range: review.range + " km",
              Charging: review.chargingTime,
              "Top speed": review.topSpeed + " km/h",
              Load: review.load,
              Odometer: review.odo + " km",
              Hourly: "₹" + review.hourly,
              Daily: "₹" + review.daily,
              Weekly: "₹" + review.weekly,
              Monthly: "₹" + review.monthly,
              Deposit: "₹" + review.deposit,
              Features: review.features.join(", ") || "None",
              Reviews: review.reviews
                ? review.reviews + " · " + review.rating + "/5"
                : "0 · Unrated",
            }).map(([key, value]) => (
              <div key={key}>
                <span>{key}</span>
                <b>{value}</b>
              </div>
            ))}
          </div>
          {changedDefaults && (
            <p role="alert">
              The server replaces zero hourly, weekly and monthly rates or top
              speed with its own defaults. Go back to enter exact values.
            </p>
          )}
          {initial ? (
            <p className="muted">
              Save changes to {bikeChanges(initial, review).join(", ")}?
              Existing booking charges will stay unchanged.
            </p>
          ) : (
            <p className="muted">
              This creates a fleet record without assigning a customer or
              driver.
            </p>
          )}
        </div>
      )}
      <form
        id="create-fleet-bike"
        ref={form}
        hidden={!!review || !!discard}
        onSubmit={prepare}
        onChange={track}
      >
        <section style={section}>
          <h3 style={title}>
            <Bike size={17} />
            Basic bike information
          </h3>
          <div style={grid}>
            <Field label="Bike ID">
              <input
                readOnly
                name="id"
                value={initial?.id ?? ""}
                placeholder="Assigned by server"
              />
            </Field>
            {textInput("name", "Bike name")}
            {textInput("brand", "Brand")}
            {textInput("model", "Model")}
            <Field label="Category" required>
              <select
                required
                name="category"
                defaultValue={initial?.category ?? ""}
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            {textInput("regNo", "Registration number")}
            {textInput("color", "Bike colour")}
            {numberInput("year")}
          </div>
        </section>
        <section style={section}>
          <h3 style={title}>
            <BatteryCharging size={17} />
            Battery and performance
          </h3>
          <div style={grid}>
            {numberInput("battery")}
            {numberInput("health")}
            {numberInput("range")}
            {textInput("chargingTime", "Charging time (include units)")}
            {numberInput("topSpeed")}
            {textInput("load", "Maximum load (include units)")}
            {numberInput("odo")}
          </div>
        </section>
        <section style={section}>
          <h3 style={title}>
            <Wallet size={17} />
            Rental pricing
          </h3>
          <p className="muted" style={{ marginBottom: 12 }}>
            Minimum daily charge ₹100. Zero hourly, weekly or monthly charges
            use server-calculated rates.
          </p>
          <div style={grid}>{prices.map(numberInput)}</div>
        </section>
        <section style={section}>
          <h3 style={title}>
            <MapPin size={17} />
            Location and hub assignment
          </h3>
          {loading && <p role="status">Loading hubs…</p>}
          {hubError && (
            <p role="alert">
              {hubError}{" "}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => retry((n) => n + 1)}
              >
                Retry hubs
              </button>
            </p>
          )}
          <div style={grid}>
            <Field label="Assigned hub" required>
              <select
                required
                name="hubId"
                value={hubId}
                onChange={(e) => {
                  const next = hubs.find((h) => h.id === e.target.value);
                  setHubId(e.target.value);
                  if (!initial && (!area || area === hub?.area))
                    setArea(next?.area || "");
                }}
              >
                <option value="">Select hub</option>
                {hubs.map((h) => (
                  <option value={h.id} key={h.id}>
                    {h.name} · {h.id}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Operating area" required>
              <input
                name="area"
                required
                maxLength={80}
                value={area}
                onChange={(e) => setArea(e.target.value)}
              />
            </Field>
            <Field
              label={initial ? "Status (use Change Status)" : "Status"}
              required
            >
              <select
                disabled={!!initial}
                required
                name="status"
                defaultValue={initial?.status ?? ""}
              >
                <option value="">Select status</option>
                {validStatuses(initial).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            {(["lat", "lng"] as const).map((k) => (
              <Field
                key={k}
                label={k === "lat" ? "Latitude" : "Longitude"}
                required
              >
                <input
                  name={k}
                  type="number"
                  step="any"
                  required
                  min={k === "lat" ? -90 : -180}
                  max={k === "lat" ? 90 : 180}
                  value={point[k]}
                  onChange={(e) => setPoint({ ...point, [k]: e.target.value })}
                />
              </Field>
            ))}
          </div>
          <p className="muted">
            Click the map to place the bike, or enter its coordinates. The hub
            only centers the map.
          </p>
          {!review && !discard && (
            <MapView
              center={center}
              height={240}
              onSelect={pick}
              markers={
                positioned
                  ? [
                      {
                        id: "selection",
                        type: "bike",
                        title: "Selected bike location",
                        lat,
                        lng,
                      },
                    ]
                  : []
              }
            />
          )}
        </section>
        <section style={section}>
          <h3 style={title}>
            <ImageIcon size={17} />
            Image and features
          </h3>
          <Field label="Image URL or asset path" required>
            <input
              name="image"
              required
              maxLength={200}
              placeholder="https://… or /images/…"
              value={image}
              onChange={(e) => setImage(e.target.value)}
            />
          </Field>
          {preview && preview === image.trim() && (
            <BikeImage
              path={
                /^(https?:\/\/|\/?(?:images|uploads)\/)/i.test(preview)
                  ? preview
                  : ""
              }
              large
            />
          )}
          <div className="row" style={{ flexWrap: "wrap" }}>
            <input
              className="input-control"
              style={{ flex: "1 1 180px" }}
              aria-label="Bike feature"
              placeholder="Enter a feature"
              value={feature}
              onChange={(e) => setFeature(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addFeature();
                }
              }}
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!feature.trim()}
              onClick={addFeature}
            >
              <Plus size={14} /> Add Feature
            </button>
          </div>
          <div className="row" style={{ flexWrap: "wrap", marginBlock: 12 }}>
            {features.map((item) => (
              <button
                type="button"
                key={item}
                className="btn btn-ghost btn-sm"
                aria-label={"Remove " + item}
                onClick={() =>
                  setFeatures((prev) => prev.filter((f) => f !== item))
                }
              >
                {item}
                <Trash2 size={13} />
              </button>
            ))}
          </div>
        </section>
        <h3 style={title}>
          <Star size={17} />
          Rating and reviews
        </h3>
        <div style={grid}>
          <Field label="Rating">
            <input
              readOnly
              name="rating"
              value={initial ? reading(initial.rating) : "Unrated"}
            />
          </Field>
          <Field label="Review count">
            <input
              readOnly
              name="reviews"
              type="number"
              value={initial ? reading(initial.reviews) : 0}
            />
          </Field>
        </div>
        <p className="muted">
          {initial
            ? "Ratings and review counts are read-only and refreshed before saving."
            : "New bikes have no customer reviews. The server stores a default score, hidden from the catalogue until reviews exist."}
        </p>
      </form>
    </Modal>
  );
}
