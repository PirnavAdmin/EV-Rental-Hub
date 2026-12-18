import { useState } from "react";
import { CheckCircle2, Clock3, MessageSquare, RefreshCcw, XCircle } from "lucide-react";
import { DataTable, EmptyState, Field, Modal, PageHeader, SearchInput, StatCard, StatusBadge, Tabs } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import type { SupportRequest } from "../../data/seed";

import { requestStatuses as statuses } from "../../services/adminApi";
import { UpdateSupportStatus } from "./UpdateSupportStatus";
const sorts = { date: "Submission date", id: "Request ID", customer: "Customer", type: "Request type", status: "Status" };
const initial = { search: "", status: "", type: "", from: "", to: "" };

function RequestInfo({row}: {row: SupportRequest}) {
  return <div style={{overflowWrap:"anywhere"}}>
      <h3>{row.type || "Request type unavailable"}</h3>
      <div className="detail-list">
        <div><span>Requested by</span><b>{row.customer || "—"}</b></div>
        <div><span>Submitted</span><b>{row.date || "—"}</b></div>
        <div><span>Current status</span><StatusBadge status={row.status || "—"} /></div>
      </div>
      <h4>Description</h4>
      <p style={{whiteSpace:"pre-wrap"}}>{row.detail || "No description supplied."}</p>
    </div>;
}

export function AdminRequests() {
  const { session, adminRequests: { rows, loading, error, refresh } } = useApp();
  const [filters, setFilters] = useState(initial);
  const [sort, setSort] = useState<keyof typeof sorts>("date");
  const [descending, setDescending] = useState(true);
  const [editing, setEditing] = useState<{ row: SupportRequest; initialStatus: string }>();
  function editStatus(row: SupportRequest, initialStatus = "") {
    select("");
    setEditing({ row, initialStatus });
  }
  const [selected, select] = useState("");
  if (session?.role !== "admin") return <EmptyState title="Admin access only" message="Sign in as an administrator." />;

  const { search, status, type, from, to } = filters;
  const update = (values: Partial<typeof initial>) => setFilters(prev => ({...prev,...values}));
  const detail = rows.find(row => row.id === selected);
  const types = [...new Set(rows.map(row => row.type).filter(Boolean))].sort();
  const values = [...new Set([...statuses, ...rows.map(row => row.status).filter(Boolean)])];
  const count = (value: string) => rows.filter(row => row.status === value).length;
  const query = search.trim().toLowerCase();
  const invalid = from && to && from > to;
  const results = rows.filter(row => {
    if ((status && row.status !== status) || (type && row.type !== type)) return false;
    const day = row.date.slice(0,10);
    if ((from || to) && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || (from && day < from) || (to && day > to))) return false;
    return [row.id, row.customer, row.type, row.detail, row.status].some(text => text.toLowerCase().includes(query));
  }).sort((a,b) => {
    const diff = a[sort].localeCompare(b[sort], undefined, {numeric:true}) || a.id.localeCompare(b.id, undefined, {numeric:true});
    return descending ? -diff : diff;
  });

  return <>
    <PageHeader eyebrow="Customer support" title="Customer requests" subtitle="Review service requests and their current status."
      actions={<button className="btn btn-primary btn-sm" disabled={loading} onClick={() => { select(""); void refresh(); }}>
        <RefreshCcw size={14} /> Refresh Requests
      </button>} />
    {loading ? <div className="card card-pad" role="status">Loading requests…</div>
      : error ? <div className="card card-pad" role="alert">
        <p>{error}</p><button className="btn btn-primary btn-sm" onClick={refresh}>Retry</button>
      </div> : <>
        <div className="stat-grid">
          <StatCard label="Total Requests" value={rows.length} icon={MessageSquare} />
          <StatCard label="Pending Requests" value={count("Pending")} icon={Clock3} />
          <StatCard label="Approved Requests" value={count("Approved")} icon={CheckCircle2} accent="green" />
          <StatCard label="Declined Requests" value={count("Declined")} icon={XCircle} accent="red" />
        </div>
        <section className="card card-pad" style={{marginTop:16,minWidth:0}}>
          <div style={{overflowX:"auto",marginBottom:12}}>
            <Tabs active={status} onChange={value => update({status:value})} tabs={[
              {id:"",label:"All Requests",count:rows.length},
              ...values.map(value => ({id:value,label:value,count:count(value)})),
            ]} />
          </div>
          <div className="toolbar" style={{flexWrap:"wrap",gap:10}}>
            <SearchInput value={search} onChange={search => update({search})} placeholder="Search requests or customers" />
            <button className="btn btn-ghost btn-sm" onClick={() => setFilters(initial)}>Clear filters</button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(160px,100%),1fr))",gap:10,marginBottom:16}}>
            <Field label="Request type"><select value={type} onChange={e => update({type:e.target.value})}>
              <option value="">All types</option>
              {[...new Set(type ? [type,...types] : types)].map(value => <option key={value}>{value}</option>)}
            </select></Field>
            <Field label="Submitted from"><input type="date" value={from} onChange={e => update({from:e.target.value})} /></Field>
            <Field label="Submitted through"><input type="date" value={to} onChange={e => update({to:e.target.value})} /></Field>
            <Field label="Sort by"><select value={sort} onChange={e => setSort(e.target.value as keyof typeof sorts)}>
              {Object.entries(sorts).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            </select></Field>
            <button className="btn btn-ghost btn-sm" style={{alignSelf:"end"}} onClick={() => setDescending(!descending)}>
              {descending ? "Descending ↓" : "Ascending ↑"}
            </button>
          </div>
          {invalid ? <p role="alert">The end date must be on or after the start date.</p> :
            <DataTable<SupportRequest> key={JSON.stringify([filters,sort,descending])} rows={results}
              empty={<EmptyState title={rows.length ? "No matching requests" : "No requests"}
                message={rows.length ? "Try clearing the filters." : "Refresh to check for new requests."} />}
              columns={[
                {key:"id",label:"Request ID",render:r => <strong>{r.id}</strong>},
                {key:"customer",label:"Requested by",render:r => r.customer || "—"},
                {key:"type",label:"Request type",render:r => r.type || "—"},
                {key:"detail",label:"Description",render:r => <div style={{whiteSpace:"normal",overflowWrap:"anywhere",maxWidth:320}}>
                  {r.detail.length > 90 ? r.detail.slice(0,90)+"…" : r.detail || "—"}</div>},
                {key:"date",label:"Submitted",render:r => r.date || "—"},
                {key:"status",label:"Status",render:r => <StatusBadge status={r.status || "—"} />},
                {key:"actions",label:"Actions",render:r => <div className="row" style={{flexWrap:"wrap"}}>
                  <button className="btn btn-ghost btn-sm" onClick={() => select(r.id)}>View details</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => editStatus(r)}>Update Status</button>
                  {r.status === "Pending" && <>
                    <button className="btn btn-primary btn-sm" onClick={() => editStatus(r,"Approved")}>Approve</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => editStatus(r,"Declined")}>Reject</button>
                  </>}
                </div>},
              ]} />}
        </section>
        {detail && <Modal open title="Request details" subtitle={detail.id} onClose={() => select("")}
          footer={<>
            <button className="btn btn-ghost" onClick={() => select("")}>Close</button>
            <button className="btn btn-primary" onClick={() => editStatus(detail)}>Update Status</button>
          </>}>
          <RequestInfo row={detail} />
        </Modal>}
      </>}
    {editing && <UpdateSupportStatus {...editing} close={() => setEditing(undefined)}>
      <RequestInfo row={editing.row} />
      <p className="muted small">Only the request status will change. Any booking, payment or delivery action must be handled separately.</p>
    </UpdateSupportStatus>}
  </>;
}
