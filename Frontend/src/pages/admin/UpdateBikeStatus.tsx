import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Loader2 } from "lucide-react";
import { BikeImage } from "../../components/AdminBikeImage";
import { Field, Modal, StatusBadge } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { adminApi, adminBikeStatuses, ApiError, bikeStatusTransitionsValidated, getAuthToken } from "../../services/adminApi";
import { checkBike, describe, type Review } from "../../utils/bikeReview";

export function UpdateBikeStatus({id,close}:{id:string; close:()=>void}) {
  const {session,adminFleet,refreshAdminData,toast,logout} = useApp();
  const {mergeBike,refreshRelated,refresh:refreshFleet} = adminFleet;
  const [review,setReview] = useState<Review>();
  const [target,setTarget] = useState("");
  const [confirm,setConfirm] = useState(false);
  const [progress,setProgress] = useState("Checking bookings and maintenance…");
  const [error,setError] = useState("");
  const [attempt,reload] = useState(0);
  const locked = useRef(false);
  const active = useRef(false);

  useEffect(()=>{
    if (session?.role !== "admin") return;
    const request = new AbortController();
    const token = getAuthToken();
    active.current = true;
    const current = () => !request.signal.aborted && token === getAuthToken();
    setProgress("Checking bookings and maintenance…");
    setError("");
    setReview(undefined);
    checkBike(id,request.signal,"status").then(data=>{
      if (!current()) return;
      mergeBike(data.bike);
      setReview(data);
      setTarget(data.bike.status);
    }).catch(err=>{
      if (!current()) return;
      if (err instanceof ApiError && err.status === 401) return logout();
      setError(describe(err));
    }).finally(()=>{if (current()) setProgress("");});
    return ()=>{active.current=false; request.abort();};
  },[id,session?.role,attempt,mergeBike,logout]);

  if (session?.role !== "admin") return null;
  const bike = review?.bike;
  const allowed = review && !review.blockers.length && !progress && !error &&
    adminBikeStatuses.includes(target) && target!==bike?.status;

  async function submit() {
    if (!allowed || !review || locked.current) return;
    if (!confirm) return setConfirm(true);
    if (!bikeStatusTransitionsValidated) return;
    const token = getAuthToken();
    const current = () => active.current && token === getAuthToken();
    locked.current = true;
    setProgress("Rechecking bike and bookings…");
    try {
      const latest = await checkBike(id,undefined,"status");
      if (!current()) return;
      mergeBike(latest.bike);
      if (latest.blockers.length || latest.bike.status!==review.bike.status ||
          latest.bike.regNo!==review.bike.regNo || latest.bike.hubId!==review.bike.hubId) {
        setReview(latest);
        throw new Error("Bike information changed. Review the latest records.");
      }
      setProgress("Updating status…");
      let message = "";
      let uncertain = "";
      try {
        message = await adminApi.updateAdminBikeStatus(id,target);
      } catch (err) {
        if (err instanceof ApiError && err.status>=400 && err.status<500 && err.status!==408) throw err;
        uncertain = describe(err);
      }
      if (token!==getAuthToken()) return;
      setProgress("Refreshing fleet…");
      const [detail,related] = await Promise.allSettled([
        adminApi.getAdminBikeById(id),refreshRelated(),refreshAdminData(),refreshFleet(),
      ]);
      if (!current()) return;
      if (detail.status==="rejected") {
        if (detail.reason instanceof ApiError && detail.reason.status===401) throw detail.reason;
        throw new Error([uncertain || message,"Refresh before trying again.",describe(detail.reason)].join(" "));
      }
      mergeBike(detail.value);
      if (detail.value.status!==target)
        throw new Error([uncertain || message,"The latest bike record does not confirm this change."].join(" "));
      if (uncertain) toast("warning","Latest bike status is "+target,uncertain);
      else toast("success","Bike status updated",message || id+" · "+target);
      if (related.status==="rejected" || !related.value) toast("warning","Related fleet data may need refreshing.");
      close();
    } catch (err) {
      if (!current()) return;
      if (err instanceof ApiError && err.status===401) return logout();
      setError(describe(err));
      setConfirm(false);
    } finally {
      locked.current=false;
      if (current()) setProgress("");
    }
  }

  const dismiss = () => { if (!locked.current) confirm ? setConfirm(false) : close(); };
  return <Modal open title={confirm?"Update Bike Status?":"Change Status"} icon={ArrowLeftRight} onClose={dismiss} size="md"
    footer={<>
      <button className="btn btn-ghost" disabled={locked.current} onClick={dismiss}>Cancel</button>
      <button className="btn btn-primary" disabled={!allowed || (confirm && !bikeStatusTransitionsValidated)} onClick={submit}>
        {confirm?"Confirm Update":"Update Status"}
      </button>
    </>}>
    {progress && <div role="status" className="row"><Loader2 size={16} className="spin"/>{progress}</div>}
    {bike && review && <>
      <div className="row" style={{flexWrap:"wrap"}}>
        <BikeImage path={bike.image} name={bike.name || id}/>
        <div style={{overflowWrap:"anywhere"}}><strong>{bike.name || "Name unavailable"}</strong><p>{id}</p></div>
      </div>
      <dl className="bike-facts">
        <div><dt>Registration</dt><dd>{bike.regNo || "—"}</dd></div>
        <div><dt>Assigned hub</dt><dd>{[review.hub,bike.hubId].filter(Boolean).join(" · ") || "—"}</dd></div>
        <div><dt>Current status</dt><dd><StatusBadge status={bike.status}/></dd></div>
        {confirm && <div><dt>New status</dt><dd><StatusBadge status={target}/></dd></div>}
      </dl>
      <h4>Active bookings and reservations</h4>
      {review.open.length ? review.open.map(row=><p key={row.id}>{[row.id,row.status,row.start,row.end].filter(Boolean).join(" · ")}</p>)
        : <p className="muted">No open bookings returned for this bike.</p>}
      {review.blockers.map(reason=><p key={reason} role="alert">{reason}</p>)}
      {!confirm && <Field label="New status" hint="Choose a different status to enable the update.">
        <select aria-label="New status" disabled={!!review.blockers.length || !!progress || !!error} value={target} onChange={e=>setTarget(e.target.value)}>
          {bike.status==="Unknown" && <option disabled value="">Unknown</option>}
          {adminBikeStatuses.map(value=><option key={value} value={value} disabled={value===bike.status}>{value}</option>)}
        </select>
      </Field>}
    </>}
    {error && <p role="alert">{error}</p>}
    {!progress && (error || !!review?.blockers.length) && <button className="btn btn-ghost" onClick={()=>reload(n=>n+1)}>Refresh bike</button>}
  </Modal>;
}
