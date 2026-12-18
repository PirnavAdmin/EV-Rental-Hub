import { useEffect, useRef, useState } from "react";
import { BatteryCharging, Bike as BikeIcon, Check, Loader2, MapPin, RefreshCcw, Star, Wallet } from "lucide-react";
import { BikeImage } from "../../components/AdminBikeImage";
import MapView from "../../components/MapView";
import { Modal, ProgressBar, StatusBadge } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import type { Bike } from "../../data/seed";
import { adminApi, ApiError, getAuthToken } from "../../services/adminApi";
import { located, lowBattery, markerType, percent } from "../../utils/fleet";

type Props = { id: string; close: () => void; edit: (bike: Bike) => void; changeStatus: () => void; remove: () => void };
type Result = { bike: Bike } | { error: string; missing: boolean };
const currency = new Intl.NumberFormat("en-IN",{ style:"currency",currency:"INR",minimumFractionDigits:0,maximumFractionDigits:2 });
const prices = { hourly:"Hourly", daily:"Daily", weekly:"Weekly", monthly:"Monthly", deposit:"Security deposit" } as const;
const number = (value:number, unit="") => Number.isFinite(value) ? String(value)+unit : "—";

function Reading({label,value,warning}:{label:string;value:number;warning:number}) {
  return <div>
    <div className="split"><span>{label}</span><strong>{percent(value)}</strong></div>
    {Number.isFinite(value) && <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <ProgressBar value={value} tone={value<warning?"red":"green"}/>
    </div>}
  </div>;
}

function Facts({items}:{items:Record<string,string>}) {
  return <dl className="bike-facts">{Object.entries(items).map(([label,value])=>
    <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>
  )}</dl>;
}

function failure(err:unknown) {
  if (err instanceof TypeError) return "Cannot reach the bike service. Check your network, CORS settings and API tunnel.";
  if (err instanceof Error && err.name==="TimeoutError") return "The bike request timed out.";
  return err instanceof Error ? err.message : "Could not retrieve this bike.";
}

export function AdminBikeDetails({id,close,edit,remove,changeStatus}:Props) {
  const {session,adminFleet,logout,toast} = useApp();
  const {mergeBike,loading,revision} = adminFleet;
  const [result,setResult] = useState<Result>();
  const [hub,setHub] = useState("");
  const [hubError,setHubError] = useState("");
  const [attempt,retry] = useState(0);
  const location = useRef<HTMLElement>(null);

  useEffect(()=>{
    if (session?.role!=="admin" || loading) return;
    const token = getAuthToken();
    const request = new AbortController();
    const current = () => !request.signal.aborted && token===getAuthToken();
    setResult(undefined);
    setHub("");
    setHubError("");
    async function load() {
      let received = false;
      try {
        const bike = await adminApi.getAdminBikeById(id,request.signal);
        if (!current()) return;
        received = true;
        mergeBike(bike);
        setResult({bike});
        if (bike.hubId) {
          const hubs = await adminApi.getAdminHubs(request.signal);
          if (!current()) return;
          const name = hubs.find(h=>h.id===bike.hubId)?.name;
          if (name) setHub(name);
          else setHubError("The assigned hub name is unavailable.");
        }
      } catch(err) {
        if (!current()) return;
        if (err instanceof ApiError && err.status===401) {
          logout();
          toast("warning","Session expired","Sign in again to view bike details.");
          return;
        }
        if (received) {
          setHubError("Hub lookup failed. "+failure(err));
          return;
        }
        const missing = err instanceof ApiError && err.status===404 && !err.message.includes("ERR_NGROK_");
        setResult({error:failure(err),missing});
      }
    }
    const timer = window.setTimeout(load,0);
    return ()=>{ window.clearTimeout(timer); request.abort(); };
  },[id,session?.role,loading,revision,attempt,mergeBike,logout,toast]);

  if (session?.role!=="admin") return null;
  const bike = !loading && result && "bike" in result ? result.bike : undefined;
  const canManage = bike && ["Available","Maintenance"].includes(bike.status);
  const refresh = () => { setResult(undefined); retry(n=>n+1); };
  function dismiss() {
    close();
    if (result && "missing" in result && result.missing) void adminFleet.refresh();
  }
  return <Modal open title={bike?.name || "Bike details"} subtitle={id} icon={BikeIcon} size="lg" onClose={dismiss}
    footer={bike && <>
      <button className="btn btn-ghost btn-sm" onClick={refresh}><RefreshCcw size={14}/> Refresh Details</button>
      <button className="btn btn-ghost btn-sm" disabled={bike.status==="Unknown"} onClick={()=>edit(bike)}>Edit bike</button>
      <button className="btn btn-primary btn-sm" onClick={changeStatus}>
        Change Status
      </button>
      <button className="btn btn-danger btn-sm" disabled={!canManage} onClick={remove}>Delete bike</button>
    </>}>
    {loading || !result ? <div className="card-pad row" role="status"><Loader2 size={18} className="spin"/> Loading bike details…</div>
    : "error" in result ? <div role="alert" className="card-pad">
        <h3>{result.missing?"Bike not found":"Bike details unavailable"}</h3>
        <p style={{marginBlock:12}}>{result.error}</p>
        <button className="btn btn-primary btn-sm" onClick={refresh}>Retry</button>
      </div>
    : bike && <div className="bike-details">
      <section className="bike-identity">
        <BikeImage key={bike.image} path={bike.image} name={bike.name || bike.id} large/>
        <div>
          <div className="row" style={{flexWrap:"wrap"}}><StatusBadge status={bike.status}/>
            <button className="btn btn-ghost btn-sm" disabled={!located(bike)}
              onClick={()=>location.current?.scrollIntoView({block:"start"})}><MapPin size={14}/> View Location</button>
          </div>
          <Facts items={{Brand:bike.brand,Model:bike.model,Category:bike.category,Registration:bike.regNo,
            Colour:bike.color,Year:number(bike.year)}}/>
        </div>
      </section>
      <section>
        <h3><BatteryCharging size={16}/> Battery and performance</h3>
        <div className="bike-readings">
          <Reading label="Battery charge" value={bike.battery} warning={lowBattery}/>
          <Reading label="Battery health" value={bike.health} warning={80}/>
        </div>
        <Facts items={{"Riding range":number(bike.range," km"),"Charging time":bike.chargingTime,
          "Top speed":number(bike.topSpeed," km/h"),"Load capacity":bike.load,Odometer:number(bike.odo," km")}}/>
      </section>
      <section>
        <h3><Wallet size={16}/> Rental pricing</h3>
        <div className="bike-prices">{(Object.keys(prices) as (keyof typeof prices)[]).map(key=>
          <div key={key}><small>{prices[key]}</small><strong>{Number.isFinite(bike[key])?currency.format(bike[key]):"—"}</strong></div>
        )}</div>
      </section>
      <section ref={location}>
        <h3><MapPin size={16}/> Recorded location</h3>
        <Facts items={{"Operating area":bike.area,"Assigned hub":hub || (bike.hubId && !hubError?"Loading…":""),
          "Hub ID":bike.hubId,Latitude:number(bike.lat),Longitude:number(bike.lng)}}/>
        {hubError && <p className="muted" role="status">{hubError}</p>}
        {located(bike) ? <MapView height={245} center={[bike.lat,bike.lng]} markers={[{
          id:bike.id,title:bike.name||bike.id,subtitle:bike.status,type:markerType(bike),lat:bike.lat,lng:bike.lng,
        }]}/> : <p className="muted">Location coordinates unavailable.</p>}
      </section>
      <section>
        <h3><Star size={16}/> Reviews and features</h3>
        <Facts items={{"Customer rating":bike.reviews===0?"Unrated":bike.reviews>0?number(bike.rating," / 5"):"—",Reviews:number(bike.reviews)}}/>
        <div className="row" style={{flexWrap:"wrap"}}>
          {bike.features.length ? bike.features.map((feature,i)=><span className="chip" key={i}><Check size={13}/>{feature}</span>)
            : <span className="muted">No features reported.</span>}
        </div>
      </section>
    </div>}
  </Modal>;
}
