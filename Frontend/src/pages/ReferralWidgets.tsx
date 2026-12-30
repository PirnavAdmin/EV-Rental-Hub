import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  AlertTriangle,
  Calculator,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Image as ImageIcon,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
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
import {
  apiFetch,
  customerConnection,
  getAuthToken,
} from "../services/adminApi";
import { message, rupees } from "../services/bikeService";
import { Field, TableSkeleton } from "../components/ui";

export type ReferralMilestone = {
  target: number;
  title: string;
  reward: string;
  bonusPoints: number;
  enabled: boolean;
  unlocked: boolean;
  claimed: boolean;
  remaining: number;
};

export type ReferralSettingsView = {
  enabled: boolean;
  welcomeMode: string;
  welcomeFlatAmount: number;
  welcomePercent: number;
  welcomeMaxDiscount: number;
  allowStacking: boolean;
  nonWeeklyMode: string;
  nonWeeklyPointsRate: number;
  rewardExpiryDays: number;
  minEligibleBookingAmount: number;
  eligiblePlans: string;
  resetDay: string;
  timeZone: string;
  campaignStartUtc?: string | null;
  campaignEndUtc?: string | null;
  prioritySwapEnabled: boolean;
  freeSwapEnabled: boolean;
};

export type ReferralSummary = {
  code: string;
  referralPath: string;
  campaignActive: boolean;
  totalReferrals: number;
  qualifiedReferrals: number;
  pendingReferrals: number;
  weeklyQualifiedReferrals: number;
  weeklyDiscountPct: number;
  maxWeeklyDiscountPct: number;
  pctPerFriend: number;
  pointsPerReferral: number;
  remainingToMax: number;
  totalReferralSavings: number;
  lifetimeReferralPoints: number;
  weekKey: string;
  weekStartUtc: string;
  weekEndUtc: string;
  serverTimeUtc: string;
  milestones: ReferralMilestone[];
  nextMilestone?: ReferralMilestone | null;
  settings: ReferralSettingsView;
};

export type CalculatorBike = {
  id: string;
  name: string;
  category: string;
  hourly: number;
  daily: number;
  weekly: number;
  monthly: number;
  deposit: number;
};

type HistoryItem = {
  id: string;
  maskedName: string;
  linkedUtc?: string | null;
  registrationStatus: string;
  bookingStatus: string;
  qualificationStatus: string;
  lifecycleStage: string;
  qualified: boolean;
  discountPctEarned: number;
  pointsEarned: number;
  creditedUtc?: string | null;
  weekKey?: string | null;
};

type HistoryResponse = {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  items: HistoryItem[];
};

async function authJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new Error("Please sign in again.");
  return apiFetch<T>(
    path,
    {
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json", ...(init?.headers ?? {}) },
      signal: init?.signal ?? AbortSignal.timeout(20000),
      ...init,
    },
    { ...customerConnection, token },
  );
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  const normalized = iso.endsWith("Z") ? iso : iso + "Z";
  return new Date(normalized).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
};

export function buildReferralUrl(code: string) {
  return `${window.location.origin}${window.location.pathname}#/register?ref=${encodeURIComponent(code)}`;
}

export function buildWhatsAppMessage(summary: ReferralSummary) {
  const welcome =
    summary.settings.welcomeMode === "Percent"
      ? `${summary.settings.welcomePercent}% off your first ride`
      : `₹${summary.settings.welcomeFlatAmount} off your first ride`;
  const url = buildReferralUrl(summary.code);
  return `Ride smarter with EV Rental Hub Hyderabad! Rent electric scooters, save on fuel, and get ${welcome} + ${summary.pointsPerReferral} bonus points after your first paid ride.\n\nUse my referral code: ${summary.code}\nSign up here: ${url}`;
}

export function WeeklyResetCountdown({
  weekEndUtc,
  serverTimeUtc,
}: {
  weekEndUtc: string;
  serverTimeUtc: string;
}) {
  // Anchor countdown to server clock offset so device clock drift cannot break accuracy
  const offsetRef = useRef(Date.parse(serverTimeUtc) - Date.now());
  const [remainingMs, setRemainingMs] = useState(() =>
    Math.max(0, Date.parse(weekEndUtc) - (Date.now() + offsetRef.current)),
  );

  useEffect(() => {
    offsetRef.current = Date.parse(serverTimeUtc) - Date.now();
    const tick = () => {
      const serverNow = Date.now() + offsetRef.current;
      setRemainingMs(Math.max(0, Date.parse(weekEndUtc) - serverNow));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [weekEndUtc, serverTimeUtc]);

  const totalSec = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="ref-countdown" aria-live="off">
      <div className="ref-countdown-label">
        <Clock size={14} aria-hidden="true" />
        <span>Weekly rewards reset in</span>
      </div>
      <div className="ref-countdown-grid" role="timer" aria-label={`${days} days ${hours} hours ${minutes} minutes ${seconds} seconds left`}>
        {[
          [pad(days), "Days"],
          [pad(hours), "Hours"],
          [pad(minutes), "Mins"],
          [pad(seconds), "Secs"],
        ].map(([val, lbl]) => (
          <div className="ref-cd-box" key={lbl}>
            <strong>{val}</strong>
            <small>{lbl}</small>
          </div>
        ))}
      </div>
      <small className="ref-countdown-sub">Resets Monday 12:00 AM IST · Historical points stay safe</small>
    </div>
  );
}

export function ReferralQrPoster({
  summary,
  onNotice,
}: {
  summary: ReferralSummary;
  onNotice: (text: string) => void;
}) {
  const [qrUrl, setQrUrl] = useState("");
  const referralUrl = useMemo(() => buildReferralUrl(summary.code), [summary.code]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(referralUrl, {
      width: 260,
      margin: 2,
      color: { dark: "#111111", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl("");
      });
    return () => {
      active = false;
    };
  }, [referralUrl]);

  const downloadQr = () => {
    if (!qrUrl) return;
    const a = document.createElement("a");
    a.href = qrUrl;
    a.download = `ev-rental-hub-qr-${summary.code}.png`;
    a.click();
    onNotice("QR code downloaded.");
  };

  const downloadPoster = async () => {
    if (!qrUrl) return;
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 960;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Charcoal background with electric yellow EV accents
    ctx.fillStyle = "#111216";
    ctx.fillRect(0, 0, 720, 960);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(0, 0, 720, 14);
    ctx.fillRect(60, 140, 90, 6);

    ctx.fillStyle = "#facc15";
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.fillText("EV RENTAL HUB · HYDERABAD", 60, 110);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 48px system-ui, sans-serif";
    ctx.fillText("Invite Friends.", 60, 225);
    ctx.fillText("Ride More. Save More.", 60, 285);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "24px system-ui, sans-serif";
    const welcomeText =
      summary.settings.welcomeMode === "Percent"
        ? `Get ${summary.settings.welcomePercent}% off your first eligible ride`
        : `Get ₹${summary.settings.welcomeFlatAmount} off your first eligible ride`;
    ctx.fillText(welcomeText, 60, 345);
    ctx.fillText(`Plus ${summary.pointsPerReferral} bonus loyalty points!`, 60, 382);

    // White QR card
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(190, 440, 340, 340, 24);
    ctx.fill();

    const img = new window.Image();
    img.src = qrUrl;
    await new Promise<void>((resolve) => {
      img.onload = () => resolve();
      img.onerror = () => resolve();
    });
    ctx.drawImage(img, 225, 475, 270, 270);

    ctx.fillStyle = "#facc15";
    ctx.font = "bold 34px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`CODE: ${summary.code}`, 360, 845);

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "18px system-ui, sans-serif";
    ctx.fillText("Scan at any EV Rental Hub or visit our app to sign up", 360, 892);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `ev-rental-hub-poster-${summary.code}.png`;
    a.click();
    onNotice("Referral poster downloaded.");
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      onNotice("Invite link copied.");
    } catch {
      onNotice("Copy link: " + referralUrl);
    }
  };

  const shareQr = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "EV Rental Hub Referral",
          text: buildWhatsAppMessage(summary),
          url: referralUrl,
        });
      } else {
        await copyLink();
      }
    } catch {
      /* user cancelled */
    }
  };

  return (
    <section className="card card-pad ref-qr-card">
      <div className="ref-card-head">
        <h3><QrCode size={18} /> Dynamic Referral QR</h3>
        <span className="chip">All Hyderabad hubs</span>
      </div>
      <div className="ref-qr-body">
        <div className="ref-qr-frame">
          {qrUrl ? (
            <img src={qrUrl} alt={`Referral QR code for ${summary.code}`} width={170} height={170} />
          ) : (
            <div className="ref-qr-placeholder">Generating QR…</div>
          )}
        </div>
        <div className="ref-qr-meta">
          <small>Your scannable invite code</small>
          <strong className="loyal-code">{summary.code}</strong>
          <p className="ref-url-preview">{referralUrl}</p>
          <div className="loyal-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={downloadQr} disabled={!qrUrl}>
              <Download size={14} /> Download QR
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void downloadPoster()} disabled={!qrUrl}>
              <ImageIcon size={14} /> Share Poster
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyLink()}>
              <Copy size={14} /> Copy Link
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void shareQr()}>
              <Share2 size={14} /> Share
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ReferralSavingsCalculator({
  bikes,
  summary,
}: {
  bikes: CalculatorBike[];
  summary: ReferralSummary;
}) {
  const [bikeId, setBikeId] = useState(bikes[0]?.id ?? "");
  const [plan, setPlan] = useState<"Daily" | "Weekly" | "Monthly">("Weekly");
  const [friends, setFriends] = useState(Math.max(1, summary.weeklyQualifiedReferrals || 3));
  const [serverResult, setServerResult] = useState<{
    originalAmount: number;
    discountPct: number;
    estimatedSavings: number;
    discountedAmount: number;
    loyaltyPointsEarned: number;
  } | null>(null);

  const selectedBike = bikes.find((b) => b.id === bikeId) ?? bikes[0];
  const baseTariff = selectedBike
    ? plan === "Daily"
      ? selectedBike.daily
      : plan === "Monthly"
        ? selectedBike.monthly
        : selectedBike.weekly
    : 0;

  useEffect(() => {
    if (!selectedBike) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      authJson<{
        originalAmount: number;
        discountPct: number;
        estimatedSavings: number;
        discountedAmount: number;
        loyaltyPointsEarned: number;
      }>("/customer/referrals/estimate", {
        method: "POST",
        body: JSON.stringify({
          bikeId: selectedBike.id,
          plan,
          qualifiedReferrals: friends,
        }),
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
      })
        .then((res) => {
          if (!ctrl.signal.aborted) setServerResult(res);
        })
        .catch(() => {
          /* keep fallback preview disabled so we don't drift from server rules */
        });
    }, 220);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [selectedBike, plan, friends]);

  const localPct = Math.min(friends * summary.pctPerFriend, summary.maxWeeklyDiscountPct);
  const displayOriginal = serverResult?.originalAmount ?? baseTariff;
  const displayPct = serverResult?.discountPct ?? localPct;
  const displaySavings =
    serverResult?.estimatedSavings ?? Math.round((baseTariff * localPct) / 100);
  const displayFinal =
    serverResult?.discountedAmount ?? Math.max(0, baseTariff - displaySavings);
  const displayPoints =
    serverResult?.loyaltyPointsEarned ?? friends * summary.pointsPerReferral;

  return (
    <section className="card card-pad ref-calc-card">
      <div className="ref-card-head">
        <h3><Calculator size={18} /> Referral Savings Calculator</h3>
        <span className="chip">Estimate only</span>
      </div>
      <p>
        Preview potential savings using live EV fleet tariffs. Final checkout discounts are always verified by the backend.
      </p>
      <div className="ref-calc-grid">
        <div className="ref-calc-inputs">
          <Field label="Select EV bike">
            <select value={selectedBike?.id ?? ""} onChange={(e) => setBikeId(e.target.value)}>
              {bikes.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.category}) — {rupees(b.weekly)}/wk
                </option>
              ))}
            </select>
          </Field>
          <Field label="Rental plan">
            <select
              value={plan}
              onChange={(e) => setPlan(e.target.value as "Daily" | "Weekly" | "Monthly")}
            >
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="Monthly">Monthly</option>
            </select>
          </Field>
          <Field label={`Qualified referrals: ${friends}`}>
            <input
              type="range"
              min={0}
              max={Math.max(10, Math.ceil(summary.maxWeeklyDiscountPct / Math.max(1, summary.pctPerFriend)))}
              value={friends}
              onChange={(e) => setFriends(Number(e.target.value))}
            />
          </Field>
        </div>
        <div className="ref-calc-summary" role="status" aria-live="polite">
          <div className="ref-calc-row"><span>{plan} rental amount</span><strong>{rupees(displayOriginal)}</strong></div>
          <div className="ref-calc-row"><span>Qualified referrals</span><strong>{friends}</strong></div>
          <div className="ref-calc-row"><span>Referral discount</span><strong>{displayPct}%</strong></div>
          <div className="ref-calc-row is-highlight"><span>Estimated savings</span><strong>- {rupees(displaySavings)}</strong></div>
          <div className="ref-calc-row is-total"><span>Discounted rental</span><strong>{rupees(displayFinal)}</strong></div>
          <div className="ref-calc-row"><span>Loyalty points earned</span><strong>+{displayPoints} pts</strong></div>
          <small>Excludes security deposit, driver charges, penalties & GST.</small>
        </div>
      </div>
    </section>
  );
}

export function ReferralHistoryPanel() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(id);
  }, [search]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "6",
    });
    if (debounced.trim()) params.set("search", debounced.trim());
    if (status !== "all") params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);

    authJson<HistoryResponse>(`/customer/referrals/history?${params.toString()}`, {
      signal: ctrl.signal,
    })
      .then((res) => {
        if (!ctrl.signal.aborted) {
          setData(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) {
          setError(message(err));
          setLoading(false);
        }
      });
    return () => ctrl.abort();
  }, [debounced, status, from, to, page, reloadKey]);

  return (
    <section className="card card-pad">
      <div className="ref-card-head">
        <h3><Users size={18} /> Referral history</h3>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>
      <div className="ref-filters">
        <div className="ref-search-wrap">
          <Search size={14} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search masked rider or status…"
            aria-label="Search referral history"
          />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="all">All statuses</option>
          <option value="qualified">Qualified</option>
          <option value="pending">Pending</option>
          <option value="booked">Booked</option>
          <option value="cancelled">Cancelled</option>
          <option value="reversed">Reversed</option>
        </select>
        <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
        <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
      </div>
      {error && (
        <div className="mem-error-card" role="alert">
          <AlertTriangle size={18} />
          <div><strong>Unable to load referral history</strong><p>{error}</p></div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setReloadKey((k) => k + 1)}>Retry</button>
        </div>
      )}
      {loading ? (
        <TableSkeleton label="Loading referral history…" />
      ) : !data?.items.length ? (
        <div className="ref-empty">
          <Sparkles size={22} />
          <strong>No matching referrals yet</strong>
          <p>Share your invite link or WhatsApp message to start earning weekly discounts.</p>
        </div>
      ) : (
        <>
          <div className="ref-table-wrap">
            <table className="ref-table">
              <thead>
                <tr>
                  <th>Rider</th>
                  <th>Joined</th>
                  <th>Booking</th>
                  <th>Stage</th>
                  <th>Discount</th>
                  <th>Points</th>
                  <th>Credited</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.maskedName}</strong><br /><small>···{item.id}</small></td>
                    <td>{fmtDate(item.linkedUtc)}</td>
                    <td>{item.bookingStatus}</td>
                    <td>
                      <span className={`ref-stage-pill is-${item.qualificationStatus.toLowerCase()}`}>
                        {item.lifecycleStage}
                      </span>
                    </td>
                    <td>{item.discountPctEarned ? `+${item.discountPctEarned}%` : "—"}</td>
                    <td>{item.pointsEarned ? `+${item.pointsEarned}` : "—"}</td>
                    <td>{fmtDate(item.creditedUtc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ref-pagination">
            <small>Showing {data.items.length} of {data.total} referrals</small>
            <div className="loyal-actions">
              <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
              <span>Page {data.page} / {data.totalPages}</span>
              <button type="button" className="btn btn-ghost btn-sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        </>
      )}
      <small className="ref-privacy-note">
        For privacy, phone numbers, email addresses, and payment details of referred riders are never displayed.
      </small>
    </section>
  );
}

type AdminAnalytics = {
  totalInvitations: number;
  totalRegistered: number;
  qualifiedReferrals: number;
  pendingReferrals: number;
  rejectedReferrals: number;
  conversionRate: number;
  revenueFromReferred: number;
  totalDiscountsIssued: number;
  totalPointsCredited: number;
  reversalsCount: number;
  topReferrers: { customerId: string; name: string; totalInvited: number; qualified: number }[];
  weeklyTrend: { week: string; registered: number; qualified: number }[];
};

type AdminSettingsPayload = {
  settings: Record<string, unknown> & {
    enabled: boolean;
    pctPerFriend: number;
    maxWeeklyDiscountPct: number;
    pointsPerReferral: number;
    welcomeFlatAmount: number;
    welcomePercent: number;
    welcomeMode: string;
    welcomeMaxDiscount: number;
    milestoneBonusPoints: number;
    resetDay: string;
    timeZone: string;
    allowStacking: boolean;
    nonWeeklyMode: string;
    nonWeeklyPointsRate: number;
    rewardExpiryDays: number;
    minEligibleBookingAmount: number;
    eligiblePlans: string;
    reverseOnCancelOrRefund: boolean;
    milestone1Enabled: boolean;
    milestone3Enabled: boolean;
    milestone5Enabled: boolean;
    milestone10Enabled: boolean;
    prioritySwapEnabled: boolean;
    freeSwapEnabled: boolean;
    campaignStartUtc?: string | null;
    campaignEndUtc?: string | null;
    maxReferralDiscountPerBooking?: number;
    profileRewardAmount?: number;
    kycRewardAmount?: number;
    firstRentalRewardAmount?: number;
    referralRewardAmount?: number;
    milestone5RewardAmount?: number;
    milestone10RewardAmount?: number;
  };
  audit: { id: string; actorId: string; action: string; targetId?: string; details: string; createdUtc: string }[];
};

type AdminLedgerPayload = {
  total: number;
  items: {
    id: string;
    customerId: string;
    referralId?: string;
    bookingId?: string;
    weekKey: string;
    rewardType: string;
    pointsDelta: number;
    discountValue: number;
    discountPct: number;
    status: string;
    notes?: string;
    createdUtc: string;
  }[];
  flags: { id: string; targetId?: string; details: string; createdUtc: string }[];
};

export function AdminReferralDashboard({ tab }: { tab: "analytics" | "ledger" | "settings" }) {
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [ledger, setLedger] = useState<AdminLedgerPayload | null>(null);
  const [settingsData, setSettingsData] = useState<AdminSettingsPayload | null>(null);
  const [draft, setDraft] = useState<AdminSettingsPayload["settings"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    const path =
      tab === "analytics"
        ? "/admin/referrals/analytics"
        : tab === "ledger"
          ? `/admin/referrals?status=${encodeURIComponent(statusFilter)}`
          : "/admin/referrals/settings";

    authJson<unknown>(path, { signal: ctrl.signal })
      .then((res) => {
        if (ctrl.signal.aborted) return;
        if (tab === "analytics") setAnalytics(res as AdminAnalytics);
        else if (tab === "ledger") setLedger(res as AdminLedgerPayload);
        else {
          const payload = res as AdminSettingsPayload;
          setSettingsData(payload);
          setDraft(payload.settings);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!ctrl.signal.aborted) {
          setError(message(err));
          setLoading(false);
        }
      });
    return () => ctrl.abort();
  }, [tab, statusFilter]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await authJson<{ settings: AdminSettingsPayload["settings"] }>(
        "/admin/referrals/settings",
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        },
      );
      setDraft(updated.settings);
      setNotice("Referral settings updated and audited.");
    } catch (err) {
      setError(message(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <TableSkeleton label="Loading referral management…" />;
  if (error) return <div className="mem-error-card" role="alert"><AlertTriangle size={18} /><div><strong>Error</strong><p>{error}</p></div></div>;

  if (tab === "analytics" && analytics) {
    return (
      <div className="loyalty">
        <div className="ref-kpi-grid">
          {[
            ["Registered", String(analytics.totalRegistered)],
            ["Qualified", String(analytics.qualifiedReferrals)],
            ["Pending", String(analytics.pendingReferrals)],
            ["Conversion", `${analytics.conversionRate}%`],
            ["Discounts issued", rupees(analytics.totalDiscountsIssued)],
            ["Points credited", String(analytics.totalPointsCredited)],
            ["Referred revenue", rupees(analytics.revenueFromReferred)],
            ["Reversals", String(analytics.reversalsCount)],
          ].map(([k, v]) => (
            <div className="card card-pad ref-kpi-card" key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <div className="loyal-grid">
          <section className="card card-pad">
            <h3><TrendingUp size={18} /> Weekly referral trend</h3>
            {analytics.weeklyTrend.length ? (
              <div style={{ width: "100%", height: 240 }}>
                <ResponsiveContainer>
                  <BarChart data={analytics.weeklyTrend}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="week" fontSize={11} />
                    <YAxis allowDecimals={false} fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="registered" name="Registered" fill="#52525b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="qualified" name="Qualified" fill="#facc15" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p>No referral trend data yet.</p>
            )}
          </section>
          <section className="card card-pad">
            <h3><Users size={18} /> Top referrers</h3>
            {analytics.topReferrers.length ? (
              analytics.topReferrers.map((r) => (
                <div className="loyal-row" key={r.customerId}>
                  <div><strong>{r.name}</strong><br /><small>{r.customerId}</small></div>
                  <span><strong>{r.qualified}</strong> qualified / {r.totalInvited} invited</span>
                </div>
              ))
            ) : (
              <p>No referrers yet.</p>
            )}
          </section>
        </div>
      </div>
    );
  }

  if (tab === "ledger" && ledger) {
    return (
      <div className="loyalty">
        {ledger.flags.length > 0 && (
          <section className="card card-pad">
            <h3><ShieldAlert size={18} /> Suspicious pattern flags</h3>
            {ledger.flags.map((f) => (
              <div className="loyal-row" key={f.id}>
                <div><strong>{f.targetId}</strong><p>{f.details}</p></div>
                <small>{fmtDate(f.createdUtc)}</small>
              </div>
            ))}
          </section>
        )}
        <section className="card card-pad">
          <div className="ref-card-head">
            <h3>Reward ledger ({ledger.total})</h3>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter ledger status">
              <option value="all">All statuses</option>
              <option value="credited">Credited</option>
              <option value="pending">Pending</option>
              <option value="reversed">Reversed</option>
              <option value="expired">Expired</option>
            </select>
          </div>
          {!ledger.items.length ? (
            <p>No ledger entries yet.</p>
          ) : (
            <div className="ref-table-wrap">
              <table className="ref-table">
                <thead>
                  <tr><th>Customer</th><th>Type</th><th>Booking</th><th>Week</th><th>Points</th><th>Discount</th><th>Status</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {ledger.items.map((x) => (
                    <tr key={x.id}>
                      <td>{x.customerId}</td>
                      <td>{x.rewardType}</td>
                      <td>{x.bookingId ?? "—"}</td>
                      <td>{x.weekKey}</td>
                      <td>{x.pointsDelta > 0 ? `+${x.pointsDelta}` : x.pointsDelta}</td>
                      <td>{x.discountPct ? `${x.discountPct}%` : x.discountValue ? rupees(x.discountValue) : "—"}</td>
                      <td><span className={`ref-stage-pill is-${x.status.toLowerCase()}`}>{x.status}</span></td>
                      <td>{fmtDate(x.createdUtc)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (tab === "settings" && draft) {
    return (
      <div className="loyalty">
        {notice && <p className="mem-notice-banner" role="status"><CheckCircle2 size={15} /> {notice}</p>}
        <form className="card card-pad ref-settings-form" onSubmit={(e) => void saveSettings(e)}>
          <h3><Calendar size={18} /> Campaign & Reward Settings</h3>
          <p>Changes apply to future qualifications and never retroactively alter already credited rewards.</p>
          <div className="ref-calc-inputs" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
            <label className="consent-row">
              <input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />
              <span>Referral program enabled</span>
            </label>
            <label className="consent-row">
              <input type="checkbox" checked={draft.allowStacking} onChange={(e) => setDraft({ ...draft, allowStacking: e.target.checked })} />
              <span>Allow discount stacking</span>
            </label>
            <label className="consent-row">
              <input type="checkbox" checked={draft.reverseOnCancelOrRefund} onChange={(e) => setDraft({ ...draft, reverseOnCancelOrRefund: e.target.checked })} />
              <span>Reverse on cancel/refund</span>
            </label>
            <Field label="Discount % per qualified friend">
              <input type="number" min={0} max={20} value={draft.pctPerFriend} onChange={(e) => setDraft({ ...draft, pctPerFriend: Number(e.target.value) })} />
            </Field>
            <Field label="Maximum weekly discount (%)">
              <input type="number" min={0} max={50} value={draft.maxWeeklyDiscountPct} onChange={(e) => setDraft({ ...draft, maxWeeklyDiscountPct: Number(e.target.value) })} />
            </Field>
            <Field label="Points per qualified referral">
              <input type="number" min={0} max={5000} value={draft.pointsPerReferral} onChange={(e) => setDraft({ ...draft, pointsPerReferral: Number(e.target.value) })} />
            </Field>
            <Field label="Welcome benefit mode">
              <select value={draft.welcomeMode} onChange={(e) => setDraft({ ...draft, welcomeMode: e.target.value })}>
                <option value="Flat">Flat ₹ off</option>
                <option value="Percent">Percent % off</option>
              </select>
            </Field>
            <Field label="Welcome flat amount (₹)">
              <input type="number" min={0} value={draft.welcomeFlatAmount} onChange={(e) => setDraft({ ...draft, welcomeFlatAmount: Number(e.target.value) })} />
            </Field>
            <Field label="Welcome percent (%)">
              <input type="number" min={0} max={100} value={draft.welcomePercent} onChange={(e) => setDraft({ ...draft, welcomePercent: Number(e.target.value) })} />
            </Field>
            <Field label="Max welcome discount (₹)">
              <input type="number" min={0} value={draft.welcomeMaxDiscount} onChange={(e) => setDraft({ ...draft, welcomeMaxDiscount: Number(e.target.value) })} />
            </Field>
            <Field label="Milestone 5 bonus points">
              <input type="number" min={0} max={5000} value={draft.milestoneBonusPoints} onChange={(e) => setDraft({ ...draft, milestoneBonusPoints: Number(e.target.value) })} />
            </Field>
            <Field label="Non-weekly reward mode">
              <select value={draft.nonWeeklyMode} onChange={(e) => setDraft({ ...draft, nonWeeklyMode: e.target.value })}>
                <option value="NextBooking">Apply to next booking</option>
                <option value="Points">Convert to loyalty points</option>
              </select>
            </Field>
            <Field label="Reward expiry (days)">
              <input type="number" min={1} max={365} value={draft.rewardExpiryDays} onChange={(e) => setDraft({ ...draft, rewardExpiryDays: Number(e.target.value) })} />
            </Field>
            <Field label="Min eligible booking (₹)">
              <input type="number" min={0} value={draft.minEligibleBookingAmount} onChange={(e) => setDraft({ ...draft, minEligibleBookingAmount: Number(e.target.value) })} />
            </Field>
            <Field label="Eligible plans (comma-separated)">
              <input value={draft.eligiblePlans} onChange={(e) => setDraft({ ...draft, eligiblePlans: e.target.value })} />
            </Field>
            <Field label="Max referral discount / booking (₹, hard cap 500)">
              <input type="number" min={0} max={500} value={draft.maxReferralDiscountPerBooking ?? 500} onChange={(e) => setDraft({ ...draft, maxReferralDiscountPerBooking: Math.min(500, Math.max(0, Number(e.target.value))) })} />
            </Field>
            <Field label="Complete profile reward (₹)">
              <input type="number" min={0} value={draft.profileRewardAmount ?? 20} onChange={(e) => setDraft({ ...draft, profileRewardAmount: Number(e.target.value) })} />
            </Field>
            <Field label="KYC verified reward (₹)">
              <input type="number" min={0} value={draft.kycRewardAmount ?? 30} onChange={(e) => setDraft({ ...draft, kycRewardAmount: Number(e.target.value) })} />
            </Field>
            <Field label="First rental reward (₹)">
              <input type="number" min={0} value={draft.firstRentalRewardAmount ?? 50} onChange={(e) => setDraft({ ...draft, firstRentalRewardAmount: Number(e.target.value) })} />
            </Field>
            <Field label="Successful referral reward (₹)">
              <input type="number" min={0} value={draft.referralRewardAmount ?? 100} onChange={(e) => setDraft({ ...draft, referralRewardAmount: Number(e.target.value) })} />
            </Field>
            <Field label="5 rentals milestone reward (₹)">
              <input type="number" min={0} value={draft.milestone5RewardAmount ?? 100} onChange={(e) => setDraft({ ...draft, milestone5RewardAmount: Number(e.target.value) })} />
            </Field>
            <Field label="10 rentals milestone reward (₹)">
              <input type="number" min={0} value={draft.milestone10RewardAmount ?? 200} onChange={(e) => setDraft({ ...draft, milestone10RewardAmount: Number(e.target.value) })} />
            </Field>
          </div>
          <div className="ref-ms-toggles">
            {[
              ["milestone1Enabled", "Milestone 1"],
              ["milestone3Enabled", "Milestone 3"],
              ["milestone5Enabled", "Milestone 5"],
              ["milestone10Enabled", "Milestone 10"],
              ["prioritySwapEnabled", "Priority swap perk"],
              ["freeSwapEnabled", "Free swap perk"],
            ].map(([key, label]) => (
              <label className="consent-row" key={key}>
                <input
                  type="checkbox"
                  checked={Boolean(draft[key as keyof typeof draft])}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={15} /> {saving ? "Saving…" : "Save referral settings"}
          </button>
        </form>
        {settingsData?.audit && settingsData.audit.length > 0 && (
          <section className="card card-pad">
            <h3>Audit log</h3>
            {settingsData.audit.map((a) => (
              <div className="loyal-row" key={a.id}>
                <div><strong>{a.action}</strong><p>{a.details}</p></div>
                <small>{a.actorId} · {fmtDate(a.createdUtc)}</small>
              </div>
            ))}
          </section>
        )}
      </div>
    );
  }

  return null;
}
