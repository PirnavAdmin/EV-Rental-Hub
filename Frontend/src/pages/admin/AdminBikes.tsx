import { TableSkeleton } from "../../components/ui";
import { DeleteBike } from "./DeleteBike";
import { EditBike } from "./EditBike";
import { AddBike } from "./AddBike";
import { useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { UpdateBikeStatus } from "./UpdateBikeStatus";
import { ArrowLeftRight, AlertTriangle, BatteryCharging, Bike as BikeIcon, CalendarCheck, CheckCircle2, Download, Gauge, Plus, RefreshCcw, Truck, Wrench } from "lucide-react";
import { useApp } from "../../context/AppContext";
import type { Bike } from "../../data/seed";
import { BikeImage } from "../../components/AdminBikeImage";
import { AdminBikeDetails } from "./AdminBikeDetails";
import { DataTable, EmptyState, PageHeader, SearchInput, StatCard, StatusBadge } from "../../components/ui";
import { fleetMetrics, located, lowBattery, percent } from "../../utils/fleet";

const money = new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", minimumFractionDigits:0, maximumFractionDigits:2});
const fee = (n:number) => Number.isFinite(n) ? money.format(n) : "—";
const km = (n:number) => Number.isFinite(n) ? n.toLocaleString("en-IN")+" km" : "—";
const coordinates = (b:Bike) => located(b) ? b.lat+", "+b.lng : "—";
const fields = ["status","hubId","brand","area"] as const;
const initial = {status:"", hubId:"", brand:"", area:"", battery:""};
const labels = { status:"Status", hubId:"Hub", brand:"Brand", area:"Operating area" };
const order = ["id","brand","model","regNo","battery","daily","odo","status"] as const;
const sortLabels = ["Bike ID","Brand","Model","Registration","Battery","Daily charge","Odometer","Status"];

function exportFleet(rows:Bike[]) {
  const columns = ["id","name","brand","model","category","regNo","hubId","area","battery","daily","weekly","monthly","deposit","status","odo"] as const;
  const csv = [columns.join(","), ...rows.map(row => columns.map(key => {
    const value = Number.isNaN(row[key]) ? "" : String(row[key]);
    return '"' + (/^\s*[=+@-]/.test(value) ? "'" : "") + value.replace(/"/g,'""') + '"';
  }).join(","))].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], {type:"text/csv"}));
  link.download = "evhub-fleet.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

export function AdminBikes() {
  const { db, adminFleet, adminTasks } = useApp();
  const { rows, loading, error, refresh } = adminFleet;
  const location = useLocation();
  const [search,setSearch] = useState("");
  useEffect(() => setSearch(new URLSearchParams(location.search).get("q") ?? ""), [location.search]);
  const [filters,setFilters] = useState(initial);
  const [sort,setSort] = useState(0);
  const [desc,setDesc] = useState(false);
  const [selected,select] = useState("");
  const [editing,edit] = useState<Bike | "new" | null>(null);
  const [statusId,setStatusId] = useState("");
  const [remove,setRemove] = useState("");
  const summary = fleetMetrics(rows);
  const hub = (id:string) => db.hubs.find(h => h.id === id)?.name || id || "—";
  const query = search.trim().toLowerCase();
  const visible = rows.filter(b => {
    if (!fields.every(key => !filters[key] || b[key] === filters[key])) return false;
    if (filters.battery === "low" && !(b.battery < lowBattery)) return false;
    if (filters.battery === "normal" && !(b.battery >= lowBattery)) return false;
    if (filters.battery === "missing" && Number.isFinite(b.battery)) return false;
    return [b.id,b.brand,b.model,b.name,b.regNo,b.area].some(v => v.toLowerCase().includes(query));
  }).sort((a,b) => {
    const x = a[order[sort]], y = b[order[sort]];
    if (Number.isNaN(x) || Number.isNaN(y)) return Number(Number.isNaN(x))-Number(Number.isNaN(y));
    if (typeof x === "number" && typeof y === "number") return (x-y) * (desc ? -1 : 1);
    return String(x).localeCompare(String(y), "en", {numeric:true}) * (desc ? -1 : 1);
  });
  const tasks = new Map(db.bookings.map(row => [row.id,row.bikeId]));
  return <>
    <PageHeader eyebrow="Fleet operations" title="Bike management" subtitle="Fleet records and last reported locations."
      actions={<>
        <button className="btn btn-ghost btn-sm" disabled={loading} onClick={refresh}><RefreshCcw size={14} className={loading?"spin":""}/> Refresh Bikes</button>
        <button className="btn btn-ghost btn-sm" onClick={()=>exportFleet(visible)} disabled={!visible.length}><Download size={14}/> Export</button>
        <button className="btn btn-primary btn-sm" disabled={loading || !!error} onClick={()=>edit("new")}><Plus size={14}/> Add bike</button>
      </>}/>
    {loading && <TableSkeleton label="Loading bikes..." />}
    {error ? <div role="alert" className="card card-pad"><p>{error}</p><button className="btn btn-ghost" onClick={refresh}>Retry</button></div>
    : (!loading || rows.length > 0) && <>
      <div className="stat-grid">
        <StatCard label="Total bikes" value={rows.length} icon={BikeIcon}/>
        <StatCard label="Available" value={summary.available} icon={CheckCircle2} accent="green"/>
        <StatCard label="Rented" value={summary.rented} icon={Truck} accent="blue"/>
        <StatCard label="Reserved" value={summary.reserved} icon={CalendarCheck}/>
        <StatCard label="Maintenance" value={summary.maintenance} icon={Wrench} accent="red"/>
        <StatCard label="Low battery" value={summary.low} hint={"Below "+lowBattery+"%"} icon={AlertTriangle} accent="red"/>
        <StatCard label="Average battery" value={summary.average} hint="Reported readings" icon={BatteryCharging}/>
        <StatCard label="Fleet utilization" value={summary.utilization} hint="Rented or reserved" icon={Gauge} accent="blue"/>
      </div>
      <div className="toolbar" style={{flexWrap:"wrap",gap:8}}>
        <SearchInput value={search} onChange={setSearch} placeholder="ID, brand, model, registration or area"/>
        {fields.map(key=><select key={key} aria-label={labels[key]} value={filters[key]} onChange={e=>setFilters({...filters,[key]:e.target.value})}>
          <option value="">{labels[key]} · All</option>
          {[...new Set(rows.map(b=>b[key]).filter(Boolean))].sort().map(v=><option value={v} key={v}>{key==="hubId"?hub(v):v}</option>)}
        </select>)}
        <select aria-label="Battery percentage" value={filters.battery} onChange={e=>setFilters({...filters,battery:e.target.value})}>
          <option value="">Battery · All</option><option value="low">Below {lowBattery}%</option>
          <option value="normal">{lowBattery}–100%</option><option value="missing">No reading</option>
        </select>
        <select aria-label="Sort bikes" value={sort} onChange={e=>setSort(Number(e.target.value))}>
          {sortLabels.map((v,i)=><option key={v} value={i}>Sort by {v}</option>)}
        </select>
        <button className="btn btn-ghost btn-sm" onClick={()=>setDesc(!desc)}>{desc?"Descending":"Ascending"}</button>
        <button className="btn btn-ghost btn-sm" onClick={()=>{setFilters(initial);setSearch("");}}>Clear filters</button>
      </div>
      <DataTable<Bike> key={JSON.stringify([filters,search,sort,desc])} rows={visible}
        empty={<EmptyState title={rows.length?"No matching bikes":"No bikes returned"} message={rows.length?"Try clearing filters.":"Refresh to check for new records."}/>}
        columns={[
          {key:"vehicle",label:"Bike / ID",render:b=><div className="table-cell-main"><BikeImage path={b.image} name={b.name}/><div><strong>{b.name||b.id}</strong><small>{b.id}</small></div></div>},
          {key:"status",label:"Status",render:b=><StatusBadge status={b.status}/>},
          {key:"actions",label:"Actions",render:b=><div className="row" style={{flexWrap:"wrap"}}><button className="btn btn-ghost btn-sm" onClick={()=>select(b.id)}>View Details</button>
            <button className="btn btn-ghost btn-sm" onClick={()=>setStatusId(b.id)}><ArrowLeftRight size={14}/> Change Status</button></div>},
          {key:"brand",label:"Brand / model",render:b=><>{b.brand||"—"}<br/>{b.model||"—"}</>},
          {key:"reg",label:"Registration",render:b=>b.regNo||"—"},
          {key:"battery",label:"Battery",render:b=>percent(b.battery)},
          {key:"area",label:"Area",render:b=>b.area||"—"},
          {key:"hub",label:"Hub",render:b=>hub(b.hubId)},
          ...(["daily","weekly","monthly","deposit"] as const).map((key,i)=>({key,label:["Daily","Weekly","Monthly","Security deposit"][i],render:(b:Bike)=>fee(b[key])})),
          {key:"odo",label:"Odometer",render:b=>km(b.odo)},
          {key:"location",label:"Coordinates",render:coordinates},
          {key:"bookings",label:"Active / upcoming",render:b=>db.bookings.filter(r=>r.bikeId===b.id && ["Active","Upcoming"].includes(r.status)).map(r=>r.id).join(", ")||"—"},
          {key:"tasks",label:"Linked tasks",render:b=>adminTasks.rows.filter(t=>t.bookingId && tasks.get(t.bookingId)===b.id).map(t=>t.id+" "+t.status).join(", ")||"—"},
        ]}/>
    </>}
    {statusId && <UpdateBikeStatus key={statusId} id={statusId} close={()=>setStatusId("")}/>}
    {selected && !statusId && !editing && <AdminBikeDetails key={JSON.stringify([selected,adminFleet.revision])} id={selected} close={()=>select("")}
      edit={edit} changeStatus={()=>setStatusId(selected)} remove={()=>{setRemove(selected);select("");}}/>}
    {editing==="new" ? <AddBike close={()=>edit(null)} created={()=>{edit(null);setSearch("");setFilters(initial);setSort(0);setDesc(true);}}/>
      : editing && <EditBike key={editing.id} id={editing.id} close={()=>edit(null)} saved={()=>{edit(null);select("");}}/>}
    {remove && <DeleteBike key={remove} id={remove} close={()=>setRemove("")}/> }
  </>;
}

