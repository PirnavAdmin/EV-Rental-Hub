import { useState } from "react";
import { Bike, Loader2 } from "lucide-react";
import { Modal } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import type { AdminBooking } from "../../services/adminApi";
import { bookingMoney } from "../../utils/bookingMetrics";
import { useBookingAction, type BookingConfirmationProps } from "./useBookingAction";

export function canReturnBooking(booking: AdminBooking) {
  return booking.status === "Active" && !!booking.bikeId;
}

export function ReturnConfirmation(props: BookingConfirmationProps) {
  const { booking, customer, bike } = props;
  const { db, adminCustomers, adminPayments } = useApp();
  const [received, setReceived] = useState(false);
  const [checked, setChecked] = useState(false);
  const { eligible, progress, error, back, confirm } = useBookingAction(
    props, "return", canReturnBooking, received && checked,
  );

  // Fleet readings and inspections are bike-level records, not a return receipt.
  const vehicle = adminCustomers.related && db.bikes.find(b => b.id === booking.bikeId);
  const inspection = adminCustomers.related && db.inspections
    .filter(i => i.bikeId === booking.bikeId && i.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const payments = !adminPayments.loading && !adminPayments.error ? db.payments.filter(p => p.bookingId === booking.id) : [];

  return <Modal open onClose={back} title="Complete Bike Return" icon={Bike} size="lg"
    footer={<>
      <button className="btn btn-ghost" disabled={!!progress} onClick={back}>Go Back</button>
      <button className="btn btn-primary" disabled={!eligible || !!progress} onClick={() => void confirm()}>
        {progress ? <span role="status"><Loader2 className="spin" size={14}/> {progress}</span> : "Confirm Return"}
      </button>
    </>}>
    <p>Are you sure you want to complete this bike return? Confirm that the bike has been received and all required return checks have been completed.</p>
    <div className="grid-2" style={{overflowWrap:"anywhere", marginBlock:14}}>
      <div className="detail-list">
        {Object.entries({
          "Booking ID":booking.id, Customer:customer, "Bike ID":booking.bikeId, Bike:bike,
          "Rental start":booking.start, "Rental end":booking.end, "Booking status":booking.status,
        }).map(([key,value]) => <div key={key}><span>{key}</span><b>{value || "—"}</b></div>)}
      </div>
      <div className="detail-list">
        <div><span>Security deposit</span><b>{bookingMoney(booking.deposit)}</b></div>
        <div><span>Booking payment status</span><b>{booking.paymentStatus || "—"}</b></div>
        {payments.map(p => <div key={p.id}>
          <span>{p.type} · {p.status === "Pending" ? "Outstanding" : p.status}</span>
          <b>{bookingMoney(p.amount)}</b>
        </div>)}
        {vehicle && Number.isFinite(vehicle.battery) && <div><span>Fleet battery</span><b>{vehicle.battery}%</b></div>}
        {vehicle && Number.isFinite(vehicle.odo) && <div><span>Fleet odometer</span><b>{vehicle.odo} km</b></div>}
        {inspection && <div><span>Last bike inspection · {inspection.date}</span><b>{inspection.status}</b></div>}
      </div>
    </div>
    {!adminCustomers.related && <p role="status">Linked fleet and inspection records are unavailable.</p>}
    {adminPayments.error && <p role="status">Linked payment records are unavailable.</p>}
    <p className="info-strip">The return API marks this booking Completed, sets its payment status to Paid and releases the bike. It does not collect outstanding payments or issue a refund.</p>
    <div className="stack" style={{marginTop:14}}>
      <label className="row"><input type="checkbox" checked={received} disabled={!!progress}
        onChange={e => setReceived(e.target.checked)}/>I have physically received bike {booking.bikeId}.</label>
      <label className="row"><input type="checkbox" checked={checked} disabled={!!progress}
        onChange={e => setChecked(e.target.checked)}/>I have completed all required return checks.</label>
    </div>
    {error && <p role="alert">{error}</p>}
  </Modal>;
}
