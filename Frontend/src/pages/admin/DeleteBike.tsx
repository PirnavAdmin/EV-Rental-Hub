import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, RefreshCcw, Trash2 } from "lucide-react";
import { BikeImage } from "../../components/AdminBikeImage";
import { Field, Modal, StatusBadge } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { adminApi, ApiError, bikeDeletionChecksDependencies, getAuthToken } from "../../services/adminApi";

import { checkBike, describe, type Review } from "../../utils/bikeReview";

export function DeleteBike({id,close}:{id:string;close:()=>void}) {
  const { session, adminFleet, logout, toast } = useApp();
  const [review,setReview] = useState<Review>();
  const [confirmation,setConfirmation] = useState("");
  const [progress,setProgress] = useState("Checking bike and dependencies…");
  const [error,setError] = useState("");
  const [revision,reload] = useState(0);
  const [finished,setFinished] = useState(false);
  const locked = useRef(false);
  const mounted = useRef(false);
  const {mergeBike,verifyFleet,refreshRelated} = adminFleet;

  useEffect(()=>{
    if (session?.role !== "admin") return;
    mounted.current = true;
    const token = getAuthToken();
    const request = new AbortController();
    const current = () => !request.signal.aborted && token === getAuthToken();
    const timer = window.setTimeout(async ()=>{
      try {
        if (revision && !await verifyFleet()) throw new Error("Refresh the fleet before retrying.");
        if (!current()) return;
        const data = await checkBike(id,request.signal);
        if (!current()) return;
        mergeBike(data.bike);
        setReview(data);
      } catch (err) {
        if (!current()) return;
        if (err instanceof ApiError && err.status === 401) {
          logout();
          toast("warning","Session expired",err.message);
          return;
        }
        setError(describe(err));
        if (err instanceof ApiError && err.status === 404) void verifyFleet();
      } finally {
        if (current()) setProgress("");
      }
    },0);
    return ()=>{ mounted.current=false; request.abort(); window.clearTimeout(timer); };
  },[session?.role,id,revision,mergeBike,verifyFleet,logout,toast]);

  if (session?.role !== "admin") return null;
  const canDelete = bikeDeletionChecksDependencies && review && !review.blockers.length &&
    !finished && !progress && !error && confirmation === "DELETE";

  function retry() {
    if (locked.current || finished) return;
    setReview(undefined);
    setConfirmation("");
    setError("");
    setProgress("Checking bike and dependencies…");
    reload(n=>n+1);
  }

  async function confirm() {
    if (!canDelete || !review || locked.current) return;
    const token = getAuthToken();
    if (!token) return logout();
    locked.current = true;
    setProgress("Rechecking dependencies…");
    setConfirmation("");
    try {
      const latest = await checkBike(id);
      if (!mounted.current || token !== getAuthToken()) return;
      setReview(latest);
      mergeBike(latest.bike);
      if (latest.blockers.length) return;
      if (JSON.stringify(latest.bike) !== JSON.stringify(review.bike)) {
        setError("The bike changed during confirmation. Refresh and review its details again.");
        return;
      }

      setProgress("Deleting bike…");
      let message = "";
      let uncertain = "";
      try {
        message = await adminApi.deleteAdminBike(id);
      } catch (err) {
        if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408) throw err;
        uncertain = describe(err);
      }
      if (token !== getAuthToken()) return;
      setProgress("Checking the latest fleet…");
      const rows = await verifyFleet();
      if (token !== getAuthToken()) return;
      const present = rows?.some(row=>row.id === id);
      if (!rows || present) {
        if (!uncertain) setFinished(true);
        setError([uncertain || message, !rows ? "Fleet refresh failed." : "The bike is still listed.",
          "Deletion could not be verified. No automatic retry was sent."].filter(Boolean).join(" "));
        return;
      }
      setFinished(true);
      if (uncertain) {
        toast("warning","Bike no longer listed",uncertain+" The DELETE response was not confirmed.");
      } else {
        toast("success","Bike deleted",message || id);
      }
      if (mounted.current) close();
      const complete = await refreshRelated();
      if (!complete && token === getAuthToken()) toast("warning","Refresh incomplete","Check the latest dashboard and reports.");
    } catch (err) {
      if (token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning","Session expired",err.message);
        return;
      }
      setError(describe(err));
      if (err instanceof ApiError && err.status === 404) void verifyFleet();
    } finally {
      locked.current=false;
      if (mounted.current) setProgress("");
    }
  }

  const bike = review?.bike;
  const dismiss = () => { if (!locked.current) close(); };
  return <Modal open title="Delete Bike?" icon={AlertTriangle} onClose={dismiss} size="md"
    footer={<>
      <button type="button" className="btn btn-ghost" onClick={dismiss} disabled={locked.current}>Cancel</button>
      <button type="button" className="btn btn-danger" onClick={confirm} disabled={!canDelete}>
        <Trash2 size={15}/> Confirm Delete
      </button>
    </>}>
    <p className="modal-message">Are you sure you want to delete this bike? This action may permanently remove the selected bike from the fleet.</p>
    {progress && <div role="status" className="row"><Loader2 size={16} className="spin"/>{progress}</div>}
    {review && bike && <>
      <div className="row" style={{flexWrap:"wrap",marginTop:12}}>
        <BikeImage path={bike.image} name={bike.name || bike.id}/>
        <div style={{overflowWrap:"anywhere"}}><strong>{bike.name || "Name unavailable"}</strong><p>{bike.id}</p></div>
        <StatusBadge status={bike.status}/>
      </div>
      <dl className="bike-facts">
        <div><dt>Brand</dt><dd>{bike.brand || "—"}</dd></div>
        <div><dt>Model</dt><dd>{bike.model || "—"}</dd></div>
        <div><dt>Registration</dt><dd>{bike.regNo || "—"}</dd></div>
        <div><dt>Assigned hub</dt><dd>{[review.hub,bike.hubId].filter(Boolean).join(" · ") || "—"}</dd></div>
      </dl>
      <h4>Active bookings and reservations</h4>
      {review.open.length ? review.open.map(row=><p key={row.id}>{[row.id,row.status || "Unknown status",row.start,row.end].filter(Boolean).join(" · ")}</p>)
        : <p className="muted">No open bookings returned for this bike.</p>}
      {review.blockers.map(reason=><p key={reason} role="alert" style={{color:"var(--red)"}}>{reason}</p>)}
    </>}
    {!bikeDeletionChecksDependencies && <p className="info-strip" style={{marginBlock:12}}>
      Deletion is disabled. This server permanently removes bikes without checking reservations or maintenance dependencies.
    </p>}
    {error && <p role="alert" style={{marginBlock:12,overflowWrap:"anywhere"}}>{error}</p>}
    {!progress && !finished && (error || !!review?.blockers.length) &&
      <button type="button" className="btn btn-ghost btn-sm" onClick={retry}><RefreshCcw size={14}/> Refresh checks</button>}
    {review && !finished && <Field label="Type DELETE to confirm">
      <input value={confirmation} autoComplete="off" spellCheck={false} disabled={!bikeDeletionChecksDependencies || !!progress || !!error || !!review.blockers.length}
        onChange={e=>setConfirmation(e.target.value)}/>
    </Field>}
  </Modal>;
}
