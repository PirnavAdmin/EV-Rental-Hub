import { useMemo, useState } from "react";
import {
  Bike,
  CheckCircle2,
  ClipboardCheck,
  LogIn,
  LogOut,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { Badge, Empty, Modal } from "../components/ui";
import { compressPhoto } from "../utils/photos";

const today = () => new Date().toISOString().slice(0, 10);
const CHECKS = [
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

export default function DeliveryTasks() {
  const {
    user,
    deliveryPeople,
    setDeliveryPeople,
    tasks,
    setTasks,
    bikes,
    setBikes,
    inspections,
    setInspections,
    attendance,
    setAttendance,
    customers,
    setCustomers,
    payments,
    setPayments,
    toast,
  } = useApp();
  const personId = user?.dpId || "DP-001";
  const me =
    deliveryPeople.find((person) => person.id === personId) ||
    deliveryPeople[0];
  const [inspectionTask, setInspectionTask] = useState(null);
  const [generalTask, setGeneralTask] = useState(null);
  const [completionNote, setCompletionNote] = useState("");
  const [completionAmount, setCompletionAmount] = useState("");
  const [rejectTask, setRejectTask] = useState(null);
  const [form, setForm] = useState({
    battery: "",
    health: "",
    efficiency: "",
    odo: "",
    notes: "",
    photo: "",
  });
  const [checks, setChecks] = useState(
    Object.fromEntries(CHECKS.map((check) => [check, "Pass"])),
  );
  const myTasks = useMemo(
    () => tasks.filter((task) => task.deliveryPersonId === personId),
    [tasks, personId],
  );
  const pending = myTasks.filter(
    (task) => task.status !== "Completed" && task.status !== "Rejected",
  );
  const overdue = pending.filter(
    (task) => task.dueDate && task.dueDate < today(),
  );
  const attendanceRecord = attendance.find(
    (entry) => entry.deliveryPersonId === personId && entry.date === today(),
  );

  const setStatus = (task, status) => {
    setTasks(
      tasks.map((entry) =>
        entry.id === task.id ? { ...entry, status } : entry,
      ),
    );
    if (status === "Accepted") {
      setDeliveryPeople(
        deliveryPeople.map((person) =>
          person.id === personId
            ? { ...person, availability: "On task", available: false }
            : person,
        ),
      );
    } else if (status === "Completed" || status === "Rejected") {
      setDeliveryPeople(
        deliveryPeople.map((person) =>
          person.id === personId
            ? { ...person, availability: "Available", available: true }
            : person,
        ),
      );
    }
    toast(`Task ${status.toLowerCase()}`);
  };
  const completeGeneralTask = () => {
    if (generalTask.type === "Payment collection") {
      const payment = payments.find(
        (entry) => entry.name === generalTask.customer && entry.pending > 0,
      );
      const amount = Number(completionAmount);
      if (
        !payment ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        amount > payment.pending
      ) {
        toast(
          "Choose a valid collection amount within the customer's pending rent",
        );
        return;
      }
      const pendingBalance = payment.pending - amount;
      const entry = {
        date: today(),
        amount,
        method: "Delivery collection report",
        reference: `COL-${Date.now().toString().slice(-6)}`,
        collectedBy: personId,
      };
      setPayments(
        payments.map((item) =>
          item.id === payment.id
            ? {
                ...item,
                paid: item.paid + amount,
                pending: pendingBalance,
                last: today(),
                status: pendingBalance === 0 ? "Paid" : "Partially Paid",
                history: [entry, ...(item.history || [])],
                collectionReports: [entry, ...(item.collectionReports || [])],
              }
            : item,
        ),
      );
    }
    if (generalTask.type === "KYC verification") {
      const customer = customers.find(
        (entry) => entry.name === generalTask.customer,
      );
      if (customer && !completionNote.trim()) {
        toast("Add a verification note before completing this KYC task");
        return;
      }
      if (!customer) {
        toast("The task customer does not match a customer record");
        return;
      }
      setCustomers(
        customers.map((entry) =>
          entry.id === customer.id
            ? {
                ...entry,
                kyc: "Approved",
                kycVerifiedBy: personId,
                kycVerifiedOn: today(),
              }
            : entry,
        ),
      );
    }
    setTasks(
      tasks.map((task) =>
        task.id === generalTask.id
          ? {
              ...task,
              status: "Completed",
              completionNote: completionNote.trim(),
              completedAt: new Date().toISOString(),
            }
          : task,
      ),
    );
    setDeliveryPeople(
      deliveryPeople.map((person) =>
        person.id === personId
          ? { ...person, availability: "Available", available: true }
          : person,
      ),
    );
    setGeneralTask(null);
    setCompletionNote("");
    toast("Task completed");
  };
  const submitInspection = () => {
    const battery = Number(form.battery);
    const health = Number(form.health);
    const efficiency = Number(form.efficiency);
    const odo = Number(form.odo);
    const bike = bikes.find((entry) => entry.reg === inspectionTask.reg);
    if (
      !bike ||
      !form.battery.trim() ||
      !form.health.trim() ||
      !form.efficiency.trim() ||
      !form.odo.trim() ||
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
      odo < Number(bike.odo || 0)
    ) {
      toast(
        "Enter valid battery, health, efficiency, and non-decreasing odometer values",
      );
      return;
    }
    const hasIssue =
      Object.values(checks).some((value) => value !== "Pass") ||
      form.notes.trim();
    const record = {
      id: `INSP-${Date.now().toString().slice(-6)}`,
      bikeReg: bike.reg,
      deliveryPersonId: personId,
      stage:
        inspectionTask.type === "Return" ? "After return" : "Before delivery",
      date: today(),
      battery,
      health,
      batteryEfficiency: efficiency,
      odo,
      ...checks,
      notes: form.notes.trim(),
      photo: form.photo.trim(),
    };
    setInspections([record, ...inspections]);
    setBikes(
      bikes.map((entry) =>
        entry.id === bike.id
          ? {
              ...entry,
              battery,
              health,
              batteryEfficiency: efficiency,
              odo,
              status: hasIssue
                ? "Under Inspection"
                : inspectionTask.type === "Return"
                  ? "Available"
                  : "Rented",
            }
          : entry,
      ),
    );
    setStatus(inspectionTask, "Completed");
    setInspectionTask(null);
    setForm({
      battery: "",
      health: "",
      efficiency: "",
      odo: "",
      notes: "",
      photo: "",
    });
    setChecks(Object.fromEntries(CHECKS.map((check) => [check, "Pass"])));
    toast("Inspection saved and bike record updated");
  };

  return (
    <>
      <div className="row between">
        <div>
          <h2>My assigned tasks</h2>
          <p className="muted">
            Deliveries, returns, customer support, and bike checks assigned to
            you.
          </p>
        </div>
        {me && (
          <span className="badge s-available">
            {me.id} · {me.status}
          </span>
        )}
      </div>
      <div className="delivery-metrics">
        <div className="card">
          <b>{myTasks.length}</b>
          <span className="muted">Assigned today</span>
        </div>
        <div className="card">
          <b>{pending.length}</b>
          <span className="muted">Pending</span>
        </div>
        <div className="card">
          <b>{myTasks.filter((task) => task.status === "Completed").length}</b>
          <span className="muted">Completed</span>
        </div>
        <div className="card">
          <b>{overdue.length}</b>
          <span className="muted">Overdue</span>
        </div>
      </div>
      <div className="card attendance-card">
        <div>
          <b>Today's attendance</b>
          <div className="muted">
            {attendanceRecord
              ? `Checked in ${attendanceRecord.checkIn}${attendanceRecord.checkOut ? ` · Checked out ${attendanceRecord.checkOut}` : ""}`
              : "Not checked in yet"}
          </div>
        </div>
        {!attendanceRecord && (
          <button
            className="btn green"
            onClick={() =>
              setAttendance([
                {
                  id: `ATT-${Date.now()}`,
                  deliveryPersonId: personId,
                  date: today(),
                  checkIn: new Date().toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                },
                ...attendance,
              ])
            }
          >
            <LogIn size={14} /> Check in
          </button>
        )}
        {attendanceRecord && !attendanceRecord.checkOut && (
          <button
            className="btn"
            onClick={() =>
              setAttendance(
                attendance.map((entry) =>
                  entry.id === attendanceRecord.id
                    ? {
                        ...entry,
                        checkOut: new Date().toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        }),
                      }
                    : entry,
                ),
              )
            }
          >
            <LogOut size={14} /> Check out
          </button>
        )}
      </div>
      {myTasks.length === 0 ? (
        <Empty text="No tasks are assigned to your account." />
      ) : (
        <div className="grid">
          {myTasks.map((task) => {
            const isOverdue =
              task.dueDate &&
              task.dueDate < today() &&
              task.status !== "Completed" &&
              task.status !== "Rejected";
            return (
              <article className="card hover" key={task.id}>
                <div className="row between">
                  <b>
                    {task.type}: {task.customer}
                  </b>
                  <Badge s={isOverdue ? "Overdue" : task.status} />
                </div>
                <p className="muted">
                  {task.address}
                  <br />
                  Bike {task.reg}
                  <br />
                  Due {task.dueDate || "Not set"}
                </p>
                <div className="row">
                  {task.status === "Assigned" && (
                    <>
                      <button
                        className="btn sm green"
                        onClick={() => setStatus(task, "Accepted")}
                      >
                        Accept
                      </button>
                      <button
                        className="btn sm danger"
                        onClick={() => setRejectTask(task)}
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {task.status === "Accepted" &&
                    [
                      "Pickup",
                      "Return",
                      "Delivery",
                      "Bike inspection",
                    ].includes(task.type) && (
                      <button
                        className="btn sm primary"
                        onClick={() => {
                          const bike = bikes.find(
                            (entry) => entry.reg === task.reg,
                          );
                          setForm({
                            battery: String(bike?.battery ?? ""),
                            health: String(bike?.health ?? ""),
                            efficiency: String(
                              bike?.batteryEfficiency ?? bike?.health ?? "",
                            ),
                            odo: String(bike?.odo ?? ""),
                            notes: "",
                            photo: "",
                          });
                          setInspectionTask(task);
                        }}
                      >
                        <ClipboardCheck size={13} /> Complete with inspection
                      </button>
                    )}
                  {task.status === "Accepted" &&
                    ![
                      "Pickup",
                      "Return",
                      "Delivery",
                      "Bike inspection",
                    ].includes(task.type) && (
                      <button
                        className="btn sm primary"
                        onClick={() => {
                          setGeneralTask(task);
                          setCompletionNote("");
                          setCompletionAmount("");
                        }}
                      >
                        Complete task
                      </button>
                    )}
                  {task.status === "Completed" && (
                    <span className="muted">
                      <CheckCircle2 size={14} /> Complete
                    </span>
                  )}
                  {task.status === "Rejected" && (
                    <span className="muted">
                      Rejected · notify admin to reassign
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {inspectionTask && (
        <Modal
          title={`Bike inspection · ${inspectionTask.reg}`}
          onClose={() => setInspectionTask(null)}
        >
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
                  value={form[key]}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
                />
              </div>
            ))}
          </div>
          <div className="inspection-grid">
            {CHECKS.map((check) => (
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
          <label>Unusual sounds, vibration, damage, or notes</label>
          <textarea
            rows={3}
            value={form.notes}
            onChange={(event) =>
              setForm({ ...form, notes: event.target.value })
            }
          />
          <label>Inspection photo URL (optional)</label>
          <input
            type="text"
            placeholder="Paste an image URL or upload a photo"
            value={form.photo}
            onChange={(event) =>
              setForm({ ...form, photo: event.target.value })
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
                setForm((current) => ({ ...current, photo }));
              } catch (error) {
                toast(error.message);
              }
            }}
          />
          {form.photo && (
            <img
              className="inspection-photo-preview"
              src={form.photo}
              alt="Inspection photo preview"
            />
          )}
          <p className="muted">
            <Bike size={14} /> GPS is not enabled. Location is not collected by
            this inspection form.
          </p>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn green" onClick={submitInspection}>
              Save inspection & complete task
            </button>
            <button className="btn" onClick={() => setInspectionTask(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
      {generalTask && (
        <Modal
          title={`Complete ${generalTask.type}`}
          onClose={() => setGeneralTask(null)}
        >
          <p>
            <b>{generalTask.customer}</b>
            <br />
            {generalTask.address}
            <br />
            Bike {generalTask.reg}
          </p>
          {generalTask.type === "KYC verification" && (
            <p className="muted">
              Confirm that the customer's submitted documents have been reviewed
              before completing this task. This demo marks the KYC record
              Approved.
            </p>
          )}
          {generalTask.type === "Payment collection" &&
            (() => {
              const payment = payments.find(
                (entry) =>
                  entry.name === generalTask.customer && entry.pending > 0,
              );
              return payment ? (
                <div>
                  <p>Pending rent: ₹{payment.pending}</p>
                  <label>Amount collected (₹)</label>
                  <input
                    type="number"
                    min="1"
                    max={payment.pending}
                    value={completionAmount}
                    onChange={(event) =>
                      setCompletionAmount(event.target.value)
                    }
                  />
                </div>
              ) : (
                <p className="muted">
                  No pending rent is recorded for this customer. Review the
                  pending-rent module.
                </p>
              );
            })()}
          <label>
            Completion notes
            {generalTask.type === "KYC verification" ? " (required)" : ""}
          </label>
          <textarea
            rows={3}
            value={completionNote}
            onChange={(event) => setCompletionNote(event.target.value)}
          />
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn green" onClick={completeGeneralTask}>
              Complete task
            </button>
            <button className="btn" onClick={() => setGeneralTask(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
      {rejectTask && (
        <Modal title="Reject assigned task" onClose={() => setRejectTask(null)}>
          <p>
            Reject {rejectTask.type} for {rejectTask.customer}? Admin will need
            to reassign it.
          </p>
          <div className="row">
            <button
              className="btn danger"
              onClick={() => {
                setStatus(rejectTask, "Rejected");
                setRejectTask(null);
              }}
            >
              Confirm rejection
            </button>
            <button className="btn" onClick={() => setRejectTask(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
