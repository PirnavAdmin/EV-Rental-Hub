import { UpdateSupportStatus } from "./UpdateSupportStatus";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, MessageSquare, RefreshCcw } from "lucide-react";
import { DataTable, EmptyState, Field, Modal, PageHeader, SearchInput, StatCard, StatusBadge } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import type { Complaint } from "../../data/seed";

const filters = ["status", "priority", "category"] as const;
const initial = {status:"", priority:"", category:"", from:"", to:"", search:""};
const sortFields = { date:"Submission date", id:"Complaint ID", subject:"Title", customer:"Customer",
  priority:"Priority", status:"Status", category:"Category" };

function ComplaintInfo({row}: {row: Complaint}) {
  return <div style={{overflowWrap:"anywhere"}}>
      <h3>{row.subject || "Untitled complaint"}</h3>
      <div className="detail-list">
        <div><span>Customer</span><b>{row.customer || "—"}</b></div>
        <div><span>Bike</span><b>{row.bikeName || "—"}</b></div>
        <div><span>Submitted</span><b>{row.date || "—"}</b></div>
        <div><span>Category</span><b>{row.category || "—"}</b></div>
        <div><span>Priority</span><StatusBadge status={row.priority || "—"} /></div>
        <div><span>Status</span><StatusBadge status={row.status || "—"} /></div>
      </div>
      <h4>Description</h4>
      <p style={{whiteSpace:"pre-wrap"}}>{row.description || "No description supplied."}</p>
    </div>;
}

export function AdminComplaints() {
  const { session, adminComplaints: { rows, loading, error, refresh } } = useApp();
  const [criteria, setCriteria] = useState(initial);
  const [sort, setSort] = useState<keyof typeof sortFields>("date");
  const [descending, setDescending] = useState(true);
  const [editing, setEditing] = useState<Complaint>();
  const [selected, select] = useState("");
  if (session?.role !== "admin") return <EmptyState title="Admin access only" message="Sign in as an administrator." />;
  const update = (changes: Partial<typeof initial>) => setCriteria(prev => ({...prev,...changes}));
  const { from, to, search } = criteria;
  const invalid = !!(from && to && from > to);
  const query = search.trim().toLowerCase();
  const detail = rows.find(row => row.id === selected);
  const displayed = rows.filter(row => {
    if (filters.some(key => criteria[key] && row[key] !== criteria[key])) return false;
    const day = row.date.slice(0,10);
    if ((from || to) && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || (from && day < from) || (to && day > to))) return false;
    return Object.values(row).some(value => typeof value === "string" && value.toLowerCase().includes(query));
  }).sort((a,b) => {
    const compare = sort === "priority"
      ? ["Low","Medium","High","Urgent"].indexOf(a.priority) - ["Low","Medium","High","Urgent"].indexOf(b.priority)
      : a[sort].localeCompare(b[sort], undefined, { numeric:true });
    return (descending ? -1 : 1) * (compare || a.id.localeCompare(b.id, undefined, {numeric:true}));
  });
  const count = (status: string) => rows.filter(row => row.status === status).length;
  return <>
    <PageHeader eyebrow="Customer support" title="Complaint management" subtitle="Review customer issues, priorities and current status."
      actions={<button className="btn btn-primary btn-sm" disabled={loading} onClick={() => {select(""); refresh();}}>
        <RefreshCcw size={14} /> Refresh Complaints
      </button>} />
    {loading ? <div className="card card-pad" role="status">Loading complaints…</div>
      : error ? <div className="card card-pad" role="alert"><p>{error}</p>
        <button className="btn btn-primary btn-sm" onClick={refresh}>Retry</button></div>
      : <>
        <div className="stat-grid">
          <StatCard label="Total Complaints" value={rows.length} icon={MessageSquare} />
          <StatCard label="Open Complaints" value={count("Open")} icon={AlertTriangle} />
          <StatCard label="In review" value={count("In review")} icon={Clock3} accent="blue" />
          <StatCard label="Resolved Complaints" value={count("Resolved")} icon={CheckCircle2} accent="green" />
          <StatCard label="High Priority" value={rows.filter(row => row.priority === "High").length} icon={AlertTriangle} accent="red" />
        </div>
        <section className="card card-pad" style={{marginTop:16,minWidth:0}}>
          <div className="toolbar" style={{gap:10,flexWrap:"wrap"}}>
            <SearchInput value={search} onChange={search => update({search})} placeholder="Search complaints, bikes or customers" />
            <button className="btn btn-ghost btn-sm" onClick={() => setCriteria(initial)}>Clear filters</button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(155px,100%),1fr))",gap:10,marginBottom:16}}>
            {filters.map(key => <Field label={key[0].toUpperCase()+key.slice(1)} key={key}>
              <select value={criteria[key]} onChange={e => update({[key]:e.target.value})}>
                <option value="">{key === "status" ? "All Complaints" : key === "priority" ? "All priorities" : "All categories"}</option>
                {[...new Set(rows.map(row => row[key]).filter(Boolean))].sort().map(value => <option key={value}>{value}</option>)}
              </select>
            </Field>)}
            <Field label="Submitted from"><input type="date" value={from} onChange={e => update({from:e.target.value})} /></Field>
            <Field label="Submitted through"><input type="date" value={to} onChange={e => update({to:e.target.value})} /></Field>
            <Field label="Sort by"><select value={sort} onChange={e => setSort(e.target.value as keyof typeof sortFields)}>
              {Object.entries(sortFields).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            </select></Field>
            <button className="btn btn-ghost btn-sm" style={{alignSelf:"end"}} onClick={() => setDescending(!descending)}>
              {descending ? "Descending ↓" : "Ascending ↑"}
            </button>
          </div>
          {invalid ? <p role="alert">The end date must be on or after the start date.</p> :
            <DataTable<Complaint> key={JSON.stringify([criteria,sort,descending])} rows={displayed}
              empty={<EmptyState title={rows.length ? "No matching complaints" : "No complaints"}
                message={rows.length ? "Try clearing the filters." : "Refresh to check for new complaints."} />}
              columns={[
                {key:"id",label:"Complaint ID",render:r => r.id},
                {key:"customer",label:"Customer",render:r => r.customer || "—"},
                {key:"bike",label:"Bike",render:r => r.bikeName || "—"},
                {key:"subject",label:"Complaint",render:r => <div style={{whiteSpace:"normal",overflowWrap:"anywhere",maxWidth:260}}>
                  <strong>{r.subject || "—"}</strong>
                  <p className="muted small">{r.description.length > 80 ? r.description.slice(0,80)+"…" : r.description}</p>
                </div>},
                {key:"category",label:"Category",render:r => r.category || "—"},
                {key:"priority",label:"Priority",render:r => <StatusBadge status={r.priority || "—"} />},
                {key:"date",label:"Submitted",render:r => r.date || "—"},
                {key:"status",label:"Status",render:r => <StatusBadge status={r.status || "—"} />},
                {key:"actions",label:"Actions",render:r => <div className="row" style={{flexWrap:"wrap"}}>
                  <button className="btn btn-ghost btn-sm" onClick={() => select(r.id)}>View details</button>
                  <button className="btn btn-primary btn-sm" disabled={!!editing} onClick={() => setEditing(r)}>Update Status</button>
                </div>},
              ]} />}
        </section>
        {detail && <Modal open title="Complaint details" subtitle={detail.id} onClose={() => select("")}
          footer={<>
            <button className="btn btn-ghost" onClick={() => select("")}>Close</button>
            <button className="btn btn-primary" onClick={() => {select(""); setEditing(detail);}}>Update Status</button>
          </>}>
          <ComplaintInfo row={detail} />
        </Modal>}
      </>}
    {editing && <UpdateSupportStatus row={editing} close={() => setEditing(undefined)}>
      <ComplaintInfo row={editing} />
    </UpdateSupportStatus>}
  </>;
}
