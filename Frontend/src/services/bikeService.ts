import { apiFetch, customerConnection, getAuthToken } from "./adminApi";

export type Point = { lat: number; lng: number };
export type Technician = {
  id: string;
  name: string;
  phone: string;
  area: string;
  pins: string;
  years: number;
  specialty: string;
  lat: number | null;
  lng: number | null;
  active: boolean;
  available: boolean;
  revision: number;
};
export type Rental = {
  id: string;
  name: string;
  phone: string;
  bike: string;
  regNo: string;
  start: string;
  end: string;
  remaining: number;
};
export type Ticket = {
  id: string;
  revision: number;
  detail: {
    rental: Rental;
    technician: string;
    contact: string;
    stage: number;
    serviceTime: string;
    labour: number;
    parts: number;
    note?: string;
    approved: boolean;
    paid: boolean;
    stars: number;
    photos: number;
    events: { label: string; time: string }[];
    visit: {
      technicianId: string;
      issue: string;
      description: string;
      address: string;
      landmark: string;
      pin: string;
      scheduled: string | null;
      lat: number | null;
      lng: number | null;
    };
  };
};
export type ServiceData = {
  technicians: { info: Technician; rating: number | null }[];
  issues: string[];
  stages: string[];
  daily: number;
  today: string;
  rentals: Rental[];
  tickets: Ticket[];
};

export async function serviceApi<T>(
  admin: boolean,
  path = "",
  body?: object,
  signal?: AbortSignal,
) {
  const token = getAuthToken();
  if (!token) throw Error("Please sign in again.");
  const result = await apiFetch<T>(
    (admin ? "/admin" : "/customer") + "/service" + path,
    {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
        : AbortSignal.timeout(30000),
    },
    { ...customerConnection, token },
  );
  if (getAuthToken() !== token) throw Error("Session changed. Sign in again.");
  if (!result || typeof result !== "object")
    throw Error("Service API unavailable. Check the backend version.");
  return result;
}

export const rupees = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n);
export const localTime = (s: string) =>
  s.slice(0, 16).replace("T", " ") + " IST";
export const covers = (t: Technician, pin: string) =>
  t.pins.split(",").some((p) => p.trim() === pin);
export const message = (e: unknown) =>
  e instanceof Error ? e.message : "Service request failed.";

export function invoice(ticket: Ticket) {
  const d = ticket.detail;
  const text = [
    "EV Rental Hub | Bike service invoice",
    ticket.id,
    localTime(d.serviceTime),
    d.rental.name,
    d.rental.bike + " / " + d.rental.regNo,
    d.technician,
    d.visit.issue,
    "Service: " + rupees(d.labour),
    "Parts: " + rupees(d.parts),
    d.note || "",
    "Total: " + rupees(d.parts + d.labour),
    d.parts + d.labour === 0
      ? "No payment due"
      : d.paid
        ? "Paid"
        : "Payment pending",
  ].join("\n");
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = ticket.id + ".txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readDamage(files: FileList | null) {
  const selected = Array.from(files || []);
  if (
    selected.length > 3 ||
    selected.some(
      (f) => f.size > 1048576 || !["image/png", "image/jpeg"].includes(f.type),
    )
  )
    throw Error("Choose up to three JPEG or PNG photos, 1 MB each.");
  return Promise.all(
    selected.map(
      (file) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(Error("Could not read photo."));
          reader.readAsDataURL(file);
        }),
    ),
  );
}
