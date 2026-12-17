import { Loader2, Wallet } from "lucide-react";
import { Modal } from "../../components/ui";
import { bookingMoney } from "../../utils/bookingMetrics";
import { usePaymentAction, type PaymentConfirmationProps } from "./usePaymentAction";

export function PaymentConfirmation(props: PaymentConfirmationProps) {
  const {payment, customer} = props;
  const { eligible, authorized, uncertain, progress, error, verified, setVerified, confirm, close } = usePaymentAction(props, "paid");
  return <Modal open onClose={close} title={uncertain ? "Verify payment status" : "Confirm Payment Received"} icon={Wallet}
    footer={<>
      <button className="btn btn-ghost" disabled={!!progress} onClick={close}>{uncertain ? "Close" : "Go Back"}</button>
      <button className="btn btn-primary" disabled={!!progress || (uncertain ? !authorized : !eligible)} onClick={() => void confirm()}>
        {progress ? <span role="status"><Loader2 className="spin" size={14}/> {progress}</span>
          : uncertain ? "Check status" : "Confirm Payment"}
      </button>
    </>}>
    {!uncertain && <p>Are you sure you want to mark this payment as paid? Confirm that the payment has been received and verified.</p>}
    <div className="detail-list" style={{overflowWrap:"anywhere",marginBlock:14}}>
      {Object.entries({
        "Payment ID":payment.id, "Booking ID":payment.bookingId, Customer:customer,
        "Payment amount":bookingMoney(payment.amount), "Payment method":payment.method,
        "Payment date":payment.date, ...(!uncertain && {"Current payment status":payment.status}),
      }).map(([key,value]) => <div key={key}><span>{key}</span><b>{value || "—"}</b></div>)}
    </div>
    {!uncertain && <>
      <p className="info-strip">This updates the payment date and marks the linked booking payment as paid. It does not collect funds or verify a gateway transaction.</p>
      <label className="row" style={{marginTop:14}}>
        <input type="checkbox" checked={verified} disabled={!!progress} onChange={e => setVerified(e.target.checked)}/>
        {payment.method === "Cash" ? "I received and counted the full cash payment."
          : "I verified the successful transaction and full amount received in the payment gateway or bank records."}
      </label>
    </>}
    {error && <p role="alert">{error}</p>}
  </Modal>;
}
