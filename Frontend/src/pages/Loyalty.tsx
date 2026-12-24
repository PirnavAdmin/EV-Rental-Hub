import { useEffect, useState, useRef } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  BatteryCharging,
  CheckCircle2,
  Copy,
  Crown,
  Gift,
  RefreshCw,
  Share2,
  Star,
  Ticket,
  Trophy,
} from "lucide-react";
import { PageHeader, Modal, Field, TableSkeleton } from "../components/ui";
import {
  apiFetch,
  customerConnection,
  getAuthToken,
} from "../services/adminApi";
import { rupees, message } from "../services/bikeService";
import "./loyalty.css";

type Plan = {
  name: string;
  price: number;
  discount: string;
  period: string;
  perks: string[];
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
    invites: { id: string; linked: string; qualified: boolean }[];
  };
  plans: Plan[];
  history: Entry[];
  offers: { title: string; discount: string; code: string }[];
  credits: { label: string; booking: string; bike: string; amount: number }[];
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
    [notice, setNotice] = useState("");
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
      ? "Cancel membership"
      : current?.name === value
        ? "Renew " + value
        : !current
          ? "Join " + value
          : (amount > current.price ? "Upgrade to " : "Downgrade to ") + value;
    return (
      <button
        disabled={pending}
        className={"btn " + (plan ? "btn-primary" : "btn-ghost")}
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
              : "Benefits stop once staff approve cancellation.",
            body: { action: "plan", value, amount },
          })
        }
      >
        {title}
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
      {error && !action && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!wallet && !queue && !error && (
        <TableSkeleton label="Loading benefits…" />
      )}
      {admin && queue && (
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
          {page === "rewards" && (
            <>
              <section className="membership-spotlight">
                <div className="eyebrow">Available balance</div>
                <h2>{balance.available} points</h2>
                <p>
                  {balance.trips} paid {balance.trips === 1 ? "ride" : "rides"} completed · {balance.earned}{" "}
                  lifetime points · {wallet.ride} per ride
                </p>
              </section>
              <div className="loyal-grid">
                <section className="card card-pad">
                  <h3>
                    <Gift /> Refer a friend
                  </h3>
                  <p>
                    Both riders earn {wallet.referral} points after your friend
                    completes their first paid ride. Enter the code before
                    booking.
                  </p>
                  <strong className="loyal-code">{wallet.code}</strong>
                  <div className="loyal-actions">
                    <button
                      className="btn btn-secondary"
                      onClick={() => share(wallet.code)}
                    >
                      <Copy size={15} />
                      Copy
                    </button>
                    <button
                      className="btn btn-primary"
                      onClick={() => share(wallet.code, true)}
                    >
                      <Share2 size={15} />
                      Share invite
                    </button>
                  </div>
                  {wallet.canRefer && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const value = String(
                          new FormData(e.currentTarget).get("code"),
                        ).trim();
                        ask({
                          title: "Use referral code?",
                          description:
                            "Link " +
                            value +
                            " to your account once. This cannot be changed.",
                          body: { action: "refer", value },
                        });
                      }}
                    >
                      <Field label="Friend’s referral code">
                        <input name="code" required maxLength={16} />
                      </Field>
                      <button className="link-btn">Apply code</button>
                    </form>
                  )}
                  {wallet.linked && (
                    <p>
                      {balance.trips
                        ? "Referral bonus earned"
                        : "Referral linked · complete a paid ride to earn points"}
                    </p>
                  )}
                </section>
                <section className="card card-pad">
                  <h3>
                    <BatteryCharging /> Free battery swap
                  </h3>
                  <p>
                    {wallet.swap} points per swap. Show your pending request ID
                    at the hub. Availability depends on hub stock.
                  </p>
                  <progress
                    max={wallet.swap}
                    value={Math.max(
                      0,
                      Math.min(balance.available, wallet.swap),
                    )}
                  />
                  <strong>
                    {balance.available >= wallet.swap
                      ? "Eligible"
                      : wallet.swap - balance.available + " more points needed"}
                  </strong>
                  <button
                    className="btn btn-primary"
                    disabled={balance.available < wallet.swap}
                    onClick={() =>
                      ask({
                        title: "Request a battery swap",
                        description:
                          "Reserve " +
                          wallet.swap +
                          " points. Declined requests return your points.",
                        body: { action: "swap" },
                      })
                    }
                  >
                    Redeem points
                  </button>
                  <Link className="link-btn" to="/customer/hubs">
                    Find a battery hub
                  </Link>
                </section>
                <section className="card card-pad">
                  <h3>
                    <Trophy /> Achievements
                  </h3>
                  {[1, 5, 10, 25].map((n) => (
                    <div key={n} className="loyal-row">
                      {balance.trips >= n ? (
                        <CheckCircle2 size={18} />
                      ) : (
                        <Star size={18} />
                      )}{" "}
                      {n === 1 ? "First ride" : n + " rides"}
                      <small>
                        {balance.trips >= n
                          ? "Earned"
                          : n - balance.trips + " to go"}
                      </small>
                    </div>
                  ))}
                </section>
                <section className="card card-pad">
                  <h3>Referral history</h3>
                  {!balance.invites.length && (
                    <p>No invitations accepted yet.</p>
                  )}
                  {balance.invites.map((i, index) => (
                    <div className="loyal-row" key={index}>
                      Rider ···{i.id} · {date(i.linked)}
                      <strong>
                        {i.qualified
                          ? "+" + wallet.referral + " points"
                          : "Awaiting first ride"}
                      </strong>
                    </div>
                  ))}
                </section>
              </div>
            </>
          )}
          {page === "membership" && (
            <>
              <section className="membership-spotlight">
                <div className="eyebrow">Current membership</div>
                <h2>{wallet.plan}</h2>
                <p>
                  {wallet.until
                    ? "Term ends " + date(wallet.until)
                    : wallet.plan === "None"
                      ? "Choose a plan below."
                      : "Renewal date unavailable for this existing plan."}
                </p>
              </section>
              <p>
                Plan changes require staff confirmation. Rental credits are
                requested in Offers after completing a paid rental. Priority
                swaps do not automatically include a free swap.
              </p>
              {pending && (
                <p role="status">Your membership request is awaiting review.</p>
              )}
              <div className="loyal-grid">
                {wallet.plans.map((p) => (
                  <section className="card card-pad" key={p.name}>
                    <h3>
                      <Crown />
                      {p.name}
                    </h3>
                    <strong>
                      {rupees(p.price)} / {p.period}
                    </strong>
                    <p>{p.discount}</p>
                    {p.perks.map((x) => (
                      <small key={x}>{x}</small>
                    ))}
                    {planChange(p)}
                  </section>
                ))}
              </div>
              {!wallet.plans.length && (
                <p>No membership plans have been published.</p>
              )}
              {wallet.plan !== "None" && planChange()}
            </>
          )}
          {page === "offers" && (
            <>
              <section className="membership-spotlight">
                <div className="eyebrow">Rental credits</div>
                <h2>One benefit per paid ride</h2>
                <p>
                  Choose a coupon or member discount after completing a rental.
                  The checkout amount stays unchanged. Staff verify and issue
                  credits separately.
                </p>
              </section>
              <div className="loyal-grid">
                {wallet.offers.map((o) => (
                  <section className="card card-pad" key={o.code}>
                    <h3>{o.title}</h3>
                    <p>{o.discount}</p>
                    <button
                      className="btn btn-secondary"
                      onClick={() => share(o.code)}
                    >
                      <Copy size={14} />
                      {o.code}
                    </button>
                  </section>
                ))}
              </div>
              <section className="card card-pad">
                <h3>Eligible discounts</h3>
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
          )}
          <section className="card card-pad">
            <h3>Redemption & membership history</h3>
            {wallet.history.length ? (
              wallet.history.map((e) => row(e))
            ) : (
              <p>No redemptions or plan requests yet.</p>
            )}
          </section>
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
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Confirm"}
          </button>
        </form>
      </Modal>
    </div>
  );
}
