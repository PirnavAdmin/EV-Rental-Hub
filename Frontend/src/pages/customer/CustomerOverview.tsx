import { DriverSelection } from "../../components/DriverSelection";
import { money, useCustomerPayments } from "../../context/CustomerPaymentsContext";
import { PaymentTrend } from "./paymentSummary";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarDays, CheckCircle2, Clock3, CreditCard, Gauge, Gift, Headphones,
  KeyRound, Leaf, MapPin, Navigation, Route, ShieldCheck, Sparkles, Star, Wallet,
} from "lucide-react";
import { currency, formatDate, useApp, shortDate } from "../../context/AppContext";
import { BatteryRing, ProgressBar, StatCard, StatusBadge } from "../../components/ui";
import { BikeImage } from "../../components/bikes";
import { ChartCard, BookingsBar } from "../../components/charts";

export default function CustomerOverview() {
  const { db, session } = useApp();
  const navigate = useNavigate();
  const customer = db.customers.find((c) => c.id === session?.userId) || db.customers[0];
  const bookings = db.bookings.filter((b) => b.customerId === customer.id);
  const active = bookings.find((b) => b.status === "Active");
  const activeBike = db.bikes.find((b) => b.id === active?.bikeId);
  const upcoming = bookings.filter((b) => b.status === "Upcoming");
  const { pending, pendingAmount, classified, bookingPaid } = useCustomerPayments();
  const hub = db.hubs.find((h) => h.id === active?.hubId);
  const notifications = db.notifications.filter((n) => n.audience === "all" || n.audience === "customer").slice(0, 4);
  const recent = [...bookings].slice(0, 4);
  const member = db.membershipPlans.find((m) => m.name === customer.membership);
  const points = customer.trips * 120 + 250;

  return (
    <>
      <div className="hero-greeting">
        <div>
          <div className="eyebrow">Rider dashboard · {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</div>
          <h1>Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, <span>{customer.name.split(" ")[0]}</span></h1>
          <p>Here's your electric journey at a glance. Battery, bookings and payments — all in one place.</p>
        </div>
        <div className="greeting-actions">
          <Link to="/customer/browse" className="btn btn-primary btn-sm"><BikeIcon size={14} /> Browse bikes</Link>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate("/customer/support")}><Headphones size={14} /> Support</button>
        </div>
      </div>
      <div className="stat-grid">
        <StatCard label="Active rentals" value={active ? active.bikeName : "No active rental"} icon={BikeIcon} accent="yellow" hint={active ? `Until ${shortDate(active.end)}` : "Book a bike to start"} onClick={() => navigate("/customer/active")} />
        <StatCard label="Battery health" value={activeBike ? `${activeBike.battery}%` : "—"} icon={BatteryCharging} accent="green" delta={activeBike ? "+2.4%" : undefined} hint={activeBike ? `${activeBike.range} km range` : "No bike assigned"} />
        <StatCard label="Pending payments" value={money(pendingAmount)} icon={CreditCard} accent={pending.length ? "red" : "dark"} hint={classified ? pending.length + " pending" : "See payment history"} onClick={() => navigate("/customer/payments")} />
        <StatCard label="Reward points" value={points.toLocaleString("en-IN")} icon={Gift} accent="blue" delta="+250" hint="This month" onClick={() => navigate("/customer/rewards")} />
      </div>

      <div className="grid-main-side">
        <div>
          {active ? (
            <div className="active-rental-card">
              <div className="between" style={{ position: "relative", zIndex: 1 }}>
                <div className="eyebrow">Active rental · {active.id}</div>
                <StatusBadge status={active.status} />
              </div>
              <div className="rental-main">
                <div>
                  <h3>{active.bikeName}</h3>
                  <div className="rental-meta">
                    <span>{activeBike?.regNo}</span>
                    <span><MapPin size={10} /> {activeBike?.area}</span>
                    <span><CalendarDays size={10} /> Return {formatDate(active.end)}</span>
                  </div>
                  <div className="rental-stats">
                    <div><small>Battery</small><b style={{ color: activeBike && activeBike.battery > 50 ? "#4ade80" : "#facc15" }}>{activeBike?.battery || 0}%</b></div>
                    <div><small>Range left</small><b>{activeBike?.range || 0} km</b></div>
                    <div><small>Plan</small><b>{active.plan}</b></div>
                    <div><small>Paid</small><b>{money(bookingPaid(active.id))}</b></div>
                  </div>
                  <div className="rental-actions">
                    <Link to="/customer/active" className="btn btn-primary"><Gauge size={14} /> Manage rental</Link>
                    <Link to="/customer/tracking" className="btn btn-ghost"><Navigation size={14} /> Available drivers</Link>
                    <Link to="/customer/support" className="btn btn-ghost"><Headphones size={14} /> Report issue</Link>
                  </div>
                </div>
                <div className="rental-visual">
                  <BikeImage src={active.bikeImage} alt={active.bikeName} />
                  <BatteryRing value={activeBike?.battery || 0} size={76} label="Battery" />
                </div>
              </div>
              <div className="otp-banner" style={{ background: "rgba(255,255,255,.05)", borderColor: "rgba(250,204,21,.4)", marginTop: 12 }}>
                <div><small style={{ color: "#a1a1aa" }}>Handover OTP for return</small><b style={{ color: "#fff" }}>{active.otp}</b></div>
                <div className="row"><span className="text-link" style={{ color: "#facc15" }}><KeyRound size={11} /> Demo handover code</span><Link to="/customer/tracking" className="btn btn-ghost"><Route size={12} /> Driver details</Link></div>
              </div>
            </div>
          ) : (
            <div className="card"><div className="empty-state">
              <span className="empty-icon"><BikeIcon size={25} /></span><h3>No active rental right now</h3><p>Pick a bike from the fleet and your ride details will appear here.</p><Link to="/customer/browse" className="btn btn-primary btn-sm">Browse available bikes <ArrowRight size={13} /></Link>
            </div></div>
          )}
          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-head"><div><h3>Quick actions</h3><p>Everything you need for today's ride</p></div></div>
            <div className="card-body">
              <div className="quick-actions">
                {[
                  { icon: BikeIcon, title: "Rent a bike", sub: "Browse the fleet", to: "/customer/browse" },
                  { icon: BatteryCharging, title: "Swap battery", sub: "Find a nearby hub", to: "/customer/hubs" },
                  { icon: Wallet, title: "Pending payments", sub: money(pendingAmount), to: "/customer/payments" },
                  { icon: CalendarDays, title: "Schedule return", sub: active ? `Due ${shortDate(active.end)}` : "No active ride", to: "/customer/active" },
                  { icon: KeyRound, title: "KYC documents", sub: customer.kycStatus, to: "/customer/kyc" },
                  { icon: Sparkles, title: "Membership", sub: member ? `${member.name} active` : "No plan yet", to: "/customer/membership" },
                  { icon: Headphones, title: "Raise a request", sub: "Swap, extend, invoice", to: "/customer/requests" },
                  { icon: Gift, title: "Rewards", sub: `${points} points`, to: "/customer/rewards" },
                ].map((a) => (
                  <button className="quick-action" key={a.title} onClick={() => navigate(a.to)}><span><a.icon size={15} /></span><div><b>{a.title}</b><small>{a.sub}</small></div></button>
                ))}
              </div>
            </div>
          </div>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-head"><div><h3>Recent bookings</h3><p>Your last {recent.length} rentals</p></div><Link to="/customer/bookings" className="link-btn">View all <ArrowRight size={11} /></Link></div>
            <div className="card-body" style={{ padding: "4px 14px 10px" }}>
              {recent.length ? recent.map((b) => (
                <div className="rental-item" key={b.id}>
                  <BikeImage src={b.bikeImage} alt={b.bikeName} />
                  <div><strong>{b.bikeName}</strong><small>{b.id} · {shortDate(b.start)} – {shortDate(b.end)}</small></div>
                  <div style={{ textAlign: "right" }}><b>{currency(b.amount)}</b><br /><StatusBadge status={b.status} /></div>
                </div>
              )) : <p className="muted small" style={{ padding: "10px 0" }}>No bookings yet.</p>}
            </div>
          </div>
        </div>
        <div className="stack">
          {member ? (
            <div className="membership-spotlight">
              <div className="eyebrow">Your membership</div>
              <h3>{member.name} · active</h3>
              <p>{member.discount}. {member.perks[0]} is applied automatically at checkout.</p>
              <div className="between"><span className="mini-tag" style={{ background: "rgba(17,17,17,.1)", color: "#3f3200" }}>Renews monthly</span><Link to="/customer/membership" className="btn btn-secondary btn-sm">Manage</Link></div>
            </div>
          ) : (
            <div className="membership-spotlight">
              <div className="eyebrow">Membership</div><h3>Make every ride cost less</h3><p>Join Ride+ and save 10% on rentals with priority battery swaps.</p>
              <Link to="/customer/membership" className="btn btn-secondary btn-sm">View plans <ArrowRight size={12} /></Link>
            </div>
          )}
          <div className="card">
            <div className="card-head"><div><h3>Upcoming</h3><p>Returns & delivery slots</p></div><Clock3 size={15} className="muted" /></div>
            <div className="card-body">
              {active && (
                <div className="upcoming-item">
                  <div className="date-block"><b>{new Date(active.end).getDate()}</b><small>{new Date(active.end).toLocaleDateString("en-IN", { month: "short" })}</small></div>
                  <div><strong>Return {active.bikeName}</strong><small>{active.fulfilment} · {hub?.name}</small></div>
                  <StatusBadge status="Upcoming" />
                </div>
              )}
              {upcoming.map((b) => (
                <div className="upcoming-item" key={b.id}><div className="date-block"><b>{new Date(b.start).getDate()}</b><small>{new Date(b.start).toLocaleDateString("en-IN", { month: "short" })}</small></div><div><strong>Pickup {b.bikeName}</strong><small>{b.fulfilment} · {b.id}</small></div><StatusBadge status="Upcoming" /></div>
              ))}
              {!active && !upcoming.length && <p className="muted small">Nothing scheduled. Your next booking will appear here.</p>}
              <Link to="/customer/tracking" className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 9 }}><Navigation size={13} /> View available drivers</Link>
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div><h3>Ride activity</h3><p>Notifications & updates</p></div><Link to="/customer/notifications" className="link-btn">All</Link></div>
            <div className="card-body">
              {notifications.map((n) => (
                <div className="activity-item" key={n.id}>
                  <span className={`activity-icon ${n.type === "Rental" ? "yellow" : "green"}`}><CheckCircle2 size={13} /></span>
                  <div className="activity-copy"><strong>{n.title}</strong><p>{n.body}</p><small>{n.time}</small></div>
                </div>
              ))}
            </div>
          </div>
          <div className="card card-pad">
            <div className="between" style={{ marginBottom: 7 }}><strong style={{ fontSize: 11.5 }}>Monthly riding</strong><span className="chip">{bookings.length} trips</span></div>
            <ProgressBar value={Math.min(100, bookings.length * 14)} tone="yellow" label={`${bookings.length * 14}% of goal`} />
            <div className="info-strip" style={{ marginTop: 11 }}><LeafIcon /><span>You've avoided an estimated <b>18.4 kg of CO₂</b> with electric rides this month.</span></div>
          </div>
        </div>
      </div>
      <DriverSelection compact />
      <div className="grid-2" style={{ marginTop: 14 }}>
        <ChartCard title="Weekly ride activity" subtitle="All customer bookings · demo dataset"><BookingsBar height={200} /></ChartCard>
        <ChartCard title="Payment trend" subtitle="Paid by month"><PaymentTrend /></ChartCard>
      </div>
      <div className="grid-3" style={{ marginTop: 14 }}>
        {[
          { icon: ShieldCheck, title: "KYC status", text: customer.kycStatus === "Verified" ? "Verified — you're ready to ride." : "Complete KYC to unlock all rentals.", to: "/customer/kyc", action: customer.kycStatus },
          { icon: Headphones, title: "Need help?", text: "Raise a request or chat with our demo support desk.", to: "/customer/support", action: "24h response" },
          { icon: Star, title: "Rate your ride", text: "Tell us how the last rental felt and earn 50 points.", to: "/customer/feedback", action: "+50 points" },
        ].map((c) => (
          <button className="card card-pad" key={c.title} style={{ textAlign: "left" }} onClick={() => navigate(c.to)}>
            <div className="row" style={{ marginBottom: 7 }}><span className="feature-icon" style={{ margin: 0, width: 31, height: 31 }}><c.icon size={15} /></span><strong style={{ fontSize: 11.5 }}>{c.title}</strong><StatusBadge status={String(c.action)} /></div>
            <p className="muted tiny" style={{ lineHeight: 1.5 }}>{c.text}</p>
          </button>
        ))}
      </div>
      <div style={{ marginTop: 14 }}><DemoFooter /></div>
    </>
  );
}

function LeafIcon() {
  return <Leaf size={15} style={{ color: "var(--green)" }} />;
}
function DemoFooter() {
  return (
    <div className="demo-notice compact"><ShieldCheck size={13} /><span>Rider demonstration data · OTP, GPS and KYC are simulated. Your demo state is stored locally in this browser.</span></div>
  );
}


