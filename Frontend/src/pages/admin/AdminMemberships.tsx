import { AssignMembership } from "./AssignMembership";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, CalendarCheck, CheckCircle2, Clock3, Loader2, RefreshCcw, ShieldCheck,
  Sparkles, User, Users, Wallet, XCircle,
} from "lucide-react";
import { currency, formatDate, useApp } from "../../context/AppContext";
import { PageHeader, StatCard, StatusBadge, EmptyState, Modal, SearchInput, Tabs } from "../../components/ui";
import {
  ApiError, getAdminMemberships, type AdminMembershipPlan,
} from "../../services/adminApi";
import type { Customer, Payment } from "../../data/seed";

type SortKey = "name" | "plan" | "price" | "discount" | "joined";

interface MembershipRow {
  customer: Customer;
  plan: AdminMembershipPlan | null;
  planName: string;
  price: number | null;
  discountPct: string;
}

const PAGE_SIZE = 8;

function truncate(text: string, max = 42) {
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

function discountPercent(plan: AdminMembershipPlan | null): string {
  if (!plan || !plan.discount) return "";
  const match = plan.discount.match(/(\d+(?:\.\d+)?)\s*%/);
  return match ? `${match[1]}%` : "";
}

function hasPlan(membership: string | null | undefined) {
  const value = (membership || "").trim();
  return Boolean(value) && value.toLowerCase() !== "none";
}

function membershipError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.message.includes("ERR_NGROK_")) return err.message;
    if (err.status === 403) return "Administrator access is required to view memberships.";
    if (err.status === 404) return "Memberships endpoint not found (404).";
    if (err.status >= 500) return "Membership service unavailable. Please try again.";
    if (err.status === 401) return err.message;
    return err.message || `Unable to load memberships (${err.status}).`;
  }
  if (err instanceof TypeError) return "Cannot reach memberships. Check your network, CORS settings or ngrok tunnel.";
  if (err instanceof Error && err.name === "TimeoutError") return "The memberships request timed out.";
  return err instanceof Error ? err.message : "Membership data unavailable.";
}

function sumPaid(rows: Payment[]): number {
  const paise = rows.reduce((sum, p) => sum + Math.round(p.amount * 100), 0);
  return Number.isSafeInteger(paise) ? paise / 100 : NaN;
}

export function AdminMemberships() {
  const { db, adminCustomers, adminPayments, refreshAdminData, session, logout, toast } = useApp();
  const [assigning, setAssigning] = useState(false);
  const [plans, setPlans] = useState<AdminMembershipPlan[]>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [revision, setRevision] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<MembershipRow | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (session?.role !== "admin") return;
    const controller = new AbortController();
    request.current = controller;
    let active = true;
    setLoading(true);
    setError(undefined);
    void getAdminMemberships(controller.signal).then(rows => {
      if (!active || controller.signal.aborted) return;
      setPlans(rows);
      setLoading(false);
      setRefreshing(false);
    }).catch(err => {
      if (!active || controller.signal.aborted) return;
      setLoading(false);
      setRefreshing(false);
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view memberships.");
        return;
      }
      setError(membershipError(err));
    });
    return () => { active = false; controller.abort(); };
  }, [session?.role, session?.userId, revision, logout, toast]);

  const customers = db.customers;
  const customersReady = !adminCustomers.loading && !adminCustomers.error;
  const paymentsReady = !adminPayments.loading && !adminPayments.error;

  const rows = useMemo<MembershipRow[]>(() => customers.map(customer => {
    const name = (customer.membership || "").trim();
    const plan = plans?.find(p => p.name.toLowerCase() === name.toLowerCase()) || null;
    return {
      customer,
      plan,
      planName: hasPlan(name) ? name : "No plan",
      price: plan?.price ?? null,
      discountPct: discountPercent(plan),
    };
  }), [customers, plans]);

  const withPlan = rows.filter(r => r.plan || hasPlan(r.planName));
  const membershipPayments = paymentsReady
    ? db.payments.filter(p => p.type === "Membership")
    : [];
  const paidMembershipPayments = membershipPayments.filter(p => p.status === "Paid");
  const revenue = paymentsReady && paidMembershipPayments.length
    ? sumPaid(paidMembershipPayments)
    : paymentsReady ? 0 : NaN;

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) map.set(r.planName, (map.get(r.planName) || 0) + 1);
    return map;
  }, [rows]);

  const tabs = useMemo(() => {
    const list = [{ id: "all", label: "All Memberships", count: rows.length }];
    for (const p of plans || []) list.push({ id: p.name, label: p.name, count: counts.get(p.name) || 0 });
    list.push({ id: "No plan", label: "No membership", count: counts.get("No plan") || 0 });
    return list;
  }, [plans, rows, counts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter(r => {
      if (tab !== "all" && r.planName !== tab) return false;
      if (!q) return true;
      return [r.customer.id, r.customer.name, r.customer.email, r.customer.area, r.planName]
        .some(v => (v || "").toLowerCase().includes(q));
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      let diff = 0;
      if (sortKey === "name") diff = a.customer.name.localeCompare(b.customer.name);
      else if (sortKey === "plan") diff = a.planName.localeCompare(b.planName);
      else if (sortKey === "price") diff = (a.price ?? -1) - (b.price ?? -1);
      else if (sortKey === "discount") diff = parseFloat(a.discountPct || "0") - parseFloat(b.discountPct || "0");
      else diff = (a.customer.joined || "").localeCompare(b.customer.joined || "");
      if (diff === 0) diff = a.customer.id.localeCompare(b.customer.id);
      return diff * dir;
    });
  }, [rows, tab, search, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  useEffect(() => { setPage(1); }, [tab, search, sortKey, sortDir]);
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  }

  function refresh() {
    setRefreshing(true);
    setRevision(n => n + 1);
    if (session?.role === "admin") void refreshAdminData();
  }

  const sortable = (key: SortKey, label: string) => (
    <button type="button" className="link-btn" onClick={() => toggleSort(key)}
      style={{ fontWeight: 700, fontSize: "inherit", gap: 3 }}>
      {label}{sortKey === key ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
    </button>
  );

  const plansReady = !loading && !error && Array.isArray(plans);

  if (session?.role !== "admin") {
    return <EmptyState title="Admin access only" message="Sign in as an administrator to view memberships." icon={ShieldCheck} />;
  }

  return (
    <>
      <PageHeader
        eyebrow="Revenue & operations"
        title="Membership management"
        subtitle="Membership plans and customer memberships loaded from the backend API."
        actions={<>
          <button className="btn btn-primary btn-sm" disabled={!plansReady || !customersReady || refreshing} onClick={() => setAssigning(true)}>Assign Membership</button>
          <button className="btn btn-ghost btn-sm" disabled={refreshing || loading} onClick={refresh}>
            {refreshing || loading ? <Loader2 size={14} className="spin" /> : <RefreshCcw size={14} />} Refresh memberships
          </button>
          <span className="chip"><Sparkles size={12} /> {plansReady ? `${plans.length} plan${plans.length === 1 ? "" : "s"}` : "Plans"}</span>
        </>}
      />

      {error ? (
        <div className="card card-body" role="alert" style={{ marginBottom: 14 }}>
          <div className="row" style={{ alignItems: "flex-start" }}>
            <AlertTriangle size={18} style={{ color: "var(--red)", flexShrink: 0 }} />
            <div style={{ flex: 1 }}>
              <strong>Memberships could not be loaded</strong>
              <p className="muted small" style={{ marginTop: 4, overflowWrap: "anywhere" }}>{error}</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={refresh}><RefreshCcw size={13} /> Retry</button>
          </div>
        </div>
      ) : null}

      <div className="stat-grid">
        <StatCard label="Total Members" value={customersReady ? withPlan.length : "—"}
          icon={Users} accent="yellow" hint={customersReady ? "Customers with a membership plan" : "Customer list unavailable"} />
        <StatCard label="Active Memberships" value="—" icon={CheckCircle2} accent="green" hint="Not returned by API" />
        <StatCard label="Expired Memberships" value="—" icon={XCircle} accent="red" hint="Not returned by API" />
        <StatCard label="Pending Memberships" value="—" icon={Clock3} accent="yellow" hint="Not returned by API" />
        <StatCard label="Cancelled Memberships" value="—" icon={XCircle} accent="red" hint="Not returned by API" />
        <StatCard label="Upcoming Renewals" value="—" icon={CalendarCheck} accent="blue" hint="Not returned by API" />
        <StatCard label="Membership Revenue"
          value={paymentsReady ? (Number.isFinite(revenue) ? currency(revenue) : "—") : "—"}
          icon={Wallet} accent="green" hint={paymentsReady ? "Paid membership payments" : "Payment data unavailable"} />
        <StatCard label="Total Membership Plans" value={plansReady ? plans!.length : "—"}
          icon={Sparkles} accent="yellow" hint={loading ? "Loading plans…" : "From memberships API"} />
      </div>

      <h2 style={{ fontSize: 16, margin: "18px 0 8px" }}>Membership plans</h2>
      {loading ? (
        <div className="card card-body" aria-busy="true" role="status">
          <span className="row"><Loader2 size={16} className="spin" /> Loading membership plans…</span>
          <div className="skeleton-grid" style={{ marginTop: 12 }}>
            <div className="skeleton-card" /><div className="skeleton-card" /><div className="skeleton-card" />
          </div>
        </div>
      ) : error ? (
        <div className="card card-body">
          <EmptyState title="Membership plans unavailable" message="Use Retry above to load the plans again." icon={AlertTriangle} />
        </div>
      ) : !plans?.length ? (
        <div className="card card-body">
          <EmptyState title="No membership plans" message="The backend did not return any membership plans." icon={Sparkles} />
        </div>
      ) : (
        <div className="member-grid" style={{ marginBottom: 16 }}>
          {plans.map(plan => (
            <div className={`member-card ${plan.popular ? "current" : ""}`} key={plan.id}>
              <div className="between" style={{ gap: 8 }}>
                <h3>{plan.name}</h3>
                {plan.popular && <span className="mini-tag">Popular</span>}
              </div>
              <p>{plan.discount || "No discount description provided"}</p>
              <div className="member-price">
                <b>{plan.price == null ? "—" : currency(plan.price)}</b>
                {plan.period && <span> / {plan.period}</span>}
              </div>
              <div className="detail-list" style={{ marginTop: 9 }}>
                <div><span>Plan ID</span><b>{plan.id}</b></div>
                <div><span>Discount</span><b>{discountPercent(plan) || "—"}</b></div>
                <div><span>Benefits</span><b>{plan.perks.length}</b></div>
              </div>
              {plan.perks.length > 0 && (
                <details style={{ marginTop: 8 }}>
                  <summary>View benefits</summary>
                  <ul style={{ margin: "6px 0 0 16px", fontSize: 11, lineHeight: 1.6 }}>
                    {plan.perks.map((perk, i) => <li key={i}>{perk}</li>)}
                  </ul>
                </details>
              )}
            </div>
          ))}
        </div>
      )}

      <h2 style={{ fontSize: 16, margin: "18px 0 8px" }}>Customer memberships</h2>
      <div className="toolbar">
        <div className="toolbar-left" style={{ flexWrap: "wrap" }}>
          <SearchInput value={search} onChange={setSearch} placeholder="Search customer, ID or plan…" />
          <Tabs active={tab} onChange={setTab} tabs={tabs} />
        </div>
        <span className="muted tiny">
          {customersReady ? `${filtered.length} of ${rows.length} customers` : adminCustomers.error || "Loading customers…"}
        </span>
      </div>

      {!customersReady ? (
        <div className="card card-body" role="alert" aria-busy={adminCustomers.loading}>
          {adminCustomers.error ? (
            <div className="row" style={{ alignItems: "flex-start" }}>
              <AlertTriangle size={18} style={{ color: "var(--red)", flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <strong>Customer memberships could not be loaded</strong>
                <p className="muted small" style={{ marginTop: 4, overflowWrap: "anywhere" }}>{adminCustomers.error}</p>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => void refreshAdminData()}><RefreshCcw size={13} /> Retry</button>
            </div>
          ) : (
            <span className="row" role="status"><Loader2 size={16} className="spin" /> Loading customer memberships…</span>
          )}
        </div>
      ) : !filtered.length ? (
        <div className="card card-body">
          <EmptyState
            title={rows.length ? "No matching memberships" : "No customer memberships"}
            message={rows.length ? "Try another search or filter." : "Customer records will appear here after customers are registered."}
            icon={Users}
          />
        </div>
      ) : (
        <div className="table-shell">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer ID</th>
                  <th>{sortable("name", "Customer Name")}</th>
                  <th>{sortable("plan", "Membership Plan")}</th>
                  <th>{sortable("price", "Membership Price")}</th>
                  <th>{sortable("discount", "Discount Percentage")}</th>
                  <th>Membership Benefits</th>
                  <th>{sortable("joined", "Customer Since")}</th>
                  <th>Account Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(row => (
                  <tr key={row.customer.id}>
                    <td><strong style={{ fontSize: 10.5 }}>{row.customer.id}</strong></td>
                    <td>
                      <div className="table-cell-main">
                        <span className="avatar">{(row.customer.name || "?").split(" ").map(n => n[0]).join("").slice(0, 2)}</span>
                        <div>
                          <strong>{row.customer.name || "—"}</strong>
                          <small>{row.customer.area || row.customer.email || "—"}</small>
                        </div>
                      </div>
                    </td>
                    <td><span className="mini-tag">{row.planName}</span></td>
                    <td>{row.price == null ? "—" : currency(row.price)}</td>
                    <td>{row.discountPct || "—"}</td>
                    <td title={row.plan?.perks.join(", ") || ""}>
                      {row.plan?.perks.length
                        ? `${row.plan.perks.length} benefit${row.plan.perks.length === 1 ? "" : "s"} · ${truncate(row.plan.perks[0], 26)}`
                        : "—"}
                    </td>
                    <td>{row.customer.joined ? formatDate(row.customer.joined) : "—"}</td>
                    <td>{row.customer.status ? <StatusBadge status={row.customer.status} /> : "—"}</td>
                    <td>
                      <div className="table-actions">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(row)}>
                          View Membership Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-pagination">
            <span>{filtered.length} records · Page {current} of {pages}</span>
            <div>
              <button type="button" className="btn btn-ghost btn-sm" disabled={current <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>Previous</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={current >= pages} onClick={() => setPage(p => Math.min(pages, p + 1))}>Next</button>
            </div>
          </div>
        </div>
      )}

      <div className="insight-strip" style={{ marginTop: 12 }}>
        <ShieldCheck size={15} />
        <span>
          The memberships API returns membership plans only. Customer plan assignments come from the customers API.
          Membership ID, start date, expiry date, remaining days, payment status, renewal status and membership status
          are not returned by the API, so they are shown as unavailable. This page is read-only.
        </span>
      </div>

      {assigning && plans && <AssignMembership customers={customers} plans={plans} onClose={() => setAssigning(false)} refresh={refresh} />}
      <MembershipDetailsModal
        row={selected}
        payments={paymentsReady ? membershipPayments : undefined}
        uniqueName={Boolean(selected && customers.filter(c =>
          c.name.trim().toLowerCase() === selected.customer.name.trim().toLowerCase()).length === 1)}
        onClose={() => setSelected(null)}
      />
    </>
  );
}

function MembershipDetailsModal({
  row, payments, uniqueName, onClose,
}: {
  row: MembershipRow | null;
  payments?: Payment[];
  uniqueName: boolean;
  onClose: () => void;
}) {
  if (!row) return null;
  const { customer, plan } = row;
  const customerPayments = payments && uniqueName
    ? payments.filter(p => p.customer.trim().toLowerCase() === customer.name.trim().toLowerCase())
    : [];
  const paymentValue = (value: string | undefined) => value || "—";
  const paidTotal = customerPayments.filter(p => p.status === "Paid").length
    ? sumPaid(customerPayments.filter(p => p.status === "Paid"))
    : NaN;

  return (
    <Modal open={Boolean(row)} onClose={onClose} title="Membership details"
      subtitle={`${customer.name || "Customer"} · ${customer.id}`} size="md" icon={Sparkles}
      footer={<button className="btn btn-primary" onClick={onClose}>Close</button>}>
      <div className="profile-block" style={{ overflowWrap: "anywhere" }}>
        <span className="avatar lg">{(customer.name || "?").slice(0, 1)}</span>
        <div>
          <h3>{customer.name || "—"}</h3>
          <p>{customer.email || "—"} · {customer.phone || "—"}</p>
          <div className="row">
            {customer.status && <StatusBadge status={customer.status} />}
            <span className="mini-tag">{row.planName}</span>
            {customer.kycStatus && <StatusBadge status={customer.kycStatus} dot={false} />}
          </div>
        </div>
      </div>

      <h3 style={{ fontSize: 13, marginTop: 14 }}>Customer details</h3>
      <div className="detail-list" style={{ overflowWrap: "anywhere" }}>
        <div><span>Customer ID</span><b>{customer.id}</b></div>
        <div><span>Name</span><b>{customer.name || "—"}</b></div>
        <div><span>Email</span><b>{customer.email || "—"}</b></div>
        <div><span>Phone</span><b>{customer.phone || "—"}</b></div>
        <div><span>Area</span><b>{customer.area || "—"}</b></div>
        <div><span>Customer since</span><b>{customer.joined ? formatDate(customer.joined) : "—"}</b></div>
        <div><span>Account status</span><b>{customer.status || "—"}</b></div>
        <div><span>KYC status</span><b>{customer.kycStatus || "—"}</b></div>
      </div>

      <h3 style={{ fontSize: 13, marginTop: 14 }}>Selected membership plan</h3>
      {plan ? (
        <>
          <div className="detail-list" style={{ overflowWrap: "anywhere" }}>
            <div><span>Plan</span><b>{plan.name}</b></div>
            <div><span>Plan ID</span><b>{plan.id}</b></div>
            <div><span>Subscription amount</span><b>{plan.price == null ? "—" : currency(plan.price)}</b></div>
            <div><span>Billing period</span><b>{plan.period || "—"}</b></div>
            <div><span>Membership duration</span><b>Not provided by API</b></div>
            <div><span>Rental discount</span><b>{plan.discount || "—"}</b></div>
            <div><span>Discount percentage</span><b>{row.discountPct || "—"}</b></div>
            <div><span>Popular plan</span><b>{plan.popular ? "Yes" : "No"}</b></div>
          </div>
          <p className="muted tiny" style={{ marginTop: 8 }}>Membership benefits</p>
          {plan.perks.length ? (
            <ul style={{ margin: "4px 0 0 18px", fontSize: 11.5, lineHeight: 1.7 }}>
              {plan.perks.map((perk, i) => <li key={i}>{perk}</li>)}
            </ul>
          ) : <p className="muted small">No benefits were returned for this plan.</p>}
        </>
      ) : (
        <p className="muted small">
          {row.planName === "No plan"
            ? "This customer has no membership plan."
            : "The customer's plan name was not found in the membership plans returned by the API."}
        </p>
      )}

      <h3 style={{ fontSize: 13, marginTop: 14 }}>Payment information</h3>
      {!payments ? (
        <p className="muted small">Payment data is unavailable.</p>
      ) : !uniqueName ? (
        <p className="muted small">Cannot match membership payments because the customer name is not unique.</p>
      ) : !customerPayments.length ? (
        <p className="muted small">No membership payments were found for this customer.</p>
      ) : (
        <>
          <div className="detail-list">
            <div><span>Membership payments</span><b>{customerPayments.length}</b></div>
            <div><span>Paid amount</span><b>{Number.isFinite(paidTotal) ? currency(paidTotal) : "—"}</b></div>
          </div>
          {customerPayments.map(p => (
            <p key={p.id} className="muted small" style={{ marginTop: 6 }}>
              {p.id} · {p.amount == null ? "—" : currency(p.amount)} · {paymentValue(p.method)} · {p.status} · {p.date ? formatDate(p.date) : "—"}
            </p>
          ))}
        </>
      )}

      <h3 style={{ fontSize: 13, marginTop: 14 }}>Unavailable membership fields</h3>
      <p className="muted small" style={{ lineHeight: 1.7 }}>
        Membership ID: Not provided by API · Start date: Not provided by API · Expiry date: Not provided by API ·
        Remaining days: Not provided by API · Membership status: Not provided by API ·
        Renewal status: Not provided by API · Membership payment status: Not provided by API
      </p>

      <div className="row" style={{ marginTop: 10 }}>
        <Link className="link-btn" to="/admin/customers"><User size={12} /> Customer management</Link>
        <Link className="link-btn" to="/admin/payments"><Wallet size={12} /> Payment management</Link>
      </div>
      <p className="muted tiny" style={{ marginTop: 8 }}>
        Values shown come from the backend responses. Missing fields are not estimated.
      </p>
    </Modal>
  );
}
