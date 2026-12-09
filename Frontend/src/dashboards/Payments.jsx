import { useState } from "react";
import { useApp } from "../context/AppContext";
import { Badge, Modal, Empty } from "../components/ui";

const STAT = [
  "All",
  "Paid",
  "Pending",
  "Due Today",
  "Overdue",
  "Partially Paid",
  "Payment Reminder Sent",
  "Refunded",
];

export default function Payments({ mine }) {
  const { payments, setPayments, user, toast } = useApp();
  const [filter, setFilter] = useState("All");
  const [pay, setPay] = useState(null);
  const [amt, setAmt] = useState(2000);
  const [receipt, setReceipt] = useState(null);
  const [details, setDetails] = useState(null);
  const list = payments.filter(
    (p) =>
      (!mine || p.cid === user.cid) &&
      (filter === "All" || p.status === filter),
  );
  const minePayments = mine ? payments.filter((p) => p.cid === user.cid) : [];
  const paidTotal = minePayments.reduce((total, p) => total + p.paid, 0);
  const pendingTotal = minePayments.reduce((total, p) => total + p.pending, 0);
  const overdueTotal = minePayments
    .filter((p) => p.status === "Overdue")
    .reduce((total, p) => total + p.pending, 0);
  const totalDue = paidTotal + pendingTotal;
  const paidPercentage = totalDue
    ? Math.round((paidTotal / totalDue) * 100)
    : 0;
  const record = () => {
    const a = Math.min(+amt, pay.pending);
    if (!a || a <= 0) return toast("Enter a valid amount");
    const pending = pay.pending - a;
    const upd = {
      ...pay,
      paid: pay.paid + a,
      pending,
      last: new Date().toISOString().slice(0, 10),
      status: pending === 0 ? "Paid" : "Partially Paid",
    };
    setPayments(payments.map((p) => (p.id === pay.id ? upd : p)));
    setReceipt({ ...upd, amount: a });
    setPay(null);
    toast("Demo cash payment recorded");
  };
  return (
    <>
      <h2>{mine ? "My weekly payments" : "Payment management"}</h2>
      <p className="muted">
        Weekly rent ₹2,000. Frontend demo: no real payment is processed or
        verified.
      </p>
      {mine && (
        <>
          <div
            className="grid"
            style={{
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              margin: "12px 0",
            }}
          >
            <div className="card">
              <span className="muted">Total paid</span>
              <h3 style={{ margin: "6px 0 0" }}>₹{paidTotal}</h3>
            </div>
            <div className="card">
              <span className="muted">Pending balance</span>
              <h3 style={{ margin: "6px 0 0" }}>₹{pendingTotal}</h3>
            </div>
            <div className="card">
              <span className="muted">Overdue amount</span>
              <h3 style={{ margin: "6px 0 0" }}>₹{overdueTotal}</h3>
            </div>
          </div>
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="row between">
              <div>
                <span className="muted">Weekly payment progress</span>
                <h3 style={{ margin: "5px 0" }}>{paidPercentage}% paid</h3>
              </div>
              <b>
                ₹{paidTotal} of ₹{totalDue}
              </b>
            </div>
            <div className="bar" style={{ height: 8, marginTop: 8 }}>
              <i
                style={{ width: `${paidPercentage}%`, background: "#155e75" }}
              />
            </div>
          </div>
        </>
      )}
      <div className="row" style={{ margin: "12px 0" }}>
        <select
          style={{ width: 200 }}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {STAT.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {list.length === 0 ? (
        <Empty text="No payments found." />
      ) : (
        <div className="card tablewrap">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Bike</th>
                <th>Start</th>
                <th>Weekly</th>
                <th>Last paid</th>
                <th>Next due</th>
                <th>Paid</th>
                <th>Pending</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.name}
                    <br />
                    <span className="muted">{p.cid}</span>
                  </td>
                  <td>{p.reg}</td>
                  <td>{p.start}</td>
                  <td>₹{p.weekly}</td>
                  <td>{p.last}</td>
                  <td>{p.next}</td>
                  <td>₹{p.paid}</td>
                  <td>₹{p.pending}</td>
                  <td>
                    <Badge s={p.status} />
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      {mine && (
                        <button
                          className="btn sm"
                          onClick={() => setDetails(p)}
                        >
                          Details
                        </button>
                      )}
                      {!mine && p.pending > 0 && (
                        <button
                          className="btn sm green"
                          onClick={() => {
                            setPay(p);
                            setAmt(Math.min(2000, p.pending));
                          }}
                        >
                          Add cash
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pay && (
        <Modal title="Add demo cash payment" onClose={() => setPay(null)}>
          <p>
            {pay.name} · pending ₹{pay.pending}
          </p>
          <label>Amount (₹)</label>
          <input
            type="number"
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
          />
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn green" onClick={record}>
              Record payment
            </button>
          </div>
        </Modal>
      )}
      {details && (
        <Modal title="Payment details" onClose={() => setDetails(null)}>
          <p>
            <b>{details.id}</b>
            <br />
            {details.name} · {details.cid}
            <br />
            Bike: {details.reg}
            <br />
            Rental start: {details.start}
            {details.rentalWeeks && (
              <>
                <br />
                Rental duration: {details.rentalWeeks} weeks
              </>
            )}
            {details.paymentMethod && (
              <>
                <br />
                Preferred method: {details.paymentMethod}
              </>
            )}
          </p>
          <div
            className="row"
            style={{ margin: "12px 0", gap: 10, flexWrap: "wrap" }}
          >
            <span>
              <b>Paid:</b> ₹{details.paid}
            </span>
            <span>
              <b>Pending:</b> ₹{details.pending}
            </span>
            <span>
              <b>Next due:</b> {details.next}
            </span>
            <Badge s={details.status} />
          </div>
          <h4>Payment history</h4>
          {(
            details.history || [
              {
                date: details.last,
                amount: details.paid,
                method: details.paid > 0 ? "Demo payment" : "No payment",
                reference: details.id,
              },
            ]
          ).map((entry, index) => (
            <div
              className="row between"
              key={`${entry.date}-${index}`}
              style={{
                padding: "7px 0",
                borderBottom: "1px solid var(--line)",
              }}
            >
              <span>{entry.date}</span>
              <span>
                {entry.method}
                {entry.reference && (
                  <>
                    <br />
                    <span className="muted">{entry.reference}</span>
                  </>
                )}
              </span>
              <b>₹{entry.amount}</b>
            </div>
          ))}
          {details.pending > 0 && (
            <>
              <h4>Upcoming / overdue dues</h4>
              {(
                details.dues || [
                  {
                    date: details.next,
                    amount: details.pending,
                    status: details.status,
                    paid: 0,
                    remaining: details.pending,
                  },
                ]
              ).map((due, index) => (
                <div
                  className="row between"
                  key={`${due.date}-${index}`}
                  style={{
                    padding: "7px 0",
                    borderBottom: "1px solid var(--line)",
                  }}
                >
                  <span>
                    {due.date}
                    {due.paid != null && (
                      <>
                        <br />
                        <span className="muted">
                          Paid ₹{due.paid} · Remaining ₹{due.remaining}
                        </span>
                      </>
                    )}
                  </span>
                  <Badge s={due.status} />
                  <b>₹{due.amount}</b>
                </div>
              ))}
            </>
          )}
          <p className="muted" style={{ marginTop: 12 }}>
            Demo information only. No real payment is processed or verified.
          </p>
        </Modal>
      )}
      {receipt && (
        <Modal title="Demo receipt" onClose={() => setReceipt(null)}>
          <p>
            <b>{receipt.id}</b>
            <br />
            {receipt.name} · {receipt.reg}
            <br />
            Amount: ₹{receipt.amount}
            <br />
            Date: {receipt.last}
            <br />
            Balance: ₹{receipt.pending}
          </p>
          <p className="muted">Sample receipt, not a legal document.</p>
          <button className="btn" onClick={() => window.print()}>
            Print / Save as PDF
          </button>
        </Modal>
      )}
    </>
  );
}
