import { Link } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import { Modal } from "../../components/ui";
import { useCustomerPayments } from "../../context/CustomerPaymentsContext";
export function PaymentCheckout() {
  const { checkout, setCheckout } = useCustomerPayments();
  if (checkout === null) return null;
  const close = () => setCheckout(null);
  return (
    <Modal
      open
      onClose={close}
      title="Payment verification"
      icon={LockKeyhole}
      size="md"
    >
      <p className="checkout-guidance">
        Open your rental application to check KYC approval and payment
        eligibility.
      </p>
      <Link className="btn btn-primary" onClick={close} to="/customer/kyc">
        My applications
      </Link>
    </Modal>
  );
}
