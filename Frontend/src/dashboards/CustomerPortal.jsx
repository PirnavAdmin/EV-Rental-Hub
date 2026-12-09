import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  Bike,
  CalendarClock,
  CheckCircle2,
  Crown,
  FileText,
  Headphones,
  MapPin,
  MessageSquare,
  Plus,
  Siren,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useForm } from "react-hook-form";
import { useApp } from "../context/AppContext";
import { Badge, Empty, Modal } from "../components/ui";
import { compressPhoto } from "../utils/photos";
import { getMembership, MEMBERSHIP_PLANS } from "../data/membership";

const today = () => new Date().toISOString().slice(0, 10);
const REQUEST_LABELS = {
  extension: "Rental extension",
  replacement: "Bike replacement",
  pickup: "Pickup / return",
  refund: "Deposit refund",
  correction: "Payment correction",
  "payment-proof": "Payment proof",
};
const COMPLAINT_CATEGORIES = [
  "Payment Issues",
  "Bike Performance",
  "Battery Problems",
  "Delivery Delays",
  "Rental Issues",
  "Refund Issues",
  "Repair Delays",
  "Delivery Person Behaviour",
  "Other Issues",
];
const formatMoney = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN")}`;

function ProfileForm({
  customer,
  updateProfile,
  changeCustomerPassword,
  toast,
}) {
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm({ defaultValues: customer });
  const [photoError, setPhotoError] = useState("");
  const [saving, setSaving] = useState(false);
  const photo = watch("photo");
  useEffect(() => reset(customer), [customer, reset]);
  const submit = (data) => {
    updateProfile({
      name: data.name.trim(),
      mobile: data.mobile.trim(),
      email: data.email.trim().toLowerCase(),
      address: data.address.trim(),
      emergencyName: data.emergencyName.trim(),
      emergencyMobile: data.emergencyMobile.trim(),
      photo: data.photo,
    });
    toast("Customer profile updated");
  };
  const field = (name, label, type = "text", optional = false) => (
    <div>
      <label>{label}</label>
      <input
        type={type}
        {...register(
          name,
          optional ? {} : { required: `${label} is required` },
        )}
      />
      {errors[name] && <span className="err">{errors[name].message}</span>}
    </div>
  );
  const passwordForm = useForm({
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });
  return (
    <>
      <div className="customer-page-heading">
        <div>
          <span className="section-kicker">ACCOUNT SETTINGS</span>
          <h2>My profile</h2>
          <p className="muted">
            Update your contact details and KYC information.
          </p>
        </div>
        <Badge s={customer.accountStatus || "Active"} />
      </div>
      <div className="customer-two-column">
        <form className="card operations-form" onSubmit={handleSubmit(submit)}>
          <h3>Personal details</h3>
          <div className="customer-form-grid">
            {field("name", "Full name")}
            {field("mobile", "Mobile number", "tel")}
            {field("email", "Email address", "email")}
            {field("address", "Home address")}
          </div>
          <h3 style={{ marginTop: 22 }}>Emergency contact</h3>
          <div className="customer-form-grid">
            {field("emergencyName", "Contact name", "text", true)}
            {field("emergencyMobile", "Contact mobile", "tel", true)}
          </div>
          <label>Profile photo URL or upload</label>
          <input
            type="text"
            placeholder="Image URL (optional)"
            {...register("photo")}
          />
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
              alt="Customer profile preview"
            />
          )}
          <div className="customer-account-facts">
            <span>
              Customer ID <b>{customer.id}</b>
            </span>
            <span>
              Account status <b>{customer.accountStatus || "Active"}</b>
            </span>
            <span>
              KYC status <Badge s={customer.kyc || "Pending"} />
            </span>
          </div>
          <button className="btn primary" style={{ marginTop: 16 }}>
            Save profile
          </button>
        </form>
        <form
          className="card operations-form"
          onSubmit={passwordForm.handleSubmit(async (data) => {
            setSaving(true);
            try {
              const result = await changeCustomerPassword(
                customer.id,
                data.currentPassword,
                data.password,
              );
              if (!result.ok) {
                toast(result.message);
                return;
              }
              passwordForm.reset();
              toast("Password updated for this browser account");
            } catch (error) {
              toast(error.message);
            } finally {
              setSaving(false);
            }
          })}
        >
          <h3>Password management</h3>
          <p className="muted">
            Passwords are salted and hashed locally for this demo. Production
            authentication requires a server.
          </p>
          <label>Current password</label>
          <input
            type="password"
            autoComplete="current-password"
            {...passwordForm.register("currentPassword", { required: true })}
          />
          <label>New password</label>
          <input
            type="password"
            autoComplete="new-password"
            {...passwordForm.register("password", {
              required: true,
              minLength: { value: 8, message: "Use at least 8 characters" },
            })}
          />
          {passwordForm.formState.errors.password && (
            <span className="err">
              {passwordForm.formState.errors.password.message}
            </span>
          )}
          <label>Confirm new password</label>
          <input
            type="password"
            autoComplete="new-password"
            {...passwordForm.register("confirmPassword", {
              required: true,
              validate: (value) =>
                value === passwordForm.getValues("password") ||
                "Passwords do not match",
            })}
          />
          {passwordForm.formState.errors.confirmPassword && (
            <span className="err">
              {passwordForm.formState.errors.confirmPassword.message}
            </span>
          )}
          <button
            className="btn green"
            style={{ marginTop: 16 }}
            disabled={saving}
          >
            {saving ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </>
  );
}

export default function CustomerPortal({ mode }) {
  const {
    user,
    customers,
    updateProfile,
    bookings,
    setBookings,
    bikes,
    setBikes,
    payments,
    setPayments,
    inspections,
    trackingHistory,
    repairs,
    setRepairs,
    complaints,
    setComplaints,
    customerRequests,
    setCustomerRequests,
    customerFeedback,
    setCustomerFeedback,
    customerNotifications,
    setCustomerNotifications,
    customerMessages,
    memberships,
    subscribeToPlan,
    sosAlerts,
    triggerSos,
    setCustomerMessages,
    deliveryPeople,
    toast,
    changeCustomerPassword,
  } = useApp();
  const [requestForm, setRequestForm] = useState({
    bikeReg: "",
    reason: "",
    details: "",
    date: "",
    location: "",
    odometer: "",
    photo: "",
    emergency: false,
  });
  const [complaintForm, setComplaintForm] = useState({
    category: COMPLAINT_CATEGORIES[0],
    subject: "",
    details: "",
  });
  const [complaintPhoto, setComplaintPhoto] = useState("");
  const [feedbackForm, setFeedbackForm] = useState({
    category: "Bike condition",
    rating: "5",
    comments: "",
  });
  const [message, setMessage] = useState("");
  const [documentDraft, setDocumentDraft] = useState({
    aadhaar: "",
    licence: "",
    pan: "",
  });
  const [cancelBooking, setCancelBooking] = useState(null);
  const [reportPayment, setReportPayment] = useState(null);
  const [proof, setProof] = useState("");
  const [selectedBike, setSelectedBike] = useState("");
  const [photoError, setPhotoError] = useState("");
  const customer = customers.find((entry) => entry.id === user?.cid);
  const mineBookings = bookings.filter((entry) => entry.cid === user?.cid);
  const membership = getMembership(memberships, user?.cid);
  const memberPlan = MEMBERSHIP_PLANS[membership.plan];
  const rewardPoints =
    mineBookings.filter((entry) => entry.status === "Completed").length * 100;
  const mySosAlerts = sosAlerts.filter(
    (alert) => alert.customerCid === user?.cid,
  );
  const minePayments = payments.filter((entry) => entry.cid === user?.cid);
  const mineRequests = customerRequests.filter(
    (entry) => entry.customerCid === user?.cid,
  );
  const mineRepairs = repairs.filter(
    (entry) => entry.customerCid === user?.cid,
  );
  const mineComplaints = complaints.filter(
    (entry) => entry.customerCid === user?.cid,
  );
  const mineMessages = customerMessages.filter(
    (entry) => entry.customerCid === user?.cid,
  );
  const mineFeedback = customerFeedback.filter(
    (entry) => entry.customerCid === user?.cid,
  );
  const customerBikes = bikes.filter((bike) => bike.renterCid === user?.cid);
  const activeBookings = mineBookings.filter((booking) =>
    ["Confirmed", "Active", "Rented"].includes(booking.status),
  );
  const assignedBikes = [
    ...new Map(
      [
        ...customerBikes,
        ...activeBookings
          .map((booking) => bikes.find((bike) => bike.id === booking.bikeId))
          .filter(Boolean),
      ].map((bike) => [bike.id, bike]),
    ).values(),
  ];
  const openRepairs = mineRepairs.filter(
    (repair) => repair.status !== "Completed",
  );
  const openComplaints = mineComplaints.filter(
    (complaint) => complaint.status !== "Resolved",
  );
  const pendingTotal = minePayments.reduce(
    (sum, payment) => sum + Number(payment.pending || 0),
    0,
  );
  const paidTotal = minePayments.reduce(
    (sum, payment) => sum + Number(payment.paid || 0),
    0,
  );
  const upcomingDue = minePayments
    .filter((payment) => payment.pending > 0)
    .map((payment) => payment.next)
    .filter(Boolean)
    .sort()[0];
  const expiredInDays = (date) =>
    Math.ceil(
      (new Date(`${date}T00:00:00`) - new Date(`${today()}T00:00:00`)) /
        86400000,
    );
  const overdueDays = (date) =>
    Math.max(
      0,
      Math.floor(
        (new Date(`${today()}T00:00:00`) - new Date(`${date}T00:00:00`)) /
          86400000,
      ),
    );
  const visibleBikeId = selectedBike || assignedBikes[0]?.id || "";
  const bike = assignedBikes.find((entry) => entry.id === visibleBikeId);
  const mineInspections = inspections.filter((inspection) =>
    assignedBikes.some((entry) => entry.reg === inspection.bikeReg),
  );
  const mineTracking = trackingHistory.filter((tracking) =>
    assignedBikes.some((entry) => entry.reg === tracking.bikeReg),
  );
  const isAdmin = user?.role === "admin";
  const historyData = minePayments.map((payment, index) => ({
    period: payment.next || `Bill ${index + 1}`,
    paid: payment.paid,
    pending: payment.pending,
  }));
  const currentRequests = customerRequests.filter(
    (request) => request.customerCid === user?.cid,
  );
  const notifications = [
    ...(customer?.kyc && customer.kyc !== "Approved"
      ? [
          {
            id: "kyc",
            label: `KYC verification is ${customer.kyc}`,
            date: "Account",
          },
        ]
      : []),
    ...assignedBikes
      .filter((entry) => Number(entry.battery) <= 20)
      .map((entry) => ({
        id: `battery-${entry.id}`,
        label: `Low battery: ${entry.reg} is at ${entry.battery}%`,
        date: today(),
      })),
    ...assignedBikes
      .filter(
        (entry) => entry.rentalExpiry && expiredInDays(entry.rentalExpiry) <= 7,
      )
      .map((entry) => ({
        id: `expiry-${entry.id}`,
        label: `Rental for ${entry.reg} expires ${entry.rentalExpiry}`,
        date: entry.rentalExpiry,
      })),
    ...mineBookings
      .filter((booking) => booking.status === "Pending")
      .map((booking) => ({
        id: `booking-${booking.id}`,
        label: `Booking ${booking.id} is awaiting confirmation`,
        date: booking.pickup,
      })),
    ...minePayments
      .filter((payment) => payment.pending > 0)
      .map((payment) => ({
        id: `payment-${payment.id}`,
        label: `Rent balance ${formatMoney(payment.pending)} · due ${payment.next}`,
        date: payment.next,
      })),
    ...mineRepairs.map((repair) => ({
      id: `repair-${repair.id}`,
      label: `${repair.bikeReg} service request: ${repair.status}`,
      date: repair.reportedDate,
    })),
    ...mineComplaints.map((complaint) => ({
      id: `complaint-${complaint.id}`,
      label: `${complaint.subject}: ${complaint.status}`,
      date: complaint.date,
    })),
    ...currentRequests.map((request) => ({
      id: request.id,
      label: `${REQUEST_LABELS[request.type] || request.type}: ${request.status}`,
      date: request.date,
    })),
    ...customerNotifications
      .filter((item) => item.customerCid === user?.cid)
      .map((item) => ({ id: item.id, label: item.message, date: item.date })),
  ];

  const addRequest = (type, extra) => {
    const item = {
      id: `CR-${Date.now()}`,
      customerCid: customer.id,
      customerName: customer.name,
      type,
      status: "Submitted",
      date: today(),
      ...extra,
    };
    setCustomerRequests([item, ...customerRequests]);
    setCustomerNotifications([
      {
        id: `NT-${Date.now()}`,
        customerCid: customer.id,
        message: `${REQUEST_LABELS[type] || type} submitted`,
        date: today(),
        read: false,
      },
      ...customerNotifications,
    ]);
    toast(`${REQUEST_LABELS[type] || "Request"} submitted`);
  };
  const savePaymentProof = () => {
    if (!proof.trim()) {
      toast("Add a proof image URL or upload a file");
      return;
    }
    const proofId = `PR-${Date.now()}`;
    const updated = {
      ...reportPayment,
      proofReports: [
        {
          id: proofId,
          date: today(),
          proof,
          status: "Submitted",
          customerCid: customer.id,
        },
        ...(reportPayment.proofReports || []),
      ],
    };
    setPayments(
      payments.map((entry) =>
        entry.id === reportPayment.id ? updated : entry,
      ),
    );
    setCustomerRequests([
      {
        id: `CR-${Date.now()}`,
        customerCid: customer.id,
        customerName: customer.name,
        type: "payment-proof",
        paymentId: reportPayment.id,
        proofId,
        status: "Submitted",
        date: today(),
        details: "Payment proof submitted for Admin review",
      },
      ...customerRequests,
    ]);
    setCustomerNotifications([
      {
        id: `NT-${Date.now()}`,
        customerCid: customer.id,
        message: "Payment proof submitted for Admin review",
        date: today(),
        read: false,
      },
      ...customerNotifications,
    ]);
    setReportPayment(null);
    setProof("");
    toast("Payment proof sent to Admin for review");
  };
  const updateRequestStatus = (request, status) => {
    setCustomerRequests(
      customerRequests.map((entry) =>
        entry.id === request.id
          ? { ...entry, status, updatedAt: today() }
          : entry,
      ),
    );
    if (request.type === "payment-proof" && request.proofId) {
      setPayments(
        payments.map((payment) =>
          payment.id === request.paymentId
            ? {
                ...payment,
                proofReports: (payment.proofReports || []).map((proofReport) =>
                  proofReport.id === request.proofId
                    ? { ...proofReport, status }
                    : proofReport,
                ),
              }
            : payment,
        ),
      );
    }
    setCustomerNotifications([
      {
        id: `NT-${Date.now()}`,
        customerCid: request.customerCid,
        message: `${REQUEST_LABELS[request.type] || request.type} status updated to ${status}`,
        date: today(),
        read: false,
      },
      ...customerNotifications,
    ]);
    toast("Request status updated");
  };
  const submitService = (event) => {
    event.preventDefault();
    if (!requestForm.bikeReg || !requestForm.details.trim()) {
      toast("Choose a bike and describe the problem");
      return;
    }
    const repair = {
      id: `REP-${Date.now().toString().slice(-6)}`,
      bikeReg: requestForm.bikeReg,
      issue: `${requestForm.reason || "Other"}: ${requestForm.details.trim()}`,
      category: requestForm.reason || "Other",
      status: "Reported",
      reportedBy: customer.id,
      customerCid: customer.id,
      customerName: customer.name,
      mechanic: "",
      reportedDate: today(),
      scheduledDate: requestForm.date,
      estimatedCompletion: "",
      cost: 0,
      partsUsed: [],
      emergency: requestForm.emergency,
      photo: requestForm.photo,
    };
    setRepairs([repair, ...repairs]);
    setBikes(
      bikes.map((entry) =>
        entry.reg === requestForm.bikeReg
          ? { ...entry, status: "Under Inspection" }
          : entry,
      ),
    );
    setRequestForm({
      bikeReg: "",
      reason: "",
      details: "",
      date: "",
      location: "",
      odometer: "",
      photo: "",
      emergency: false,
    });
    toast(
      requestForm.emergency
        ? "Emergency repair request sent to operations"
        : "Service request sent to operations",
    );
  };
  const submitComplaint = (event) => {
    event.preventDefault();
    if (!complaintForm.subject.trim() || !complaintForm.details.trim()) {
      toast("Enter a subject and describe the issue");
      return;
    }
    setComplaints([
      {
        id: `CMP-${Date.now()}`,
        customerCid: customer.id,
        customer: customer.name,
        bikeReg: bike?.reg || "",
        subject: complaintForm.subject.trim(),
        category: complaintForm.category,
        details: complaintForm.details.trim(),
        status: "Open",
        date: today(),
        reportedBy: customer.id,
        photo: complaintPhoto,
      },
      ...complaints,
    ]);
    setComplaintForm({
      category: COMPLAINT_CATEGORIES[0],
      subject: "",
      details: "",
    });
    setComplaintPhoto("");
    toast("Support ticket submitted");
  };
  const submitFeedback = (event) => {
    event.preventDefault();
    if (!feedbackForm.comments.trim()) {
      toast("Add a short feedback comment");
      return;
    }
    setCustomerFeedback([
      {
        id: `FB-${Date.now()}`,
        customerCid: customer.id,
        category: feedbackForm.category,
        rating: Number(feedbackForm.rating),
        comments: feedbackForm.comments.trim(),
        date: today(),
      },
      ...customerFeedback,
    ]);
    setFeedbackForm({ category: "Bike condition", rating: "5", comments: "" });
    toast("Thanks, your feedback was saved");
  };

  if (!customer && mode !== "requests")
    return <Empty text="Customer record not found. Please sign in again." />;

  if (mode === "dashboard")
    return (
      <>
        <div className="customer-welcome">
          <div>
            <span className="section-kicker">CUSTOMER DASHBOARD</span>
            <h1>Welcome, {customer.name.split(" ")[0]}</h1>
            <p>
              Here’s the latest on your rides, payments, and support requests.
            </p>
          </div>
          <Link className="btn primary" to="/customer/browse">
            <Bike size={16} /> Browse bikes
          </Link>
        </div>
        <section className="premium-dashboard-card">
          <div className="premium-dashboard-plan">
            <Crown size={20} />
            <span>
              <small>YOUR MEMBERSHIP</small>
              <b>{memberPlan.name} member</b>
              <em>
                {rewardPoints.toLocaleString("en-IN")} reward points ·{" "}
                {memberPlan.discount}% rental discount
              </em>
            </span>
          </div>
          <Link className="btn sm" to="/customer/membership">
            View membership
          </Link>
        </section>
        <div className="delivery-metrics customer-metrics">
          <div className="card">
            <b>{mineBookings.length}</b>
            <span className="muted">Total bookings</span>
          </div>
          <div className="card">
            <b>{assignedBikes.length}</b>
            <span className="muted">Active rentals</span>
          </div>
          <div className="card">
            <b>
              {
                mineBookings.filter((item) => item.status === "Completed")
                  .length
              }
            </b>
            <span className="muted">Completed rentals</span>
          </div>
          <div className="card">
            <b>{formatMoney(pendingTotal)}</b>
            <span className="muted">Pending payments</span>
          </div>
          <div className="card">
            <b>{formatMoney(paidTotal)}</b>
            <span className="muted">Total paid</span>
          </div>
          <div className="card">
            <b>{upcomingDue || "No due date"}</b>
            <span className="muted">Next payment due</span>
          </div>
          <div className="card">
            <b>{openRepairs.length}</b>
            <span className="muted">Open service requests</span>
          </div>
          <div className="card">
            <b>{openComplaints.length}</b>
            <span className="muted">Pending complaints</span>
          </div>
          <div className="card">
            <b>{bike ? `${bike.battery}%` : "—"}</b>
            <span className="muted">Current bike battery</span>
          </div>
          <div className="card">
            <b>
              {bike ? `~${Math.round(Number(bike.battery || 0) * 0.8)} km` : "—"}
            </b>
            <span className="muted">Estimated range · sample telemetry</span>
          </div>
          <div className="card">
            <b>
              {bike?.rentalExpiry
                ? `${Math.max(0, expiredInDays(bike.rentalExpiry))} days`
                : activeBookings[0]?.returnDate
                  ? `${Math.max(0, expiredInDays(activeBookings[0].returnDate))} days`
                  : "—"}
            </b>
            <span className="muted">Rental expiry countdown</span>
          </div>
        </div>
        <div className="customer-two-column">
          <section className="card">
            <div className="row between">
              <h3>My current bikes</h3>
              <Link to="/customer/active">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            <section className="sos-demo-card">
              <div>
                <span className="section-kicker">RIDE SAFETY</span>
                <h3>Need urgent help?</h3>
                <p>
                  Record a demo SOS alert for your current ride. This does not
                  contact emergency services or share live location.
                </p>
              </div>
              <button
                type="button"
                className="btn danger"
                onClick={() =>
                  triggerSos({
                    bikeId: bike?.id,
                    reg: bike?.reg,
                    location: bike?.location,
                  })
                }
              >
                <Siren size={16} /> SOS emergency
              </button>
            </section>
            {mySosAlerts.length > 0 && (
              <p className="sos-alert-status" role="status">
                Latest demo alert: {mySosAlerts[0].id} · {mySosAlerts[0].status}
              </p>
            )}
            {assignedBikes.length ? (
              assignedBikes.map((entry) => (
                <div className="customer-bike-summary" key={entry.id}>
                  <span className="customer-bike-icon">
                    <Bike size={20} />
                  </span>
                  <span>
                    <b>
                      {entry.brand} {entry.model}
                    </b>
                    <small>
                      {entry.reg} · {entry.location}
                    </small>
                  </span>
                  <Badge s={entry.status} />
                  <span className="customer-battery">
                    <BatteryCharging size={14} /> {entry.battery}%
                  </span>
                </div>
              ))
            ) : (
              <Empty text="No active bike is assigned to this account yet." />
            )}
          </section>
          <section className="card">
            <div className="row between">
              <h3>Latest notifications</h3>
              <Link to="/customer/notifications">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            {notifications.slice(0, 5).map((item) => (
              <div className="customer-notice" key={item.id}>
                <span>
                  <AlertTriangle size={15} />
                </span>
                <div>
                  <b>{item.label}</b>
                  <small>{item.date}</small>
                </div>
              </div>
            ))}
            {!notifications.length && <Empty text="You're all caught up." />}
          </section>
        </div>
        <section className="card customer-chart">
          <h3>Payments at a glance</h3>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={historyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#9CA3AF55" />
              <XAxis dataKey="period" />
              <YAxis />
              <Tooltip formatter={(value) => formatMoney(value)} />
              <Bar
                dataKey="paid"
                fill="#155e75"
                name="Paid"
                radius={[5, 5, 0, 0]}
              />
              <Bar
                dataKey="pending"
                fill="#ffd166"
                name="Pending"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </section>
      </>
    );

  if (mode === "profile")
    return (
      <>
        <div className="premium-profile-badge">
          <Crown size={17} />
          <span>
            <b>{memberPlan.name} member</b>
            <small>
              {memberPlan.discount}% rental discount ·{" "}
              {rewardPoints.toLocaleString("en-IN")} reward points
            </small>
          </span>
          <Link className="btn sm" to="/customer/membership">
            Manage plan
          </Link>
        </div>
        <ProfileForm
          customer={customer}
          updateProfile={updateProfile}
          changeCustomerPassword={changeCustomerPassword}
          toast={toast}
        />
      </>
    );

  if (mode === "active" || mode === "performance")
    return (
      <>
        <div className="customer-page-heading">
          <div>
            <span className="section-kicker">
              {mode === "active" ? "RENTAL DETAILS" : "BIKE HEALTH"}
            </span>
            <h2>
              {mode === "active" ? "My active rental" : "My bike performance"}
            </h2>
            <p className="muted">
              Bike readings and service history are sample operational records.
            </p>
          </div>
          {assignedBikes.length > 1 && (
            <select
              value={visibleBikeId}
              onChange={(event) => setSelectedBike(event.target.value)}
            >
              {assignedBikes.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.reg} · {entry.model}
                </option>
              ))}
            </select>
          )}
        </div>
        {bike ? (
          <>
            <div className="customer-bike-hero card">
              <div>
                <span className="section-kicker">{bike.brand}</span>
                <h2>{bike.model}</h2>
                <p>
                  {bike.reg} · {bike.location}
                </p>
                <Badge s={bike.status} />
              </div>
              <div className="customer-bike-stats">
                <span>
                  <BatteryCharging size={18} />
                  <b>{bike.battery}%</b>
                  <small>Battery charge</small>
                </span>
                <span>
                  <ShieldCheck size={18} />
                  <b>{bike.health}%</b>
                  <small>Battery health</small>
                </span>
                <span>
                  <Bike size={18} />
                  <b>{Number(bike.odo || 0).toLocaleString("en-IN")} km</b>
                  <small>Odometer</small>
                </span>
                <span>
                  <MapPin size={18} />
                  <b>~{Math.round(Number(bike.battery || 0) * 0.8)} km</b>
                  <small>Estimated range · demo</small>
                </span>
              </div>
            </div>
            {mode === "active" ? (
              <div className="customer-two-column">
                <div className="card">
                  <h3>Rental information</h3>
                  <p>
                    <b>Rental start:</b>{" "}
                    {bike.rentalStart ||
                      activeBookings.find(
                        (booking) => booking.bikeId === bike.id,
                      )?.pickup ||
                      "See booking details"}
                  </p>
                  <p>
                    <b>Rental expiry:</b>{" "}
                    {bike.rentalExpiry ||
                      activeBookings.find(
                        (booking) => booking.bikeId === bike.id,
                      )?.returnDate ||
                      "Not recorded"}
                  </p>
                  <p>
                    <b>Last maintenance:</b>{" "}
                    {repairs.find(
                      (repair) =>
                        repair.bikeReg === bike.reg &&
                        repair.status === "Completed",
                    )?.completedDate || "No maintenance record"}
                  </p>
                  <Link className="btn sm" to="/customer/payments">
                    <Wallet size={14} /> View rent balance
                  </Link>
                </div>
                <div className="card">
                  <h3>Manage rental</h3>
                  <label>New requested return date</label>
                  <input
                    type="date"
                    min={today()}
                    value={requestForm.date}
                    onChange={(event) =>
                      setRequestForm({
                        ...requestForm,
                        date: event.target.value,
                      })
                    }
                  />
                  <div className="row" style={{ marginTop: 12 }}>
                    <button
                      className="btn"
                      onClick={() => {
                        if (!requestForm.date)
                          return toast("Choose a requested return date");
                        addRequest("extension", {
                          bikeReg: bike.reg,
                          currentExpiry: bike.rentalExpiry || "",
                          requestedExpiry: requestForm.date,
                          details: `Extend rental to ${requestForm.date}`,
                        });
                      }}
                    >
                      Request rental extension
                    </button>
                    <Link className="btn" to="/customer/replacement">
                      Request bike replacement
                    </Link>
                  </div>
                  <p className="muted" style={{ marginTop: 12 }}>
                    Changes require Admin approval. Return and replacement
                    requests are not automatic bike transfers.
                  </p>
                </div>
              </div>
            ) : (
              <div className="customer-two-column">
                <div className="card">
                  <h3>Recent inspection history</h3>
                  {mineInspections
                    .filter((entry) => entry.bikeReg === bike.reg)
                    .slice(0, 10)
                    .map((entry) => (
                      <div className="customer-history-row" key={entry.id}>
                        <span>
                          {entry.date}
                          <small>
                            {entry.stage} · {entry.odo} km
                          </small>
                        </span>
                        <Badge
                          s={
                            entry.brakes === "Pass" && entry.tyres === "Pass"
                              ? "Completed"
                              : "Needs attention"
                          }
                        />
                        <span>
                          {entry.battery}% / {entry.health}%
                        </span>
                      </div>
                    ))}
                  {!mineInspections.some(
                    (entry) => entry.bikeReg === bike.reg,
                  ) && <Empty text="No inspection reports for this bike." />}
                </div>
                <div className="card">
                  <h3>Maintenance & usage history</h3>
                  {repairs
                    .filter(
                      (entry) =>
                        entry.bikeReg === bike.reg &&
                        entry.customerCid === customer.id,
                    )
                    .map((entry) => (
                      <div className="customer-history-row" key={entry.id}>
                        <span>
                          {entry.issue}
                          <small>{entry.reportedDate}</small>
                        </span>
                        <Badge s={entry.status} />
                      </div>
                    ))}
                  {mineTracking
                    .filter((entry) => entry.bikeReg === bike.reg)
                    .slice(0, 10)
                    .map((entry) => (
                      <div className="customer-history-row" key={entry.id}>
                        <span>
                          {entry.date.slice(0, 10)}
                          <small>
                            {entry.location} · {entry.note || "Daily reading"}
                          </small>
                        </span>
                        <span>
                          {entry.odo} km · {entry.battery}%
                        </span>
                      </div>
                    ))}
                  {!mineTracking.some(
                    (entry) => entry.bikeReg === bike.reg,
                  ) && (
                    <p className="muted">
                      No charging or usage updates recorded.
                    </p>
                  )}
                </div>
              </div>
            )}
            <div className="row" style={{ margin: "16px 0" }}>
              <Link className="btn green" to="/customer/service">
                <WrenchIcon /> Report a bike problem
              </Link>
              <Link className="btn" to="/customer/replacement">
                Request replacement
              </Link>
              <Link className="btn" to="/customer/pickup-return">
                Schedule pickup / return
              </Link>
            </div>
          </>
        ) : (
          <Empty text="No active rental is linked to this customer. Browse bikes or check your bookings." />
        )}
      </>
    );

  if (
    mode === "service" ||
    mode === "replacement" ||
    mode === "pickup-return"
  ) {
    const type =
      mode === "replacement"
        ? "replacement"
        : mode === "pickup-return"
          ? "pickup"
          : "service";
    const title =
      mode === "service"
        ? "Service & repair requests"
        : mode === "replacement"
          ? "Bike replacement"
          : "Pickup & return";
    return (
      <>
        <div className="customer-page-heading">
          <div>
            <span className="section-kicker">RENTAL SUPPORT</span>
            <h2>{title}</h2>
            <p className="muted">
              Requests are saved for Admin and operations review.
            </p>
          </div>
        </div>
        {mode === "service" ? (
          <form className="card operations-form" onSubmit={submitService}>
            <h3>Request service or roadside help</h3>
            <div className="customer-form-grid">
              <div>
                <label>Bike</label>
                <select
                  value={requestForm.bikeReg}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      bikeReg: event.target.value,
                    })
                  }
                >
                  <option value="">Select a bike</option>
                  {[
                    ...customerBikes,
                    ...bikes.filter((entry) =>
                      mineBookings.some(
                        (booking) => booking.bikeId === entry.id,
                      ),
                    ),
                  ].map((entry) => (
                    <option key={entry.id} value={entry.reg}>
                      {entry.reg} · {entry.model}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>Issue category</label>
                <select
                  value={requestForm.reason}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      reason: event.target.value,
                    })
                  }
                >
                  {[
                    "Battery",
                    "Motor / acceleration",
                    "Brakes",
                    "Tyres",
                    "Charging",
                    "Accident / breakdown",
                    "General service",
                    "Other",
                  ].map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>
            </div>
            <label>Describe the problem</label>
            <textarea
              rows={3}
              value={requestForm.details}
              onChange={(event) =>
                setRequestForm({ ...requestForm, details: event.target.value })
              }
              required
              placeholder="Include sounds, vibration, warning lights, or damage"
            />
            <div className="customer-form-grid">
              <div>
                <label>Preferred service date</label>
                <input
                  type="date"
                  min={today()}
                  value={requestForm.date}
                  onChange={(event) =>
                    setRequestForm({ ...requestForm, date: event.target.value })
                  }
                />
              </div>
              <label className="customer-checkbox">
                <input
                  type="checkbox"
                  checked={requestForm.emergency}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      emergency: event.target.checked,
                    })
                  }
                />{" "}
                Emergency roadside assistance
              </label>
            </div>
            <label>Damaged-bike photo URL or upload</label>
            <input
              type="text"
              placeholder="Image URL (optional)"
              value={requestForm.photo}
              onChange={(event) =>
                setRequestForm({ ...requestForm, photo: event.target.value })
              }
            />
            <input
              type="file"
              accept="image/*"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  setRequestForm({
                    ...requestForm,
                    photo: await compressPhoto(file),
                  });
                } catch (error) {
                  toast(error.message);
                }
              }}
            />
            <button className="btn green" style={{ marginTop: 12 }}>
              <Plus size={14} /> Submit service request
            </button>
          </form>
        ) : (
          <form
            className="card operations-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (
                !requestForm.bikeReg ||
                !requestForm.date ||
                !requestForm.location.trim()
              ) {
                toast("Choose your bike, requested date, and pickup location");
                return;
              }
              addRequest(type, {
                bikeReg: requestForm.bikeReg,
                reason:
                  requestForm.reason ||
                  (mode === "replacement"
                    ? "Replacement request"
                    : "Return request"),
                details: requestForm.details.trim(),
                requestedDate: requestForm.date,
                location: requestForm.location.trim(),
                odometer: requestForm.odometer,
                photo: requestForm.photo,
              });
              setRequestForm({
                bikeReg: "",
                reason: "",
                details: "",
                date: "",
                location: "",
                odometer: "",
                photo: "",
                emergency: false,
              });
            }}
          >
            <h3>
              {mode === "replacement"
                ? "Request another bike"
                : "Schedule a bike pickup / return"}
            </h3>
            <label>Bike</label>
            <select
              value={requestForm.bikeReg}
              onChange={(event) =>
                setRequestForm({ ...requestForm, bikeReg: event.target.value })
              }
              required
            >
              <option value="">Select a bike</option>
              {[
                ...customerBikes,
                ...bikes.filter((entry) =>
                  mineBookings.some((booking) => booking.bikeId === entry.id),
                ),
              ].map((entry) => (
                <option key={entry.id} value={entry.reg}>
                  {entry.reg} · {entry.model}
                </option>
              ))}
            </select>
            <label>Reason / request</label>
            <select
              value={requestForm.reason}
              onChange={(event) =>
                setRequestForm({ ...requestForm, reason: event.target.value })
              }
            >
              {(mode === "replacement"
                ? [
                    "Technical issue",
                    "Battery concern",
                    "Comfort / size",
                    "Other",
                  ]
                : ["Scheduled return", "Early pickup", "Rental end", "Other"]
              ).map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <div className="customer-form-grid">
              <div>
                <label>Preferred date</label>
                <input
                  type="date"
                  min={today()}
                  value={requestForm.date}
                  onChange={(event) =>
                    setRequestForm({ ...requestForm, date: event.target.value })
                  }
                  required
                />
              </div>
              <div>
                <label>Pickup / return location</label>
                <input
                  value={requestForm.location}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      location: event.target.value,
                    })
                  }
                  required
                  placeholder="Area or address"
                />
              </div>
            </div>
            {mode === "pickup-return" && (
              <>
                <label>Final odometer reading (km)</label>
                <input
                  type="number"
                  min="0"
                  value={requestForm.odometer}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      odometer: event.target.value,
                    })
                  }
                />
                <label>Bike condition / handover notes</label>
                <textarea
                  rows={3}
                  value={requestForm.details}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      details: event.target.value,
                    })
                  }
                />
                <label>Condition photo URL</label>
                <input
                  type="text"
                  value={requestForm.photo}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      photo: event.target.value,
                    })
                  }
                />
                <label>Or upload a condition photo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    try {
                      setRequestForm({
                        ...requestForm,
                        photo: await compressPhoto(file),
                      });
                    } catch (error) {
                      toast(error.message);
                    }
                  }}
                />
              </>
            )}
            {mode === "replacement" && (
              <>
                <label>Describe the replacement reason</label>
                <textarea
                  rows={3}
                  value={requestForm.details}
                  onChange={(event) =>
                    setRequestForm({
                      ...requestForm,
                      details: event.target.value,
                    })
                  }
                  required
                />
              </>
            )}
            <button className="btn green" style={{ marginTop: 12 }}>
              Submit request
            </button>
          </form>
        )}
        <h3 style={{ marginTop: 24 }}>Request history</h3>
        {[
          ...mineRequests.filter((entry) => entry.type === type),
          ...(mode === "service" ? mineRepairs : []),
        ].length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Bike</th>
                  <th>Request</th>
                  <th>Scheduled / estimate</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ...mineRequests.filter((entry) => entry.type === type),
                  ...(mode === "service" ? mineRepairs : []),
                ].map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.date || entry.reportedDate}</td>
                    <td>{entry.bikeReg}</td>
                    <td>{entry.reason || entry.issue}</td>
                    <td>
                      {entry.requestedDate ||
                        entry.estimatedCompletion ||
                        "Awaiting review"}
                    </td>
                    <td>
                      <Badge s={entry.status} />
                    </td>
                    <td>{entry.details || entry.issue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty text="No requests submitted yet." />
        )}
      </>
    );
  }

  if (mode === "complaints")
    return (
      <>
        <div className="customer-page-heading">
          <div>
            <span className="section-kicker">CUSTOMER SUPPORT</span>
            <h2>Customer complaints</h2>
            <p className="muted">
              Create a ticket and follow its status from your account.
            </p>
          </div>
        </div>
        <form className="card operations-form" onSubmit={submitComplaint}>
          <label>Category</label>
          <select
            value={complaintForm.category}
            onChange={(event) =>
              setComplaintForm({
                ...complaintForm,
                category: event.target.value,
              })
            }
          >
            {COMPLAINT_CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <label>Subject</label>
          <input
            value={complaintForm.subject}
            onChange={(event) =>
              setComplaintForm({
                ...complaintForm,
                subject: event.target.value,
              })
            }
            required
          />
          <label>Details</label>
          <textarea
            rows={4}
            value={complaintForm.details}
            onChange={(event) =>
              setComplaintForm({
                ...complaintForm,
                details: event.target.value,
              })
            }
            required
          />
          <label>Supporting image URL (optional)</label>
          <input
            type="text"
            value={complaintPhoto}
            onChange={(event) => setComplaintPhoto(event.target.value)}
          />
          <label>Or upload a supporting photo</label>
          <input
            type="file"
            accept="image/*"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              try {
                setComplaintPhoto(await compressPhoto(file));
              } catch (error) {
                toast(error.message);
              }
            }}
          />
          <button className="btn green" style={{ marginTop: 12 }}>
            Submit support ticket
          </button>
        </form>
        <h3 style={{ marginTop: 24 }}>My tickets</h3>
        {mineComplaints.length ? (
          <div className="grid">
            {mineComplaints.map((entry) => (
              <article className="card" key={entry.id}>
                <div className="row between">
                  <b>{entry.subject}</b>
                  <Badge s={entry.status} />
                </div>
                <p className="muted">
                  {entry.category} · {entry.date}
                </p>
                <p>{entry.details}</p>
                <button
                  className="btn sm"
                  onClick={() => {
                    setComplaints(
                      complaints.map((item) =>
                        item.id === entry.id
                          ? { ...item, escalationRequested: true }
                          : item,
                      ),
                    );
                    toast("Escalation request sent");
                  }}
                >
                  Request escalation
                </button>
              </article>
            ))}
          </div>
        ) : (
          <Empty text="No support tickets yet." />
        )}
      </>
    );

  if (mode === "notifications")
    return (
      <>
        <h2>Notifications & reminders</h2>
        <p className="muted">
          Booking, payment, KYC, repair, and request updates linked to your
          account.
        </p>
        {notifications.length ? (
          notifications.map((item) => (
            <div className="customer-notice card" key={item.id}>
              <span>
                <AlertTriangle size={15} />
              </span>
              <div>
                <b>{item.label}</b>
                <small>{item.date}</small>
              </div>
            </div>
          ))
        ) : (
          <Empty text="No new notifications." />
        )}
        {customerNotifications.some(
          (entry) => entry.customerCid === customer.id && !entry.read,
        ) && (
          <button
            className="btn"
            onClick={() =>
              setCustomerNotifications(
                customerNotifications.map((entry) =>
                  entry.customerCid === customer.id
                    ? { ...entry, read: true }
                    : entry,
                ),
              )
            }
          >
            Mark notifications read
          </button>
        )}
      </>
    );

  if (mode === "documents")
    return (
      <>
        <h2>My documents & agreements</h2>
        <p className="muted">
          Documents are saved only in this browser demo; upload only sample
          documents.
        </p>
        <div className="card operations-form">
          <h3>KYC documents</h3>
          <p>
            Verification status: <Badge s={customer.kyc || "Pending"} />
          </p>
          {["aadhaar", "licence", "pan"].map((key) => (
            <div key={key}>
              <label>
                {key === "licence" ? "Driving licence" : key.toUpperCase()}
              </label>
              <input
                type="text"
                placeholder="Document URL or reference"
                value={documentDraft[key] || customer[key] || ""}
                onChange={(event) =>
                  setDocumentDraft({
                    ...documentDraft,
                    [key]: event.target.value,
                  })
                }
              />
              <input
                type="file"
                accept="image/*"
                aria-label={`Upload ${key} document photo`}
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  try {
                    setDocumentDraft({
                      ...documentDraft,
                      [key]: await compressPhoto(file),
                    });
                  } catch (error) {
                    toast(error.message);
                  }
                }}
              />
            </div>
          ))}
          <div className="row" style={{ marginTop: 12 }}>
            <button
              className="btn"
              onClick={() => {
                updateProfile({
                  ...documentDraft,
                  kyc: "Pending",
                  kycSubmittedAt: today(),
                });
                toast("KYC documents submitted for review");
              }}
            >
              Submit documents for verification
            </button>
          </div>
          <h3 style={{ marginTop: 24 }}>Rental agreement and checklist</h3>
          <p>
            Customer: {customer.name} · ID {customer.id}
            <br />
            Rental terms: weekly billing, customer is responsible for safe
            usage, and return inspections are recorded at handover.
          </p>
          <button className="btn green" onClick={() => window.print()}>
            <FileText size={14} /> Print / save agreement
          </button>
          {mineBookings.map((booking) => (
            <div className="customer-history-row" key={booking.id}>
              <span>
                {booking.reg}
                <small>
                  {booking.pickup} – {booking.returnDate}
                </small>
              </span>
              <Badge s={booking.status} />
              <button className="btn sm" onClick={() => window.print()}>
                Print checklist
              </button>
            </div>
          ))}
          {minePayments.map((payment) => (
            <div className="customer-history-row" key={payment.id}>
              <span>
                {payment.id}
                <small>Payment receipt history · {payment.last}</small>
              </span>
              <b>{formatMoney(payment.paid)}</b>
              <button className="btn sm" onClick={() => window.print()}>
                Print receipt
              </button>
            </div>
          ))}
        </div>
      </>
    );

  if (mode === "rewards")
    return (
      <>
        <div className="customer-page-heading">
          <div>
            <span className="section-kicker">MEMBERSHIP</span>
            <h2>Offers & rewards</h2>
            <p className="muted">
              Earn 100 points for each completed rental. Your membership
              discount is applied automatically at checkout.
            </p>
          </div>
          <Link className="btn" to="/offers">
            Browse offers
          </Link>
        </div>
        <div className="delivery-metrics customer-metrics">
          <div className="card">
            <b>
              {rewardPoints}
            </b>
            <span className="muted">Loyalty points · demo</span>
          </div>
          <div className="card">
            <b>{memberPlan.name}</b>
            <span className="muted">Subscription plan</span>
          </div>
          <div className="card">
            <b>{customer.id}-REF</b>
            <span className="muted">Referral code</span>
          </div>
          <div className="card">
            <b>
              {
                customerRequests.filter(
                  (entry) =>
                    entry.customerCid === customer.id &&
                    entry.type === "referral",
                ).length
              }
            </b>
            <span className="muted">Referrals shared</span>
          </div>
        </div>
        <div className="grid">
          <article className="card">
            <h3>Refer a friend</h3>
            <p>
              Share your code: <b>{customer.id}-REF</b>
            </p>
            <button
              className="btn green"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(`${customer.id}-REF`);
                  toast("Referral code copied");
                } catch {
                  toast(`Your referral code is ${customer.id}-REF`);
                }
              }}
            >
              Copy referral code
            </button>
          </article>
          <article className="card">
            <h3>Available sample offer</h3>
            <p>
              EVHUB10 · 10% off a future weekly rental, subject to Admin
              approval.
            </p>
            <Badge s="Available" />
          </article>
        </div>
      </>
    );

  if (mode === "membership")
    return (
      <>
        <div className="customer-page-heading">
          <div>
            <span className="section-kicker">EVHUB MEMBERSHIP</span>
            <h2>Choose your ride plan</h2>
            <p className="muted">
              Member pricing is applied to new booking estimates. Plans are
              saved on this device for demo purposes.
            </p>
          </div>
          <span className="premium-current-plan">
            <Crown size={16} /> Current plan: {memberPlan.name}
          </span>
        </div>
        <div className="membership-grid">
          {Object.values(MEMBERSHIP_PLANS).map((plan) => {
            const current = plan.name === memberPlan.name;
            return (
              <article
                className={`membership-card${current ? " current" : ""}`}
                key={plan.name}
              >
                <div className="membership-card-title">
                  <Crown size={18} />
                  <span>
                    <small>MONTHLY PLAN</small>
                    <h3>{plan.name}</h3>
                  </span>
                </div>
                <p className="membership-price">
                  ₹{plan.price.toLocaleString("en-IN")}
                  <small> / month</small>
                </p>
                <ul>
                  <li>{plan.discount}% off rental charges</li>
                  <li>{plan.depositDiscount}% lower refundable deposit</li>
                  <li>{plan.freeMinutes} free ride minutes monthly</li>
                  <li>{plan.prioritySupport ? "Priority support" : "Standard support"}</li>
                  <li>{plan.priorityBooking ? "Priority bike booking" : "Standard booking"}</li>
                </ul>
                <button
                  type="button"
                  className={`btn${current ? "" : " primary"}`}
                  disabled={current}
                  onClick={() => subscribeToPlan(plan.name)}
                >
                  {current ? "Current plan" : `Choose ${plan.name}`}
                </button>
              </article>
            );
          })}
        </div>
        <section className="membership-rewards card">
          <div>
            <Crown size={20} />
            <span>
              <b>{rewardPoints.toLocaleString("en-IN")} reward points</b>
              <small>100 points are added for each completed rental.</small>
            </span>
          </div>
          <Link className="btn sm" to="/customer/rewards">
            View rewards
          </Link>
        </section>
      </>
    );

  if (mode === "feedback")
    return (
      <>
        <h2>Feedback & ratings</h2>
        <p className="muted">
          Rate your bike, handover, or service experience.
        </p>
        <form className="card operations-form" onSubmit={submitFeedback}>
          <label>Experience type</label>
          <select
            value={feedbackForm.category}
            onChange={(event) =>
              setFeedbackForm({ ...feedbackForm, category: event.target.value })
            }
          >
            {[
              "Bike condition",
              "Delivery experience",
              "Repair service",
              "Delivery person",
              "Customer support",
              "Suggestion",
            ].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <label>Rating</label>
          <select
            value={feedbackForm.rating}
            onChange={(event) =>
              setFeedbackForm({ ...feedbackForm, rating: event.target.value })
            }
          >
            {[5, 4, 3, 2, 1].map((item) => (
              <option key={item} value={item}>
                {item} / 5
              </option>
            ))}
          </select>
          <label>Comments / suggestions</label>
          <textarea
            rows={3}
            value={feedbackForm.comments}
            onChange={(event) =>
              setFeedbackForm({ ...feedbackForm, comments: event.target.value })
            }
            required
          />
          <button className="btn green" style={{ marginTop: 12 }}>
            Submit feedback
          </button>
        </form>
        <h3 style={{ marginTop: 24 }}>Feedback history</h3>
        {mineFeedback.map((entry) => (
          <div className="customer-history-row card" key={entry.id}>
            <span>
              {entry.category}
              <small>
                {entry.date} · {entry.comments}
              </small>
            </span>
            <b>{entry.rating} / 5</b>
          </div>
        ))}
      </>
    );

  if (mode === "support")
    return (
      <>
        <div className="customer-page-heading">
          <div>
            <span className="section-kicker">HELP & SAFETY</span>
            <h2>Help & support</h2>
            <p className="muted">
              Safety and emergency information for this demo.
            </p>
          </div>
        </div>
        <div className="grid">
          <article className="card">
            <h3>
              <ShieldCheck size={16} /> Safe riding
            </h3>
            <p>
              Wear a certified helmet, obey traffic rules, keep both hands on
              the handlebars, and park securely.
            </p>
          </article>
          <article className="card">
            <h3>
              <BatteryCharging size={16} /> Battery charging
            </h3>
            <p>
              Use the assigned charger, keep the battery dry, avoid damaged
              cables, and unplug when fully charged.
            </p>
          </article>
          <article className="card">
            <h3>
              <AlertTriangle size={16} /> Breakdown or accident
            </h3>
            <p>
              Move to a safe location first. For immediate danger contact local
              emergency services; then submit a service request.
            </p>
            <Link className="btn sm" to="/customer/service">
              Request roadside help
            </Link>
          </article>
          <article className="card">
            <h3>
              <Headphones size={16} /> Demo support contact
            </h3>
            <a href="tel:+919000000000">+91 90000 00000</a>
            <p className="muted">Sample contact only.</p>
          </article>
        </div>
        <section className="card operations-form">
          <h3>Message support (demo)</h3>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!message.trim()) return toast("Write a message");
              setCustomerMessages([
                {
                  id: `MSG-${Date.now()}`,
                  customerCid: customer.id,
                  text: message.trim(),
                  date: new Date().toISOString(),
                  status: "Sent",
                },
                ...customerMessages,
              ]);
              setMessage("");
              toast("Message saved for Admin follow-up");
            }}
          >
            <textarea
              rows={3}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="How can we help?"
            />
            <button className="btn green" style={{ marginTop: 10 }}>
              <MessageSquare size={14} /> Send message
            </button>
          </form>
          {mineMessages.slice(0, 10).map((entry) => (
            <div className="customer-history-row" key={entry.id}>
              <span>
                {entry.text}
                <small>{new Date(entry.date).toLocaleString()}</small>
              </span>
              <Badge s={entry.status} />
            </div>
          ))}
        </section>
      </>
    );

  if (mode === "payment-history")
    return (
      <>
        <h2>Payment history</h2>
        <p className="muted">
          Weekly bills, payment totals, due dates, and submitted payment proofs.
        </p>
        {minePayments.length ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Rental / bike</th>
                  <th>Weekly rent</th>
                  <th>Paid</th>
                  <th>Pending</th>
                  <th>Last paid</th>
                  <th>Next due</th>
                  <th>Overdue days</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {minePayments.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      {payment.id}
                      <br />
                      {payment.reg}
                    </td>
                    <td>{formatMoney(payment.weekly)}</td>
                    <td>{formatMoney(payment.paid)}</td>
                    <td>{formatMoney(payment.pending)}</td>
                    <td>{payment.last}</td>
                    <td>{payment.next}</td>
                    <td>
                      {payment.status === "Overdue"
                        ? overdueDays(payment.next)
                        : 0}
                    </td>
                    <td>
                      <Badge s={payment.status} />
                    </td>
                    <td>
                      <div className="row">
                        <button
                          className="btn sm"
                          onClick={() => {
                            setReportPayment(payment);
                            setProof("");
                          }}
                        >
                          Submit proof
                        </button>
                        <button
                          className="btn sm"
                          onClick={() =>
                            addRequest("correction", {
                              paymentId: payment.id,
                              details: "Please review this payment record",
                            })
                          }
                        >
                          Payment correction
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {minePayments.map((payment) =>
              (payment.history || []).map((entry, index) => (
                <div
                  className="customer-history-row"
                  key={`${payment.id}-${index}`}
                >
                  <span>
                    {entry.date}
                    <small>
                      {entry.method} · {entry.reference || payment.id}
                    </small>
                  </span>
                  <b>{formatMoney(entry.amount)}</b>
                  <button className="btn sm" onClick={() => window.print()}>
                    Print receipt
                  </button>
                </div>
              )),
            )}
          </div>
        ) : (
          <Empty text="No payment history for this account." />
        )}
        <div className="card operations-form">
          <h3>Security deposit</h3>
          {mineBookings.map((booking) => (
            <div key={booking.id} className="customer-history-row">
              <span>
                {booking.reg}
                <small>Deposit recorded on booking</small>
              </span>
              <b>{formatMoney(booking.deposit)}</b>
              <button
                className="btn sm"
                onClick={() =>
                  addRequest("refund", {
                    bookingId: booking.id,
                    amount: booking.deposit,
                    details: "Please review my deposit refund eligibility",
                  })
                }
              >
                Request refund
              </button>
            </div>
          ))}
          {!mineBookings.length && (
            <p className="muted">No booking deposit is recorded yet.</p>
          )}
        </div>
        {reportPayment && (
          <Modal
            title="Submit payment proof"
            onClose={() => setReportPayment(null)}
          >
            <p>
              {reportPayment.name} · {reportPayment.reg} · balance{" "}
              {formatMoney(reportPayment.pending)}
            </p>
            <label>Proof image URL</label>
            <input
              type="text"
              value={proof}
              onChange={(event) => setProof(event.target.value)}
            />
            <label>Upload proof image</label>
            <input
              type="file"
              accept="image/*"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  setProof(await compressPhoto(file));
                } catch (error) {
                  toast(error.message);
                }
              }}
            />
            {proof && (
              <img
                className="inspection-photo-preview"
                src={proof}
                alt="Payment proof preview"
              />
            )}
            <p className="muted">
              Payment proof is queued for Admin verification; no payment is
              processed.
            </p>
            <button className="btn green" onClick={savePaymentProof}>
              Submit proof
            </button>
          </Modal>
        )}
      </>
    );

  if (mode === "requests")
    return (
      <>
        <h2>Customer requests</h2>
        <p className="muted">
          Admin review queue for customer extensions, replacements, returns,
          refunds, and corrections.
        </p>
        {isAdmin ? (
          <div className="card tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Request</th>
                  <th>Bike / reference</th>
                  <th>Created</th>
                  <th>Details / proof</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {customerRequests.map((entry) => {
                  const proofRecord =
                    entry.type === "payment-proof"
                      ? payments
                          .find((payment) => payment.id === entry.paymentId)
                          ?.proofReports?.find(
                            (item) => item.id === entry.proofId,
                          )
                      : null;
                  return (
                    <tr key={entry.id}>
                      <td>
                        {entry.customerName}
                        <br />
                        <span className="muted">{entry.customerCid}</span>
                      </td>
                      <td>{REQUEST_LABELS[entry.type] || entry.type}</td>
                      <td>{entry.bikeReg || entry.paymentId || "—"}</td>
                      <td>{entry.date}</td>
                      <td>
                        {entry.details ||
                          entry.reason ||
                          entry.requestedDate ||
                          "—"}
                        {proofRecord?.proof && (
                          <>
                            <br />
                            <a
                              href={proofRecord.proof}
                              target="_blank"
                              rel="noreferrer"
                            >
                              View payment proof
                            </a>
                          </>
                        )}
                      </td>
                      <td>
                        <select
                          value={entry.status}
                          onChange={(event) =>
                            updateRequestStatus(entry, event.target.value)
                          }
                        >
                          <option>Submitted</option>
                          <option>Under Review</option>
                          <option>Approved</option>
                          <option>Scheduled</option>
                          <option>Rejected</option>
                          <option>Completed</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : currentRequests.length ? (
          currentRequests.map((entry) => (
            <div className="customer-history-row card" key={entry.id}>
              <span>
                {REQUEST_LABELS[entry.type] || entry.type}
                <small>
                  {entry.date} · {entry.details || entry.reason}
                </small>
              </span>
              <Badge s={entry.status} />
            </div>
          ))
        ) : (
          <Empty text="No requests submitted yet." />
        )}
      </>
    );

  return <Empty text="Customer portal page not found." />;
}

function WrenchIcon() {
  return <CalendarClock size={15} />;
}
