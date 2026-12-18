import { ToggleOffer } from "./ToggleOffer";
import { AddOffer, OfferCard } from "./AddOffer";
import { useEffect, useState } from "react";
import { CheckCircle2, PauseCircle, RefreshCcw, Tag } from "lucide-react";
import { DataTable, EmptyState, Modal, PageHeader, SearchInput, StatCard, StatusBadge } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { ApiError, getAdminOffers, type AdminOfferResponse } from "../../services/adminApi";

function status(row: AdminOfferResponse) {
  return row.active ? "Active" : "Inactive";
}

// Only classify explicit display labels. Checkout uses the booking estimate.
function discountType(row: AdminOfferResponse) {
  if (/\d\s*%/.test(row.discount)) return "Percentage";
  if (/\bflat\b|^(?:₹|INR\b|Rs\.?\s)/i.test(row.discount)) return "Flat";
  return "";
}

function OfferDetails({ offer, close }: { offer: AdminOfferResponse; close: () => void }) {
  return <Modal open title="Offer details" subtitle={offer.id} icon={Tag} onClose={close}
    footer={<button className="btn btn-primary" onClick={close}>Close</button>}>
    <OfferCard offer={offer} />
    <p className="muted small">The booking estimate confirms eligibility and the final discount.</p>
  </Modal>;
}

export function AdminOffers() {
  const { session, logout, toast } = useApp();
  const [target, setTarget] = useState<AdminOfferResponse>();
  const [adding, setAdding] = useState(false);
  const [revision, reload] = useState(0);
  const [rows, setRows] = useState<AdminOfferResponse[]>();
  const [error, setError] = useState("");
  const [selected, select] = useState<AdminOfferResponse>();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("id");
  const [reverse, setReverse] = useState(false);
  const admin = session?.role === "admin";

  useEffect(() => {
    if (!admin) return;
    const controller = new AbortController();
    select(undefined);
    setRows(undefined);
    setError("");
    getAdminOffers(controller.signal).then(list => {
      if (controller.signal.aborted) return;
      setRows(list);
      setType(old => list.some(row => discountType(row) === old) ? old : "");
    }).catch(err => {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", "Sign in again to view offers.");
        return;
      }
      setError(err instanceof ApiError && err.status === 403 ? "Administrator access is required."
        : err instanceof TypeError ? "Cannot reach offers. Check the network, CORS settings and API tunnel."
        : err instanceof Error && err.name === "TimeoutError" ? "The offers request timed out."
        : err instanceof Error ? err.message : "Could not load offers.");
    });
    return () => controller.abort();
  }, [admin, session?.userId, revision, logout, toast]);

  if (!admin) return <EmptyState title="Admin access only" message="Sign in as an administrator to view offers." />;
  const active = rows?.filter(row => row.active).length ?? 0;
  const types = [...new Set(rows?.map(discountType).filter(Boolean))];
  const query = search.trim().toLowerCase();
  const value = (row: AdminOfferResponse) => sort === "title" ? row.title : sort === "code" ? row.code :
    sort === "status" ? status(row) : row.id;
  const results = rows?.filter(row =>
    (!filter || status(row) === filter) && (!type || discountType(row) === type) &&
    [row.id, row.title, row.detail, row.code, row.discount].some(text => text.toLowerCase().includes(query))
  ).sort((a,b) => (reverse ? -1 : 1) * value(a).localeCompare(value(b), undefined, {numeric:true}));
  const refresh = () => reload(n => n + 1);
  return <>
    <PageHeader eyebrow="Revenue & operations" title="Offers management"
      subtitle="Review promotional codes and their current availability."
      actions={<><button className="btn btn-primary btn-sm" disabled={!rows} onClick={() => setAdding(true)}>Add Offer</button>
      <button className="btn btn-primary btn-sm" disabled={!rows && !error} onClick={refresh}>
        <RefreshCcw size={14} /> Refresh Offers
      </button></>} />
    {error ? <div className="card card-pad" role="alert"><p>{error}</p>
      <button className="btn btn-primary" onClick={refresh}>Retry</button></div>
      : !rows ? <div role="status" className="card card-pad">Loading offers…</div> : <>
      <div className="grid-3">
        <StatCard label="Total Offers" value={rows.length} icon={Tag} />
        <StatCard label="Active Offers" value={active} icon={CheckCircle2} accent="green" />
        <StatCard label="Inactive Offers" value={rows.length-active} icon={PauseCircle} accent="dark" />
      </div>
      <section className="card card-pad" style={{marginTop:16,minWidth:0}}>
        <div className="toolbar" style={{flexWrap:"wrap",gap:10}}>
          <SearchInput value={search} onChange={setSearch} placeholder="Search offers or codes" />
          <select className="input" style={{width:"auto"}} aria-label="Offer status" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">All Offers</option><option>Active</option><option>Inactive</option>
          </select>
          {!!types.length && <select className="input" style={{width:"auto"}} aria-label="Discount type" value={type} onChange={e => setType(e.target.value)}>
            <option value="">All discount types</option>{types.map(t => <option key={t}>{t}</option>)}
          </select>}
          <select className="input" style={{width:"auto"}} aria-label="Sort offers" value={sort} onChange={e => setSort(e.target.value)}>
            <option value="id">Offer ID</option><option value="title">Title</option>
            <option value="code">Promo code</option><option value="status">Status</option>
          </select>
          <button className="btn btn-ghost btn-sm" onClick={() => setReverse(!reverse)}>{reverse ? "Descending ↓" : "Ascending ↑"}</button>
        </div>
        <DataTable<AdminOfferResponse> key={JSON.stringify([search,filter,type,sort,reverse])} rows={results ?? []}
          empty={<EmptyState title={rows.length ? "No matching offers" : "No offers yet"}
            message={rows.length ? "Try another search or filter." : "Refresh to check for new promotions."} />}
          columns={[
            {key:"id",label:"Offer ID",render:o => o.id},
            {key:"title",label:"Offer",render:o => <div style={{whiteSpace:"normal",overflowWrap:"anywhere",maxWidth:320}}>
              <strong>{o.title || "—"}</strong><p className="small muted">{o.detail}</p></div>},
            {key:"code",label:"Promo code",render:o => <code>{o.code || "—"}</code>},
            {key:"discount",label:"Discount",render:o => o.discount || "—"},
            {key:"active",label:"Status",render:o => <StatusBadge status={status(o)} />},
            {key:"actions",label:"Actions",render:o => <div className="row" style={{flexWrap:"wrap"}}>
              <button className="btn btn-ghost btn-sm" onClick={() => select(o)}>View details</button>
              <button className="btn btn-ghost btn-sm" disabled={!!target} onClick={() => setTarget(o)}>
                {o.active ? "Deactivate" : "Activate"}
              </button>
            </div>},
          ]} />
      </section>
    </>}
    {target && <ToggleOffer offer={target} close={() => setTarget(undefined)} finish={latest => {
      setTarget(undefined);
      if (!latest) return refresh();
      setRows(latest);
      setType(old => latest.some(row => discountType(row) === old) ? old : "");
    }} />}
    {adding && <AddOffer close={() => setAdding(false)} refresh={refresh} />}
    {selected && <OfferDetails offer={selected} close={() => select(undefined)} />}
  </>;
}
