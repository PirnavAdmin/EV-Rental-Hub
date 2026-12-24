import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  FileCheck2,
  MapPin,
  ChevronDown,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import {
  getCustomerBikeById,
  type CustomerBike,
} from "../../services/customerApi";
import {
  agreementSections,
  agreementVersion,
} from "../../data/rentalAgreement";
import "./agreement.css";

export default function RentalAgreement() {
  const { bikeId = "" } = useParams();
  const { session } = useApp();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [checked, setChecked] = useState(false);
  const [bike, setBike] = useState<CustomerBike>();
  const customer = session?.role === "customer" ? session : null;
  useEffect(() => {
    setChecked(false);
    setBike(undefined);
    const controller = new AbortController();
    getCustomerBikeById(bikeId, controller.signal, !customer)
      .then((b) => {
        if (!controller.signal.aborted) setBike(b);
      })
      .catch(() => {
        /* The booking form checks availability again. */
      });
    return () => controller.abort();
  }, [bikeId, customer?.userId]);

  function accept() {
    if (!checked || !bikeId) return;
    const rental = {
      bikeId,
      version: agreementVersion,
      accepted: true,
      plan: state?.plan,
      pickupDate: state?.pickupDate,
      returnDate: state?.returnDate,
    };
    if (customer)
      navigate("/customer/book/" + encodeURIComponent(bikeId), {
        state: { ...rental, customerId: customer.userId },
      });
    else
      navigate("/login", {
        state: { role: "customer", rentalBikeId: bikeId, rental },
      });
  }
  const summary = [
    ["Customer Name", customer?.name || "After sign-in"],
    ["Customer ID", customer?.userId || "After sign-in"],
    ["Booking ID", "After confirmation"],
    ["Vehicle Registration Number", bike?.regNo || "When assigned"],
    [
      "Rental Start Date and Time",
      state?.pickupDate || "Select during booking",
    ],
    ["Rental End Date and Time", state?.returnDate || "Select during booking"],
    ["Rental Amount", "Calculated during booking"],
    [
      "Security Deposit",
      bike?.deposit != null
        ? "₹" + bike.deposit.toLocaleString("en-IN")
        : "Shown during booking",
    ],
    ["Total Payable Amount", "Shown before payment"],
    ["Customer Signature / Electronic Acceptance", "Use the checkbox below"],
    [
      "Agreement Acceptance Date and Time",
      "Recorded when the server receives acceptance",
    ],
    ["Authorized Hub Representative", "At handover"],
  ];
  return (
    <article className="agreement">
      <Link className="ag-back" to={customer ? "/customer/browse" : "/bikes"}>
        <ArrowLeft size={16} /> Back to bikes
      </Link>
      <header>
        <div className="ag-brand">
          <FileCheck2 size={20} /> EV RENTAL HUB
        </div>
        <h1>
          Electric Vehicle Rental Agreement <span>– Rules and Regulations</span>
        </h1>
        <div className="ag-meta">
          <MapPin size={16} /> Hyderabad, Telangana, India{" "}
          <b>Version {agreementVersion}</b>
        </div>
      </header>
      <div className="ag-body">
        <p>
          This rental agreement is entered into between EV Rental Hub
          (hereinafter referred to as the Company) and the registered customer
          (hereinafter referred to as the Customer).
        </p>
        <p>
          By accepting this agreement and completing the booking, the Customer
          agrees to the following terms and conditions.
        </p>
        <details className="ag-index">
          <summary>
            Contents · {agreementSections.length} sections{" "}
            <ChevronDown size={18} />
          </summary>
          <div>
            {agreementSections.map(({ title }, i) => (
              <button
                key={title}
                onClick={(e) => {
                  if (e.currentTarget.closest("details"))
                    e.currentTarget.closest("details")!.open = false;
                  document.getElementById("agreement-" + i)?.focus();
                }}
              >
                {i + 1}. {title}
              </button>
            ))}
          </div>
        </details>
        <AgreementSections />
        <h3>
          {bike?.name || bikeId}
          {state?.plan ? " · " + state.plan : ""}
        </h3>
        <dl>
          {summary.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <footer>
          <strong>EV RENTAL HUB</strong>
          <p>Smart Mobility. Safe Riding. Responsible Rentals.</p>
        </footer>
        <div className="ag-accept">
          <label>
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />
            I have read and agree to the EV Rental Hub rental agreement, version{" "}
            {agreementVersion}, and the customer declaration.
          </label>
          <button
            type="button"
            disabled={!checked}
            className="btn btn-primary"
            onClick={accept}
          >
            Agree and continue <ArrowRight size={17} />
          </button>
          {!customer && <small>Sign in next to book your ride.</small>}
        </div>
      </div>
    </article>
  );
}

export function AgreementSections() {
  return (
    <>
        {agreementSections.map(({ title, blocks }, i) => (
          <section key={title}>
            <h2 tabIndex={-1} id={"agreement-" + i}>
              <span>{i + 1}</span>
              {title}
            </h2>
            {blocks.map((block, j) =>
              typeof block === "string" ? (
                <p key={j}>{block}</p>
              ) : (
                <ul key={j}>
                  {block.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
    </>
  );
}
