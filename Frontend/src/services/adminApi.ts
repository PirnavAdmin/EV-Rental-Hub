import type {
  Bike, Booking, Complaint, Customer, DB, Hub, Inspection,
  Notice, Offer, Part, Payment, Repair, Rider, Session, Settings, SupportRequest,
} from "../data/seed";

export const TOKEN_KEY = "evhub_token";

const env = (import.meta as ImportMeta & { env: { DEV: boolean; VITE_API_BASE_URL: string; VITE_API_URL?: string } }).env;
export const customerConnection = {
  base: env.DEV ? "/api" : (env.VITE_API_BASE_URL || "").replace(/\/$/, "") + "/api",
};


export const getAuthToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setAuthToken = (token: string) => {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* ignore storage quota errors */
  }
};

export const clearAuthToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string, init: RequestInit = {}, connection?: { base: string; token?: string },
): Promise<T> {
  const admin = path.startsWith("/admin/");
  if (!connection && (admin || path === "/auth/login")) {
    const token = admin ? getAuthToken() : undefined;
    if (admin && !token) throw new ApiError(401, "Sign in as an administrator.");
    connection = { ...customerConnection, token: token || undefined };
    init = { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000), ...init };
  }
  const token = connection?.token;
  const headers = new Headers(init.headers);
  if (connection) {
    headers.set("Accept", "text/plain");
    headers.set("ngrok-skip-browser-warning", "true");
  }
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${connection?.base ?? customerConnection.base}${path}`, { ...init, headers });
  const contentType = res.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if ((admin || path === "/customer/bikes" || path === "/customer/auth/login") && res.ok && contentType &&
      !["application/json", "text/json", "text/plain"].includes(contentType) && !contentType.endsWith("+json")) {
    throw new ApiError(res.status, "Unexpected API response format. Check the API URL and ngrok tunnel.");
  }
  const text = await res.text();
  let payload: any = null;
  if (text) {
    try {
      payload = JSON.parse(text, admin ? (key, value) =>
        /^(password(hash)?|otp|token|accessToken|refreshToken)$/i.test(key) ||
        (key === "licenseNumber" && !path.startsWith("/admin/riders")) ? undefined : value : undefined);
    } catch {
      payload = text;
    }
  }

  if (admin && res.status === 401) throw new ApiError(401, "Administrator session expired. Sign in again.");
  const tunnelError = res.headers.get("ngrok-error-code") || text.match(/ERR_NGROK_\d+/)?.[0];
  if (connection && tunnelError) {
    const reason = tunnelError === "ERR_NGROK_3200" ? "The API tunnel is offline" : "API tunnel error";
    throw new ApiError(res.status, `${reason} (${tunnelError}). Please try again later.`);
  }
  if (connection && /^\s*</.test(text)) {
    throw new ApiError(res.status, "Unexpected gateway response. Check the ngrok tunnel and API URL.");
  }
  if (!res.ok) {
    if (connection) {
      const validation = Object.values(payload?.errors ?? {}).flat().find(v => typeof v === "string");
      const detail = [validation, payload?.error, payload?.message, payload?.detail, payload?.title, payload]
        .find(value => typeof value === "string" && value.trim());
      const fallback: Record<number, string> = {
        400: "Check the submitted details.", 401: token ? "Session expired. Sign in again." : "Invalid email, phone or password.",
        403: "Access denied. Check account permissions.", 404: "API resource not found.",
        409: admin ? "Conflicting record. Refresh and try again." : path === "/customer/auth/register" ? "This email or mobile number is already registered." : "A conflicting record exists. Check payment history.", 422: "Check the submitted details.",
        429: "Too many requests. Try again later.", 500: "Server error. Try again later.", 503: "API service unavailable.",
      };
      throw new ApiError(res.status, detail || fallback[res.status] || `Request failed (${res.status})`);
    }
    const msg = payload?.error || payload?.message || payload?.title || `Request failed (${res.status})`;
    if (res.status === 401) {
      clearAuthToken();
    }
    throw new ApiError(res.status, msg);
  }

  if (connection && (res.status === 206 || res.headers.has("Content-Range") || /rel="?next/i.test(res.headers.get("Link") ?? ""))) {
    throw new Error("The API returned an incomplete response.");
  }
  return payload as T;
}

export interface AuthApiResponse {
  ok: boolean;
  error?: string;
  token?: string;
  session?: Session;
}

export interface CustomerRegistration {
  name: string;
  email: string;
  phone: string;
  password: string;
  area: string;
}

export interface CustomerAuthResponse {
  success: boolean;
  message: string;
  token?: string | null;
  customer?: { id: string; name: string; phone: string; email?: string } | null;
}

export async function customerAuthRequest(action: "register" | "login", body: object, signal?: AbortSignal) {
  const result = await apiFetch<CustomerAuthResponse>("/customer/auth/" + action, {
    method: "POST", body: JSON.stringify(body), signal, cache: "no-store", redirect: "error",
  }, customerConnection);
  if (result?.success !== true || typeof result.message !== "string" || !result.message.trim()) {
    throw new Error(typeof result?.message === "string" && result.message.trim()
      ? result.message : "The server did not confirm the request.");
  }
  return result;
}

export async function registerCustomer(payload: CustomerRegistration, signal?: AbortSignal) {
  const { name, email, phone, password, area } = payload;
  const result = await customerAuthRequest("register", { name, email, phone, password, area }, signal);
  // Registration returns a token, but the customer signs in separately.
  return { success: result.success, message: result.message };
}


export interface CreateAdminCustomerRequest {
  name: string;
  phone: string;
  email: string;
  area: string;
}

export interface AdminAttendanceResponse {
  id?: string | null;
  rider: string;
  date?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  status: string;
  hours?: number | null;
}

export interface CreateAdminAttendanceRequest {
  rider: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: string;
  hours: number;
}

export const adminAttendanceStatuses = ["Present", "Absent", "Late", "Half Day", "On Leave"] as const;
export type AdminAttendanceStatus = typeof adminAttendanceStatuses[number];

export function isAdminAttendanceStatus(status: string): status is AdminAttendanceStatus {
  return adminAttendanceStatuses.some(option => option === status);
}

function readAttendance(row: AdminAttendanceResponse) {
  const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
  if (!text(row?.rider) || !text(row?.status)) throw new Error("Incomplete attendance record.");
  const raw = text(row.date);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw) && Number.isFinite(Date.parse(raw))
    && new Date(raw).toISOString().startsWith(raw) ? raw : "";
  const time = (v: unknown) => /^[-\u2013\u2014]+$/.test(text(v)) ? "" : text(v);
  return {
    id: text(row.id), rider: text(row.rider), date,
    checkIn: time(row.checkIn), checkOut: time(row.checkOut), status: text(row.status),
    hours: typeof row.hours === "number" && Number.isFinite(row.hours) && row.hours >= 0 ? row.hours : null,
  };
}

export type AdminAttendanceRecord = ReturnType<typeof readAttendance>;

export async function getAdminAttendance(tab: string = "all", signal?: AbortSignal): Promise<AdminAttendanceRecord[]> {
  if (tab !== "all" && tab !== "today") throw new Error("Unsupported attendance tab.");
  const timeout = AbortSignal.timeout(20000);
  const data = await apiFetch<AdminAttendanceResponse[]>(`/admin/attendance?tab=${encodeURIComponent(tab)}`, {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!Array.isArray(data)) throw new Error("Invalid attendance response.");
  const rows = data.map(readAttendance);
  const ids = rows.map(row => row.id).filter(Boolean);
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate attendance records returned.");
  return rows;
}

export async function createAdminAttendance(payload: CreateAdminAttendanceRequest): Promise<AdminAttendanceRecord> {
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const rider = text(payload?.rider);
  const date = text(payload?.date);
  const checkIn = text(payload?.checkIn);
  const checkOut = text(payload?.checkOut);
  const status = text(payload?.status);
  const hours = payload?.hours;
  const time = /^(0[1-9]|1[0-2]):[0-5]\d (AM|PM)$/;
  if (!rider || rider.length > 100) throw new Error("Select a delivery person.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))
      || new Date(date).toISOString().slice(0, 10) !== date) throw new Error("Enter a valid attendance date.");
  if (!time.test(checkIn)) throw new Error("Enter a valid check-in time.");
  if (checkOut && !time.test(checkOut)) throw new Error("Enter a valid check-out time.");
  if (!isAdminAttendanceStatus(status)) throw new Error("Select a valid attendance status.");
  if (typeof hours !== "number" || !Number.isFinite(hours) || hours < 0 || hours > 24) {
    throw new Error("Working hours must be a number between 0 and 24.");
  }
  const body: CreateAdminAttendanceRequest = { rider, date, checkIn, checkOut, status, hours };
  let row: AdminAttendanceResponse;
  try {
    row = await apiFetch<AdminAttendanceResponse>("/admin/attendance", {
      method: "POST",
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      throw new ApiError(409, "An attendance record already exists for this rider and date.");
    }
    throw err;
  }
  const saved = readAttendance(row);
  if (saved.rider !== rider || saved.date !== date || saved.status !== status) {
    throw new Error("The server did not confirm the submitted attendance details. Refresh attendance before trying again.");
  }
  window.dispatchEvent(new Event("admin-attendance-changed"));
  return saved;
}

export const adminTaskStatuses = ["Pending", "Accepted", "In progress", "Completed"] as const;
export type AdminTaskStatus = typeof adminTaskStatuses[number];

// Only fields used for administration. Contact numbers and handover codes are excluded.
export interface AdminTaskResponse {
  id: string;
  type?: string | null;
  customer?: string | null;
  address?: string | null;
  bikeName?: string | null;
  riderId?: string | null;
  status?: string | null;
  time?: string | null;
  amount?: number | null;
  notes?: string | null;
  bookingId?: string | null;
  updatedAt?: string | null;
}

function validTaskId(id: string) {
  return typeof id === "string" && !!id.trim() && id === id.trim() && id.length <= 20
    && id !== "." && id !== ".." && !/[\\/\x00-\x1f\x7f]/.test(id);
}

function readAdminTask(row: AdminTaskResponse) {
  if (!validTaskId(row?.id)) throw new Error("Invalid task ID in response.");
  const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
  const date = text(row.updatedAt);
  const day = date.slice(0, 10);
  const timestamp = Date.parse(date.includes("T") && !/(Z|[+-]\d\d:\d\d)$/i.test(date) ? date+"Z" : date);
  const updatedAt = /^\d{4}-\d{2}-\d{2}(T|$)/.test(date) && Number.isFinite(timestamp)
    && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day)
    ? new Date(timestamp).toISOString()
    : "";
  return {
    id: row.id, type: text(row.type), customer: text(row.customer), address: text(row.address),
    bikeName: text(row.bikeName), riderId: text(row.riderId), status: text(row.status),
    time: text(row.time), notes: text(row.notes), bookingId: text(row.bookingId), updatedAt,
    amount: typeof row.amount === "number" && Number.isFinite(row.amount) ? row.amount : null,
  };
}

export type AdminTask = ReturnType<typeof readAdminTask>;

export async function getAdminTasks(signal: AbortSignal = AbortSignal.timeout(20000)): Promise<AdminTask[]> {
  const data = await apiFetch<AdminTaskResponse[]>("/admin/tasks", { method: "GET", signal });
  if (!Array.isArray(data)) throw new Error("The server did not return a task list.");
  const rows = data.map(readAdminTask);
  if (new Set(rows.map(t => t.id)).size !== rows.length) throw new Error("Duplicate task IDs in response.");
  return rows;
}

export interface UpdateTaskStatusRequest {
  status: string;
}

export async function updateAdminTaskStatus(id: string, status: string): Promise<AdminTask> {
  if (!validTaskId(id) || !adminTaskStatuses.some(value => value === status)) {
    throw new Error("Invalid task or status.");
  }
  const body: UpdateTaskStatusRequest = { status };
  const row = await apiFetch<AdminTaskResponse>(`/admin/tasks/${encodeURIComponent(id)}/status`, {
    method: "PATCH", body: JSON.stringify(body),
  });
  if (row?.id !== id || row.status !== status) throw new Error("Task status was not confirmed.");
  return readAdminTask(row);
}

export const riderDutyStatuses = ["Online", "On task", "Offline"] as const;
export type RiderDutyStatus = typeof riderDutyStatuses[number];

export function isRiderDutyStatus(status: string): status is RiderDutyStatus {
  return riderDutyStatuses.some(option => option === status);
}

export interface UpdateRiderStatusRequest {
  status: RiderDutyStatus;
}

export interface CreateAdminRiderRequest {
  name: string;
  phone: string;
  zone: string;
  vehicle: string;
}

export interface AdminRiderResponse {
  id: string;
  name?: string | null;
  phone?: string | null;
  zone?: string | null;
  vehicle?: string | null;
  email?: string | null;
  status?: Rider["status"] | null;
  employmentType?: string | null;
  isAvailable?: boolean | null;
  joined?: string | null;
  tasksDone?: number | null;
  rating?: number | null;
  dailyCharge?: number | null;
  deliveriesToday?: number | null;
  earningsToday?: number | null;
  licenseNumber?: string | null;
}

function readAdminRider(row: AdminRiderResponse) {
  const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
  const amount = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
  const count = (v: unknown) => Number.isSafeInteger(v) ? amount(v) : null;
  const id = text(row?.id);
  if (!id || id === "." || id === ".." || /[\\/\x00-\x1f]/.test(id)) throw new Error("Invalid rider ID.");
  const joined = text(row.joined).split("T")[0];
  const license = text(row.licenseNumber).replace(/[^a-z0-9]/gi, "");
  return {
    id, name: text(row.name), phone: text(row.phone), zone: text(row.zone), vehicle: text(row.vehicle),
    email: text(row.email), status: text(row.status), employmentType: text(row.employmentType),
    isAvailable: typeof row.isAvailable === "boolean" ? row.isAvailable : null,
    joined: /^\d{4}-\d{2}-\d{2}$/.test(joined) && Number.isFinite(Date.parse(joined))
      && new Date(joined).toISOString().startsWith(joined) ? joined : "",
    tasksDone: count(row.tasksDone), deliveriesToday: count(row.deliveriesToday), rating: amount(row.rating),
    dailyCharge: amount(row.dailyCharge), earningsToday: amount(row.earningsToday),
    maskedLicense: !license ? "" : "****" + (license.length > 4 ? license.slice(-4) : ""),
  };
}

export type AdminRider = ReturnType<typeof readAdminRider>;

export async function updateAdminRiderStatus(id: string, status: string): Promise<AdminRider> {
  if (typeof id !== "string" || !id.trim() || id !== id.trim() || id.length > 20 ||
      id === "." || id === ".." || /[\\/\x00-\x1f\x7f]/.test(id)) {
    throw new Error("Invalid rider ID.");
  }
  if (!isRiderDutyStatus(status)) throw new Error("Invalid rider status.");
  const body: UpdateRiderStatusRequest = { status };
  const row = await apiFetch<AdminRiderResponse>(`/admin/riders/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  if (row?.id !== id || row.status !== status) {
    throw new Error("The server did not confirm the selected rider and status. Refresh riders before trying again.");
  }
  return readAdminRider(row);
}

export async function createAdminRider({ name, phone, zone, vehicle }: CreateAdminRiderRequest): Promise<AdminRider> {
  const row = await apiFetch<AdminRiderResponse>("/admin/riders", {
    method: "POST",
    body: JSON.stringify({ name, phone, zone, vehicle }),
  });
  const rider = readAdminRider(row);
  if (rider.phone !== phone || rider.name !== name || rider.zone !== zone) {
    throw new Error("The returned rider did not match the submitted details.");
  }
  return rider;
}

export async function getAdminRiders(signal: AbortSignal = AbortSignal.timeout(20000)): Promise<AdminRider[]> {
  const rows = await apiFetch<AdminRiderResponse[]>("/admin/riders", { method: "GET", signal });
  if (!Array.isArray(rows)) throw new Error("The server did not return a rider list.");
  const riders = rows.map(readAdminRider);
  if (new Set(riders.map(r => r.id)).size !== riders.length) throw new Error("Duplicate rider IDs in response.");
  return riders;
}

export interface AdminKycDocument {
  id?: number;
  customerId?: string | null;
  type?: string | null;
  name?: string | null;
  status?: string | null;
}

export interface AdminCustomerResponse {
  id: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  area?: string | null;
  joined?: string | null;
  status?: Customer["status"] | null;
  kycStatus?: Customer["kycStatus"] | null;
  membership?: Customer["membership"] | null;
  bikeId?: string | null;
  trips?: number | null;
  spend?: number | null;
  documents?: Array<AdminKycDocument | null> | null;
}

// Both admin list endpoints return the same customer DTO, not a separate application.
export type AdminKycResponse = AdminCustomerResponse[];

function documentLabel(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/[A-Z]{5}[0-9]{4}[A-Z]/gi, "*****")
    .replace(/\d(?:[ -]?\d){3,}/g, "****");
}

function maskedReference(value: unknown) {
  if (typeof value !== "string") return "";
  // Never render arbitrary file names, file paths or document URLs.
  const id = value.replace(/[ -]/g, "");
  if (/^\d{12}$/.test(id) || /^[A-Z]{5}\d{4}[A-Z]$/i.test(id)) return "**** " + id.slice(-4);
  return "";
}

function readAdminCustomer(row: AdminCustomerResponse): Customer {
  const field = (v: unknown) => typeof v === "string" ? v.trim() : "";
  const id = field(row?.id);
  if (!id) throw new Error("Customer response is missing an ID.");
  const joined = field(row.joined).split("T")[0];
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(joined) && Number.isFinite(Date.parse(joined))
    && new Date(joined).toISOString().startsWith(joined);
  return {
    id, name: field(row.name), phone: field(row.phone), email: field(row.email), area: field(row.area),
    joined: validDate ? joined : "", bikeId: field(row.bikeId) || undefined,
    status: field(row.status) as Customer["status"], membership: field(row.membership) as Customer["membership"],
    kycStatus: field(row.kycStatus) as Customer["kycStatus"],
    trips: typeof row.trips === "number" && Number.isSafeInteger(row.trips) ? row.trips : NaN,
    spend: typeof row.spend === "number" && Number.isFinite(row.spend) ? row.spend : NaN,
    documents: Array.isArray(row.documents) ? row.documents.flatMap(doc => doc && typeof doc === "object" && (!doc.customerId || doc.customerId === id) && (field(doc.type) || field(doc.status))
      ? [{ type: documentLabel(doc.type), name: maskedReference(doc.name), status: documentLabel(doc.status) }] : []) : [],
  };
}

export async function getAdminKyc(signal: AbortSignal = AbortSignal.timeout(20000)): Promise<Customer[]> {
  const rows = await apiFetch<AdminKycResponse>("/admin/kyc", { method: "GET", signal });
  return readCustomerList(rows);
}

export async function getAdminCustomers(signal: AbortSignal = AbortSignal.timeout(20000)): Promise<Customer[]> {
  const rows = await apiFetch<AdminCustomerResponse[]>("/admin/customers", { method: "GET", signal });
  return readCustomerList(rows);
}

function readCustomerList(rows: AdminCustomerResponse[]) {
  if (!Array.isArray(rows)) throw new Error("The server did not return a customer list.");
  const customers = rows.map(readAdminCustomer);
  if (new Set(customers.map(c => c.id)).size !== customers.length) throw new Error("Duplicate customer IDs in response.");
  return customers;
}

function adminCustomerPath(id: string) {
  if (typeof id !== "string" || !id.trim()) throw new Error("Customer ID is required.");
  if (id !== id.trim() || id.length > 20 || id === "." || id === ".." || /[\\/\x00-\x1f\x7f]/.test(id)) {
    throw new Error("Invalid customer ID.");
  }
  return `/admin/customers/${encodeURIComponent(id)}`;
}

export async function getAdminCustomerById(id: string, signal?: AbortSignal): Promise<Customer> {
  const timeout = AbortSignal.timeout(20000);
  const row = await apiFetch<AdminCustomerResponse>(adminCustomerPath(id), {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!row || row.id !== id) throw new Error("The server did not return the selected customer.");
  return readAdminCustomer(row);
}

export async function updateCustomerKyc(id: string, approve: boolean): Promise<Customer> {
  if (typeof approve !== "boolean") throw new Error("Choose a KYC decision.");
  const row = await apiFetch<AdminCustomerResponse>(adminCustomerPath(id) + "/kyc", {
    method: "POST",
    body: JSON.stringify({ approve }),
  });
  if (row?.id !== id || row.kycStatus !== (approve ? "Verified" : "Rejected")) {
    throw new Error("KYC decision was not confirmed. Refresh KYC before trying again.");
  }
  return readAdminCustomer(row);
}

export interface UpdateAdminCustomerRequest {
  name?: string;
  email?: string;
  area?: string;
  status?: Customer["status"];
  membership?: string;
}

export async function updateAdminCustomer(id: string, payload: UpdateAdminCustomerRequest): Promise<Customer> {
  const path = adminCustomerPath(id);
  const { name, email, area, status, membership } = payload;
  const patch = { name, email, area, status, membership };
  const changes = Object.entries(patch).filter(([, value]) => value !== undefined);
  if (!changes.length || changes.some(([, value]) => typeof value !== "string" || !value.trim())) {
    throw new Error("Provide a non-empty value for each changed field.");
  }
  if (status !== undefined && status !== "Active" && status !== "Blocked") throw new Error("Invalid account status.");
  const token = getAuthToken();
  const response = await apiFetch<AdminCustomerResponse | null>(path, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  if (response != null && response.id !== id) throw new Error("The update response did not match the selected customer.");
  if (token !== getAuthToken()) throw new Error("Session changed.");
  // A successful PATCH can have no body. Verify persisted fields with the detail endpoint.
  const current = await getAdminCustomerById(id);
  if (changes.some(([key, value]) => current[key as keyof UpdateAdminCustomerRequest] !== value)) {
    throw new Error("The refreshed customer does not contain all requested changes.");
  }
  return current;
}

export async function createAdminCustomer({ name, phone, email, area }: CreateAdminCustomerRequest): Promise<Customer> {
  const response = await apiFetch<AdminCustomerResponse>("/admin/customers", {
    method: "POST",
    body: JSON.stringify({ name, phone, email, area }),
  });
  const customer = readAdminCustomer(response);
  if (customer.phone !== phone || customer.email.toLowerCase() !== email.toLowerCase()) {
    throw new Error("The returned customer did not match the submitted contact details.");
  }
  return customer;
}

export const adminApi = {
  getAdminCustomers,
  getAdminRiders,
  getAdminAttendance,
  createAdminAttendance,
  getAdminTasks,
  getAdminKyc,
  getAdminCustomerById,
  login: (role: "admin", phone: string, password?: string, name?: string) =>
    apiFetch<AuthApiResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ role, phone, password, name }),
    }),

  getBootstrap: (signal?: AbortSignal) => apiFetch<DB>("/admin/bootstrap", { signal }),
  getOverview: () => apiFetch<any>("/admin/dashboard/overview"),
  getAnalytics: (range = "6m") => apiFetch<any>(`/admin/analytics?range=${encodeURIComponent(range)}`),
  exportAll: () => apiFetch<DB>("/admin/export"),

  saveBike: (bike: Bike) =>
    apiFetch<Bike>("/admin/bikes", {
      method: "POST",
      body: JSON.stringify(bike),
    }),

  updateBikeStatus: (id: string, status: Bike["status"]) =>
    apiFetch<Bike>(`/admin/bikes/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  chargeBike: (id: string) =>
    apiFetch<Bike>(`/admin/bikes/${encodeURIComponent(id)}/charge`, {
      method: "PATCH",
    }),

  deleteBike: (id: string) =>
    apiFetch<{ ok: boolean; id: string }>(`/admin/bikes/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  updateHub: (id: string, patch: Partial<Hub>) =>
    apiFetch<Hub>(`/admin/hubs/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),

  rebalanceHub: (id: string) =>
    apiFetch<Hub>(`/admin/hubs/${encodeURIComponent(id)}/rebalance`, {
      method: "POST",
    }),

  createSwapTask: async (input: { bikeId: string; riderId: string; notes?: string }) => {
    const row = await apiFetch<AdminTaskResponse>("/admin/battery/swap-task", {
      method: "POST", body: JSON.stringify(input),
    });
    const task = readAdminTask(row);
    if (task.type !== "Swap" || task.riderId !== input.riderId) throw new Error("Swap assignment not confirmed.");
    return task;
  },

  addInspection: (input: { bikeId: string; score: number; notes: string; status: Inspection["status"] }) =>
    apiFetch<Inspection>("/admin/inspections", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  addRepair: (input: { bikeId: string; issue: string; severity: string; cost: number }) =>
    apiFetch<Repair>("/admin/repairs", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateRepairStatus: (id: string, status: Repair["status"]) =>
    apiFetch<Repair>(`/admin/repairs/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  addPart: (input: { name: string; category: string; sku: string; stock: number; reorder: number; price: number; supplier: string }) =>
    apiFetch<Part>("/admin/inventory", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  adjustPartStock: (id: string, delta: number) =>
    apiFetch<Part>(`/admin/inventory/${encodeURIComponent(id)}/stock`, {
      method: "PATCH",
      body: JSON.stringify({ delta }),
    }),

  restockPart: (id: string, quantity = 10) =>
    apiFetch<Part>(`/admin/inventory/${encodeURIComponent(id)}/restock?quantity=${quantity}`, {
      method: "POST",
    }),

  createAdminCustomer,

  updateAdminCustomer,

  updateCustomerKyc,

  createAdminRider,

  updateAdminRiderStatus,

  updateAdminTaskStatus,

  logAttendance: (input: CreateAdminAttendanceRequest) => createAdminAttendance(input),

  settleBooking: (id: string) =>
    apiFetch<{ booking: Booking; payments: Payment[] }>(`/admin/bookings/${encodeURIComponent(id)}/settle`, {
      method: "POST",
    }),

  cancelBooking: (id: string) =>
    apiFetch<{ booking: Booking; bike?: Bike; payments: Payment[]; notice?: Notice }>(`/admin/bookings/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
    }),

  completeReturn: (id: string) =>
    apiFetch<{ booking: Booking; bike?: Bike; notice?: Notice }>(`/admin/bookings/${encodeURIComponent(id)}/complete-return`, {
      method: "POST",
    }),

  markPaymentPaid: (id: string) =>
    apiFetch<{ payment: Payment; booking?: Booking }>(`/admin/payments/${encodeURIComponent(id)}/mark-paid`, {
      method: "POST",
    }),

  refundPayment: (id: string) =>
    apiFetch<Payment>(`/admin/payments/${encodeURIComponent(id)}/refund`, {
      method: "POST",
    }),

  assignMembership: (customerId: string, plan: string) =>
    apiFetch<{ customer: Customer; payment?: Payment }>("/admin/memberships/assign", {
      method: "POST",
      body: JSON.stringify({ customerId, plan }),
    }),

  createOffer: (input: Omit<Offer, "id">) =>
    apiFetch<Offer>("/admin/offers", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  toggleOffer: (id: string) =>
    apiFetch<Offer>(`/admin/offers/${encodeURIComponent(id)}/toggle`, {
      method: "PATCH",
    }),

  updateComplaintStatus: (id: string, status: Complaint["status"]) =>
    apiFetch<Complaint>(`/admin/complaints/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  updateRequestStatus: (id: string, status: SupportRequest["status"]) =>
    apiFetch<SupportRequest>(`/admin/requests/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  sendNotification: (input: { title: string; body: string; audience: Notice["audience"]; type?: string }) =>
    apiFetch<Notice>("/admin/notifications", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  markNotificationRead: (id: string) =>
    apiFetch<Notice>(`/admin/notifications/${encodeURIComponent(id)}/read`, {
      method: "PATCH",
    }),

  markAllNotificationsRead: () =>
    apiFetch<{ ok: boolean }>("/admin/notifications/mark-all-read", {
      method: "POST",
    }),

  updateSettings: (patch: Settings) =>
    apiFetch<Settings>("/admin/settings", {
      method: "PUT",
      body: JSON.stringify(patch),
    }),

  resetDatabase: () =>
    apiFetch<{ ok: boolean; message: string }>("/admin/settings/reset", {
      method: "POST",
    }),
};
