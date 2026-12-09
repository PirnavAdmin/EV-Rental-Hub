import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  AlertTriangle,
  BatteryCharging,
  ClipboardCheck,
  FileText,
  MapPin,
  Package,
  Plus,
  Search,
  Wrench,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { Badge, Confirm, Empty, Modal } from "../components/ui";
import { compressPhoto } from "../utils/photos";

const today = () => new Date().toISOString().slice(0, 10);
const PAYMENT_FILTERS = [
  "All",
  "Paid",
  "Pending",
  "Partially Paid",
  "Overdue",
  "Payment Reminder Sent",
];
const REPAIR_STATUSES = [
  "Reported",
  "Inspection Required",
  "Repair Assigned",
  "In Progress",
  "Waiting for Spare Parts",
  "Completed",
];
const INSPECTION_CHECKS = [
  "brakes",
  "tyres",
  "lights",
  "indicators",
  "horn",
  "mirrors",
  "motor",
  "acceleration",
  "charging",
];

function PartForm({ part, onSave, onClose }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: part || {
      name: "",
      category: "",
      quantity: 0,
      minimum: 1,
      price: 0,
      supplier: "",
    },
  });
  const fields = [
    ["name", "Part name"],
    ["category", "Category"],
    ["quantity", "Stock quantity", "number"],
    ["minimum", "Minimum stock alert", "number"],
    ["price", "Unit price (₹)", "number"],
    ["supplier", "Supplier"],
  ];
  return (
    <Modal
      title={part ? "Edit spare part" : "Add spare part"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit(onSave)}>
        {fields.map(([name, label, type = "text"]) => (
          <div key={name}>
            <label>{label}</label>
            <input
              type={type}
              min={type === "number" ? 0 : undefined}
              {...register(name, {
                required: `${label} is required`,
                ...(type === "number" ? { valueAsNumber: true, min: 0 } : {}),
              })}
            />
            {errors[name] && (
              <span className="err">{errors[name].message}</span>
            )}
          </div>
        ))}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn green" type="submit">
            Save part
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

function InspectionForm({ bikes, personId, onSave, onClose, toast }) {
  const [values, setValues] = useState(() => ({
    bikeReg: bikes[0]?.reg || "",
    battery: String(bikes[0]?.battery ?? ""),
    health: String(bikes[0]?.health ?? ""),
    efficiency: String(bikes[0]?.batteryEfficiency ?? bikes[0]?.health ?? ""),
    odo: String(bikes[0]?.odo ?? ""),
    notes: "",
    photo: "",
  }));
  const [checks, setChecks] = useState(
    Object.fromEntries(INSPECTION_CHECKS.map((check) => [check, "Pass"])),
  );
  const selectedBike = bikes.find((bike) => bike.reg === values.bikeReg);
  return (
    <Modal title="Record bike inspection" onClose={onClose}>
      <label>Bike</label>
      <select
        value={values.bikeReg}
        onChange={(event) => {
          const bike = bikes.find((entry) => entry.reg === event.target.value);
          setValues({
            ...values,
            bikeReg: event.target.value,
            battery: String(bike?.battery ?? ""),
            health: String(bike?.health ?? ""),
            efficiency: String(bike?.batteryEfficiency ?? bike?.health ?? ""),
            odo: String(bike?.odo ?? ""),
          });
        }}
      >
        {bikes.map((bike) => (
          <option key={bike.id} value={bike.reg}>
            {bike.reg} · {bike.brand} {bike.model}
          </option>
        ))}
      </select>
      <div className="inspection-grid">
        {[
          ["battery", "Battery %"],
          ["health", "Battery health %"],
          ["efficiency", "Battery efficiency %"],
          ["odo", "Odometer (km)"],
        ].map(([key, label]) => (
          <div key={key}>
            <label>{label}</label>
            <input
              type="number"
              min="0"
              max={key === "odo" ? undefined : "100"}
              value={values[key]}
              onChange={(event) =>
                setValues({ ...values, [key]: event.target.value })
              }
            />
          </div>
        ))}
      </div>
      <div className="inspection-grid">
        {INSPECTION_CHECKS.map((check) => (
          <div key={check}>
            <label>{check[0].toUpperCase() + check.slice(1)}</label>
            <select
              value={checks[check]}
              onChange={(event) =>
                setChecks({ ...checks, [check]: event.target.value })
              }
            >
              <option>Pass</option>
              <option>Needs attention</option>
              <option>Fail</option>
            </select>
          </div>
        ))}
      </div>
      <label>Unusual sounds, vibration, damage, or technical notes</label>
      <textarea
        rows={3}
        value={values.notes}
        onChange={(event) =>
          setValues({ ...values, notes: event.target.value })
        }
      />
      <label>Inspection photo URL (optional)</label>
      <input
        type="text"
        placeholder="Paste an image URL or upload a photo"
        value={values.photo}
        onChange={(event) =>
          setValues({ ...values, photo: event.target.value })
        }
      />
      <label>Upload inspection photo (optional)</label>
      <input
        type="file"
        accept="image/*"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          try {
            const photo = await compressPhoto(file);
            setValues((current) => ({ ...current, photo }));
          } catch (error) {
            toast(error.message);
          }
        }}
      />
      {values.photo && (
        <img
          className="inspection-photo-preview"
          src={values.photo}
          alt="Inspection photo preview"
        />
      )}
      <div className="row" style={{ marginTop: 14 }}>
        <button
          className="btn green"
          onClick={() => {
            const battery = Number(values.battery),
              health = Number(values.health),
              efficiency = Number(values.efficiency),
              odo = Number(values.odo);
            if (
              !selectedBike ||
              !values.battery.trim() ||
              !values.health.trim() ||
              !values.efficiency.trim() ||
              !values.odo.trim() ||
              !Number.isFinite(battery) ||
              battery < 0 ||
              battery > 100 ||
              !Number.isFinite(health) ||
              health < 0 ||
              health > 100 ||
              !Number.isFinite(efficiency) ||
              efficiency < 0 ||
              efficiency > 100 ||
              !Number.isFinite(odo) ||
              odo < Number(selectedBike.odo || 0)
            ) {
              onSave(null);
              return;
            }
            onSave({
              id: `INSP-${Date.now().toString().slice(-6)}`,
              bikeReg: selectedBike.reg,
              deliveryPersonId: personId,
              stage: "Daily inspection",
              date: today(),
              battery,
              health,
              batteryEfficiency: efficiency,
              odo,
              ...checks,
              notes: values.notes.trim(),
              photo: values.photo.trim(),
            });
          }}
        >
          Save inspection
        </button>
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}

export default function DeliveryOperations({ mode }) {
  const {
    user,
    tasks,
    bikes,
    setBikes,
    payments,
    setPayments,
    customers,
    inspections,
    setInspections,
    repairs,
    setRepairs,
    spareParts,
    setSpareParts,
    complaints,
    setComplaints,
    workReports,
    setWorkReports,
    trackingHistory,
    setTrackingHistory,
    toast,
  } = useApp();
  const personId = user?.dpId || "DP-001";
  const isAdmin = user?.role === "admin";
  const reporterId = isAdmin ? "ADMIN" : personId;
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState(null);
  const [remove, setRemove] = useState(null);
  const [collecting, setCollecting] = useState(null);
  const [collectionAmount, setCollectionAmount] = useState("");
  const [reportText, setReportText] = useState("");
  const [repairPhoto, setRepairPhoto] = useState("");
  const [trackingBike, setTrackingBike] = useState("");
  const [tracking, setTracking] = useState({
    location: "",
    odo: "",
    battery: "",
    note: "",
  });
  const [complaintForm, setComplaintForm] = useState({
    customer: "",
    bikeReg: "",
    subject: "",
    details: "",
  });

  const dueDays = (date) =>
    Math.max(
      0,
      Math.ceil(
        (Date.now() - new Date(`${date}T00:00:00`).getTime()) / 86400000,
      ),
    );
  const peopleBikeList = bikes.filter(
    (bike) => isAdmin || bike.rider === personId,
  );
  const filteredText = (text) =>
    text.toLowerCase().includes(query.trim().toLowerCase());
  const saveInspection = (record) => {
    if (!record) {
      toast("Enter valid readings and an odometer not below its last reading");
      return;
    }
    const bike = bikes.find((entry) => entry.reg === record.bikeReg);
    const hasIssue =
      INSPECTION_CHECKS.some((check) => record[check] !== "Pass") ||
      record.notes;
    setInspections([record, ...inspections]);
    setBikes(
      bikes.map((entry) =>
        entry.id === bike.id
          ? {
              ...entry,
              battery: record.battery,
              health: record.health,
              batteryEfficiency: record.batteryEfficiency,
              odo: record.odo,
              status: hasIssue ? "Under Inspection" : entry.status,
            }
          : entry,
      ),
    );
    toast("Inspection saved; bike telemetry and condition updated");
    setEditor(null);
  };
  const collectPayment = () => {
    const amount = Number(collectionAmount);
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > collecting.pending
    ) {
      toast("Enter an amount up to the outstanding balance");
      return;
    }
    const pending = collecting.pending - amount;
    const date = today();
    const entry = {
      date,
      amount,
      method: "Delivery collection report",
      reference: `COL-${Date.now().toString().slice(-6)}`,
      collectedBy: reporterId,
    };
    const updated = {
      ...collecting,
      paid: collecting.paid + amount,
      pending,
      last: date,
      status: pending === 0 ? "Paid" : "Partially Paid",
      paymentMethod: entry.method,
      history: [entry, ...(collecting.history || [])],
      collectionReports: [entry, ...(collecting.collectionReports || [])],
    };
    setPayments(
      payments.map((payment) =>
        payment.id === collecting.id ? updated : payment,
      ),
    );
    toast(
      "Collection reported to Admin (demo record; not a processed payment)",
    );
    setCollecting(null);
  };
  const updateRepair = (repair, changes) => {
    const updated = { ...repair, ...changes };
    if (changes.status === "Completed" && repair.status !== "Completed") {
      updated.completedDate = today();
      if (updated.partsUsed?.length && !repair.inventoryApplied) {
        const part = spareParts.find(
          (item) => item.id === updated.partsUsed[0].partId,
        );
        const qty = Number(updated.partsUsed[0].quantity) || 0;
        if (!part || qty <= 0 || part.quantity < qty) {
          toast("Not enough spare-part stock for this repair");
          return;
        }
        setSpareParts(
          spareParts.map((item) =>
            item.id === part.id
              ? { ...item, quantity: item.quantity - qty }
              : item,
          ),
        );
        updated.inventoryApplied = true;
      }
      setBikes(
        bikes.map((bike) =>
          bike.reg === repair.bikeReg ? { ...bike, status: "Available" } : bike,
        ),
      );
    } else if (changes.status && changes.status !== "Completed") {
      setBikes(
        bikes.map((bike) =>
          bike.reg === repair.bikeReg
            ? { ...bike, status: "Under Maintenance" }
            : bike,
        ),
      );
    }
    setRepairs(repairs.map((item) => (item.id === repair.id ? updated : item)));
    if (changes.status) toast("Repair status updated");
  };

  const titleMap = {
    inspections: [
      "Bike inspections",
      "Daily safety, battery, and condition checks",
    ],
    customers: [
      "Customer details",
      "Contact and rental information for customers assigned to you",
    ],
    payments: [
      "Pending rental payments",
      "Review balances, due dates, and reported collections",
    ],
    tracking: [
      "Bike tracking & usage",
      "Manual operational readings; no live GPS tracking",
    ],
    repairs: [
      "Repairs & maintenance",
      "Report faults, assign mechanics, and track service history",
    ],
    parts: [
      "Spare parts inventory",
      "Manage quantities, suppliers, prices, and low-stock alerts",
    ],
    complaints: ["Customer complaints", "Log and resolve customer issues"],
    reports: [
      "Daily work reports",
      "Submit a daily activity summary for Admin review",
    ],
  };
  const [title, subtitle] = titleMap[mode] || titleMap.inspections;

  if (mode === "customers") {
    const assignedNames = new Set(
      tasks
        .filter((task) => isAdmin || task.deliveryPersonId === personId)
        .map((task) => task.customer),
    );
    const list = customers.filter(
      (customer) =>
        (isAdmin || assignedNames.has(customer.name)) &&
        filteredText(
          `${customer.name} ${customer.id} ${customer.mobile} ${customer.kyc}`,
        ),
    );
    return (
      <>
        <h2>{title}</h2>
        <p className="muted">
          {subtitle}. Customer contact data is limited to assigned tasks for
          delivery staff.
        </p>
        <label className="delivery-search">
          <Search size={15} />
          <input
            placeholder="Search customer, mobile, or KYC status"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {list.length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Mobile</th>
                  <th>KYC</th>
                  <th>Assigned bikes</th>
                  <th>Rental balance</th>
                  <th>Task</th>
                </tr>
              </thead>
              <tbody>
                {list.map((customer) => {
                  const customerTasks = tasks.filter(
                    (task) =>
                      task.customer === customer.name &&
                      (isAdmin || task.deliveryPersonId === personId),
                  );
                  const customerPayments = payments.filter(
                    (payment) => payment.cid === customer.id,
                  );
                  const due = customerPayments.reduce(
                    (sum, payment) => sum + Number(payment.pending || 0),
                    0,
                  );
                  return (
                    <tr key={customer.id}>
                      <td>
                        {customer.name}
                        <br />
                        <span className="muted">{customer.id}</span>
                      </td>
                      <td>
                        <a
                          href={`tel:${customer.mobile.replace(/[^\d+]/g, "")}`}
                        >
                          {customer.mobile}
                        </a>
                      </td>
                      <td>
                        <Badge s={customer.kyc} />
                        {customer.kycVerifiedOn && (
                          <small className="muted">
                            {" "}
                            · verified {customer.kycVerifiedOn}
                          </small>
                        )}
                      </td>
                      <td>
                        {[
                          ...new Set(customerTasks.map((task) => task.reg)),
                        ].join(", ") || "—"}
                      </td>
                      <td>₹{due}</td>
                      <td>
                        {customerTasks
                          .map((task) => `${task.type} · ${task.status}`)
                          .join(", ") || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No assigned customers match your search." />
        )}
      </>
    );
  }

  if (mode === "inspections")
    return (
      <>
        <div className="row between">
          <div>
            <h2>{title}</h2>
            <p className="muted">{subtitle}</p>
          </div>
          <button className="btn primary" onClick={() => setEditor(true)}>
            <Plus size={15} /> New inspection
          </button>
        </div>
        <div className="delivery-metrics">
          <div className="card">
            <b>{inspections.length}</b>
            <span className="muted">Inspection records</span>
          </div>
          <div className="card">
            <b>
              {inspections.filter((entry) => entry.date === today()).length}
            </b>
            <span className="muted">Today</span>
          </div>
          <div className="card">
            <b>
              {
                bikes.filter((bike) => bike.status === "Under Inspection")
                  .length
              }
            </b>
            <span className="muted">Bikes requiring review</span>
          </div>
          <div className="card">
            <b>{bikes.filter((bike) => bike.battery < 25).length}</b>
            <span className="muted">Low battery bikes</span>
          </div>
        </div>
        {inspections.length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Date / Stage</th>
                  <th>Bike</th>
                  <th>Staff</th>
                  <th>Battery / health / efficiency</th>
                  <th>Odometer</th>
                  <th>Checks</th>
                  <th>Notes / photo</th>
                </tr>
              </thead>
              <tbody>
                {inspections.map((record) => (
                  <tr key={record.id}>
                    <td>
                      {record.date}
                      <br />
                      <span className="muted">{record.stage}</span>
                    </td>
                    <td>{record.bikeReg}</td>
                    <td>{record.deliveryPersonId}</td>
                    <td>
                      {record.battery}% / {record.health}% /{" "}
                      {record.batteryEfficiency ?? "—"}%
                    </td>
                    <td>{record.odo} km</td>
                    <td>
                      {INSPECTION_CHECKS.filter(
                        (check) => record[check] !== "Pass",
                      ).length ? (
                        <Badge s="Needs attention" />
                      ) : (
                        <Badge s="Completed" />
                      )}
                    </td>
                    <td>
                      {record.notes || "—"}
                      {record.photo && (
                        <div>
                          <a
                            href={record.photo}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View photo
                          </a>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No inspection records yet." />
        )}
        {editor && (
          <InspectionForm
            bikes={peopleBikeList}
            personId={reporterId}
            onSave={saveInspection}
            onClose={() => setEditor(null)}
            toast={toast}
          />
        )}
      </>
    );

  if (mode === "payments") {
    const list = payments.filter(
      (payment) =>
        (filter === "All" || payment.status === filter) &&
        filteredText(
          `${payment.name} ${payment.cid} ${payment.reg} ${customers.find((customer) => customer.id === payment.cid)?.mobile || ""}`,
        ),
    );
    return (
      <>
        <h2>{title}</h2>
        <p className="muted">
          {subtitle}. Amounts are demo records; no real payment processing
          occurs.
        </p>
        <div className="row" style={{ margin: "14px 0" }}>
          <select
            style={{ maxWidth: 240 }}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            {PAYMENT_FILTERS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <label className="delivery-search">
            <Search size={15} />
            <input
              placeholder="Search customer, bike, mobile"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>
        {list.length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Customer / mobile</th>
                  <th>Bike / registration</th>
                  <th>Rent / week</th>
                  <th>Last paid</th>
                  <th>Due</th>
                  <th>Pending</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((payment) => {
                  const overdueDays =
                    payment.pending > 0 ? dueDays(payment.next) : 0;
                  const effectiveStatus =
                    payment.pending > 0 &&
                    overdueDays > 0 &&
                    payment.status !== "Payment Reminder Sent"
                      ? "Overdue"
                      : payment.status;
                  const customer = customers.find(
                    (entry) => entry.id === payment.cid,
                  );
                  return (
                    <tr key={payment.id}>
                      <td>
                        {payment.name}
                        <br />
                        <span className="muted">
                          {customer?.mobile || payment.cid}
                        </span>
                      </td>
                      <td>{payment.reg}</td>
                      <td>₹{payment.weekly || 2000}</td>
                      <td>{payment.last}</td>
                      <td>
                        {payment.next}
                        {overdueDays > 0 && (
                          <small className="overdue-label">
                            {" "}
                            · {overdueDays} days overdue
                          </small>
                        )}
                      </td>
                      <td>₹{payment.pending}</td>
                      <td>
                        <Badge s={effectiveStatus} />
                      </td>
                      <td>
                        <div className="row">
                          {payment.pending > 0 && (
                            <>
                              <button
                                className="btn sm green"
                                onClick={() => {
                                  setCollecting(payment);
                                  setCollectionAmount(
                                    String(
                                      Math.min(
                                        payment.pending,
                                        payment.weekly || 2000,
                                      ),
                                    ),
                                  );
                                }}
                              >
                                Report collection
                              </button>
                              <button
                                className="btn sm"
                                onClick={() => {
                                  setPayments(
                                    payments.map((entry) =>
                                      entry.id === payment.id
                                        ? {
                                            ...entry,
                                            status: "Payment Reminder Sent",
                                            reminderSent: today(),
                                          }
                                        : entry,
                                    ),
                                  );
                                  toast(
                                    `Demo reminder recorded for ${payment.name}`,
                                  );
                                }}
                              >
                                Send reminder
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No matching payment records." />
        )}
        {collecting && (
          <Modal
            title="Report rental collection"
            onClose={() => setCollecting(null)}
          >
            <p>
              {collecting.name} · {collecting.reg}
              <br />
              Balance ₹{collecting.pending}
            </p>
            <label>Amount collected (₹)</label>
            <input
              type="number"
              min="1"
              max={collecting.pending}
              value={collectionAmount}
              onChange={(event) => setCollectionAmount(event.target.value)}
            />
            <p className="muted">
              This records a collection report for Admin. It does not process or
              verify money.
            </p>
            <div className="row">
              <button className="btn green" onClick={collectPayment}>
                Submit collection report
              </button>
              <button className="btn" onClick={() => setCollecting(null)}>
                Cancel
              </button>
            </div>
          </Modal>
        )}
      </>
    );
  }

  if (mode === "repairs") {
    const saveRequest = (event) => {
      event.preventDefault();
      const data = Object.fromEntries(
        new FormData(event.currentTarget).entries(),
      );
      if (!data.bikeReg || !data.issue.trim()) {
        toast("Select a bike and describe the issue");
        return;
      }
      const record = {
        id: `REP-${Date.now().toString().slice(-6)}`,
        bikeReg: data.bikeReg,
        issue: data.issue.trim(),
        status: "Reported",
        reportedBy: reporterId,
        mechanic: "",
        reportedDate: today(),
        completedDate: "",
        cost: 0,
        partsUsed: [],
        photo: data.photo.trim(),
      };
      setRepairs([record, ...repairs]);
      setBikes(
        bikes.map((bike) =>
          bike.reg === record.bikeReg
            ? { ...bike, status: "Under Maintenance" }
            : bike,
        ),
      );
      setEditor(null);
      toast("Repair request submitted");
    };
    return (
      <>
        <div className="row between">
          <div>
            <h2>{title}</h2>
            <p className="muted">{subtitle}</p>
          </div>
          <button
            className="btn primary"
            onClick={() => {
              setRepairPhoto("");
              setEditor(true);
            }}
          >
            <Plus size={15} /> Report repair
          </button>
        </div>
        <div className="delivery-metrics">
          <div className="card">
            <b>{repairs.length}</b>
            <span className="muted">Service records</span>
          </div>
          <div className="card">
            <b>
              {repairs.filter((repair) => repair.status !== "Completed").length}
            </b>
            <span className="muted">Open repairs</span>
          </div>
          <div className="card">
            <b>
              {
                repairs.filter(
                  (repair) => repair.status === "Waiting for Spare Parts",
                ).length
              }
            </b>
            <span className="muted">Waiting for parts</span>
          </div>
          <div className="card">
            <b>
              ₹
              {repairs
                .reduce((sum, repair) => sum + Number(repair.cost || 0), 0)
                .toLocaleString("en-IN")}
            </b>
            <span className="muted">Recorded maintenance cost</span>
          </div>
        </div>
        {repairs.length ? (
          <div className="grid">
            {repairs.map((repair) => {
              const selectedPart = spareParts.find(
                (part) => part.id === repair.partsUsed?.[0]?.partId,
              );
              return (
                <article className="card" key={repair.id}>
                  <div className="row between">
                    <b>
                      <Wrench size={15} /> {repair.bikeReg}
                    </b>
                    <Badge s={repair.status} />
                  </div>
                  <p>{repair.issue}</p>
                  <p className="muted">
                    Reported {repair.reportedDate} by {repair.reportedBy}
                    {repair.completedDate &&
                      ` · Completed ${repair.completedDate}`}
                    {repair.photo && (
                      <>
                        {" "}
                        ·{" "}
                        <a href={repair.photo} target="_blank" rel="noreferrer">
                          Photo
                        </a>
                      </>
                    )}
                  </p>
                  <label>Repair status</label>
                  <select
                    value={repair.status}
                    onChange={(event) =>
                      updateRepair(repair, { status: event.target.value })
                    }
                  >
                    {REPAIR_STATUSES.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                  <label>Assigned mechanic</label>
                  <input
                    value={repair.mechanic || ""}
                    placeholder="Mechanic name"
                    onChange={(event) =>
                      updateRepair(repair, {
                        mechanic: event.target.value,
                        status:
                          repair.status === "Reported"
                            ? "Repair Assigned"
                            : repair.status,
                      })
                    }
                  />
                  <label>Repair cost (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={repair.cost || 0}
                    onChange={(event) =>
                      updateRepair(repair, {
                        cost: Math.max(0, Number(event.target.value)),
                      })
                    }
                  />
                  <label>Part used</label>
                  <select
                    disabled={repair.inventoryApplied}
                    value={selectedPart?.id || ""}
                    onChange={(event) => {
                      const part = spareParts.find(
                        (entry) => entry.id === event.target.value,
                      );
                      updateRepair(repair, {
                        partsUsed: part
                          ? [
                              {
                                partId: part.id,
                                name: part.name,
                                quantity: Math.min(
                                  part.quantity,
                                  Math.max(
                                    1,
                                    repair.partsUsed?.[0]?.quantity || 1,
                                  ),
                                ),
                              },
                            ]
                          : [],
                      });
                    }}
                  >
                    <option value="">No part recorded</option>
                    {spareParts
                      .filter((part) => part.quantity > 0)
                      .map((part) => (
                        <option key={part.id} value={part.id}>
                          {part.name} · {part.quantity} in stock
                        </option>
                      ))}
                  </select>
                  {selectedPart && (
                    <>
                      <label>Quantity used</label>
                      <input
                        disabled={repair.inventoryApplied}
                        type="number"
                        min="1"
                        max={selectedPart.quantity}
                        value={repair.partsUsed?.[0]?.quantity || 1}
                        onChange={(event) =>
                          updateRepair(repair, {
                            partsUsed: [
                              {
                                ...repair.partsUsed[0],
                                quantity: Math.max(
                                  1,
                                  Number(event.target.value),
                                ),
                              },
                            ],
                          })
                        }
                      />
                    </>
                  )}
                  <div className="muted">
                    Used parts are deducted from inventory when the repair is
                    marked completed.
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty text="No repair requests." />
        )}
        {editor && (
          <Modal title="New repair request" onClose={() => setEditor(null)}>
            <form onSubmit={saveRequest}>
              <label>Bike</label>
              <select name="bikeReg" required>
                {peopleBikeList.map((bike) => (
                  <option key={bike.id} value={bike.reg}>
                    {bike.reg} · {bike.brand} {bike.model}
                  </option>
                ))}
              </select>
              <label>Technical issue</label>
              <textarea
                name="issue"
                rows={3}
                required
                placeholder="Describe the issue, sounds, vibration, or damage"
              />
              <label>Photo URL (optional)</label>
              <input
                name="photo"
                type="text"
                placeholder="Paste an image URL or upload a photo"
                value={repairPhoto}
                onChange={(event) => setRepairPhoto(event.target.value)}
              />
              <label>Upload repair photo (optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  try {
                    setRepairPhoto(await compressPhoto(file));
                  } catch (error) {
                    toast(error.message);
                  }
                }}
              />
              {repairPhoto && (
                <img
                  className="inspection-photo-preview"
                  src={repairPhoto}
                  alt="Repair photo preview"
                />
              )}
              <div className="row" style={{ marginTop: 14 }}>
                <button className="btn green" type="submit">
                  Submit repair request
                </button>
                <button
                  className="btn"
                  type="button"
                  onClick={() => setEditor(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </Modal>
        )}
      </>
    );
  }

  if (mode === "parts") {
    const list = spareParts.filter((part) =>
      filteredText(`${part.id} ${part.name} ${part.category} ${part.supplier}`),
    );
    const savePart = (data) => {
      if (editor?.id)
        setSpareParts(
          spareParts.map((part) =>
            part.id === editor.id ? { ...part, ...data } : part,
          ),
        );
      else
        setSpareParts([
          ...spareParts,
          { ...data, id: `PART-${Date.now().toString().slice(-6)}` },
        ]);
      setEditor(null);
      toast("Spare-part inventory saved");
    };
    const deletePart = () => {
      setSpareParts(spareParts.filter((part) => part.id !== remove.id));
      setRemove(null);
      toast("Spare part deleted");
    };
    return (
      <>
        <div className="row between">
          <div>
            <h2>{title}</h2>
            <p className="muted">{subtitle}</p>
          </div>
          <button className="btn primary" onClick={() => setEditor({})}>
            <Plus size={15} /> Add part
          </button>
        </div>
        <div className="delivery-metrics">
          <div className="card">
            <b>{spareParts.length}</b>
            <span className="muted">Part types</span>
          </div>
          <div className="card">
            <b>
              {spareParts.reduce(
                (sum, part) => sum + Number(part.quantity || 0),
                0,
              )}
            </b>
            <span className="muted">Units in stock</span>
          </div>
          <div className="card">
            <b>
              {
                spareParts.filter((part) => part.quantity <= part.minimum)
                  .length
              }
            </b>
            <span className="muted">Low-stock alerts</span>
          </div>
          <div className="card">
            <b>
              ₹
              {spareParts
                .reduce(
                  (sum, part) =>
                    sum + Number(part.quantity || 0) * Number(part.price || 0),
                  0,
                )
                .toLocaleString("en-IN")}
            </b>
            <span className="muted">Inventory value</span>
          </div>
        </div>
        {spareParts.some((part) => part.quantity <= part.minimum) && (
          <div className="low-stock-alert">
            <AlertTriangle size={17} /> Low stock:{" "}
            {spareParts
              .filter((part) => part.quantity <= part.minimum)
              .map((part) => part.name)
              .join(", ")}{" "}
            · notify Admin to reorder.
          </div>
        )}
        <label className="delivery-search">
          <Search size={15} />
          <input
            placeholder="Search parts, category, supplier"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {list.length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Part / ID</th>
                  <th>Category</th>
                  <th>Quantity</th>
                  <th>Minimum</th>
                  <th>Unit price</th>
                  <th>Supplier</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.map((part) => (
                  <tr key={part.id}>
                    <td>
                      <Package size={14} /> {part.name}
                      <br />
                      <span className="muted">{part.id}</span>
                    </td>
                    <td>{part.category}</td>
                    <td>
                      <b>{part.quantity}</b>
                      {part.quantity <= part.minimum && (
                        <span className="overdue-label"> · Low</span>
                      )}
                    </td>
                    <td>{part.minimum}</td>
                    <td>₹{part.price}</td>
                    <td>{part.supplier}</td>
                    <td>
                      <div className="row">
                        <button
                          className="btn sm"
                          onClick={() => setEditor(part)}
                        >
                          Edit
                        </button>
                        <button
                          className="btn sm danger"
                          onClick={() => setRemove(part)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No spare parts match your search." />
        )}
        {editor && (
          <PartForm
            part={editor.id ? editor : null}
            onSave={savePart}
            onClose={() => setEditor(null)}
          />
        )}
        {remove && (
          <Confirm
            text={`Delete ${remove.name} from inventory?`}
            onYes={deletePart}
            onClose={() => setRemove(null)}
          />
        )}
      </>
    );
  }

  if (mode === "tracking") {
    const assigned = peopleBikeList.filter((bike) =>
      filteredText(`${bike.reg} ${bike.brand} ${bike.model} ${bike.location}`),
    );
    const saveTracking = (event) => {
      event.preventDefault();
      const bike = bikes.find((entry) => entry.id === trackingBike);
      const odo = Number(tracking.odo),
        battery = Number(tracking.battery);
      if (
        !bike ||
        !tracking.location.trim() ||
        !Number.isFinite(odo) ||
        odo < Number(bike.odo || 0) ||
        !Number.isFinite(battery) ||
        battery < 0 ||
        battery > 100
      ) {
        toast("Enter a location, valid battery %, and non-decreasing odometer");
        return;
      }
      setBikes(
        bikes.map((entry) =>
          entry.id === bike.id
            ? { ...entry, odo, battery, location: tracking.location.trim() }
            : entry,
        ),
      );
      setTrackingHistory([
        {
          id: `LOG-${Date.now()}`,
          bikeReg: bike.reg,
          deliveryPersonId: reporterId,
          date: new Date().toISOString(),
          location: tracking.location.trim(),
          odo,
          battery,
          note: tracking.note.trim(),
        },
        ...trackingHistory,
      ]);
      setTracking({ location: "", odo: "", battery: "", note: "" });
      setTrackingBike("");
      toast("Manual bike usage update saved");
    };
    return (
      <>
        <div className="row between">
          <div>
            <h2>{title}</h2>
            <p className="muted">
              {subtitle}. Location updates are entered by staff and shared with
              operations.
            </p>
          </div>
          <span className="badge s-pending">
            <MapPin size={13} /> Manual updates only
          </span>
        </div>
        <div className="delivery-metrics">
          <div className="card">
            <b>{assigned.length}</b>
            <span className="muted">Assigned bikes</span>
          </div>
          <div className="card">
            <b>{assigned.filter((bike) => bike.battery < 25).length}</b>
            <span className="muted">Low battery</span>
          </div>
          <div className="card">
            <b>
              {
                trackingHistory.filter(
                  (entry) => entry.deliveryPersonId === reporterId,
                ).length
              }
            </b>
            <span className="muted">My updates</span>
          </div>
          <div className="card">
            <b>GPS off</b>
            <span className="muted">No live location tracking</span>
          </div>
        </div>
        <div className="grid">
          {assigned.map((bike) => (
            <article className="card" key={bike.id}>
              <div className="row between">
                <b>{bike.reg}</b>
                <Badge s={bike.status} />
              </div>
              <p className="muted">
                {bike.brand} {bike.model} · {bike.location}
              </p>
              <div className="row between">
                <span>
                  <BatteryCharging size={14} /> {bike.battery}%
                </span>
                <span>{bike.odo} km</span>
              </div>
              <button
                className="btn sm"
                style={{ marginTop: 10 }}
                onClick={() => {
                  setTrackingBike(bike.id);
                  setTracking({
                    location: bike.location || "",
                    odo: String(bike.odo ?? ""),
                    battery: String(bike.battery ?? ""),
                    note: "",
                  });
                }}
              >
                Record update
              </button>
            </article>
          ))}
        </div>
        {trackingBike && (
          <Modal title="Record bike usage" onClose={() => setTrackingBike("")}>
            <form onSubmit={saveTracking}>
              <label>Reported area (manual)</label>
              <input
                value={tracking.location}
                onChange={(event) =>
                  setTracking({ ...tracking, location: event.target.value })
                }
                required
              />
              <label>Odometer (km)</label>
              <input
                type="number"
                min="0"
                value={tracking.odo}
                onChange={(event) =>
                  setTracking({ ...tracking, odo: event.target.value })
                }
                required
              />
              <label>Battery %</label>
              <input
                type="number"
                min="0"
                max="100"
                value={tracking.battery}
                onChange={(event) =>
                  setTracking({ ...tracking, battery: event.target.value })
                }
                required
              />
              <label>Charging / usage note</label>
              <textarea
                value={tracking.note}
                onChange={(event) =>
                  setTracking({ ...tracking, note: event.target.value })
                }
              />
              <div className="row" style={{ marginTop: 14 }}>
                <button className="btn green">Save manual update</button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setTrackingBike("")}
                >
                  Cancel
                </button>
              </div>
            </form>
          </Modal>
        )}
        <h3 style={{ marginTop: 24 }}>Recent tracking updates</h3>
        {trackingHistory.filter(
          (entry) => isAdmin || entry.deliveryPersonId === personId,
        ).length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Bike</th>
                  <th>Reported area</th>
                  <th>Odometer</th>
                  <th>Battery</th>
                  <th>Staff / note</th>
                </tr>
              </thead>
              <tbody>
                {trackingHistory
                  .filter(
                    (entry) => isAdmin || entry.deliveryPersonId === personId,
                  )
                  .slice(0, 30)
                  .map((entry) => (
                    <tr key={entry.id}>
                      <td>{new Date(entry.date).toLocaleString()}</td>
                      <td>{entry.bikeReg}</td>
                      <td>{entry.location}</td>
                      <td>{entry.odo} km</td>
                      <td>{entry.battery}%</td>
                      <td>
                        {entry.deliveryPersonId} · {entry.note || "—"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No manual usage updates recorded." />
        )}
      </>
    );
  }

  if (mode === "complaints") {
    const submitComplaint = (event) => {
      event.preventDefault();
      if (!complaintForm.subject.trim() || !complaintForm.details.trim()) {
        toast("Enter a subject and complaint details");
        return;
      }
      setComplaints([
        {
          ...complaintForm,
          id: `CMP-${Date.now().toString().slice(-6)}`,
          status: "Open",
          date: today(),
          reportedBy: reporterId,
        },
        ...complaints,
      ]);
      setComplaintForm({ customer: "", bikeReg: "", subject: "", details: "" });
      toast("Customer complaint submitted");
    };
    return (
      <>
        <h2>{title}</h2>
        <p className="muted">{subtitle}</p>
        <form className="card operations-form" onSubmit={submitComplaint}>
          <h3>Log a complaint</h3>
          <div className="inspection-grid">
            <div>
              <label>Customer</label>
              <select
                value={complaintForm.customer}
                onChange={(event) =>
                  setComplaintForm({
                    ...complaintForm,
                    customer: event.target.value,
                  })
                }
              >
                <option value="">Select customer</option>
                {customers.map((customer) => (
                  <option key={customer.id}>{customer.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Bike</label>
              <select
                value={complaintForm.bikeReg}
                onChange={(event) =>
                  setComplaintForm({
                    ...complaintForm,
                    bikeReg: event.target.value,
                  })
                }
              >
                <option value="">Select bike (optional)</option>
                {bikes.map((bike) => (
                  <option key={bike.id}>{bike.reg}</option>
                ))}
              </select>
            </div>
          </div>
          <label>Subject</label>
          <input
            value={complaintForm.subject}
            onChange={(event) =>
              setComplaintForm({
                ...complaintForm,
                subject: event.target.value,
              })
            }
            required
          />
          <label>Details</label>
          <textarea
            rows={3}
            value={complaintForm.details}
            onChange={(event) =>
              setComplaintForm({
                ...complaintForm,
                details: event.target.value,
              })
            }
            required
          />
          <button className="btn green" style={{ marginTop: 12 }}>
            Submit complaint
          </button>
        </form>
        <h3 style={{ marginTop: 22 }}>Complaint queue</h3>
        {complaints.length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Reported</th>
                  <th>Customer</th>
                  <th>Bike</th>
                  <th>Issue</th>
                  <th>Details</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {complaints.map((complaint) => (
                  <tr key={complaint.id}>
                    <td>
                      {complaint.date}
                      <br />
                      <span className="muted">{complaint.reportedBy}</span>
                    </td>
                    <td>{complaint.customer || "—"}</td>
                    <td>{complaint.bikeReg || "—"}</td>
                    <td>{complaint.subject}</td>
                    <td>{complaint.details}</td>
                    <td>
                      <select
                        value={complaint.status}
                        onChange={(event) =>
                          setComplaints(
                            complaints.map((entry) =>
                              entry.id === complaint.id
                                ? { ...entry, status: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      >
                        <option>Open</option>
                        <option>In Progress</option>
                        <option>Resolved</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No customer complaints." />
        )}
      </>
    );
  }

  if (mode === "reports") {
    const myTasks = tasks.filter(
      (task) => isAdmin || task.deliveryPersonId === personId,
    );
    const myInspections = inspections.filter(
      (inspection) => isAdmin || inspection.deliveryPersonId === personId,
    );
    const myReports = workReports.filter(
      (report) => isAdmin || report.deliveryPersonId === personId,
    );
    const submitReport = (event) => {
      event.preventDefault();
      if (!reportText.trim()) {
        toast("Add a short summary before submitting");
        return;
      }
      setWorkReports([
        {
          id: `WR-${Date.now()}`,
          deliveryPersonId: reporterId,
          date: today(),
          summary: reportText.trim(),
          completedTasks: myTasks.filter((task) => task.status === "Completed")
            .length,
          inspections: myInspections.filter(
            (inspection) => inspection.date === today(),
          ).length,
        },
        ...workReports,
      ]);
      setReportText("");
      toast("Daily report submitted to Admin");
    };
    return (
      <>
        <h2>{title}</h2>
        <p className="muted">{subtitle}</p>
        <div className="delivery-metrics">
          <div className="card">
            <b>
              {myTasks.filter((task) => task.status === "Completed").length}
            </b>
            <span className="muted">Tasks completed</span>
          </div>
          <div className="card">
            <b>
              {
                myTasks.filter(
                  (task) =>
                    task.status !== "Completed" && task.status !== "Rejected",
                ).length
              }
            </b>
            <span className="muted">Tasks pending</span>
          </div>
          <div className="card">
            <b>
              {
                myInspections.filter(
                  (inspection) => inspection.date === today(),
                ).length
              }
            </b>
            <span className="muted">Inspections today</span>
          </div>
          <div className="card">
            <b>{myReports.length}</b>
            <span className="muted">Reports submitted</span>
          </div>
        </div>
        <form className="card operations-form" onSubmit={submitReport}>
          <label>Daily work summary</label>
          <textarea
            rows={4}
            value={reportText}
            onChange={(event) => setReportText(event.target.value)}
            placeholder="Deliveries, returns, customer follow-ups, problems, and handover notes"
            required
          />
          <button className="btn green" style={{ marginTop: 12 }}>
            <FileText size={14} /> Submit daily report
          </button>
        </form>
        <h3 style={{ marginTop: 22 }}>Work history</h3>
        {myReports.length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Staff ID</th>
                  <th>Tasks completed</th>
                  <th>Inspections</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {myReports.map((report) => (
                  <tr key={report.id}>
                    <td>{report.date}</td>
                    <td>{report.deliveryPersonId}</td>
                    <td>{report.completedTasks}</td>
                    <td>{report.inspections}</td>
                    <td>{report.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No daily reports submitted." />
        )}
      </>
    );
  }

  return <Empty text="Select a delivery operations module." />;
}
