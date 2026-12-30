import { customerConnection, getAuthToken } from "./adminApi";
export * from "./rentalRules";
import type {Application} from "./rentalRules";
export const rentalPath = (admin = false) =>
  customerConnection.base +
  (admin ? "/admin/kyc" : "/customer") +
  "/applications";
function failure(status: number, message?: string) {
  return new Error(
    status === 404
      ? "Booking verification is unavailable on this server. Payment stays locked."
      : status === 401
        ? "Please sign in again."
        : message || "Could not verify the application. Refresh and retry.",
  );
}
export async function rental<T>(
  path: string,
  method = "GET",
  body?: unknown,
  admin = false,
  blob = false,
): Promise<T> {
  const token = getAuthToken();
  if (!token) throw failure(401);
  const res = await fetch(rentalPath(admin) + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      "ngrok-skip-browser-warning": "true",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (token !== getAuthToken()) throw failure(401);
  if (!res.ok)
    throw failure(res.status, (await res.json().catch(() => null))?.message);
  if (blob) return (await res.blob()) as T;
  if (res.status === 204 || res.headers.get("content-length") === "0")
    return undefined as T;
  if (!res.headers.get("content-type")?.includes("json")) throw failure(404);
  return res.json();
}
export function upload(
  path: string,
  file: File,
  progress: (n: number) => void,
) {
  return new Promise<Application>((resolve, reject) => {
    const token = getAuthToken();
    if (!token) return reject(failure(401));
    const xhr = new XMLHttpRequest();
    xhr.open("POST", rentalPath() + path);
    xhr.timeout = 90000;
    xhr.setRequestHeader("Authorization", "Bearer " + token);
    xhr.setRequestHeader("ngrok-skip-browser-warning", "true");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((e.loaded * 100) / e.total));
    };
    xhr.onload = () =>
      xhr.status === 200 && xhr.response?.id && token === getAuthToken()
        ? resolve(xhr.response)
        : reject(failure(xhr.status, xhr.response?.message));
    xhr.onerror = xhr.ontimeout = () => reject(failure(0));
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
}
