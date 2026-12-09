import { useState } from "react";
import { useForm } from "react-hook-form";
import { Phone, Navigation, Plus, Trash2, Pencil } from "lucide-react";
import { useApp } from "../context/AppContext";
import { Badge, Modal, Confirm } from "../components/ui";
import { getHubName, HUB_IMAGES } from "../data/hubs";

export default function Hubs({ admin }) {
  const {
    hubs,
    setHubs,
    swapReservations,
    setSwapReservations,
    customers,
    toast,
  } = useApp();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const { register, handleSubmit, reset } = useForm();
  const list = hubs.filter((h) =>
    `${h.name} ${h.area}`.toLowerCase().includes(q.toLowerCase()),
  );
  const open = (h) => {
    reset(
      h || {
        area: "",
        address: "",
        phone: "",
        stock: 0,
        charge: 60,
        status: "Open",
        hours: "7:00 AM – 10:00 PM",
        models: "All",
        image: HUB_IMAGES[hubs.length % HUB_IMAGES.length],
      },
    );
    setEdit(h || {});
  };
  const save = (d) => {
    const n = {
      ...d,
      stock: +d.stock,
      charge: +d.charge,
      name: getHubName(d.area),
    };
    if (edit.id)
      setHubs(hubs.map((h) => (h.id === edit.id ? { ...h, ...n } : h)));
    else setHubs([...hubs, { ...n, id: `HUB-${Date.now() % 10000}` }]);
    toast("Hub saved");
    setEdit(null);
  };
  const updateSwapStatus = (id, status) => {
    setSwapReservations((current) =>
      current.map((reservation) =>
        reservation.id === id ? { ...reservation, status } : reservation,
      ),
    );
    toast("Swap request status updated");
  };
  return (
    <>
      {admin && (
        <section className="hub-swap-requests">
          <div className="row between">
            <h2>Battery swap requests</h2>
            <span className="badge s-pending">
              {swapReservations.filter((reservation) => reservation.status === "Requested").length}{" "}
              awaiting review
            </span>
          </div>
          <p className="muted">
            Requests are browser-local demo data. Updating a request does not
            reserve live hub inventory.
          </p>
          {swapReservations.length ? (
            <div className="card tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Bike</th>
                    <th>Hub</th>
                    <th>Swap slot</th>
                    <th>Demo charge</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {swapReservations.map((reservation) => (
                    <tr key={reservation.id}>
                      <td>
                        {customers.find(
                          (customer) => customer.id === reservation.cid,
                        )?.name || reservation.cid}
                      </td>
                      <td>{reservation.bikeLabel}</td>
                      <td>{reservation.hubName || reservation.hubArea}</td>
                      <td>
                        {reservation.date} · {reservation.time}
                      </td>
                      <td>₹{Number(reservation.charge || 0).toLocaleString("en-IN")}</td>
                      <td>
                        <select
                          value={reservation.status}
                          onChange={(event) =>
                            updateSwapStatus(reservation.id, event.target.value)
                          }
                          aria-label={`Status for swap request ${reservation.id}`}
                        >
                          {[
                            "Requested",
                            "Confirmed",
                            "Declined",
                            "Cancelled",
                            "Completed",
                          ].map((status) => (
                            <option key={status}>{status}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              <b>No swap requests yet</b>
              <p>Customer requests will appear here for admin review.</p>
            </div>
          )}
        </section>
      )}
      <div className="row between">
        <h2>Battery swap & charging hubs</h2>
        {admin && (
          <button className="btn primary" onClick={() => open(null)}>
            <Plus size={16} /> Add hub
          </button>
        )}
      </div>
      <p className="muted">
        Target locations with sample details. Not confirmed stations; stock is
        not live.
      </p>
      <input
        style={{ maxWidth: 320, margin: "10px 0 18px" }}
        placeholder="Search hub or area"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="grid">
        {list.map((h) => (
          <div key={h.id} className="card hover">
            <div className="hub-card-image">
              <img
                src={h.image}
                alt={`Battery swap and electric scooter scene near ${h.area}`}
                onError={(e) => (e.currentTarget.style.visibility = "hidden")}
              />
              <span>BATTERY SWAP · EV RIDES</span>
            </div>
            <div className="row between">
              <b>{h.name}</b>
              <Badge s={h.status} />
            </div>
            <p className="muted">
              {h.address}
              <br />
              {h.hours} · Batteries (sample): {h.stock} · ₹{h.charge}/swap
              <br />
              Models: {h.models}
            </p>
            <div className="row">
              <a
                className="btn sm green"
                target="_blank"
                rel="noreferrer"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.area + " Hyderabad EV charging")}`}
              >
                <Navigation size={12} /> Directions
              </a>
              <button
                className="btn sm"
                onClick={() => toast(`Demo contact: ${h.phone}`)}
              >
                <Phone size={12} /> Contact
              </button>
              {admin && (
                <>
                  <button className="btn sm" onClick={() => open(h)}>
                    <Pencil size={12} />
                  </button>
                  <button className="btn sm danger" onClick={() => setDel(h)}>
                    <Trash2 size={12} />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      {edit && (
        <Modal
          title={edit.id ? "Edit hub" : "Add hub"}
          onClose={() => setEdit(null)}
        >
          <form onSubmit={handleSubmit(save)}>
            {[
              ["area", "Area"],
              ["address", "Address"],
              ["phone", "Contact"],
              ["hours", "Hours"],
              ["stock", "Battery stock (sample)"],
              ["charge", "Swap charge (₹)"],
              ["image", "Photo URL"],
            ].map(([n, l]) => (
              <div key={n}>
                <label>{l}</label>
                <input {...register(n, { required: true })} />
              </div>
            ))}
            <label>Status</label>
            <select {...register("status")}>
              <option>Open</option>
              <option>Limited</option>
              <option>Closed</option>
            </select>
            <div style={{ marginTop: 14 }}>
              <button className="btn green" type="submit">
                Save hub
              </button>
            </div>
          </form>
        </Modal>
      )}
      {del && (
        <Confirm
          text={`Delete ${del.name}?`}
          onYes={() => {
            setHubs(hubs.filter((h) => h.id !== del.id));
            toast("Hub deleted");
          }}
          onClose={() => setDel(null)}
        />
      )}
    </>
  );
}
