import { SendNotification } from "./SendNotification";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Bike, CalendarDays, CheckCircle2, Mail, RefreshCcw, Tag, Wallet } from "lucide-react";
import { DataTable, EmptyState, Field, PageHeader, SearchInput, StatCard } from "../../components/ui";
import { useAdminNotifications } from "../../context/AdminNotificationsContext";
import { adminBulkReadIsScoped, type AdminNotification } from "../../services/adminApi";

function MarkAllButton() {
  const { canMarkAll, askMarkAll, bulkBusy, error } = useAdminNotifications();
  return <button className="btn btn-primary btn-sm" disabled={!canMarkAll} onClick={askMarkAll} aria-busy={bulkBusy}>
    {bulkBusy && !error && <RefreshCcw className="spin" size={14} />}
    {bulkBusy ? error ? "Refresh to verify" : "Updating inbox…" : "Mark All as Read"}
  </button>;
}

function ScopeWarning() {
  const { unread } = useAdminNotifications();
  return !adminBulkReadIsScoped && unread > 0
    ? <p className="muted" style={{fontSize:12, padding:"8px 13px"}}>Mark All is disabled because this server would also mark other users’ notifications as read.</p>
    : null;
}

function readLabel(row: AdminNotification) {
  return row.read === null ? "Unknown" : row.read ? "Read" : "Unread";
}

function relative(row: AdminNotification, now: number) {
  if (row.created === null) return row.time || "Time unavailable";
  const seconds = (row.created - now) / 1000;
  const format = new Intl.RelativeTimeFormat("en", {numeric:"auto"});
  if (Math.abs(seconds) < 60) return "Just now";
  if (Math.abs(seconds) < 3600) return format.format(Math.trunc(seconds / 60), "minute");
  if (Math.abs(seconds) < 86400) return format.format(Math.trunc(seconds / 3600), "hour");
  return format.format(Math.trunc(seconds / 86400), "day");
}

function Notice({row, now}: {row: AdminNotification; now: number}) {
  const { soleAdmin, pending, markRead, error, bulkBusy } = useAdminNotifications();
  const busy = pending.has(row.id);
  const eligible = row.audience === "admin" && soleAdmin;
  const type = row.type.toLowerCase();
  const Icon = type === "rental" ? Bike : type === "payment" ? Wallet : type === "offer" ? Tag : Bell;
  return <article className={"notice " + readLabel(row).toLowerCase()}>
    <span className={"notice-icon " + (Icon === Bell ? "" : type)}><Icon size={15} /></span>
    <div className="notice-copy" style={{overflowWrap:"anywhere",whiteSpace:"normal"}}>
      <strong style={{fontWeight:row.read === false ? 750 : 400}}>{row.title || "Notification"}</strong>
      <p style={{whiteSpace:"pre-wrap"}}>{row.body}</p>
      <small>{[row.type, relative(row,now), readLabel(row)].filter(Boolean).join(" · ")}</small>
      {row.read === false && <div style={{marginTop:6}}>
        {eligible ? <button className="btn btn-ghost btn-sm" disabled={busy || bulkBusy || !!error}
          onClick={() => markRead(row.id)}>
          {busy && !error && <RefreshCcw size={12} className="spin" />}
          {busy ? error ? "Refresh to verify" : "Marking as read..." : "Mark as Read"}
        </button> : <small>{row.audience === "admin" ? "Individual read status unavailable" : "Read-only audience"}</small>}
      </div>}
    </div>
    {row.read === false && <i className="unread-dot" />}
  </article>;
}

function FeedState() {
  const {rows, error, loading, refresh} = useAdminNotifications();
  if (error) return <div className="card-pad" role="alert">
    <p>{error} {rows && "Showing the last available notifications."}</p>
    <button className="btn btn-ghost btn-sm" disabled={loading} onClick={refresh}>Retry</button>
  </div>;
  return !rows && loading ? <div className="card-pad" role="status">Loading notifications…</div> : null;
}

export function NotificationDropdown({close}: {close: () => void}) {
  const {inbox, rows, loading, refresh, now, unread} = useAdminNotifications();
  return <div className="notif-drawer">
    <div className="notif-drawer-head" style={{flexWrap:"wrap",gap:6}}><h4>Notifications{rows && <small style={{display:"block"}}>{inbox.some(n => n.read === null) ? "Unknown" : unread} unread</small>}</h4>
      <MarkAllButton />
      <button className="icon-btn" aria-label="Refresh notifications" disabled={loading} onClick={refresh}>
        <RefreshCcw size={14} className={loading ? "spin" : ""} />
      </button>
    </div>
    <div className="notif-drawer-body">
      <ScopeWarning />
      <FeedState />
      {rows && !inbox.length && <p className="card-pad muted">No notifications in your inbox.</p>}
      {inbox.slice(0,6).map(row => <Notice key={row.id} row={row} now={now} />)}
    </div>
    <Link className="btn btn-ghost btn-block btn-sm" to="/admin/notifications" onClick={close}>View All Notifications</Link>
  </div>;
}

export function AdminNotifications() {
  const {rows, inbox, now, loading, refresh} = useAdminNotifications();
  const [composing, setComposing] = useState(false);
  const [all, setAll] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState("Newest first");
  const source = all ? rows ?? [] : inbox;
  const today = new Date(now).toDateString();
  const isToday = (row: AdminNotification) => row.created !== null && new Date(row.created).toDateString() === today;
  const query = search.trim().toLowerCase();
  const categories = [...new Set(source.map(row => row.type).filter(Boolean))].sort();
  const visible = source.filter(row => {
    if (type && row.type !== type) return false;
    if (filter === "Today" ? !isToday(row) : filter && readLabel(row) !== filter) return false;
    return [row.id,row.title,row.body,row.type,row.audience].some(text => text.toLowerCase().includes(query));
  });
  if (sort === "Oldest first") visible.reverse();
  if (sort === "Title") visible.sort((a,b) => a.title.localeCompare(b.title));
  if (sort === "Unread first") visible.sort((a,b) => Number(b.read === false) - Number(a.read === false));
  return <>
    <PageHeader eyebrow="System" title="Notifications"
      subtitle="Your inbox includes admin and shared notifications. Refreshes every 30 seconds while visible."
      actions={<>
        <MarkAllButton />
        <button className="btn btn-primary btn-sm" onClick={() => setComposing(true)}>Send Notification</button>
        <button className="btn btn-primary btn-sm" disabled={loading} onClick={refresh}>
        <RefreshCcw size={14} className={loading ? "spin" : ""} /> Refresh Notifications
      </button></>} />
    <ScopeWarning />
    {composing && <SendNotification close={() => setComposing(false)} onHistory={() => {
      setAll(true); setFilter(""); setSearch(""); setType(""); setSort("Newest first");
    }} />}
    <FeedState />
    {rows && <>
      <div className="stat-grid">
        <StatCard label="Total Notifications" value={source.length} icon={Bell} />
        <StatCard label="Unread Notifications" value={source.some(n => n.read === null) ? "—" : source.filter(n => n.read === false).length} icon={Mail} />
        <StatCard label="Read Notifications" value={source.filter(n => n.read === true).length} icon={CheckCircle2} accent="green" />
        <StatCard label="Today's Notifications" value={source.filter(isToday).length} icon={CalendarDays} accent="blue"
          hint={source.some(n => n.created === null) ? "Excludes undated notices" : "Local time"} />
      </div>
      <section className="card card-pad" style={{marginTop:16,minWidth:0}}>
        <div className="toolbar" style={{flexWrap:"wrap",gap:10}}>
          <SearchInput value={search} onChange={setSearch} placeholder="Search notifications" />
          <button className="btn btn-ghost btn-sm" onClick={() => {setType("");setSearch("");setFilter("");}}>Clear filters</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(165px,100%),1fr))",gap:10,marginBottom:16}}>
          <Field label="Audience"><select value={all ? "all" : "inbox"} onChange={e => {setAll(e.target.value === "all");setType("");}}>
            <option value="inbox">Admin inbox</option><option value="all">All audiences</option>
          </select></Field>
          <Field label="Filter"><select value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">All Notifications</option><option>Unread</option><option>Read</option><option>Today</option>
          </select></Field>
          <Field label="Category"><select value={type} onChange={e => setType(e.target.value)}>
            <option value="">All categories</option>
            {type && !categories.includes(type) && <option>{type}</option>}
            {categories.map(value => <option key={value}>{value}</option>)}
          </select></Field>
          <Field label="Sort by"><select value={sort} onChange={e => setSort(e.target.value)}>
            <option>Newest first</option><option>Oldest first</option><option>Unread first</option><option>Title</option>
          </select></Field>
        </div>
        <DataTable<AdminNotification> key={JSON.stringify([all,filter,type,sort,search])} rows={visible}
          empty={<EmptyState icon={Bell} title={source.length ? "No matching notifications" : "No notifications"}
            message={source.length ? "Try clearing the filters." : "Refresh to check for new messages."} />}
          columns={[
            {key:"id", label:"ID", render:row => row.id},
            {key:"title", label:"Notification", render:row => <Notice row={row} now={now} />},
            {key:"audience", label:"Audience", render:row => row.audience || "—"},
            {key:"created", label:"Created", render:row => row.created === null ? row.time || "—" : new Date(row.created).toLocaleString()},
          ]} />
      </section>
    </>}
  </>;
}
