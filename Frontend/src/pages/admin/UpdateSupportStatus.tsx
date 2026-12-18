import { useEffect, useRef, useState, type ReactNode } from "react";
import { Field, Modal } from "../../components/ui";
import { useApp } from "../../context/AppContext";
import type { Complaint, SupportRequest } from "../../data/seed";
import { adminApi, ApiError, complaintStatuses, requestStatuses, getAuthToken } from "../../services/adminApi";

interface Props {
  row: Complaint | SupportRequest;
  initialStatus?: string;
  close: () => void;
  children: ReactNode;
}

function describe(err: unknown) {
  if (err instanceof TypeError) return "Network or CORS error. Check your connection and the API tunnel.";
  if (err instanceof Error && err.name === "TimeoutError") return "The request timed out.";
  return err instanceof Error ? err.message : "Unable to verify the record.";
}

export function UpdateSupportStatus({ row, close, children, initialStatus = "" }: Props) {
  const { session, adminComplaints, adminRequests, toast, logout } = useApp();
  const request = "type" in row;
  const label = request ? "Request" : "Complaint";
  const list = request ? adminRequests : adminComplaints;
  const load = request ? adminApi.getAdminRequests : adminApi.getAdminComplaints;
  const update = request ? adminApi.updateAdminRequestStatus : adminApi.updateAdminComplaintStatus;
  const [status, setStatus] = useState(initialStatus);
  const [review, setReview] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const locked = useRef(false);
  const check = useRef<AbortController | null>(null);
  useEffect(() => () => check.current?.abort(), []);
  const token = getAuthToken();
  const choices = (request ? requestStatuses : complaintStatuses).filter(value => value !== row.status);
  const valid = session?.role === "admin" && !!token && choices.some(value => value === status);

  function back() {
    if (locked.current) return;
    if (review) setReview(false);
    else close();
  }

  async function submit() {
    if (!valid || token !== getAuthToken() || locked.current) return;
    if (!review) return setReview(true);
    locked.current = true;
    setError("");
    setProgress("Checking current status…");
    const controller = new AbortController();
    check.current = controller;
    let submitted = false;
    let failure = "";
    let message = "";
    try {
      const rows = await load(controller.signal);
      if (controller.signal.aborted || token !== getAuthToken()) return;
      const current = rows.find(item => item.id === row.id);
      if (!current || Object.entries(row).some(([key, value]) => Reflect.get(current, key) !== value)) {
        toast("warning", label + " changed", "Review the latest details before updating.");
        close();
        void list.refresh();
        return;
      }
      submitted = true;
      setProgress("Updating status…");
      const result = await update(row.id, status);
      message = result.message || "";
    } catch (err) {
      if (controller.signal.aborted || token !== getAuthToken()) return;
      if (err instanceof ApiError && err.status === 401) {
        logout();
        toast("warning", "Session expired", err.message);
        return;
      }
      failure = describe(err);
      if (!submitted || (err instanceof ApiError && [400,403,422].includes(err.status))) {
        locked.current = false;
        setProgress("");
        setReview(false);
        setError(failure);
        return;
      }
    }
    if (token !== getAuthToken()) return;
    // A lost PATCH response is ambiguous. Only read from the backend from here.
    setProgress("Verifying updated status…");
    void Promise.allSettled([adminApi.getOverview(), adminApi.getAdminReports()]);
    const latest = (await list.refresh())?.find(item => item.id === row.id);
    if (token !== getAuthToken()) return;
    const confirmed = latest?.status === status;
    toast(confirmed && !failure ? "success" : "warning",
      confirmed ? label + " status verified" : "Status change unconfirmed",
      [failure || (confirmed ? message : ""), row.id, latest?.status || "Refresh complaints before trying again."].filter(Boolean).join(" · "));
    close();
  }

  return <Modal open onClose={back} subtitle={row.id}
    title={review ? "Confirm status change" : "Update " + label + " Status"}
    footer={<>
      <button className="btn btn-ghost" disabled={!!progress} onClick={back}>{review ? "Go Back" : "Cancel"}</button>
      <button className="btn btn-primary" disabled={!valid || !!progress} onClick={() => void submit()}>
        {progress ? <span role="status">{progress}</span> : review ? "Confirm Update" : "Update Status"}
      </button>
    </>}>
    {children}
    {review ? <p>Change this {label.toLowerCase()} from <strong>{row.status || "unspecified"}</strong> to <strong>{status}</strong>?</p>
      : <Field label="Select New Status" required>
        <select value={status} onChange={event => {setStatus(event.target.value); setError("");}}>
          <option value="">Select a status</option>
          {choices.map(value => <option key={value}>{value}</option>)}
        </select>
      </Field>}
    {error && <p role="alert" className="form-error">{error}</p>}
  </Modal>;
}
