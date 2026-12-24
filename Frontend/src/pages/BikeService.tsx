import { useEffect, useRef, useState } from "react";
import { ApiError } from "../services/adminApi";
import { latLng } from "leaflet";
import {
  LocateFixed,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Star,
  Wrench,
} from "lucide-react";
import MapView, { type MapMarker } from "../components/MapView";
import {
  EmptyState,
  Modal,
  PageHeader,
  TableSkeleton,
  Tabs,
} from "../components/ui";
import { useApp } from "../context/AppContext";
import {
  message,
  rupees,
  serviceApi,
  type Point,
  type ServiceData,
  type Technician,
} from "../services/bikeService";
import {
  blankTech,
  Call,
  RequestForm,
  TechnicianForm,
  type Submit,
} from "./ServiceForms";
import { ServiceHistory } from "./ServiceHistory";
import "./service.css";

export default function BikeService({ admin = false }: { admin?: boolean }) {
  const { toast } = useApp();
  const [data, setData] = useState<ServiceData>();
  const [version, refresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [tab, setTab] = useState("people");
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("");
  const [only, setOnly] = useState(false);
  const [sort, setSort] = useState("name");
  const [booking, setBooking] = useState("");
  const [point, setPoint] = useState<Point>();
  const [locating, setLocating] = useState(false);
  const [dialog, setDialog] = useState<{
    tech: Technician;
    mode: "edit" | "view" | "request" | "chat";
  }>();
  const reload = () => refresh((n) => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailure("");
    const timer = setTimeout(() => {
      serviceApi<ServiceData>(admin, "", undefined, controller.signal)
        .then((result) => {
          if (
            !Array.isArray(result.technicians) ||
            !Array.isArray(result.tickets)
          )
            throw Error("Service API unavailable.");
          if (!controller.signal.aborted) setData(result);
        })
        .catch((e) => {
          if (!controller.signal.aborted)
            setFailure(
              e instanceof ApiError && e.status === 404
                ? "Bike service is unavailable on this server. The service API needs to be deployed."
                : message(e),
            );
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [admin, version]);

  // Keep status updates current without interrupting an open quote or action.
  useEffect(() => {
    if (tab !== "active" || loading || failure || busy || !data) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !document.querySelector(".modal-root")) reload();
    }, 30000);
    return () => clearInterval(timer);
  }, [tab, loading, failure, busy, data]);

  const close = () => {
    if (!lock.current) {
      setDialog(undefined);
      setError("");
    }
  };
  const submit: Submit = async (path, body, success) => {
    if (lock.current) return;
    if (loading) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await serviceApi<{ id: string }>(admin, path, body);
      if (!result.id)
        throw Error("No confirmation received. Refresh before retrying.");
      toast("success", success, result.id);
      setDialog(undefined);
      if (!path) setTab("active");
      reload();
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  function locate() {
    if (!navigator.geolocation)
      return toast(
        "warning",
        "Location unavailable",
        "Select your area manually.",
      );
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPoint({
          lat: +coords.latitude.toFixed(5),
          lng: +coords.longitude.toFixed(5),
        });
        setSort("nearest");
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast(
          "warning",
          "Location unavailable",
          "Select an area or enter your PIN.",
        );
      },
      { timeout: 12000 },
    );
  }
  const header = (
    <PageHeader
      eyebrow={admin ? "Operations" : "Customer Service"}
      title={admin ? "Service Management" : "Bike Repair & Service"}
      subtitle={
        admin
          ? "Manage repair coverage, technician assignments and service charges."
          : "Having trouble with your EV bike? Find a nearby technician and request immediate repair assistance at your location."
      }
      actions={
        <div className="svc-actions">
          <button
            className="btn btn-ghost btn-sm"
            disabled={loading || busy}
            onClick={reload}
          >
            <RefreshCw size={15} className={loading ? "spin" : ""} /> Refresh
          </button>
          {admin && (
            <button
              className="btn btn-primary btn-sm"
              disabled={!data || loading}
              onClick={() => setDialog({ tech: blankTech, mode: "edit" })}
            >
              <Plus size={15} /> Add technician
            </button>
          )}
        </div>
      }
    />
  );
  if (!data || failure)
    return (
      <>
        {header}
        {failure ? (
          <div role="alert" className="form-error boxed">
            {failure}{" "}
            <button className="link-btn" onClick={reload}>
              Retry
            </button>
          </div>
        ) : (
          <TableSkeleton label="Loading service coverage..." />
        )}
      </>
    );
  const rental = data.rentals.find((r) => r.id === booking) ?? data.rentals[0];
  const open =
    rental &&
    data.tickets.some(
      (t) => t.detail.rental.id === rental.id && t.detail.stage < 6,
    );
  const tabs = [
    { id: "people", label: admin ? "Technicians" : "Available Technicians" },
    {
      id: "active",
      label: "Active Service Requests",
      count: data.tickets.filter((t) => t.detail.stage < 6).length,
    },
    { id: "done", label: "Completed Services" },
    { id: "cancel", label: "Cancelled Requests" },
  ];
  const tickets = data.tickets.filter(({ detail: d }) =>
    tab === "active"
      ? d.stage < 6
      : tab === "done"
        ? d.stage === 6
        : d.stage === 7,
  );
  const all = data.technicians;
  const areas = [...new Set(all.map(({ info }) => info.area))];
  const people = all
    .filter(
      ({ info: t }) =>
        (!area || t.area === area) &&
        (!only || (t.active && t.available)) &&
        [t.name, t.id, t.area, t.pins, t.specialty]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    )
    .map(({ info: t, rating }) => ({
      t,
      rating,
      distance:
        point && t.lat != null && t.lng != null
          ? latLng(point.lat, point.lng).distanceTo(latLng(t.lat, t.lng)) / 1000
          : null,
    }))
    .sort((a, b) =>
      sort === "nearest"
        ? (a.distance ?? Infinity) - (b.distance ?? Infinity)
        : sort === "rating"
          ? (b.rating ?? -1) - (a.rating ?? -1)
          : a.t.name.localeCompare(b.t.name),
    );
  const markers: MapMarker[] = people.flatMap(({ t }) =>
    t.lat != null && t.lng != null && t.active
      ? [
          {
            id: t.id,
            lat: t.lat,
            lng: t.lng,
            title: t.name,
            subtitle: t.area,
            type: "technician",
            details: [
              t.phone,
              t.pins,
              t.available ? "Available" : "Unavailable",
            ],
          },
        ]
      : [],
  );
  function details(t: Technician) {
    const rating = all.find((x) => x.info.id === t.id)?.rating;
    const distance = people.find((p) => p.t.id === t.id)?.distance;
    return (
      <>
        <div className="svc-person">
          <img
            src="/images/sample-avatar.jpg"
            alt=""
            width={54}
            height={54}
            loading="lazy"
          />
          <div>
            <h3>{t.name}</h3>
            <small>{t.id}</small>
          </div>
          <span
            className={
              "status " +
              (t.active && t.available ? "status-success" : "status-neutral")
            }
          >
            {!t.active ? "Inactive" : t.available ? "Available" : "Unavailable"}
          </span>
        </div>
        <p>
          <MapPin size={14} /> {t.area}
          {distance != null &&
            " · " + distance.toFixed(1) + " km to service base"}
        </p>
        <dl>
          <dt>Mobile</dt>
          <dd>{t.phone}</dd>
          <dt>Service PINs</dt>
          <dd>{t.pins}</dd>
          <dt>Experience</dt>
          <dd>{t.years} years</dd>
          <dt>Specialization</dt>
          <dd>{t.specialty}</dd>
          <dt>Rating</dt>
          <dd>
            <Star size={14} />{" "}
            {rating == null ? "Not yet rated" : rating + " / 5"}
          </dd>
          <dt>Service charge</dt>
          <dd>{rupees(data!.daily)} / day</dd>
          <dt>First 30 days</dt>
          <dd className="green-text">Free service</dd>
        </dl>
      </>
    );
  }
  function actions(t: Technician, view = false) {
    return (
      <div className="svc-actions">
        {!view && (
          <button
            className="btn btn-ghost"
            onClick={() => setDialog({ tech: t, mode: "view" })}
          >
            View Details
          </button>
        )}
        <Call phone={t.phone} />
        {admin ? (
          <button
            className="btn btn-primary"
            onClick={() => setDialog({ tech: t, mode: "edit" })}
          >
            Edit technician
          </button>
        ) : (
          <>
            <button
              className="btn btn-ghost"
              onClick={() => setDialog({ tech: t, mode: "chat" })}
            >
              <MessageCircle size={15} /> WhatsApp
            </button>
            <button
              className="btn btn-primary"
              disabled={!t.available || !rental || open || loading}
              onClick={() => setDialog({ tech: t, mode: "request" })}
            >
              <Wrench size={15} /> Request Service
            </button>
          </>
        )}
      </div>
    );
  }
  const common = { close, submit, busy: busy || loading, error };
  return (
    <div className="svc">
      {header}
      {!admin && (
        <section className="svc-banner">
          <div>
            <h2>Enjoy 30 Days of Free Bike Service!</h2>
            <p>
              Get complimentary repair assistance during your first month of
              rental. Parts are separate.
            </p>
            {rental ? (
              <>
                <label>
                  Active bike{" "}
                  <select
                    value={rental.id}
                    onChange={(e) => setBooking(e.target.value)}
                  >
                    {data.rentals.map((r) => (
                      <option value={r.id} key={r.id}>
                        {r.bike} · {r.regNo}
                      </option>
                    ))}
                  </select>
                </label>
                {open && (
                  <button className="link-btn" onClick={() => setTab("active")}>
                    View existing request
                  </button>
                )}
              </>
            ) : (
              <p>
                An active rental is required to request service. You can still
                contact a technician.
              </p>
            )}
          </div>
          <div>
            <strong>
              {rental
                ? rental.remaining + " free days left"
                : "First 30 days free"}
            </strong>
            {rental && (
              <progress
                value={rental.remaining}
                max={30}
                aria-label="Remaining free days"
              />
            )}
            <p>Then {rupees(data.daily)} per service day</p>
          </div>
        </section>
      )}
      <Tabs
        tabs={tabs}
        active={tab}
        onChange={(v) => {
          setTab(v);
          setError("");
        }}
      />
      {tab === "people" ? (
        <>
          <div className="svc-tools">
            <input
              type="search"
              aria-label="Search technicians"
              placeholder="Name, area or PIN code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Service area"
              value={area}
              onChange={(e) => setArea(e.target.value)}
            >
              <option value="">All areas</option>
              {areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <select
              aria-label="Sort technicians"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="name">Name</option>
              <option value="rating">Highest rating</option>
              <option value="nearest" disabled={!point}>
                Nearest base
              </option>
            </select>
            <label>
              <input
                type="checkbox"
                checked={only}
                onChange={(e) => setOnly(e.target.checked)}
              />{" "}
              Available only
            </label>
            <button
              className="btn btn-ghost"
              disabled={locating}
              onClick={() =>
                point ? (setPoint(undefined), setSort("name")) : locate()
              }
            >
              <LocateFixed size={16} />
              {locating
                ? "Locating..."
                : point
                  ? "Clear location"
                  : "Use my location"}
            </button>
          </div>
          {markers.length > 0 && (
            <div className="svc-map">
              <MapView markers={markers} height={260} />
              <p className="muted small">
                Registered service bases. Distances are straight-line estimates,
                not live tracking.
              </p>
            </div>
          )}
          <div className="svc-grid">
            {people.map(({ t }) => (
              <article className="card card-pad svc-tech" key={t.id}>
                {details(t)}
                {actions(t)}
              </article>
            ))}
          </div>
          {!people.length && (
            <EmptyState
              icon={Wrench}
              title="No technicians found"
              message={
                all.length
                  ? "Try another area or clear filters."
                  : admin
                    ? "Add a repair technician to publish service coverage."
                    : "No service technicians are listed yet."
              }
            />
          )}
        </>
      ) : (
        <>
          <div className="svc-grid">
            {tickets.map((ticket) => (
              <ServiceHistory
                key={ticket.id + "-" + ticket.revision}
                {...common}
                admin={admin}
                ticket={ticket}
                data={data}
              />
            ))}
          </div>
          {!tickets.length && (
            <EmptyState
              icon={Wrench}
              title="No requests here"
              message="Service updates will appear here once confirmed."
            />
          )}
        </>
      )}
      {dialog?.mode === "view" && (
        <Modal open title="Technician Details" onClose={close}>
          <div className="svc-tech">
            {details(dialog.tech)}
            {actions(dialog.tech, true)}
          </div>
        </Modal>
      )}
      {dialog?.mode === "edit" && (
        <TechnicianForm tech={dialog.tech} {...common} />
      )}
      {(dialog?.mode === "request" || dialog?.mode === "chat") && (
        <RequestForm
          tech={dialog.tech}
          {...common}
          data={data}
          rental={rental}
          point={point}
          locate={locate}
          locating={locating}
          chat={dialog.mode === "chat"}
        />
      )}
    </div>
  );
}
