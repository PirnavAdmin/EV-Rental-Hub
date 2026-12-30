import { CancelBookingButton } from "../../components/BookingCancellation";
import { PaymentDetailsLink } from "./paymentSummary";
import { useEffect, useState } from "react";
import { apiFetch, customerConnection, getAuthToken } from "../../services/adminApi";
import { AssignedDriverDetails, DriverSelection } from "../../components/DriverSelection";
import { money } from "../../context/CustomerPaymentsContext";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, BatteryCharging, Bike as BikeIcon, CalendarDays, CheckCircle2, Clock3, CreditCard,
  Gauge, Headphones, MapPin, Moon, Navigation, Wrench, RefreshCcw, ShieldCheck, Sparkles, Sun, Sunrise, Truck, Wallet,
} from "lucide-react";
import { formatDate, shortDate, useApp } from "../../context/AppContext";
import { useCustomerDashboard } from "../../context/CustomerDashboard";
import { paidForBooking } from "../../utils/dashboardDataMapper";
import { StatCard, StatusBadge } from "../../components/ui";
import { BikeImage, useBikeDetails, useRentalFleet } from "../../components/bikes";
import { ChartCard, MonthlyBookingChart, RevenueChart } from "../../components/charts";
import { CopyButton } from "./features/CopyButton";
import { ActiveRentalCountdown } from "./features/ActiveRentalCountdown";
import { PickupHubCard } from "./features/PickupHubCard";
import { SavingsCalculator } from "./features/SavingsCalculator";
import { BatteryRangeEstimator } from "./features/BatteryRangeEstimator";
import { LowBatteryHubAlert } from "./features/LowBatteryHubAlert";
import { MonthlySpendSnapshot } from "./features/MonthlySpendSnapshot";
import { RecentlyViewedBikes } from "./features/RecentlyViewedBikes";
import { RideProgressBar } from "./features/RideProgressBar";
import { DashboardCustomizeMenu } from "./features/DashboardCustomizeMenu";
import { LastSearchShortcut } from "./features/LastSearchShortcut";
import { useDashboardPreferences } from "./features/useDashboardPreferences";
import { useRecentlyViewed } from "./features/useRecentlyViewed";
import { useFavoriteBikes } from "./features/useFavoriteBikes";
import "./features/CustomerFeatures.css";

const countHint = (value: number | null, singular: string, plural = singular + "s") =>
  value == null ? "Not provided by the API" : `${value} ${value === 1 ? singular : plural}`;

export default function CustomerOverview() {
  const { session, db } = useApp();
  const [showDrivers, setShowDrivers] = useState(false);
  const customerId = session?.role === "customer" ? session.userId : null;
  const { prefs, savePreferences, resetPreferences } = useDashboardPreferences(customerId);
  const { recentIds, clearRecent } = useRecentlyViewed(customerId);
  const { favoriteIds, toggleFavorite } = useFavoriteBikes(customerId);
  const { bikes: fleetBikes } = useRentalFleet();
  const validAreas = [...new Set([
    ...db.hubs.map((h) => h.area).filter(Boolean),
    ...fleetBikes.map((b) => b.area).filter(Boolean),
  ])];
  const navigate = useNavigate();
  const { dashboard, loading, refreshing, error, stale, updated, refresh } = useCustomerDashboard();
  const [term, setTerm] = useState<{plan:string; until?:string}>();
  useEffect(() => {
    const token = getAuthToken();
    setTerm(undefined);
    if (!token || !updated) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      apiFetch<{plan:string; until?:string}>("/customer/loyalty/term", {
        cache:"no-store", redirect:"error", signal:AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])
      }, {...customerConnection, token}).then(result => {
        if (!controller.signal.aborted && token === getAuthToken() && result?.plan) setTerm(result);
      }).catch(() => { /* Keep the profile summary if loyalty is unavailable. */ });
    }, 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [session?.userId, updated]);
  const activeDetails = useBikeDetails(dashboard?.activeRental?.bikeId, "rental");
  const activeBike = activeDetails.bike;
  const fullName = dashboard?.profile.name?.trim() || session?.name?.trim() || "rider";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const GreetingIcon = hour < 12 ? Sunrise : hour < 17 ? Sun : Moon;

  const header = (
    <div className="hero-greeting">
      <h1 style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
        <GreetingIcon
          size={28}
          aria-hidden="true"
          style={{
            color: hour < 12 ? "#f59e0b" : hour < 17 ? "#facc15" : "#fde047",
            flexShrink: 0,
          }}
        />
        <span>{greeting}, <span>{fullName}</span></span>
      </h1>
      <div className="greeting-actions">
        <button className="btn btn-ghost btn-sm" onClick={() => { refresh(); activeDetails.refresh(); }} disabled={refreshing || loading}>
          <RefreshCcw size={14} className={refreshing ? "spin" : ""} /> {refreshing ? "Refreshing" : "Refresh Dashboard"}
        </button>
        <Link to="/customer/browse" className="btn btn-primary btn-sm"><BikeIcon size={14} /> Browse bikes</Link>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate("/customer/support")}><Headphones size={14} /> Support</button>
        <DashboardCustomizeMenu
          prefs={prefs}
          onSave={savePreferences}
          onReset={resetPreferences}
        />
      </div>
    </div>
  );

  if (!dashboard) {
    return (
      <>
        {header}
        {loading ? (
          <>
            <p className="muted tiny" role="status">Loading your dashboard from the EV Rental Hub API…</p>
            <div className="stat-grid" aria-hidden="true">
              {[0, 1, 2, 3].map(card => (
                <div className="stat-card" key={card}>
                  <span className="stat-icon"><span className="img-skeleton" /></span>
                  <span className="stat-copy">
                    <span className="img-skeleton" style={{ display: "block", width: 78, height: 10 }} />
                    <span className="img-skeleton" style={{ display: "block", width: 110, height: 22, marginTop: 6 }} />
                  </span>
                </div>
              ))}
            </div>
            <div className="card card-pad" style={{ marginTop: 14 }} aria-hidden="true">
              <span className="img-skeleton" style={{ display: "block", width: 150, height: 12 }} />
              <span className="img-skeleton" style={{ display: "block", width: "70%", height: 18, marginTop: 10 }} />
              <span className="img-skeleton" style={{ display: "block", width: "100%", height: 92, marginTop: 12 }} />
            </div>
          </>
        ) : (
          <div className="card card-pad" role="alert">
            <div className="row" style={{ marginBottom: 6 }}>
              <span className="feature-icon" style={{ margin: 0, width: 32, height: 32 }}><AlertTriangle size={16} /></span>
              <strong style={{ fontSize: 12 }}>Dashboard unavailable</strong>
            </div>
            <p className="muted small" style={{ lineHeight: 1.6 }}>
              {error || "Your dashboard could not be loaded."} No figures are shown until the backend responds.
            </p>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn btn-primary btn-sm" onClick={refresh}><RefreshCcw size={14} /> Retry</button>
              <Link to="/customer/profile" className="btn btn-ghost btn-sm">My profile</Link>
              <Link to="/customer/support" className="btn btn-ghost btn-sm"><Headphones size={14} /> Support</Link>
            </div>
          </div>
        )}
      </>
    );
  }

  const { profile, activeRental: active, upcoming, recent, counts, payments, paymentTotals, charts, alerts, available } = dashboard;
  const membership = term ? {active: term.plan !== "None", plan: term.plan === "None" ? null : term.plan} : dashboard.membership;
  const end = term?.until ? new Date(term.until + "Z") : null;
  const renewal = end?.toLocaleDateString("en-IN", {timeZone:"Asia/Kolkata",dateStyle:"medium"});
  const paidOnActive = active ? paidForBooking(payments, active.id) : null;

  return (
    <>
      {header}
      <div className="between" style={{ marginBottom: 8 }}>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <span className="muted tiny">{updated ? `Last updated ${updated.toLocaleString("en-IN")}` : "Dashboard connected"}</span>
          <LastSearchShortcut validAreas={validAreas} />
        </div>
        {stale && <span className="status status-warning"><i /> Showing the last successful snapshot</span>}
      </div>
      {error && (
        <div className="form-error boxed" role="alert" style={{ marginBottom: 12 }}>
          {stale ? "Refresh failed. " : ""}{error}{" "}
          <button className="link-btn" onClick={refresh}>Retry</button>
        </div>
      )}

      <div className="stat-grid">
        <StatCard
          label="Active rentals"
          value={counts.active ?? "—"}
          icon={BikeIcon}
          accent="yellow"
          hint={counts.active == null ? "Not provided by the API"
            : active ? `${active.bikeName ?? active.bikeId ?? "Rental"}${active.end ? ` · until ${shortDate(active.end)}` : ""}`
            : "No active rental"}
          onClick={() => navigate("/customer/active")}
        />
        <StatCard
          label="Upcoming bookings"
          value={counts.upcoming ?? "—"}
          icon={CalendarDays}
          accent="blue"
          hint={counts.upcoming == null ? "Not provided by the API"
            : upcoming[0]?.start ? `Next pickup ${shortDate(upcoming[0].start)}`
            : "Nothing scheduled"}
          onClick={() => navigate("/customer/bookings")}
        />
        <StatCard
          label="Pending payments"
          value={paymentTotals.pendingAmount == null ? "—" : money(paymentTotals.pendingAmount)}
          icon={CreditCard}
          accent={paymentTotals.pendingCount ? "red" : "dark"}
          hint={countHint(paymentTotals.pendingCount, "pending payment")}
          onClick={() => navigate("/customer/payments")}
        />
        <StatCard
          label="Total paid"
          value={paymentTotals.totalPaid == null ? "—" : money(paymentTotals.totalPaid)}
          icon={Wallet}
          accent="green"
          hint={countHint(paymentTotals.paidCount, "successful payment")}
          onClick={() => navigate("/customer/payments")}
        />
      </div>

      {prefs.rideProgress && <RideProgressBar variant="compact" />}

      <div className="grid-main-side">
        <div>
          {active ? (
            <>
            <LowBatteryHubAlert
              battery={activeBike?.battery}
              ratedRange={activeBike?.range}
              fallbackHubId={active.hubId}
            />
            <div className="active-rental-card">
              <div className="between" style={{ position: "relative", zIndex: 1 }}>
                <div className="eyebrow">Active rental · {active.id} <CopyButton value={active.id} label="Booking ID" /></div>
                <StatusBadge status={active.status ?? "Active"} />
              </div>
              <div className="rental-main">
                <div>
                  <h3>{active.bikeName ?? active.bikeId ?? "Active rental"}</h3>
                  <div className="rental-meta">
                    {active.bikeId && <Link to={"/bikes/" + encodeURIComponent(active.bikeId)}>{active.bikeId} · Bike details</Link>}
                    {active.hubId && <span><MapPin size={10} /> Hub {active.hubId}</span>}
                    {active.end && <span><CalendarDays size={10} /> Return {formatDate(active.end)}</span>}
                    {active.plan && <span>{active.plan} plan</span>}
                  </div>
                  <div className="rental-stats">
                    <div><small>Plan</small><b>{active.plan ?? "—"}</b></div>
                    <div><small>Days left</small><b>{active.daysLeft == null ? "—" : `${active.daysLeft}`}</b></div>
                    <div><small>Rental amount</small><b>{money(active.amount)}</b></div>
                    <div><small>Paid</small><b>{money(paidOnActive)}</b></div>
                  </div>
                  <div className="rental-meters">
                    {active.daysLeft != null && active.durationDays != null && active.durationDays > 0 && (
                      <label>Rental period
                        <progress max={active.durationDays} value={Math.max(0, active.durationDays - active.daysLeft)} />
                      </label>
                    )}
                    {activeBike?.battery != null && (
                      <label>Battery {activeBike.battery}%
                        <progress max={100} value={activeBike.battery} />
                      </label>
                    )}
                  </div>
                  <div className="rental-actions">
                    <Link to={"/customer/active?id=" + encodeURIComponent(active.id)} className="btn btn-primary"><Gauge size={14} /> Manage rental</Link>
                    <Link to="/customer/bookings" state={{ detailsId: active.id }} className="btn btn-ghost">Booking details</Link>
                    {active.outstanding != null && active.outstanding > 0 && (
                      <Link to="/customer/payments" className="btn btn-ghost"><CreditCard size={14} /> Pay rent</Link>
                    )}
                    <Link to="/customer/tracking" className="btn btn-ghost"><Wrench size={14} /> Bike Service</Link>
                    <Link to="/customer/support" className="btn btn-ghost"><Headphones size={14} /> Report issue</Link>
                  </div>
                </div>
                <div className="rental-visual">
                  {activeBike?.image || active.bikeImage ? (
                    <BikeImage src={activeBike?.image || active.bikeImage || ""} alt={active.bikeName ?? "Bike"} />
                  ) : (
                    <div className="bike-image-fallback" role="img" aria-label="Bike image unavailable">
                      <BikeIcon size={54} strokeWidth={1.2} />
                      <span>{active.bikeName ?? "Bike"}</span>
                      <small>Image unavailable</small>
                    </div>
                  )}
                </div>
              </div>
              <ActiveRentalCountdown
                start={active.start}
                end={active.end}
                status={active.status}
                detailsTo={"/customer/active?id=" + encodeURIComponent(active.id)}
              />
              <div className="otp-banner" style={{ background: "rgba(255,255,255,.05)", borderColor: "rgba(250,204,21,.4)", marginTop: 12 }}>
                <div>
                  <small style={{ color: "#a1a1aa" }}>{active.driverId ? "Assigned driver" : "Handover OTP"}</small>
                  <b style={{ color: "#fff" }}>
                    {active.driverId ? active.driverName ?? active.driverId : active.otp ?? "Not assigned"}
                    {!active.driverId && active.otp && <CopyButton value={active.otp} label="OTP" />}
                  </b>
                </div>
                <div className="row">
                  {active.driverId ? <AssignedDriverDetails id={active.driverId} /> :
                    <Link to="/customer/drivers" className="text-link" style={{ color: "#facc15" }}><Truck size={11} /> Available drivers</Link>}
                  <Link to={"/customer/active?id=" + encodeURIComponent(active.id)} className="btn btn-ghost"><Gauge size={12} /> Rental details</Link>
                </div>
              </div>
              <PickupHubCard hubId={active.hubId} pickupDate={active.start ? formatDate(active.start) : null} compact />
              <BatteryRangeEstimator
                battery={activeBike?.battery}
                ratedRange={activeBike?.range}
                showTripChecker={false}
                compact
              />
              <p className="muted tiny" style={{ marginTop: 8 }}>
                {activeDetails.loading && "Loading bike details..."}
                {activeDetails.checking && "Checking bike availability... "}
                {activeDetails.availability && <>Bike status <StatusBadge status={activeDetails.displayStatus ?? "Unknown"}/> </>}
                {activeDetails.error && <button type="button" className="link-btn" onClick={activeDetails.refresh}>Retry bike details</button>}
                {activeBike && [activeBike.regNo, activeBike.area, activeBike.hubId,
                  activeBike.battery != null && activeBike.battery + "% battery",
                  activeBike.range != null && activeBike.range + " km estimated range"].filter(Boolean).join(" | ")}
              </p>
            </div>
            </>
          ) : (
            <>
            <div className="card"><div className="empty-state">
              <span className="empty-icon"><BikeIcon size={25} /></span>
              <h3>{available.bookings ? "Ready for Your Next Ride?" : "Active rentals unavailable"}</h3>
              <p>{available.bookings ? "Explore available electric bikes and choose a rental plan that fits your needs." : "The dashboard response did not include rental bookings."}</p>
              <div className="row" style={{ justifyContent: "center", flexWrap: "wrap" }}>
                <Link to="/customer/browse" className="btn btn-primary btn-sm">Browse available bikes <ArrowRight size={13} /></Link>
                <Link to="/customer/delivery-partners" className="btn btn-ghost btn-sm"><Truck size={13} /> Delivery Partners</Link>
                <Link to="/customer/hubs" className="btn btn-ghost btn-sm"><BatteryCharging size={13} /> Battery Hubs</Link>
              </div>
            </div></div>
            {prefs.recentlyViewed && (
              <div style={{ marginTop: 14 }}>
                <RecentlyViewedBikes
                  recentIds={recentIds}
                  bikes={fleetBikes}
                  favoriteIds={favoriteIds}
                  onToggleFavorite={toggleFavorite}
                  onClear={clearRecent}
                />
              </div>
            )}
            </>
          )}

          {prefs.quickActions && (
            <div className="card" style={{ marginTop: 14 }}>
            <div className="card-head"><div><h3>Quick actions</h3><p>Everything you need for today's ride</p></div></div>
            <div className="card-body">
              <div className="quick-actions">
                {[
                  { icon: BikeIcon, title: "Rent a bike", sub: "Browse the fleet", to: "/customer/browse" },
                  { icon: CalendarDays, title: "My bookings", sub: countHint(counts.total, "booking"), to: "/customer/bookings" },
                  { icon: Gauge, title: "Active rental", sub: active ? (active.end ? `Due ${shortDate(active.end)}` : active.plan ?? "In progress") : "No active ride", to: "/customer/active" },
                  { icon: Wallet, title: "Make a payment", sub: paymentTotals.pendingAmount == null ? "Payment history" : money(paymentTotals.pendingAmount), to: "/customer/payments" },
                  { icon: BatteryCharging, title: "Battery swap", sub: "Find a nearby hub", to: "/customer/hubs" },
                  { icon: Sparkles, title: "Membership", sub: membership.plan ?? "No plan yet", to: "/customer/membership" },
                  { icon: Truck, title: "Delivery Partners", sub: "Apps, incentives & peak hours", to: "/customer/delivery-partners" },
                  { icon: Headphones, title: "Help & Support", sub: "Swap, extend, invoice", to: "/customer/support" },
                  { icon: ShieldCheck, title: "KYC documents", sub: profile.kycStatus ?? "Status unavailable", to: "/customer/kyc" },
                ].map((a) => (
                  <button className="quick-action" key={a.title} onClick={() => navigate(a.to)}><span><a.icon size={15} /></span><div><b>{a.title}</b><small>{a.sub}</small></div></button>
                ))}
              </div>
            </div>
          </div>
          )}

          {prefs.recentBookings && (
            <div className="card" style={{ marginTop: 14 }}>
              <div className="card-head">
                <div>
                  <h3>Recent bookings</h3>
                  <p>
                    {counts.total == null ? "Bookings not provided by the API"
                      : `Completed ${counts.completed ?? "—"} · Cancelled ${counts.cancelled ?? "—"} · Total ${counts.total}`}
                  </p>
                </div>
                <Link to="/customer/bookings" className="link-btn">View all <ArrowRight size={11} /></Link>
              </div>
              <div className="card-body" style={{ padding: "4px 14px 10px" }}>
                {!available.bookings ? (
                  <p className="muted small" style={{ padding: "10px 0" }}>The dashboard response did not include bookings.</p>
                ) : recent.length ? recent.map((b) => (
                  <div className="rental-item" key={b.id}>
                    {b.bikeImage
                      ? <BikeImage src={b.bikeImage} alt={b.bikeName ?? "Bike"} />
                      : <span className="bike-image-fallback" aria-label="Bike image unavailable"><BikeIcon size={18} /></span>}
                    <div><strong>{b.bikeName ?? b.bikeId ?? "Bike"}</strong> <Link className="link-btn" to="/customer/bookings" state={{ detailsId: b.id }}>Details</Link> <CancelBookingButton booking={b} compact/><small>{b.id} · {b.start ? shortDate(b.start) : "—"} – {b.end ? shortDate(b.end) : "—"}</small></div>
                    <div style={{ textAlign: "right" }}><b>{money(b.amount)}</b><br /><StatusBadge status={b.status ?? "—"} /></div>
                  </div>
                )) : <p className="muted small" style={{ padding: "10px 0" }}>No bookings on this account yet.</p>}
              </div>
            </div>
          )}
        </div>

        <div className="stack">
          {prefs.membershipCard && (membership.active ? (
            <div className="membership-spotlight">
              <div className="eyebrow">Your membership</div>
              <h3>{membership.plan}</h3>
              <p>{end ? (end.getTime() - Date.now() <= 7 * 86400000 ? "Renew soon · " : "Term ends ") + renewal : "Open Membership for plan details and renewal options."}</p>
              <div className="between"><span className="mini-tag" style={{ background: "rgba(17,17,17,.1)", color: "#3f3200" }}>Active</span><Link to="/customer/membership" className="btn btn-secondary btn-sm">Manage</Link></div>
            </div>
          ) : (
            <div className="membership-spotlight">
              <div className="eyebrow">Membership</div><h3>{end ? "Membership expired" : "Explore rider benefits"}</h3><p>{end ? "Your term ended on " + renewal : "Compare plans and eligible rental credits."}</p>
              <Link to="/customer/membership" className="btn btn-secondary btn-sm">View plans <ArrowRight size={12} /></Link>
            </div>
          ))}

          <div className="card">
            <div className="card-head"><div><h3>Upcoming</h3><p>Returns & delivery slots</p></div><Clock3 size={15} className="muted" /></div>
            <div className="card-body">
              {active?.end && (
                <div className="upcoming-item">
                  <div className="date-block"><b>{new Date(active.end + "T00:00:00").getDate()}</b><small>{new Date(active.end + "T00:00:00").toLocaleDateString("en-IN", { month: "short" })}</small></div>
                  <div><strong>Return {active.bikeName ?? active.bikeId ?? "bike"}</strong><small>{active.fulfilment ?? "Handover"}{active.hubId ? ` · Hub ${active.hubId}` : ""}</small></div>
                  <StatusBadge status="Upcoming" />
                </div>
              )}
              {upcoming.map((b) => (
                <div className="upcoming-item" key={b.id}>
                  <div className="date-block">
                    <b>{b.start ? new Date(b.start + "T00:00:00").getDate() : "—"}</b>
                    <small>{b.start ? new Date(b.start + "T00:00:00").toLocaleDateString("en-IN", { month: "short" }) : ""}</small>
                  </div>
                  <div><strong>Pickup {b.bikeName ?? b.bikeId ?? "bike"}</strong><small>{b.fulfilment ?? "Booking"} · {b.id}</small></div>
                  <div><StatusBadge status={b.status ?? "Upcoming"} /><CancelBookingButton booking={b} compact/></div>
                </div>
              ))}
              {!active && !upcoming.length && (
                <p className="muted small">
                  {available.bookings ? "Nothing scheduled. Your next booking will appear here." : "Upcoming rentals are not included in the dashboard response."}
                </p>
              )}
              <Link to="/customer/drivers" className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 9 }}><Navigation size={13} /> View available drivers</Link>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div><h3>Account updates</h3><p>Derived from your rental and payment records</p></div><Link to="/customer/notifications" className="link-btn">All</Link></div>
            <div className="card-body">
              {alerts.length ? alerts.map((alert) => (
                <div className="activity-item" key={alert.id}>
                  <span className={`activity-icon ${alert.kind === "payment" || alert.kind === "warning" ? "yellow" : "green"}`}><CheckCircle2 size={13} /></span>
                  <div className="activity-copy"><strong>{alert.title}</strong><p>{alert.body}</p>{alert.date && <small>{formatDate(alert.date)}</small>}</div>
                </div>
              )) : <p className="muted small">No account updates right now.</p>}
            </div>
          </div>

          <div className="card card-pad">
            <div className="between" style={{ marginBottom: 7 }}>
              <strong style={{ fontSize: 11.5 }}>Payment summary</strong>
              <Link className="link-btn" to="/customer/payments">Details <ArrowRight size={11} /></Link>
            </div>
            <div className="detail-list">
              <div><span>Total paid</span><b>{money(paymentTotals.totalPaid)}</b></div>
              <div><span>Pending</span><b>{money(paymentTotals.pendingAmount)}</b></div>
              <div><span>Payments marked refunded</span><b>{paymentTotals.refundedCount ?? "-"}</b></div>
              <div><span>Security deposit</span><b>{money(paymentTotals.depositHeld)}</b></div>
              <div><span>Next due date</span><b>Unavailable</b></div>
            </div>
            {!available.payments && <p className="muted tiny" style={{ marginTop: 6 }}>Payments were not included in the dashboard response.</p>}
            {available.payments && (
              <>
                <h4>Recent transactions</h4>
                {!payments.length && <p className="muted small">No transactions yet.</p>}
                {payments.slice().sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 4).map(payment => (
                  <div className="between" key={payment.id}>
                    <span className="small">{payment.date ? formatDate(payment.date) : payment.id} · {payment.status ?? "—"}</span>
                    <b className="small">{money(payment.amount)}</b>
                    <PaymentDetailsLink id={payment.id}/>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>

      {prefs.driversPanel && (showDrivers ? <DriverSelection compact /> : (
        <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 14 }} onClick={() => setShowDrivers(true)}>
          <Truck size={15} /> Show available drivers
        </button>
      ))}

      {prefs.activityCharts && (
        <div className="grid-2" style={{ marginTop: 14 }}>
          <ChartCard title="Monthly booking activity" subtitle="Your bookings by start month">
            {charts.bookingActivity.length
              ? <MonthlyBookingChart data={charts.bookingActivity} />
              : <p className="muted small" style={{ padding: "12px 0" }}>{available.bookings ? "No dated bookings to chart yet." : "Bookings were not included in the dashboard response."}</p>}
          </ChartCard>
          <ChartCard title="Payment history" subtitle="Confirmed payments by month">
            {charts.paymentHistory.length
              ? <RevenueChart compact data={charts.paymentHistory.map((point) => ({ month: point.month, revenue: point.value }))} label="Paid" />
              : <p className="muted small" style={{ padding: "12px 0" }}>{available.payments ? "No confirmed payments to chart yet." : "Payments were not included in the dashboard response."}</p>}
          </ChartCard>
        </div>
      )}

      {prefs.monthlySpending && <MonthlySpendSnapshot />}

      {prefs.savingsCalculator && <SavingsCalculator />}

      <div className="grid-3" style={{ marginTop: 14 }}>
        {[
          {
            icon: ShieldCheck, title: "KYC status",
            text: profile.kycStatus === "Verified" ? "Verified — you're ready to ride." : "Complete KYC to unlock all rentals.",
            to: "/customer/kyc", action: profile.kycStatus ?? "Unavailable",
          },
          {
            icon: Sparkles, title: "Membership",
            text: membership.active ? `${membership.plan} is active on your account.` : "Choose a plan to save on every rental.",
            to: "/customer/membership", action: membership.plan ?? "No plan",
          },
          {
            icon: Headphones, title: "Need help?",
            text: "Raise a request or contact the support desk.",
            to: "/customer/support", action: "Support",
          },
        ].map((card) => (
          <button className="card card-pad" key={card.title} style={{ textAlign: "left" }} onClick={() => navigate(card.to)}>
            <div className="row" style={{ marginBottom: 7 }}>
              <span className="feature-icon" style={{ margin: 0, width: 31, height: 31 }}><card.icon size={15} /></span>
              <strong style={{ fontSize: 11.5 }}>{card.title}</strong>
              <StatusBadge status={String(card.action)} />
            </div>
            <p className="muted tiny" style={{ lineHeight: 1.5 }}>{card.text}</p>
          </button>
        ))}
      </div>

      <div className="info-strip" style={{ marginTop: 14 }}>
        <ShieldCheck size={14} />
        <span>
          Live account data{updated ? ` · synced ${updated.toLocaleString("en-IN")}` : ""}. Battery and range are shown when supplied by the bike catalogue.
        </span>
      </div>
    </>
  );
}
