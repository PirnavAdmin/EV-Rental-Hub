import { useEffect, useRef, useState } from "react";
import { Modal } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import { adminApi, ApiError, getAuthToken, type AdminOfferResponse } from "../../services/adminApi";
import { OfferCard } from "./AddOffer";

interface Props {
  offer: AdminOfferResponse;
  close: () => void;
  finish: (rows?: AdminOfferResponse[]) => void;
}

function errorMessage(err: unknown) {
  if (err instanceof TypeError) return "Network or CORS error. Check the API tunnel.";
  if (err instanceof Error && err.name === "TimeoutError") return "The request timed out.";
  return err instanceof Error ? err.message : "Could not verify the offer.";
}

export function ToggleOffer({ offer, close, finish }: Props) {
  const { session, toast, logout } = useApp();
  const [progress, setProgress] = useState("");
  const locked = useRef(false);
  const preflight = useRef<AbortController | null>(null);
  useEffect(() => () => preflight.current?.abort(), []);
  const token = getAuthToken();
  const authorized = session?.role === "admin" && !!token;
  const action = offer.active ? "Deactivate" : "Activate";
  const back = () => { if (!locked.current) close(); };

  async function confirm() {
    if (!authorized || token !== getAuthToken() || locked.current) return;
    locked.current = true;
    const controller = new AbortController();
    preflight.current = controller;
    const expire = (err: unknown) => {
      if (!(err instanceof ApiError && err.status === 401)) return false;
      logout();
      toast("warning", "Session expired", err.message);
      return true;
    };

    setProgress("Checking current status…");
    try {
      const rows = await adminApi.getAdminOffers(controller.signal);
      if (controller.signal.aborted || token !== getAuthToken()) return;
      const current = rows.find(row => row.id === offer.id);
      if (!current || current.active !== offer.active || current.code !== offer.code ||
          current.title !== offer.title || current.discount !== offer.discount || current.detail !== offer.detail) {
        toast("warning", "Offer changed", "Review the refreshed offer before changing its status.");
        finish(rows);
        return;
      }
    } catch (err) {
      if (controller.signal.aborted || token !== getAuthToken() || expire(err)) return;
      toast("error", "Offer unchanged", errorMessage(err));
      finish();
      return;
    }

    // PATCH flips the current bit. A lost response must only trigger reads.
    setProgress("Updating offer…");
    let failure = "";
    let message = "";
    try {
      const result = await adminApi.toggleAdminOffer(offer.id);
      message = result.message || "";
    } catch (err) {
      if (token !== getAuthToken() || expire(err)) return;
      failure = errorMessage(err);
    }
    if (token !== getAuthToken()) return;
    setProgress("Verifying status…");
    void adminApi.getOverview().catch(() => undefined);
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("evhub-offers");
      channel.postMessage("refresh");
      channel.close();
    }
    try {
      const rows = await adminApi.getAdminOffers();
      if (token !== getAuthToken()) return;
      const latest = rows.find(row => row.id === offer.id);
      const changed = latest && latest.active !== offer.active;
      const status = latest ? (latest.active ? "Active" : "Inactive") : "Offer unavailable";
      toast(failure || !changed ? "warning" : "success",
        changed ? "Offer status verified" : "Status change unconfirmed",
        [failure || (changed ? message : ""), offer.code, status].filter(Boolean).join(" · "));
      finish(rows);
    } catch (err) {
      if (token !== getAuthToken() || expire(err)) return;
      toast("warning", "Status unconfirmed", (failure || errorMessage(err)) + " Check the refreshed list before trying again.");
      finish();
    }
  }

  return <Modal open title={action + " offer?"} subtitle={offer.id} onClose={back}
    footer={<>
      <button className="btn btn-ghost" disabled={!!progress} onClick={back}>Go Back</button>
      <button className="btn btn-primary" disabled={!authorized || !!progress} onClick={() => void confirm()}>
        {progress ? <span role="status">{progress}</span> : action + " Offer"}
      </button>
    </>}>
    <OfferCard offer={offer} />
    <p>{offer.active
      ? "Deactivate this code? New booking estimates will no longer accept it."
      : "Activate this code for eligible booking estimates?"}</p>
  </Modal>;
}
