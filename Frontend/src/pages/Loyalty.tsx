import { useEffect, useState, useRef } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Award,
  BatteryCharging,
  Bike,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Crown,
  Gift,
  HelpCircle,
  History,
  Info,
  MessageCircle,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { PageHeader, Modal, Field, TableSkeleton } from "../components/ui";
import {
  apiFetch,
  customerConnection,
  getAuthToken,
} from "../services/adminApi";
import { rupees, message } from "../services/bikeService";
import {
  AdminReferralDashboard,
  buildWhatsAppMessage,
  type CalculatorBike,
  type ReferralSummary,
} from "./ReferralWidgets";
import "./customer/features/CustomerFeatures.css";
import "./loyalty.css";

type RewardTask = {
  id: string;
  title: string;
  description: string;
  rewardAmount: number;
  frequency: string;
  current: number;
  target: number;
  status: "Not Started" | "In Progress" | "Completed" | "Reward Credited";
  actionLabel: string;
  actionRoute: string;
};

type RewardHistoryRow = {
  id: string;
  dateUtc: string;
  activity: string;
  amount: number;
  direction: "Earned" | "Redeemed" | "Reversed";
  status: string;
};

type RewardOverview = {
  availableRewards: number;
  totalEarned: number;
  rewardsUsed: number;
  friendsInvited: number;
  successfulReferrals: number;
  pendingReferrals: number;
  maxDiscountPerBooking: number;
  tasks: RewardTask[];
  history: RewardHistoryRow[];
};

type Plan = {
  name: string;
  price: number;
  discount: string;
  period: string;
  perks: string[];
  popular?: boolean;
};
type Entry = {
  id: string;
  benefit: string;
  previous: string;
  fee: number;
  status: string;
  points: number;
  created: string;
  processed?: string;
};
type Wallet = {
  revision: number;
  code: string;
  linked: boolean;
  canRefer: boolean;
  plan: string;
  until?: string;
  ride: number;
  swap: number;
  referral: number;
  balance: {
    trips: number;
    available: number;
    earned: number;
    invites: { id: string; linked: string; qualified: boolean; maskedName?: string; lifecycleStage?: string }[];
  };
  plans: Plan[];
  history: Entry[];
  offers: { title: string; discount: string; code: string; detail?: string; color?: string }[];
  credits: { label: string; booking: string; bike: string; amount: number }[];
  referralSummary?: ReferralSummary;
  rewardOverview?: RewardOverview;
  calculatorBikes?: CalculatorBike[];
};
type Queue = { name: string; entry: Entry }[];
type Action = {
  title: string;
  description: string;
  body: object;
  path?: string;
  verify?: boolean;
};
const date = (value: string) =>
  new Date(value + "Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
async function request<T>(
  admin: boolean,
  path = "",
  body?: object,
  signal?: AbortSignal,
) {
  const token = getAuthToken();
  if (!token) throw Error("Please sign in again.");
  const result = await apiFetch<T>(
    (admin ? "/admin" : "/customer") + "/loyalty" + path,
    {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
        : AbortSignal.timeout(20000),
    },
    { ...customerConnection, token },
  );
  if (!result || typeof result !== "object" || getAuthToken() !== token)
    throw Error("Loyalty service unavailable.");
  return result;
}

export default function Loyalty({
  page,
}: {
  page: "membership" | "offers" | "rewards" | "admin";
}) {
  const admin = page === "admin";
  const [wallet, setWallet] = useState<Wallet>(),
    [queue, setQueue] = useState<Queue>(),
    [version, refresh] = useState(0),
    [error, setError] = useState(""),
    [action, setAction] = useState<Action>(),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [adminTab, setAdminTab] = useState<"queue" | "analytics" | "ledger" | "settings">("queue"),
    [offerCategory, setOfferCategory] = useState("All"),
    [showAllHistory, setShowAllHistory] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    const ctrl = new AbortController();
    setError("");
    const timer = setTimeout(() => {
      request<Wallet | Queue>(admin, "", undefined, ctrl.signal)
        .then((result) => {
          if (ctrl.signal.aborted) return;
          if (Array.isArray(result)) setQueue(result);
          else if (result.balance) setWallet(result);
          else throw Error("Loyalty service unavailable.");
        })
        .catch((e) => {
          if (!ctrl.signal.aborted) setError(message(e));
        });
    }, 0);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [admin, version]);
  function ask(next: Action) {
    setError("");
    setNotice("");
    setAction(next);
  }
  async function submit(form: HTMLFormElement) {
    if (!action || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await request(admin, action.path, {
        ...action.body,
        revision: wallet?.revision,
        ...(action.verify
          ? { reference: new FormData(form).get("verification") }
          : {}),
      });
      setAction(undefined);
      setNotice("Saved. Check your updated activity below.");
      setWallet(undefined);
      setQueue(undefined);
      refresh((x) => x + 1);
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function share(code: string, invite = false) {
    try {
      if (invite && navigator.share)
        await navigator.share({
          title: "EV Rental Hub",
          text:
            "Enter " +
            code +
            " in Rewards before your first EV Rental Hub booking.",
          url: location.origin + location.pathname + "#/customer/rewards",
        });
      else {
        await navigator.clipboard.writeText(code);
        setNotice("Copied " + code);
      }
    } catch {
      setNotice("Copy this code manually: " + code);
    }
  }
  const balance = wallet?.balance;
  const days = wallet?.until
    ? Math.ceil((Date.parse(wallet.until + "Z") - Date.now()) / 86400000)
    : null;
  const pending = wallet?.history.some(
    (e) => e.status === "Pending" && !e.points && !e.benefit.includes("·"),
  );
  const current = wallet?.plans.find((p) => p.name === wallet.plan);
  function planChange(plan?: Plan) {
    const value = plan?.name ?? "None",
      amount = plan?.price ?? 0;
    const title = !plan
      ? "Cancel Membership?"
      : current?.name === value
        ? "Renew " + value
        : !current
          ? "Join " + value
          : (amount > current.price ? "Upgrade to " : "Downgrade to ") + value;
    const buttonLabel = !plan ? "Cancel Membership" : title;
    return (
      <button
        disabled={pending}
        className={"btn " + (plan ? (current?.name === value ? "btn-green" : "btn-primary") : "btn-danger-outline")}
        onClick={() =>
          ask({
            title,
            description: plan
              ? "Request " +
                value +
                " for " +
                rupees(amount) +
                " per " +
                plan.period +
                ". Staff verify payment separately. Changes replace the current plan on approval. Renewals extend the current term."
              : "Review the applicable membership cancellation policy before confirming. Benefits stop once staff approve cancellation.",
            body: { action: "plan", value, amount },
          })
        }
      >
        {buttonLabel}
      </button>
    );
  }
  function row(e: Entry, name?: string) {
    const credit = e.benefit.includes("·");
    const description = e.points
      ? "Confirm the battery swap has been delivered."
      : credit
        ? "Confirm the rental credit has already been issued."
        : e.fee
          ? "Verify the membership fee was received before activation."
          : "Confirm plan cancellation.";
    return (
      <article className="loyal-row" key={e.id}>
        <div>
          <strong>
            {name && name + " · "}
            {e.benefit === "None" ? "Cancel membership" : e.benefit}
          </strong>
          <p>
            {date(e.created)} · {e.id}
          </p>
          <small>
            {e.previous && e.previous !== "None" ? e.previous + " · " : ""}
            {e.points ? e.points + " points" : rupees(e.fee)}
            {e.processed && " · " + date(e.processed)}
          </small>
        </div>
        <span className="chip">{e.status}</span>
        {admin && e.status === "Pending" && (
          <div className="loyal-actions">
            <button
              className="btn btn-primary btn-sm"
              onClick={() =>
                ask({
                  title: "Confirm fulfilment",
                  description:
                    description +
                    " This records verification only. No money will move.",
                  body: { action: "fulfil" },
                  verify: !!(e.fee || e.points),
                  path: "/" + e.id,
                })
              }
            >
              Verify
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() =>
                ask({
                  title: "Decline request",
                  description:
                    "Decline " + e.id + " and release any held points?",
                  body: { action: "decline" },
                  path: "/" + e.id,
                })
              }
            >
              Decline
            </button>
          </div>
        )}
      </article>
    );
  }
  return (
    <div className="loyalty">
      <PageHeader
        eyebrow={admin ? "Operations" : "Ride benefits"}
        title={
          {
            membership: "Membership",
            offers: "Offers & coupons",
            rewards: "Rewards & referrals",
            admin: "Rewards desk",
          }[page]
        }
        actions={
          <button
            className="btn btn-secondary"
            onClick={() => refresh((v) => v + 1)}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        }
      />
      {!admin && (
        <nav className="loyal-actions">
          {(
            [
              ["rewards", "Rewards", Gift],
              ["membership", "Membership", Crown],
              ["offers", "Offers", Ticket],
            ] as const
          ).map(([slug, label, Icon]) => (
            <NavLink
              key={String(slug)}
              className={
                "btn btn-sm " + (slug === page ? "btn-primary" : "btn-ghost")
              }
              to={"/customer/" + slug}
            >
              <Icon size={15} />
              {String(label)}
            </NavLink>
          ))}
        </nav>
      )}
      {error && !action && (
        <div className="mem-error-card" role="alert">
          <Info size={20} aria-hidden="true" />
          <div>
            <strong>
              {page === "membership"
                ? "Unable to load membership details"
                : "Unable to load benefits"}
            </strong>
            <p>
              {/404|not found/i.test(error)
                ? "The connected backend server does not have the Loyalty & Referral API deployed yet (/api/customer/loyalty returned 404). Rebuild and restart the latest EVRentalHub.Api backend."
                : error || "Please check your connection and try again."}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => refresh((v) => v + 1)}
          >
            <RefreshCw size={13} aria-hidden="true" /> Retry
          </button>
        </div>
      )}
      {notice && <p className="mem-notice-banner" role="status"><CheckCircle2 size={15} aria-hidden="true" /> {notice}</p>}
      {!wallet && !queue && !error && (
        page === "membership" ? (
          <div className="mem-skeleton-wrap" role="status" aria-label="Loading membership details">
            <div className="mem-skel mem-skel-hero" />
            <div className="loyal-grid">
              {[0, 1, 2].map((i) => (
                <div key={i} className="mem-skel mem-skel-card" />
              ))}
            </div>
            <div className="mem-skel mem-skel-table" />
          </div>
        ) : (
          <TableSkeleton label="Loading benefits…" />
        )
      )}
      {admin && (
        <div className="loyal-actions" role="tablist" aria-label="Rewards desk sections">
          {(
            [
              ["queue", "Requests queue"],
              ["analytics", "Referral analytics"],
              ["ledger", "Ledger & flags"],
              ["settings", "Referral settings"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={adminTab === key}
              className={"btn btn-sm " + (adminTab === key ? "btn-primary" : "btn-ghost")}
              onClick={() => setAdminTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {admin && adminTab !== "queue" && (
        <AdminReferralDashboard tab={adminTab} />
      )}
      {admin && adminTab === "queue" && queue && (
        <section className="card card-pad">
          <h3>Plan changes, swaps and rental credits</h3>
          <p>
            Check the customer and request ID against your records before
            verifying.
          </p>
          {queue.length ? (
            queue.map((x) => row(x.entry, x.name))
          ) : (
            <p>No requests yet.</p>
          )}
        </section>
      )}
      {wallet && balance && (
        <>
          {days != null && days <= 7 && (
            <div className="card card-pad" role="status">
              {days <= 0
                ? "Membership expired"
                : "Renewal due in " + days + " days"}{" "}
              · {date(wallet.until!)}{" "}
              <Link className="link-btn" to="/customer/membership">
                Review plans
              </Link>
            </div>
          )}
          {page === "rewards" && (() => {
            const ref = wallet.referralSummary;
            const ov = wallet.rewardOverview;
            const maxCap = Math.min(500, ov?.maxDiscountPerBooking ?? 500);
            const waText = ref
              ? buildWhatsAppMessage(ref)
              : `Join EV Rental Hub Hyderabad with my referral code ${wallet.code} and save up to ₹${maxCap} on your rental booking!\n${window.location.origin}${window.location.pathname}#/register?ref=${encodeURIComponent(wallet.code)}`;
            const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;
            const availableRupees = ov?.availableRewards ?? 0;
            const totalEarnedRupees = ov?.totalEarned ?? 0;
            const friendsInvited = ov?.friendsInvited ?? balance.invites.length;
            const successfulReferrals = ov?.successfulReferrals ?? balance.invites.filter((i) => i.qualified).length;
            const pendingReferrals = ov?.pendingReferrals ?? Math.max(0, friendsInvited - successfulReferrals);
            const historyItems = ov?.history ?? [];
            const visibleHistory = showAllHistory ? historyItems : historyItems.slice(0, 5);
            const taskIcon = (id: string) => {
              if (id === "profile") return UserCheck;
              if (id === "kyc") return ShieldCheck;
              if (id === "first-rental") return Bike;
              if (id === "referral") return Users;
              return Award;
            };
            const faqs = [
              { q: "How do I earn rewards?", a: "Complete eligible tasks and invite friends." },
              { q: "When will I receive referral rewards?", a: "After your referred friend completes their first eligible rental and the referral is verified." },
              { q: "What is the maximum referral discount?", a: "₹500 per rental booking." },
              { q: "Can I use my remaining rewards later?", a: "Yes, unused eligible rewards remain available according to the reward policy." },
              { q: "Can I refer myself?", a: "No, self-referrals and duplicate accounts are not eligible." },
            ];

            return (
              <>
                <section className="ref-hero">
                  <div className="ref-hero-content">
                    <span className="ref-eyebrow"><Sparkles size={13} /> Rewards & Referrals</span>
                    <h2>Invite Friends. Ride More. Save More.</h2>
                    <p>
                      Invite your friends to EV Rental Hub, earn rewards and save up to ₹{maxCap} on your rental booking.
                    </p>
                    <div className="ref-code-bar">
                      <div>
                        <small>Your referral code</small>
                        <strong className="loyal-code">{wallet.code}</strong>
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void share(wallet.code)}>
                        <Copy size={14} /> Copy Code
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => void share(wallet.code, true)}>
                        <Share2 size={14} /> Invite Friends
                      </button>
                      <a
                        className="btn btn-green btn-sm"
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle size={14} /> WhatsApp
                      </a>
                    </div>
                    <small className="rw-cap-note">
                      Maximum referral discount: ₹{maxCap} per booking.
                    </small>
                  </div>
                  <div className="ref-hero-visual">
                    <img src="/images/bike-ryder.jpg" alt="EV Rental Hub electric scooter" />
                  </div>
                </section>

                <div className="rw-overview-grid">
                  {[
                    { label: "Available Rewards", value: rupees(availableRupees), hint: "Ready to use", icon: Wallet },
                    { label: "Total Earned", value: rupees(totalEarnedRupees), hint: "Lifetime rupee rewards", icon: Gift },
                    { label: "Friends Invited", value: String(friendsInvited), hint: "Total referred friends", icon: Users },
                    { label: "Successful Referrals", value: String(successfulReferrals), hint: "Eligible bookings done", icon: UserCheck },
                    { label: "Pending Referrals", value: String(pendingReferrals), hint: "First ride pending", icon: Clock },
                  ].map((item) => (
                    <div className="card card-pad rw-stat-card" key={item.label}>
                      <div className="rw-stat-top">
                        <span>{item.label}</span>
                        <item.icon size={16} aria-hidden="true" />
                      </div>
                      <strong>{item.value}</strong>
                      <small>{item.hint}</small>
                    </div>
                  ))}
                </div>

                <section className="card card-pad">
                  <h3><Sparkles size={18} /> How It Works</h3>
                  <div className="rw-steps-grid">
                    {[
                      { step: "Step 1", title: "Invite a Friend", text: "Share your referral code or invitation link with your friends.", icon: Share2 },
                      { step: "Step 2", title: "Friend Completes a Ride", text: "Your friend registers using your referral code and completes their first eligible rental booking.", icon: Bike },
                      { step: "Step 3", title: "Earn & Save", text: `Receive eligible referral rewards and use them to save up to ₹${maxCap} on your rental booking.`, icon: Wallet },
                    ].map((s) => (
                      <article className="rw-step-card" key={s.step}>
                        <div className="rw-step-head">
                          <span className="rw-step-badge">{s.step}</span>
                          <s.icon size={16} aria-hidden="true" />
                        </div>
                        <strong>{s.title}</strong>
                        <p>{s.text}</p>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="card card-pad">
                  <div className="ref-card-head">
                    <h3><Award size={18} /> Complete Tasks & Earn Rewards</h3>
                    <span className="chip">{balance.available} loyalty pts for swaps</span>
                  </div>
                  <div className="rw-tasks-grid">
                    {(ov?.tasks ?? []).map((task) => {
                      const Icon = taskIcon(task.id);
                      const statusClass =
                        task.status === "Reward Credited" || task.status === "Completed"
                          ? "is-qualified"
                          : task.status === "In Progress"
                            ? "is-pending"
                            : "is-neutral";
                      return (
                        <article className="rw-task-card" key={task.id}>
                          <div className="rw-task-top">
                            <span className="rw-task-icon"><Icon size={17} aria-hidden="true" /></span>
                            <span className={`ref-stage-pill ${statusClass}`}>{task.status}</span>
                          </div>
                          <div>
                            <strong>{task.title}</strong>
                            <p>{task.description}</p>
                          </div>
                          <div className="rw-task-reward">
                            <span>{rupees(task.rewardAmount)}</span>
                            <small>{task.frequency}</small>
                          </div>
                          {task.target > 1 && (
                            <div className="rw-task-progress">
                              <progress max={task.target} value={Math.min(task.current, task.target)} />
                              <small>{Math.min(task.current, task.target)} / {task.target}</small>
                            </div>
                          )}
                          {task.actionRoute === "#invite" ? (
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => void share(wallet.code, true)}>
                              {task.actionLabel}
                            </button>
                          ) : (
                            <Link className="btn btn-secondary btn-sm" to={task.actionRoute}>
                              {task.actionLabel}
                            </Link>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>

                <div className="loyal-grid">
                  <section className="card card-pad">
                    <div className="ref-card-head">
                      <h3><Users size={18} /> My Referrals</h3>
                      <span className="chip">{friendsInvited} total</span>
                    </div>
                    {!balance.invites.length ? (
                      <div className="ref-empty">
                        <Users size={22} aria-hidden="true" />
                        <p>You haven't referred any friends yet. Invite your first friend and start earning rewards!</p>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => void share(wallet.code, true)}>
                          <Share2 size={14} /> Invite Friends
                        </button>
                      </div>
                    ) : (
                      <div className="ref-table-wrap">
                        <table className="ref-table">
                          <thead>
                            <tr><th>Friend</th><th>Date</th><th>Status</th><th>Reward</th></tr>
                          </thead>
                          <tbody>
                            {balance.invites.map((i, idx) => {
                              const stageLabel = i.qualified
                                ? "Reward Credited"
                                : i.lifecycleStage === "Booked"
                                  ? "First Rental Pending"
                                  : i.lifecycleStage ?? "Registered";
                              return (
                                <tr key={`${i.id}-${idx}`}>
                                  <td><strong>{i.maskedName ?? `Rider ···${i.id}`}</strong></td>
                                  <td>{i.linked ? date(i.linked) : "—"}</td>
                                  <td>
                                    <span className={`ref-stage-pill ${i.qualified ? "is-qualified" : "is-pending"}`}>
                                      {stageLabel}
                                    </span>
                                  </td>
                                  <td>{i.qualified ? rupees(100) : "—"}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  <section className="card card-pad rw-redeem-card">
                    <h3><Wallet size={18} /> Redeem Rewards</h3>
                    <div className="rw-redeem-balance">
                      <div>
                        <small>Available reward balance</small>
                        <strong>{rupees(availableRupees)}</strong>
                      </div>
                      <span className="chip">Max ₹{maxCap} / booking</span>
                    </div>
                    <p>
                      Use up to <strong>₹{maxCap}</strong> per rental booking. Unused balance stays safely in your wallet for future eligible rentals.
                    </p>
                    <div className="rw-redeem-note">
                      <span>Example discount on ₹1,000 rental:</span>
                      <strong>{rupees(Math.min(availableRupees, maxCap, 1000))}</strong>
                    </div>
                    <div className="loyal-actions">
                      <Link className="btn btn-primary" to="/customer/browse">
                        Redeem Rewards
                      </Link>
                      <Link className="btn btn-ghost" to="/customer/offers">
                        View Offers
                      </Link>
                    </div>
                    <small>
                      Rupee rewards (₹) are separate from loyalty points ({balance.available} pts for battery swaps). Final discount is always verified at checkout.
                    </small>
                  </section>
                </div>

                <div className="loyal-grid">
                  {wallet.canRefer && (
                    <section className="card card-pad">
                      <h3><Gift size={18} /> Have a friend’s referral code?</h3>
                      <p>Enter a friend’s code once before your first booking to link your account.</p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const value = String(new FormData(e.currentTarget).get("code")).trim();
                          ask({
                            title: "Use referral code?",
                            description: "Link " + value + " to your account once. This cannot be changed.",
                            body: { action: "refer", value },
                          });
                        }}
                      >
                        <Field label="Friend’s referral code">
                          <input name="code" required maxLength={16} placeholder="e.g. EV123456AB" />
                        </Field>
                        <button className="btn btn-primary btn-sm">Apply code</button>
                      </form>
                    </section>
                  )}
                  <section className="card card-pad">
                    <h3><BatteryCharging size={18} /> Free battery swap (Points)</h3>
                    <p>
                      {wallet.swap} loyalty points per swap. You currently have <strong>{balance.available} pts</strong>.
                    </p>
                    <progress max={wallet.swap} value={Math.max(0, Math.min(balance.available, wallet.swap))} />
                    <div className="loyal-actions">
                      <button
                        className="btn btn-primary btn-sm"
                        disabled={balance.available < wallet.swap}
                        onClick={() =>
                          ask({
                            title: "Request a battery swap",
                            description: "Reserve " + wallet.swap + " points. Declined requests return your points.",
                            body: { action: "swap" },
                          })
                        }
                      >
                        Redeem {wallet.swap} pts
                      </button>
                      <Link className="btn btn-ghost btn-sm" to="/customer/hubs">Find a hub</Link>
                    </div>
                  </section>
                </div>

                <section className="card card-pad">
                  <div className="ref-card-head">
                    <h3><History size={18} /> Reward History</h3>
                    {historyItems.length > 5 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setShowAllHistory((v) => !v)}
                      >
                        {showAllHistory ? "Show Less" : `View All (${historyItems.length})`}
                      </button>
                    )}
                  </div>
                  {!visibleHistory.length ? (
                    <p>No reward transactions yet. Complete a task or invite a friend to earn your first reward.</p>
                  ) : (
                    <div className="ref-table-wrap">
                      <table className="ref-table">
                        <thead>
                          <tr><th>Date</th><th>Activity</th><th>Reward</th><th>Status</th></tr>
                        </thead>
                        <tbody>
                          {visibleHistory.map((h) => (
                            <tr key={h.id}>
                              <td>{date(h.dateUtc)}</td>
                              <td>{h.activity}</td>
                              <td>
                                <strong className={h.direction === "Earned" ? "rw-amt-earned" : "rw-amt-used"}>
                                  {h.direction === "Earned" ? "+" : "-"}{rupees(h.amount)}
                                </strong>
                              </td>
                              <td>
                                <span className={`ref-stage-pill ${h.status === "Credited" ? "is-qualified" : "is-pending"}`}>
                                  {h.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="card card-pad">
                  <h3><HelpCircle size={18} /> Frequently Asked Questions</h3>
                  <div className="mem-faq-list">
                    {faqs.map((item) => (
                      <details key={item.q} className="mem-faq-item">
                        <summary>
                          <span>{item.q}</span>
                          <ChevronDown size={16} aria-hidden="true" className="mem-faq-chev" />
                        </summary>
                        <p>{item.a}</p>
                      </details>
                    ))}
                  </div>
                </section>
              </>
            );
          })()}
          {page === "membership" && (() => {
            const hasPlan = wallet.plan !== "None";
            const countdownLabel = !hasPlan
              ? "Explore membership plans"
              : days == null
                ? "Active"
                : days < 0
                  ? "Membership expired"
                  : days === 0
                    ? "Expires today"
                    : days <= 7
                      ? `Renew soon · ${days} ${days === 1 ? "day" : "days"} left`
                      : `${days} days left`;
            const countdownTone = !hasPlan
              ? "neutral"
              : days == null || days > 7
                ? "good"
                : days >= 1
                  ? "warn"
                  : "danger";
            const allPerks = [...new Set(wallet.plans.flatMap((p) => p.perks))];
            const membershipFaqs = [
              {
                q: "How do membership upgrades work?",
                a: "Select any plan card below to submit a change request. Staff verify payment separately, and the new plan replaces the current plan once approved. Renewals extend your current term.",
              },
              {
                q: "When are rental credits issued?",
                a: "Eligible rental credits are requested from the Offers page after completing a paid rental. Checkout amounts stay unchanged, and staff verify and issue credits separately.",
              },
              {
                q: "Do priority battery swaps include free swaps?",
                a: "No. Priority battery swaps do not automatically include a free swap unless explicitly covered by your active plan or redeemed with loyalty points in Rewards.",
              },
            ];

            return (
              <>
                <section className="membership-spotlight mem-spotlight">
                  <div className="mem-spotlight-top">
                    <div>
                      <div className="eyebrow">Current membership</div>
                      <h2>{hasPlan ? wallet.plan : "No Active Membership Yet"}</h2>
                      <p>
                        {wallet.until
                          ? "Term ends " + date(wallet.until)
                          : hasPlan
                            ? "Renewal date unavailable for this existing plan."
                            : "Compare flexible EV rental memberships below to unlock member discounts and perks."}
                      </p>
                    </div>
                    <span className={`mem-countdown-pill is-${countdownTone}`}>
                      <Clock size={12} aria-hidden="true" /> {countdownLabel}
                    </span>
                  </div>
                  <div className="mem-spotlight-actions">
                    {current ? (
                      planChange(current)
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          document
                            .getElementById("mem-plans-grid")
                            ?.scrollIntoView({ behavior: "smooth" })
                        }
                      >
                        <Sparkles size={14} aria-hidden="true" /> Explore Plans
                      </button>
                    )}
                    <Link to="/customer/offers" className="btn btn-ghost btn-sm mem-spot-link">
                      <Ticket size={14} aria-hidden="true" /> View Offers
                    </Link>
                    <Link to="/customer/rewards" className="btn btn-ghost btn-sm mem-spot-link">
                      <Gift size={14} aria-hidden="true" /> My Rewards
                    </Link>
                  </div>
                </section>

                <div className="mem-banner mem-banner--info">
                  <Info size={17} aria-hidden="true" />
                  <div>
                    <strong>Plan changes require staff confirmation.</strong>
                    <p>
                      Rental credits are requested in Offers after completing a paid rental.
                      Priority swaps do not automatically include a free swap.
                    </p>
                  </div>
                </div>

                {pending && (
                  <div className="mem-banner mem-banner--warn" role="status">
                    <Clock size={17} aria-hidden="true" />
                    <div>
                      <strong>Your membership request is awaiting review.</strong>
                      <p>Duplicate plan requests are paused until staff process your pending request.</p>
                    </div>
                  </div>
                )}

                <div className="loyal-grid mem-plans-grid" id="mem-plans-grid">
                  {wallet.plans.map((p) => {
                    const isCurrent = wallet.plan === p.name;
                    const isPopular = p.popular === true;
                    return (
                      <section
                        className={`card card-pad mem-plan-card ${
                          isCurrent ? "is-current" : ""
                        } ${isPopular ? "is-popular" : ""}`}
                        key={p.name}
                      >
                        <div className="mem-plan-badges">
                          {isCurrent && (
                            <span className="mem-badge is-current">
                              <CheckCircle2 size={11} aria-hidden="true" /> Current Plan
                            </span>
                          )}
                          {isPopular && (
                            <span className="mem-badge is-popular">
                              <Sparkles size={11} aria-hidden="true" /> Most Popular
                            </span>
                          )}
                        </div>

                        <div className="mem-plan-head">
                          <h3>
                            <Crown size={18} aria-hidden="true" />
                            {p.name}
                          </h3>
                          <div className="mem-price">
                            <strong>{rupees(p.price)}</strong>
                            <span>/ {p.period}</span>
                          </div>
                          <p className="mem-discount">{p.discount}</p>
                        </div>

                        <ul className="mem-perks">
                          {p.perks.map((x) => (
                            <li key={x}>
                              <Check size={14} aria-hidden="true" />
                              <span>{x}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="mem-card-foot">{planChange(p)}</div>
                      </section>
                    );
                  })}
                </div>

                {!wallet.plans.length && (
                  <p className="muted small">No membership plans have been published.</p>
                )}

                {wallet.plans.length > 0 && (
                  <section className="card card-pad" aria-labelledby="mem-compare-heading">
                    <h3 id="mem-compare-heading">
                      <Crown size={17} aria-hidden="true" /> Compare Membership Plans
                    </h3>
                    <div className="mem-compare-scroll">
                      <table className="mem-compare-table">
                        <thead>
                          <tr>
                            <th>Feature</th>
                            {wallet.plans.map((p) => {
                              const isCur = wallet.plan === p.name;
                              const isPop = p.popular === true;
                              return (
                                <th
                                  key={p.name}
                                  className={`${isCur ? "is-current" : ""} ${
                                    isPop ? "is-popular" : ""
                                  }`}
                                >
                                  {p.name}
                                  {isCur && <small className="mem-th-tag">Current</small>}
                                  {!isCur && isPop && (
                                    <small className="mem-th-tag is-pop">Popular</small>
                                  )}
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <th>Price</th>
                            {wallet.plans.map((p) => (
                              <td key={p.name} className={wallet.plan === p.name ? "is-current" : ""}>
                                <strong>{rupees(p.price)}</strong>
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <th>Billing period</th>
                            {wallet.plans.map((p) => (
                              <td key={p.name} className={wallet.plan === p.name ? "is-current" : ""}>
                                {p.period}
                              </td>
                            ))}
                          </tr>
                          <tr>
                            <th>Discount</th>
                            {wallet.plans.map((p) => (
                              <td key={p.name} className={wallet.plan === p.name ? "is-current" : ""}>
                                {p.discount}
                              </td>
                            ))}
                          </tr>
                          {allPerks.map((perk) => (
                            <tr key={perk}>
                              <th>{perk}</th>
                              {wallet.plans.map((p) => (
                                <td key={p.name} className={wallet.plan === p.name ? "is-current" : ""}>
                                  {p.perks.includes(perk) ? (
                                    <Check size={15} className="mem-check-icon" aria-label="Included" />
                                  ) : (
                                    <span className="muted" aria-label="Not included">—</span>
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {hasPlan && (
                  <section className="card card-pad mem-manage-card" aria-labelledby="mem-manage-heading">
                    <div className="mem-manage-head">
                      <div>
                        <h3 id="mem-manage-heading">Manage Current Plan</h3>
                        <p>
                          <strong>{wallet.plan}</strong> ·{" "}
                          {pending
                            ? "Change request pending review"
                            : days != null && days < 0
                              ? "Expired"
                              : "Active"}
                        </p>
                      </div>
                      <span className={`mem-countdown-pill is-${countdownTone}`}>
                        {countdownLabel}
                      </span>
                    </div>
                    <div className="mem-manage-meta">
                      <div>
                        <small>Expiry date</small>
                        <strong>{wallet.until ? date(wallet.until) : "Unavailable"}</strong>
                      </div>
                      <div>
                        <small>Remaining validity</small>
                        <strong>
                          {days == null
                            ? "—"
                            : days < 0
                              ? "Expired"
                              : days === 0
                                ? "Today"
                                : `${days} ${days === 1 ? "day" : "days"}`}
                        </strong>
                      </div>
                      <div>
                        <small>Approval policy</small>
                        <strong>Staff confirmation required</strong>
                      </div>
                    </div>
                    <div className="loyal-actions">
                      {current && planChange(current)}
                      {planChange()}
                    </div>
                  </section>
                )}

                <section className="card card-pad" aria-labelledby="mem-faq-heading">
                  <h3 id="mem-faq-heading">
                    <HelpCircle size={17} aria-hidden="true" /> Membership FAQ
                  </h3>
                  <div className="mem-faq-list">
                    {membershipFaqs.map((item) => (
                      <details key={item.q} className="mem-faq-item">
                        <summary>
                          <span>{item.q}</span>
                          <ChevronDown size={16} aria-hidden="true" className="mem-faq-chev" />
                        </summary>
                        <p>{item.a}</p>
                      </details>
                    ))}
                  </div>
                </section>
              </>
            );
          })()}
          {page === "offers" && (() => {
            const ref = wallet.referralSummary;
            const categories = [
              "All",
              "Referral Offers",
              "First Ride Offers",
              "Membership Offers",
              "Weekly Rental Offers",
              "Monthly Rental Offers",
              "Delivery Rider Offers",
              "Festival Offers",
              "Battery Swap Offers",
              "Expiring Soon",
            ];
            const classifyOffer = (o: { code: string; title: string; detail?: string }) => {
              const c = o.code.toUpperCase();
              const t = (o.title + " " + (o.detail ?? "")).toLowerCase();
              const tags: string[] = [];
              if (c.includes("FIRST") || t.includes("first")) tags.push("First Ride Offers");
              if (c.includes("DELIVER") || t.includes("delivery") || t.includes("gig")) tags.push("Delivery Rider Offers", "Monthly Rental Offers");
              if (t.includes("weekly")) tags.push("Weekly Rental Offers");
              if (t.includes("weekend") || t.includes("monsoon") || t.includes("festival")) tags.push("Festival Offers", "Expiring Soon");
              if (t.includes("swap") || t.includes("battery")) tags.push("Battery Swap Offers");
              if (t.includes("member")) tags.push("Membership Offers");
              return tags;
            };
            const filteredOffers =
              offerCategory === "All"
                ? wallet.offers
                : wallet.offers.filter((o) => classifyOffer(o).includes(offerCategory));
            const showReferralCard =
              offerCategory === "All" ||
              offerCategory === "Referral Offers" ||
              offerCategory === "Weekly Rental Offers" ||
              offerCategory === "Expiring Soon";
            return (
              <>
                <section className="membership-spotlight">
                  <div className="eyebrow">Rental credits</div>
                  <h2>One benefit per paid ride</h2>
                  <p>
                    Choose a referral discount, coupon, or member discount after completing a rental.
                    Security deposits and driver charges are excluded. Staff verify and issue credits separately.
                  </p>
                </section>

                <div className="ref-cat-strip" role="tablist" aria-label="Offer categories">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={offerCategory === cat}
                      className={"btn btn-sm " + (offerCategory === cat ? "btn-primary" : "btn-ghost")}
                      onClick={() => setOfferCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {showReferralCard && ref && (
                  <section className="ref-offer-feature">
                    <div className="ref-offer-top">
                      <div>
                        <span className="ref-eyebrow"><Gift size={13} /> Referral Offer · Migrated from RIDER2026</span>
                        <h3>Weekly Referral Offer</h3>
                        <p>
                          Earn an additional <strong>{ref.pctPerFriend}%</strong> rental discount for every qualified friend you refer, up to <strong>{ref.maxWeeklyDiscountPct}%</strong>.
                        </p>
                      </div>
                      <div className="ref-offer-pct">
                        <strong>{ref.weeklyDiscountPct}%</strong>
                        <small>earned / {ref.maxWeeklyDiscountPct}% max</small>
                      </div>
                    </div>
                    <div className="ref-offer-meta">
                      <span><strong>{ref.remainingToMax}</strong> more friends to reach max</span>
                      <span>Resets: {date(ref.weekEndUtc)} (Mon 12 AM IST)</span>
                      <span>{ref.settings.allowStacking ? "Stacking enabled" : "1 promo per booking"}</span>
                    </div>
                    <div className="loyal-actions">
                      <Link className="btn btn-primary btn-sm" to="/customer/rewards">View Rewards</Link>
                      <a
                        className="btn btn-green btn-sm"
                        href={`https://wa.me/?text=${encodeURIComponent(buildWhatsAppMessage(ref))}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle size={14} /> Invite Friends
                      </a>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => void share(ref.code)}>
                        <Copy size={14} /> {ref.code}
                      </button>
                    </div>
                  </section>
                )}

                <div className="loyal-grid">
                  {filteredOffers.map((o) => (
                    <section className="card card-pad" key={o.code}>
                      <h3>{o.title}</h3>
                      <p><strong>{o.discount}</strong>{o.detail ? " · " + o.detail : ""}</p>
                      <button
                        className="btn btn-secondary"
                        onClick={() => share(o.code)}
                      >
                        <Copy size={14} />
                        {o.code}
                      </button>
                    </section>
                  ))}
                  {!filteredOffers.length && !showReferralCard && (
                    <div className="card card-pad ref-empty">
                      <Ticket size={20} />
                      <strong>No active offers in {offerCategory}</strong>
                      <p>Try another category or invite friends to unlock weekly referral discounts.</p>
                    </div>
                  )}
                </div>

                <section className="card card-pad">
                  <h3>Eligible post-rental discounts</h3>
                  <p>
                    Compare eligible options below and select the most beneficial one per completed, paid booking.
                  </p>
                  {!wallet.credits.length && (
                    <p>No eligible completed rentals right now.</p>
                  )}
                  {wallet.credits.map((x) => (
                    <div className="loyal-row" key={x.booking + x.label}>
                      <div>
                        <strong>
                          {x.bike} · {x.booking}
                        </strong>
                        <p>{x.label}</p>
                      </div>
                      <button
                        className="btn btn-primary"
                        onClick={() =>
                          ask({
                            title: "Request " + rupees(x.amount) + " credit?",
                            description:
                              x.label +
                              " for " +
                              x.booking +
                              ". Only one benefit can be used per rental.",
                            body: {
                              action: "credit",
                              reference: x.booking,
                              value: x.label,
                              amount: x.amount,
                            },
                          })
                        }
                      >
                        Claim {rupees(x.amount)}
                      </button>
                    </div>
                  ))}
                </section>
              </>
            );
          })()}
          {page !== "rewards" && (
            <section className="card card-pad">
              <h3>Redemption & membership history</h3>
              {wallet.history.length ? (
                wallet.history.map((e) => row(e))
              ) : (
                <p>No redemptions or plan requests yet.</p>
              )}
            </section>
          )}
        </>
      )}
      <Modal
        open={!!action}
        title={action?.title ?? "Confirm"}
        onClose={() => {
          if (!busy) setAction(undefined);
        }}
      >
        <form
          className="loyalty"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <p>{action?.description}</p>
          {action?.verify && (
            <Field label="Verified transaction or hub reference">
              <input name="verification" maxLength={100} required />
            </Field>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="loyal-actions">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => setAction(undefined)}
            >
              {action?.title === "Cancel Membership?" ? "Keep Membership" : "Cancel"}
            </button>
            <button
              className={
                "btn " +
                (action?.title === "Cancel Membership?" ? "btn-danger" : "btn-primary")
              }
              disabled={busy}
            >
              {busy
                ? "Saving…"
                : action?.title === "Cancel Membership?"
                  ? "Confirm Cancellation"
                  : "Confirm"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
