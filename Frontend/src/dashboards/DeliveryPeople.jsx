import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  ClipboardList,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { Confirm, Empty, Modal } from "../components/ui";
import { compressPhoto } from "../utils/photos";

function PersonForm({ person, onSave, onClose }) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: person || {
      name: "",
      mobile: "",
      email: "",
      address: "",
      photo: "",
      joined: new Date().toISOString().slice(0, 10),
      status: "Active",
      availability: "Available",
    },
  });
  const [photoError, setPhotoError] = useState("");
  const photo = watch("photo");
  const field = (name, label, type = "text") => (
    <>
      <label>{label}</label>
      <input
        type={type}
        {...register(name, { required: `${label} is required` })}
      />
      {errors[name] && <span className="err">{errors[name].message}</span>}
    </>
  );
  return (
    <Modal
      title={person ? "Edit delivery person" : "Add delivery person"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit(onSave)}>
        {field("name", "Full name")}
        {field("mobile", "Mobile number", "tel")}
        {field("email", "Email", "email")}
        {field("address", "Address")}
        <label>Profile photo URL (optional)</label>
        <input
          type="text"
          placeholder="Paste an image URL or upload a photo"
          {...register("photo")}
        />
        <label>Upload profile photo</label>
        <input
          type="file"
          accept="image/*"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            try {
              setPhotoError("");
              setValue("photo", await compressPhoto(file), {
                shouldDirty: true,
              });
            } catch (error) {
              setPhotoError(error.message);
            }
          }}
        />
        {photoError && <span className="err">{photoError}</span>}
        {photo && (
          <img
            className="profile-photo-preview"
            src={photo}
            alt="Profile photo preview"
          />
        )}
        {field("joined", "Joining date", "date")}
        <label>Work status</label>
        <select {...register("status")}>
          <option>Active</option>
          <option>Inactive</option>
        </select>
        <label>Availability</label>
        <select {...register("availability")}>
          <option>Available</option>
          <option>On task</option>
          <option>Off duty</option>
        </select>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn green" type="submit">
            Save person
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

function TaskForm({ people, bikes, onSave, onClose }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      customer: "",
      address: "",
      reg: "",
      type: "Delivery",
      deliveryPersonId: people[0]?.id || "",
      dueDate: new Date().toISOString().slice(0, 10),
    },
  });
  return (
    <Modal title="Assign daily task" onClose={onClose}>
      <form onSubmit={handleSubmit(onSave)}>
        <label>Task type</label>
        <select {...register("type")}>
          {[
            "Delivery",
            "Return",
            "KYC verification",
            "Payment collection",
            "Bike inspection",
            "Repair pickup",
            "Customer support",
          ].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <label>Delivery person</label>
        <select {...register("deliveryPersonId", { required: true })}>
          {people
            .filter((person) => person.status === "Active")
            .map((person) => (
              <option key={person.id} value={person.id}>
                {person.name} · {person.id}
              </option>
            ))}
        </select>
        <label>Customer / task title</label>
        <input
          {...register("customer", {
            required: "Customer or task title is required",
          })}
        />
        {errors.customer && (
          <span className="err">{errors.customer.message}</span>
        )}
        <label>Address / instructions</label>
        <input
          {...register("address", { required: "Add task instructions" })}
        />
        {errors.address && (
          <span className="err">{errors.address.message}</span>
        )}
        <label>Bike</label>
        <select {...register("reg", { required: true })}>
          {bikes.map((bike) => (
            <option key={bike.id} value={bike.reg}>
              {bike.reg} · {bike.brand} {bike.model}
            </option>
          ))}
        </select>
        <label>Due date</label>
        <input type="date" {...register("dueDate", { required: true })} />
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn green" type="submit">
            Assign task
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function DeliveryPeople() {
  const {
    deliveryPeople,
    setDeliveryPeople,
    tasks,
    setTasks,
    bikes,
    attendance,
    toast,
  } = useApp();
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState(null);
  const [remove, setRemove] = useState(null);
  const [assigning, setAssigning] = useState(false);
  const filtered = deliveryPeople.filter((person) =>
    `${person.id} ${person.name} ${person.mobile} ${person.email}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const savePerson = (data) => {
    if (editor?.id) {
      setDeliveryPeople(
        deliveryPeople.map((person) =>
          person.id === editor.id
            ? {
                ...person,
                ...data,
                available: data.availability === "Available",
              }
            : person,
        ),
      );
      toast("Delivery person updated");
    } else {
      const next =
        Math.max(
          0,
          ...deliveryPeople.map(
            (person) => Number(person.id.split("-")[1]) || 0,
          ),
        ) + 1;
      const id = `DP-${String(next).padStart(3, "0")}`;
      setDeliveryPeople([
        ...deliveryPeople,
        {
          ...data,
          id,
          available: data.availability === "Available",
          done: 0,
          pending: 0,
        },
      ]);
      toast(`Delivery person added · ${id}`);
    }
    setEditor(null);
  };
  const saveTask = (data) => {
    const id = `TASK-${Date.now().toString().slice(-6)}`;
    setTasks([...tasks, { ...data, id, status: "Assigned" }]);
    toast("Task assigned");
    setAssigning(false);
  };
  const confirmDelete = () => {
    setDeliveryPeople(
      deliveryPeople.filter((person) => person.id !== remove.id),
    );
    setTasks(
      tasks.map((task) =>
        task.deliveryPersonId === remove.id
          ? { ...task, deliveryPersonId: "" }
          : task,
      ),
    );
    toast("Delivery person removed; their tasks are now unassigned");
    setRemove(null);
  };
  return (
    <>
      <div className="row between">
        <div>
          <h2>Delivery people</h2>
          <p className="muted">
            Manage staff profiles, availability, bike assignments, and daily
            work.
          </p>
        </div>
        <div className="row">
          <button className="btn" onClick={() => setAssigning(true)}>
            <ClipboardList size={15} /> Assign task
          </button>
          <button className="btn primary" onClick={() => setEditor({})}>
            <Plus size={16} /> Add person
          </button>
        </div>
      </div>
      <div className="delivery-metrics">
        <div className="card">
          <b>{deliveryPeople.length}</b>
          <span className="muted">Total staff</span>
        </div>
        <div className="card">
          <b>
            {
              deliveryPeople.filter((person) => person.status === "Active")
                .length
            }
          </b>
          <span className="muted">Active staff</span>
        </div>
        <div className="card">
          <b>
            {
              tasks.filter(
                (task) =>
                  task.status !== "Completed" && task.status !== "Rejected",
              ).length
            }
          </b>
          <span className="muted">Open tasks</span>
        </div>
        <div className="card">
          <b>{tasks.filter((task) => task.status === "Completed").length}</b>
          <span className="muted">Completed tasks</span>
        </div>
        <div className="card">
          <b>
            {
              attendance.filter(
                (entry) =>
                  entry.date === new Date().toISOString().slice(0, 10) &&
                  !entry.checkOut,
              ).length
            }
          </b>
          <span className="muted">Clocked in today</span>
        </div>
      </div>
      <div className="delivery-toolbar">
        <Search size={16} />
        <input
          aria-label="Search delivery staff"
          placeholder="Search name, ID, mobile or email"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {filtered.length ? (
        <div className="grid delivery-people-grid">
          {filtered.map((person) => {
            const assignedTasks = tasks.filter(
              (task) => task.deliveryPersonId === person.id,
            );
            const assignedBikes = bikes.filter(
              (bike) => bike.rider === person.id,
            );
            return (
              <article className="card delivery-person-card" key={person.id}>
                <div className="row between">
                  <div className="row">
                    <span className="delivery-avatar">
                      {person.photo ? (
                        <img src={person.photo} alt="" />
                      ) : (
                        <UserRound size={20} />
                      )}
                    </span>
                    <div>
                      <b>{person.name}</b>
                      <div className="muted">{person.id}</div>
                    </div>
                  </div>
                  <span
                    className={`badge ${person.status === "Active" ? "s-available" : "s-pending"}`}
                  >
                    {person.status} · {person.availability || "Available"}
                  </span>
                </div>
                <p className="muted">
                  {person.mobile}
                  <br />
                  {person.email}
                  <br />
                  {person.address}
                  <br />
                  Joined {person.joined}
                </p>
                <div className="delivery-person-summary">
                  <span>
                    <b>{assignedBikes.length}</b> bikes
                  </span>
                  <span>
                    <b>
                      {
                        assignedTasks.filter(
                          (task) => task.status === "Completed",
                        ).length
                      }
                    </b>{" "}
                    completed
                  </span>
                  <span>
                    <b>
                      {
                        assignedTasks.filter(
                          (task) =>
                            task.status !== "Completed" &&
                            task.status !== "Rejected",
                        ).length
                      }
                    </b>{" "}
                    pending
                  </span>
                </div>
                <div className="muted" style={{ margin: "10px 0" }}>
                  Assigned bikes:{" "}
                  {assignedBikes.map((bike) => bike.reg).join(", ") || "None"}
                </div>
                <div className="row">
                  <button className="btn sm" onClick={() => setEditor(person)}>
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    className="btn sm danger"
                    onClick={() => setRemove(person)}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty text="No delivery people match your search." />
      )}
      <h3 style={{ marginTop: 24 }}>Attendance history</h3>
      {attendance.length ? (
        <div className="card tablewrap">
          <table>
            <thead>
              <tr>
                <th>Delivery person</th>
                <th>Date</th>
                <th>Check in</th>
                <th>Check out</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {attendance.slice(0, 30).map((entry) => (
                <tr key={entry.id}>
                  <td>
                    {deliveryPeople.find(
                      (person) => person.id === entry.deliveryPersonId,
                    )?.name || entry.deliveryPersonId}
                    <br />
                    <span className="muted">{entry.deliveryPersonId}</span>
                  </td>
                  <td>{entry.date}</td>
                  <td>{entry.checkIn}</td>
                  <td>{entry.checkOut || "—"}</td>
                  <td>
                    <span
                      className={`badge ${entry.checkOut ? "s-completed" : "s-pending"}`}
                    >
                      {entry.checkOut ? "Checked out" : "On shift"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty text="No attendance has been recorded." />
      )}
      {editor && (
        <PersonForm
          person={editor.id ? editor : null}
          onSave={savePerson}
          onClose={() => setEditor(null)}
        />
      )}
      {assigning && (
        <TaskForm
          people={deliveryPeople}
          bikes={bikes}
          onSave={saveTask}
          onClose={() => setAssigning(false)}
        />
      )}
      {remove && (
        <Confirm
          text={`Delete ${remove.name} (${remove.id})? Their assigned tasks will be unassigned.`}
          onYes={confirmDelete}
          onClose={() => setRemove(null)}
        />
      )}
    </>
  );
}
