import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { adminApi, ApiError, getAuthToken } from "../../services/adminApi";
import type { Bike } from "../../data/seed";
import { BikeForm } from "./AddBike";

export function EditBike({id, close, saved}:{id:string; close:()=>void; saved:()=>void}) {
  const { session, adminFleet, logout, toast } = useApp();
  const [bike,setBike] = useState<Bike>();
  const [error,setError] = useState("");
  const [revision,retry] = useState(0);
  const {mergeBike} = adminFleet;
  function reload() {
    setBike(undefined);
    setError("");
    retry(n=>n+1);
  }
  useEffect(()=>{
    if (session?.role !== "admin") return;
    const token = getAuthToken();
    const controller = new AbortController();
    const current = () => !controller.signal.aborted && token === getAuthToken();
    const timer = window.setTimeout(async ()=>{
      try {
        const data = await adminApi.getAdminBikeById(id,controller.signal);
        if (!current()) return;
        mergeBike(data);
        setBike(data);
      } catch(err) {
        if (!current()) return;
        if (err instanceof ApiError && err.status===401) {
          logout();
          toast("warning","Session expired",err.message);
          return;
        }
        setError(err instanceof TypeError ? "Check your connection, CORS settings and API tunnel."
          : err instanceof Error ? err.message : "Could not load bike details.");
      }
    },0);
    return ()=>{window.clearTimeout(timer);controller.abort();};
  },[id,session?.role,revision,mergeBike,logout,toast]);

  if(session?.role!=="admin") return null;
  if(bike) return <BikeForm initial={bike} close={close} completed={saved} reload={reload}/>;
  return <Modal open title="Edit bike" subtitle={id} onClose={close} size="sm">
    {error ? <div role="alert"><p>{error}</p><button className="btn btn-ghost" onClick={reload}>Retry</button></div>
      : <div className="row" role="status"><Loader2 size={16} className="spin"/>Loading current bike details…</div>}
  </Modal>;
}
