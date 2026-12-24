import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { apiFetch, customerConnection, getAuthToken } from "./adminApi";

export type Point = { lat: number; lng: number };
export type Technician = {
  account?: string | null;
  opens?: string | null;
  closes?: string | null;
  busy?: boolean;
  outsideHours?: boolean;
  photo?: string | null;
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
    items?: { name: string; amount: number }[];
    rejected?: boolean;
    reassign?: boolean;
    review?: string;
    inspection?: string;
    repair?: string;
    before?: string;
    after?: string;
    codeSent?: string;
    closed?: string;
    latitude?: number;
    longitude?: number;
    located?: string;
    eta?: string;
    earnings?: number | null;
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
      doorstep?: boolean;
      scheduled: string | null;
      lat: number | null;
      lng: number | null;
    };
  };
};
export type ServiceData = {
  profile?: { name: string; area: string } | null;
  supportPhone?: string;
  supportWhatsApp?: string;
  workerId?: string;
  jobs?: Ticket[];
  technicians: {
    reviews?: { stars: number; comment?: string }[];
    info: Technician;
    rating: number | null;
  }[];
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

export function invoice(ticket: Ticket, view = false) {
  const d = ticket.detail;
  const doc = new jsPDF();
  doc.setFillColor(250, 204, 21).roundedRect(17, 15, 13, 13, 3, 3, "F");
  doc
    .setFillColor(17, 24, 39)
    .triangle(24, 16, 20, 23, 24, 23, "F")
    .triangle(23, 21, 27, 21, 23, 27, "F");
  doc
    .setFont("helvetica", "bold")
    .setFontSize(17)
    .text("EV Rental Hub", 34, 24)
    .text("Service invoice", 193, 24, { align: "right" });
  const rows = [
    ["Invoice", "INV-" + ticket.id.slice(3)],
    ["Service request", ticket.id],
    ["Customer", d.rental.name + " / " + d.rental.phone],
    ["Bike", d.rental.bike + " / " + d.rental.regNo],
    ["Technician", d.technician],
    ["Service time", localTime(d.serviceTime)],
    [
      "Completed",
      localTime(
        d.closed ??
          d.events.find((e) => e.label === "Service completed")?.time ??
          d.serviceTime,
      ),
    ],
    ["Issue", d.visit.issue],
    ["Repair", d.repair || "Not recorded"],
    ["Standard service", "INR 500"],
    ...(!d.labour
      ? [
          [
            Date.parse(d.serviceTime) - Date.parse(d.rental.start) <
            30 * 86400000
              ? "Free service discount"
              : "Daily fee already covered",
            "- INR 500",
          ],
        ]
      : []),
    ...(d.items?.length
      ? d.items.map((i) => [i.name, "INR " + i.amount.toFixed(2)])
      : [["Parts " + (d.note || ""), "INR " + d.parts.toFixed(2)]]),
    ["Taxes", "No separate tax recorded"],
    ["Total", "INR " + (d.labour + d.parts).toFixed(2)],
    [
      "Payment",
      !d.labour && !d.parts ? "Nothing due" : d.paid ? "Paid" : "Pending",
    ],
  ];
  autoTable(doc, {
    startY: 36,
    body: rows,
    margin: 17,
    columnStyles: { 0: { cellWidth: 58, fontStyle: "bold" } },
    styles: { cellPadding: 3, textColor: [17, 24, 39] },
    alternateRowStyles: { fillColor: [246, 247, 249] },
  });
  if (view) {
    const url = URL.createObjectURL(doc.output("blob"));
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  } else doc.save(ticket.id + ".pdf");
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
