import { Loader2, RotateCcw } from "lucide-react";
import { Modal } from "../../components/ui";
import { bookingMoney } from "../../utils/bookingMetrics";
import { usePaymentAction, type PaymentConfirmationProps } from "./usePaymentAction";

export function RefundConfirmation(props: PaymentConfirmationProps) {
  const { payment, customer, cancellationCharge } = props;
  const { eligible, authorized, uncertain, progress, error, verified, setVerified, confirm, close } =
    usePaymentAction(props, "refund");

  return <Modal open onClose={close} title={uncertain ? "Verify refund status" : "Confirm Payment Refund"}
    icon={RotateCcw} size="md" footer={<>
      <button className="btn btn-ghost" disabled={!!progress} onClick={close}>
        {uncertain ? "Close" : "Go Back"}
      </button>
      <button className={uncertain ? "btn btn-primary" : "btn btn-danger"}
        disabled={!!progress || (uncertain ? !authorized : !eligible)} onClick={() => void confirm()}>
        {progress ? <span role="status"><Loader2 className="spin" size={14}/> {progress}</span>
          : uncertain ? "Check status" : "Confirm Refund"}
      </button>
    </>}>
    {!uncertain && <p>Are you sure you want to refund this payment? Please verify the payment details and eligible refund amount before proceeding.</p>}
    <div className="detail-list" style={{marginBlock:14, overflowWrap:"anywhere"}}>
      {Object.entries({
        "Payment ID":payment.id, "Booking ID":payment.bookingId, Customer:customer,
        "Original payment amount":bookingMoney(payment.amount), "Payment method":payment.method,
        "Payment date":payment.date, "Payment type":payment.type,
        ...(!uncertain && {"Payment status":payment.status}),
        ...(cancellationCharge != null && {"Cancellation charges":bookingMoney(cancellationCharge)}),
      }).map(([label,value]) => <div key={label}><span>{label}</span><b>{value || "—"}</b></div>)}
    </div>
    {!uncertain && <>
      <p className="info-strip">This API marks the payment as Refunded. It does not calculate the eligible amount or transfer funds. Verify the refund with the payment provider or cash records first.</p>
      <label className="row" style={{marginTop:14}}>
        <input type="checkbox" disabled={!!progress} checked={verified} onChange={e => setVerified(e.target.checked)}/>
        I verified the eligible amount and refund against the original payment record.
      </label>
    </>}
    {error && <p role="alert">{error}</p>}
  </Modal>;
}
