import { CalendarX, Loader2 } from "lucide-react";
import { Modal } from "../../components/ui";
import { useBookingAction, type BookingConfirmationProps } from "./useBookingAction";
import type { AdminBooking } from "../../services/adminApi";
import { bookingMoney } from "../../utils/bookingMetrics";

export function canCancelBooking(booking: AdminBooking) {
  return booking.status === "Active" || booking.status === "Upcoming";
}

export function CancellationConfirmation(props: BookingConfirmationProps) {
  const { booking, customer, bike } = props;
  const id = booking.id;
  const { eligible, progress, error, back, confirm, unverified, checkStatus } =
    useBookingAction(props, "cancellation", canCancelBooking);

  return <Modal open onClose={back} title={unverified ? "Verify cancellation status" : "Confirm Booking Cancellation"} icon={CalendarX} size="md"
    footer={<>
      <button className="btn btn-ghost" disabled={!!progress} onClick={back}>{unverified ? "Close" : "Go Back"}</button>
      <button className={unverified ? "btn btn-primary" : "btn btn-danger"} disabled={!eligible || !!progress}
        onClick={unverified ? checkStatus : confirm}>
        {progress ? <span role="status"><Loader2 className="spin" size={14}/> {progress}</span>
          : unverified ? "Check status" : "Confirm Cancellation"}
      </button>
    </>}>
    <p>{unverified ? "The cancellation outcome is unknown." : "Are you sure you want to cancel this booking?"}</p>
    <div className="detail-list" style={{overflowWrap:"anywhere", marginBlock:14}}>
      {Object.entries({
        "Booking ID":id, "Customer name":customer, "Bike name":bike,
        "Booking amount":bookingMoney(booking.amount),
        ...(!unverified && {"Payment status":booking.paymentStatus, "Current booking status":booking.status}),
        ...(booking.cancellationCharge == null ? {} : {"Cancellation charge":bookingMoney(booking.cancellationCharge)}),
      }).map(([key,value]) => <div key={key}><span>{key}</span><b>{value || "—"}</b></div>)}
    </div>
    {error && <p role="alert">{error}</p>}
  </Modal>;
}
