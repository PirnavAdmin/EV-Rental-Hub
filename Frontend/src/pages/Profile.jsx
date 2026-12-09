import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  Bike,
  Check,
  CircleUserRound,
  LogOut,
  ShieldCheck,
  UserRound,
  Zap,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { Badge } from "../components/ui";

export default function Profile() {
  const { user, customers, bookings, payments, updateProfile, logout, toast } =
    useApp();
  const [name, setName] = useState(user?.name || "");
  const customer = customers.find((entry) => entry.id === user?.cid);
  if (!user) return <Navigate to="/login" replace />;

  const save = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return toast("Enter your display name");
    updateProfile({ name: trimmed });
    toast("Profile updated on this device");
  };
  const myBookings = bookings.filter((booking) => booking.cid === user.cid);
  const myPayments = payments.filter((payment) => payment.cid === user.cid);

  return (
    <div className="rental-home inner-page">
      <nav className="nav rental-nav">
        <Link className="home-brand" to="/">
          <span className="brand-mark">
            <Zap size={19} fill="currentColor" />
          </span>
          <span>EV RENTAL HUB</span>
        </Link>
        <div className="rental-nav-links">
          <Link to="/">Home</Link>
          <Link to="/tariff">Tariff</Link>
          <Link to="/offers">Offers</Link>
        </div>
        <button
          className="btn primary nav-login"
          onClick={() => {
            logout();
            toast("Signed out");
          }}
        >
          <LogOut size={15} /> Sign out
        </button>
      </nav>
      <main className="profile-main">
        <header className="profile-heading">
          <span className="profile-avatar">
            <CircleUserRound size={32} />
          </span>
          <div>
            <span className="section-kicker">YOUR ACCOUNT</span>
            <h1>Profile & preferences</h1>
            <p>Review your demo account and rental activity.</p>
          </div>
        </header>
        <div className="profile-grid">
          <form className="profile-card profile-edit" onSubmit={save}>
            <div className="profile-card-heading">
              <UserRound size={18} />
              <h2>Personal details</h2>
            </div>
            <label htmlFor="profile-name">Display name</label>
            <input
              id="profile-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={70}
            />
            <div className="profile-readonly">
              <span>Account role</span>
              <b>{user.role}</b>
            </div>
            <div className="profile-readonly">
              <span>Customer ID</span>
              <b>{customer?.id || "Staff demo account"}</b>
            </div>
            {customer && (
              <div className="profile-readonly">
                <span>KYC status</span>
                <Badge s={customer.kyc} />
              </div>
            )}
            {customer?.mobile && (
              <div className="profile-readonly">
                <span>Demo phone</span>
                <b>{customer.mobile}</b>
              </div>
            )}
            <button type="submit" className="btn primary profile-save">
              <Check size={16} /> Save changes
            </button>
            <p className="profile-notice">
              Demo profile changes are saved in this browser only.
            </p>
          </form>
          <aside className="profile-activity">
            <div className="profile-card-heading">
              <Bike size={18} />
              <h2>Rental activity</h2>
            </div>
            <div className="activity-stat">
              <b>{myBookings.length}</b>
              <span>Booking requests</span>
            </div>
            {myBookings.length ? (
              myBookings.map((booking) => (
                <div className="profile-list-item" key={booking.id}>
                  <span>
                    <b>{booking.reg}</b>
                    <small>
                      {booking.weeks} week · {booking.purpose}
                    </small>
                  </span>
                  <Badge s={booking.status} />
                </div>
              ))
            ) : (
              <p className="profile-empty">
                No booking requests yet. Find a bike to get started.
              </p>
            )}
            <Link
              className="profile-action"
              to={`/${user.role === "customer" ? "customer" : user.role}`}
            >
              <span>Go to your dashboard</span>
              <ArrowRight size={16} />
            </Link>
          </aside>
          <aside className="profile-card profile-security">
            <ShieldCheck size={20} />
            <div>
              <h3>Demo account notice</h3>
              <p>
                This is a front-end demonstration. Profile, KYC, and payment
                information are sample data stored in your browser.
              </p>
              <span>
                {myPayments.length} sample payment record
                {myPayments.length === 1 ? "" : "s"} linked to this account
              </span>
            </div>
          </aside>
        </div>
      </main>
      <footer className="inner-footer">
        <span>EV RENTAL HUB · Demo account</span>
        <Link to="/">
          Return to home <ArrowRight size={14} />
        </Link>
      </footer>
    </div>
  );
}
