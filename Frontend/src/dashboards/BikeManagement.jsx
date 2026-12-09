import { useState } from "react";
import { useForm } from "react-hook-form";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  Badge,
  Battery,
  BikeImg,
  Modal,
  Confirm,
  Empty,
} from "../components/ui";
import { STATUSES, HOME_LINEUP_IMAGES } from "../data/bikes";

function BikeForm({ bike, onSave, onClose }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: bike || {
      brand: "",
      model: "",
      reg: "",
      status: "Available",
      battery: 100,
      health: 100,
      odo: 0,
      location: "Kukatpally",
      weekly: 2000,
      deposit: 5000,
      rider: "DP-001",
      image: HOME_LINEUP_IMAGES[0].src,
    },
  });
  const f = (n, l, type = "text") => (
    <>
      <label>{l}</label>
      <input type={type} {...register(n, { required: "Required" })} />
      {errors[n] && <span className="err">{errors[n].message}</span>}
    </>
  );
  return (
    <Modal title={bike ? "Edit bike" : "Add bike"} onClose={onClose}>
      <form onSubmit={handleSubmit(onSave)}>
        {f("brand", "Brand")}
        {f("model", "Model")}
        {f("reg", "Registration number")}
        <label>Status</label>
        <select {...register("status")}>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {f("battery", "Battery %", "number")}
        {f("health", "Battery health %", "number")}
        {f("odo", "Odometer (km)", "number")}
        {f("location", "Current location")}
        {f("weekly", "Weekly price (₹)", "number")}
        {f("deposit", "Security deposit (₹)", "number")}
        {f("rider", "Assigned delivery person ID")}
        {f("image", "Photo URL")}
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn green" type="submit">
            Save bike
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function BikeManagement() {
  const { bikes, setBikes, toast } = useApp();
  const [q, setQ] = useState("");
  const [st, setSt] = useState("All");
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [view, setView] = useState(null);
  const list = bikes.filter(
    (b) =>
      (st === "All" || b.status === st) &&
      `${b.id} ${b.reg} ${b.brand} ${b.model}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const save = (d) => {
    const n = {
      ...d,
      battery: +d.battery,
      health: +d.health,
      odo: +d.odo,
      weekly: +d.weekly,
      deposit: +d.deposit,
    };
    if (edit.id) {
      setBikes(bikes.map((b) => (b.id === edit.id ? { ...b, ...n } : b)));
      toast("Bike updated");
    } else {
      setBikes([...bikes, { ...n, id: `EV-${String(Date.now()).slice(-5)}` }]);
      toast("Bike added");
    }
    setEdit(null);
  };
  return (
    <>
      <div className="row between">
        <h2>Bike management</h2>
        <button className="btn primary" onClick={() => setEdit({})}>
          <Plus size={16} /> Add bike
        </button>
      </div>
      <div className="row" style={{ margin: "12px 0 18px" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
          <Search
            size={16}
            style={{
              position: "absolute",
              left: 10,
              top: 12,
              color: "#9CA3AF",
            }}
          />
          <input
            style={{ paddingLeft: 32 }}
            placeholder="Search by ID, plate or model"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          style={{ width: 220 }}
          value={st}
          onChange={(e) => setSt(e.target.value)}
        >
          <option>All</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {list.length === 0 ? (
        <Empty text="No bikes match your filters." />
      ) : (
        <div className="grid">
          {list.map((b) => (
            <div key={b.id} className="card hover">
              <BikeImg src={b.image} label={b.imageLabel} />
              <div className="row between">
                <b>
                  {b.brand} {b.model}
                </b>
                <Badge s={b.status} />
              </div>
              <p className="muted">
                {b.id} · {b.reg}
              </p>
              <Battery pct={b.battery} />
              <p className="muted">
                Health {b.health}% · {b.odo} km · {b.location}
                <br />
                Rider {b.rider} · ₹{b.weekly}/wk · Deposit ₹{b.deposit}
              </p>
              <div className="row">
                <button className="btn sm" onClick={() => setView(b)}>
                  Details
                </button>
                <button className="btn sm" onClick={() => setEdit(b)}>
                  <Pencil size={12} /> Edit
                </button>
                <button className="btn sm danger" onClick={() => setDel(b)}>
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && (
        <BikeForm
          bike={edit.id ? edit : null}
          onSave={save}
          onClose={() => setEdit(null)}
        />
      )}
      {del && (
        <Confirm
          text={`Delete ${del.reg}? This cannot be undone.`}
          onYes={() => {
            setBikes(bikes.filter((b) => b.id !== del.id));
            toast("Bike deleted");
          }}
          onClose={() => setDel(null)}
        />
      )}
      {view && (
        <Modal
          title={`${view.brand} ${view.model}`}
          onClose={() => setView(null)}
        >
          <BikeImg src={view.image} label={view.imageLabel} />
          <p>
            {view.reg} · {view.status}
          </p>
          <p className="muted">
            Rental history: sample rentals only in this demo. Status changes
            appear here as you edit the bike.
          </p>
        </Modal>
      )}
    </>
  );
}
