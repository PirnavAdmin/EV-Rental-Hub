import type {
  Bike, Booking, Complaint, Customer, DB, Hub, Inspection,
  Notice, Offer, Part, Payment, Repair, Rider, Session, SupportRequest,
} from "../data/seed";

export const TOKEN_KEY = "evhub_token";

const env = (import.meta as ImportMeta & { env: { DEV: boolean; VITE_API_BASE_URL: string; VITE_API_URL?: string } }).env;
export const apiAssetBase = (env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export const customerConnection = {
  base: env.DEV ? "/api" : apiAssetBase + "/api",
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
  readFile?: (response: Response) => Promise<T>,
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
    if (!headers.has("Accept")) headers.set("Accept", "text/plain");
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
  if (readFile && res.ok && !res.headers.has("ngrok-error-code")) {
    if (res.status === 206 || res.headers.has("Content-Range") || /rel="?next/i.test(res.headers.get("Link") ?? "")) {
      throw new Error("The export response was incomplete.");
    }
    return readFile(res);
  }
  const binaryError = readFile && contentType && !contentType.startsWith("text/") && !contentType.includes("json");
  const text = binaryError ? "" : await res.text();
  const tunnelError = res.headers.get("ngrok-error-code") || (!res.ok && text.match(/ERR_NGROK_\d+/)?.[0]);
  if (connection && tunnelError) {
    const reason = tunnelError === "ERR_NGROK_3200" ? "The API tunnel is offline" : "API tunnel error";
    throw new ApiError(res.status, `${reason} (${tunnelError}). Please try again later.`);
  }
  if ((admin || path === "/auth/login" || path === "/auth/register" || path === "/customer/bikes" || path === "/customer/auth/login" || path === "/customer/auth/register") && res.ok && text.trim() && contentType &&
      !["application/json", "text/json", "text/plain"].includes(contentType) && !contentType.endsWith("+json")) {
    throw new ApiError(res.status, "Unexpected API response format. Check the API URL and ngrok tunnel.");
  }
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

  if (admin && !readFile && res.status === 401) throw new ApiError(401, "Administrator session expired. Sign in again.");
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
  if (admin && token === getAuthToken() && /^(POST|PUT|PATCH|DELETE)$/i.test(init.method ?? "") &&
      payload?.ok !== false && payload?.success !== false) {
    overviewRevision++;
    if (/^\/admin\/(bikes|hubs|battery|riders|tasks|bookings|repairs|inspections|attendance)(?:[/?]|$)/.test(path)) {
      window.dispatchEvent(new Event("admin-fleet-map-invalidated"));
    }
    window.dispatchEvent(new Event("admin-analytics-invalidated"));
    // Give module-specific refreshes the first chance to start the shared read.
    window.clearTimeout(overviewTimer);
    overviewTimer = window.setTimeout(() => {
      if (token === getAuthToken()) window.dispatchEvent(new Event("admin-overview-invalidated"));
    }, 150);
  }
  return payload as T;
}

export interface LoginRequest {
  role: "admin";
  phone: string;
  password: string;
  name: string;
}

const signInErrors: Record<number, string> = {
  400: "Check your sign-in details and try again.",
  401: "Invalid login credentials. Please try again.",
  403: "Access denied. You are not authorized to access this dashboard.",
  404: "Administrator sign-in is currently unavailable.",
  429: "Too many attempts. Please wait before trying again.",
};

export async function loginUser(payload: LoginRequest, signal?: AbortSignal) {
  const { role, password } = payload;
  const phone = payload.phone.trim();
  const name = payload.name.trim();
  const digits = phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  if (role !== "admin" || !/^(?:\+?91)?\d{10}$/.test(phone.replace(/[\s-]/g, "")) || !password.trim())
    throw new Error(signInErrors[400]);

  const timeout = AbortSignal.timeout(20000);
  const request = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const invalid = "Unable to verify administrator access. Please sign in again.";
  try {
    const result = await apiFetch<AuthApiResponse>("/auth/login", {
      method: "POST", signal: request, body: JSON.stringify({ role, phone, password, name }),
    });
    const identity = result?.session;
    const token = result?.token;
    if (result?.ok !== true || result.error || typeof token !== "string" || !token.trim() ||
        identity?.role !== role || typeof identity.userId !== "string" || !identity.userId.trim() ||
        typeof identity.name !== "string" || !identity.name.trim() || identity.phone !== digits)
      throw new Error(invalid);

    const bootstrap = await getAdminBootstrap(request, token);
    request.throwIfAborted();
    if (!Object.keys(bootstrap).some(key => key !== "version")) throw new Error(invalid);
    const session: Session = {
      role: identity.role, userId: identity.userId, name: identity.name, phone: identity.phone,
      email: typeof identity.email === "string" ? identity.email : undefined,
    };
    return { token, session, bootstrap };
  } catch (err) {
    signal?.throwIfAborted();
    if (timeout.aborted) throw new Error("Sign-in timed out. Please try again.");
    if (err instanceof TypeError || (err instanceof ApiError &&
        (err.status >= 500 || /ERR_NGROK_/.test(err.message))))
      throw new Error("Unable to connect to the server. Please try again later.");
    throw new Error(err instanceof ApiError ? signInErrors[err.status] ?? invalid : invalid);
  }
}

export interface RegisterUserRequest {
  name: string;
  phone: string;
  email: string;
  area: string;
}

export interface AuthApiResponse {
  ok: boolean;
  error: string | null;
  token: string | null;
  session: (Omit<Session, "email"> & { email: string | null }) | null;
};

const commonRegistrationErrors: Record<number, string> = {
  400: "Please enter valid registration details.",
  401: "Registration requires authorization. Please contact support.",
  403: "Registration is restricted. Please contact support.",
  404: "Registration is currently unavailable.",
  409: "Registration could not be completed. Check your details or contact support.",
  422: "Please check the registration details.",
  429: "Too many attempts. Please wait before trying again.",
};

export async function registerUser(payload: RegisterUserRequest, signal?: AbortSignal) {
  const name = payload.name.trim();
  const phone = payload.phone.trim();
  const email = payload.email.trim();
  const area = payload.area.trim();
  const uncertain = "Registration could not be confirmed. Contact support before submitting again.";
  try {
    const result = await apiFetch<AuthApiResponse>("/auth/register", {
      method: "POST", body: JSON.stringify({ name, phone, email, area }),
      signal, cache: "no-store", redirect: "error",
    }, customerConnection);
    const session = result?.session;
    if (result?.ok !== true || result.error || session?.role !== "customer" ||
        typeof session.userId !== "string" || !session.userId.trim() ||
        session.name !== name || session.phone !== phone.replace(/\D/g, "") ||
        session.email !== email) throw new Error(uncertain);
    // This endpoint creates a passwordless customer. Never establish a login here.
    return { userId: session.userId };
  } catch (err) {
    signal?.throwIfAborted();
    if (err instanceof TypeError || (err instanceof ApiError &&
        (/ERR_NGROK_/.test(err.message) || [502, 503, 504].includes(err.status)))) {
      throw new Error("Unable to reach the server. Check with support before submitting again.");
    }
    throw new Error(err instanceof ApiError ? commonRegistrationErrors[err.status] ?? uncertain : uncertain);
  }
}

export interface CustomerAuthResponse {
  success: boolean;
  message: string;
  token?: string | null;
  customer?: import("./customerApi").CustomerProfile | null;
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


export interface CreateAdminCustomerRequest {
  name: string;
  phone: string;
  email: string;
  area: string;
}

export interface AdminBooking extends Omit<Booking, "otp"> {
  cancellationCharge?: number | null;
}
export type AdminBookingResponse = { [K in keyof AdminBooking]?: AdminBooking[K] | null };

export async function getAdminBookings(signal?: AbortSignal): Promise<AdminBooking[]> {
  const timeout = AbortSignal.timeout(20000);
  const data = await apiFetch<unknown>("/admin/bookings", {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!Array.isArray(data)) throw new Error("Expected a list of bookings.");
  const records = new Map<string, AdminBooking>();
  for (const b of data as (AdminBookingResponse | null)[]) {
    const record = readAdminBooking(b);
    if (!records.has(record.id)) records.set(record.id, record);
  }
  return [...records.values()];
}

function readAdminBooking(b: AdminBookingResponse | null): AdminBooking {
  const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
  const amount = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : null;
  const id = text(b?.id);
  if (!b || !id) throw new Error("The server returned a booking without an ID.");
  return {
    id, customerId: text(b.customerId), customerName: text(b.customerName), customerPhone: text(b.customerPhone),
    bikeId: text(b.bikeId), bikeName: text(b.bikeName), bikeImage: text(b.bikeImage),
    start: text(b.start), end: text(b.end), createdAt: text(b.createdAt), plan: text(b.plan),
    amount: amount(b.amount), deposit: amount(b.deposit), status: text(b.status),
    paymentStatus: text(b.paymentStatus), paymentMethod: b.paymentMethod ? paymentMethod(text(b.paymentMethod)) : "",
    fulfilment: text(b.fulfilment), address: text(b.address), hubId: text(b.hubId), pickupLocation: text(b.pickupLocation),
    withDriver: typeof b.withDriver === "boolean" ? b.withDriver : b.driverId || b.driverName ? true : undefined,
    driverId: text(b.driverId), driverName: text(b.driverName), driverCharge: amount(b.driverCharge),
    driverEmploymentType: text(b.driverEmploymentType), cancellationCharge: amount(b.cancellationCharge),
  };
}

function validateBookingId(id: string) {
  if (typeof id !== "string" || !id.trim() || id !== id.trim() || id.length > 20 ||
      id === "." || id === ".." || /[\/\\\x00-\x1f\x7f]/.test(id)) {
    throw new ApiError(400, "Invalid booking ID.");
  }
}

export async function getAdminBookingById(id: string, signal?: AbortSignal): Promise<AdminBooking> {
  validateBookingId(id);
  const timeout = AbortSignal.timeout(20000);
  const data = await apiFetch<AdminBookingResponse | null>(`/admin/bookings/${encodeURIComponent(id)}`, {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const booking = readAdminBooking(data);
  if (booking.id !== id) throw new Error("The returned booking ID does not match the selection.");
  return booking;
}

export interface AdminReturnResponse {
  booking?: AdminBookingResponse;
  bike?: Bike | null;
  notice?: Notice;
  message?: string;
}

const returning = new Set<string>();

export async function completeAdminBookingReturn(id: string): Promise<AdminReturnResponse> {
  validateBookingId(id);
  if (returning.has(id)) throw new ApiError(409, "This return is already being submitted.");
  returning.add(id);
  try {
    const result = await apiFetch<AdminReturnResponse | string | null>(
      `/admin/bookings/${encodeURIComponent(id)}/complete-return`,
      { method: "POST", headers: { Accept: "*/*" } },
    );
    if (typeof result === "string") return { message: result.trim() };
    if (result?.booking && result.booking.id !== id) throw new Error("Unexpected return response.");
    return result ?? {};
  } finally {
    returning.delete(id);
  }
}

export interface AdminCancellationResponse {
  booking?: AdminBooking;
  bike?: Bike | null;
  payments?: Payment[];
  notice?: Notice;
  message?: string;
}

const cancelling = new Set<string>();

export async function cancelAdminBooking(id: string): Promise<AdminCancellationResponse> {
  validateBookingId(id);
  if (cancelling.has(id)) throw new ApiError(409, "Cancellation is already in progress.");
  cancelling.add(id);
  try {
    const result = await apiFetch<AdminCancellationResponse | string | null>(
      `/admin/bookings/${encodeURIComponent(id)}/cancel`,
      { method: "POST", headers: { Accept: "*/*" } },
    );
    if (typeof result === "string") return { message: result.trim() };
    if (!result) return {};
    const booking = result.booking ? readAdminBooking(result.booking) : undefined;
    if (booking && booking.id !== id) throw new Error("Unexpected cancellation response.");
    return { ...result, booking };
  } finally {
    cancelling.delete(id);
  }
}

export interface CreateAdminBikeRequest extends Omit<Bike, "category" | "status"> {
  category: string;
  status: string;
}
export type UpdateAdminBikeRequest = CreateAdminBikeRequest;

// AdminFleetController.DeleteBike currently checks only "Rented" before a hard
// delete. Enable only once the server checks bookings and maintenance atomically.
export const bikeDeletionChecksDependencies = false;
const deletingBikes = new Set<string>();

export async function deleteAdminBike(id: string): Promise<string> {
  if (!getAuthToken()) throw new ApiError(401, "Sign in as an administrator.");
  if (!bikeDeletionChecksDependencies) throw new ApiError(403, "Server dependency checks are unavailable.");
  if (!id?.trim() || id === "." || id === "..") throw new ApiError(400, "Select a valid bike.");
  if (deletingBikes.has(id)) throw new ApiError(409, "Deletion is already in progress.");
  deletingBikes.add(id);
  try {
    const result = await apiFetch<unknown>(`/admin/bikes/${encodeURIComponent(id)}`, {
      method: "DELETE", headers: { Accept: "*/*" },
    });
    if (result == null || result === true) return "";
    if (typeof result === "string") return result.trim();
    if (typeof result !== "object" || Array.isArray(result)) throw new Error("Unexpected deletion response.");
    if ("id" in result && result.id !== id) throw new Error("The server returned a different bike ID.");
    const message = "message" in result && typeof result.message === "string" ? result.message.trim() : "";
    if ("error" in result && typeof result.error === "string" && result.error) throw new ApiError(400, result.error);
    if (("ok" in result && result.ok === false) || ("success" in result && result.success === false))
      throw new ApiError(400, message || "Deletion was rejected.");
    return message;
  } finally {
    deletingBikes.delete(id);
  }
}

export async function getBikeMaintenanceLinks(signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(20000);
  const options = { method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout };
  const [repairs, inspections] = await Promise.all([
    apiFetch<unknown>("/admin/repairs", options),
    apiFetch<unknown>("/admin/inspections", options),
  ]);
  function read(rows: unknown) {
    if (!Array.isArray(rows)) throw new Error("Maintenance records unavailable.");
    return rows.map((row): { bikeId:string; status:string } => {
      if (typeof row?.bikeId !== "string" || !row.bikeId.trim() || typeof row.status !== "string")
        throw new Error("Incomplete maintenance records.");
      return {bikeId:row.bikeId.trim(), status:row.status.trim()};
    });
  }
  return { repairs:read(repairs), inspections:read(inspections) };
}

const updatingBikes = new Set<string>();
export async function updateAdminBike(id: string, payload: UpdateAdminBikeRequest): Promise<string> {
  if (!id?.trim() || id === "." || id === ".." || payload.id !== id)
    throw new ApiError(400, "The selected bike and update ID must match.");
  if (Object.values(payload).some(value => value == null || (typeof value === "number" && !Number.isFinite(value))))
    throw new ApiError(400, "The bike has incomplete readings. Refresh before saving.");
  return sendBikeUpdate(id, payload, "PUT");
}

export const adminBikeStatuses: readonly string[] = ["Available","Rented","Reserved","Maintenance"];
export interface UpdateAdminBikeStatusRequest { status: string }

// Active bookings and maintenance records are checked before the PATCH.
// The backend validates the status value and returns its own error message.
export const bikeStatusTransitionsValidated = true;

export async function updateAdminBikeStatus(id: string, status: string): Promise<string> {
  if (!getAuthToken()) throw new ApiError(401, "Sign in as an administrator.");
  if (!id?.trim() || id === "." || id === ".." || !adminBikeStatuses.includes(status))
    throw new ApiError(400, "Select a valid bike and status.");
  if (!bikeStatusTransitionsValidated) throw new ApiError(403, "Server transition checks are unavailable.");
  return sendBikeUpdate(id, { status }, "PATCH");
}

async function sendBikeUpdate(id: string, payload: UpdateAdminBikeRequest | UpdateAdminBikeStatusRequest, method: "PUT" | "PATCH") {
  if (updatingBikes.has(id)) throw new ApiError(409, "This bike is already being updated.");
  updatingBikes.add(id);
  try {
    const result = await apiFetch<unknown>(`/admin/bikes/${encodeURIComponent(id)}${method === "PATCH" ? "/status" : ""}`, {
      method, headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (typeof result === "string") return result.trim();
    if (result === false) throw new ApiError(400, "Bike update rejected.");
    if (result == null || result === true) return "";
    if (typeof result !== "object" || Array.isArray(result)) throw new Error("Unexpected bike update response.");
    if ("id" in result && result.id !== id) throw new Error("Unexpected bike ID in the update response.");
    const message = "message" in result && typeof result.message === "string" ? result.message.trim() : "";
    if ("error" in result && typeof result.error === "string" && result.error) throw new ApiError(400, result.error);
    if (("ok" in result && result.ok === false) || ("success" in result && result.success === false))
      throw new ApiError(400, message || "Bike update rejected.");
    return message;
  } finally {
    updatingBikes.delete(id);
  }
}

export type BikeHub = Pick<Hub, "id" | "name" | "area" | "lat" | "lng">;

export const hubStatuses = ["Open", "Busy", "Closed"] as const;

export interface UpdateHubRequest {
  name: string;
  address: string;
  area: string;
  hours: string;
  contact: string;
  manager: string;
  status: typeof hubStatuses[number];
  chargingPoints: number;
  totalPoints: number;
  batteryStock: number;
  swapAvailable: number;
}

export interface AdminHubResponse extends Omit<UpdateHubRequest, "status"> {
  id: string;
  lat: number;
  lng: number;
  status: string;
}

// Preserve missing counts as unknown instead of displaying zero.
type HubCount = "chargingPoints" | "totalPoints" | "batteryStock" | "swapAvailable";
export interface AdminHub extends Omit<AdminHubResponse, HubCount>, Record<HubCount, number | null> {}

export async function getAdminHubs(signal?: AbortSignal): Promise<AdminHub[]> {
  const timeout = AbortSignal.timeout(20000);
  const result = await apiFetch<unknown>("/admin/hubs", {
    method: "GET", headers: { Accept: "text/plain" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (result == null || (typeof result === "string" && !result.trim())) return [];
  if (!Array.isArray(result)) throw new Error("The server returned an invalid hub list.");
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const count = (value: unknown) =>
    typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
  const coordinate = (value: unknown, limit: number) =>
    typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= limit ? value : Number.NaN;
  const seen = new Set<string>();
  return result.map((row: unknown): AdminHub => {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new Error("The server returned an invalid hub record.");
    }
    const h = row as Partial<AdminHubResponse>;
    const id = text(h.id);
    if (!id || id === "." || id === ".." || seen.has(id)) {
      throw new Error("The server returned a hub with a missing or duplicate ID.");
    }
    seen.add(id);
    return {
      id, name: text(h.name), address: text(h.address), area: text(h.area),
      lat: coordinate(h.lat, 90), lng: coordinate(h.lng, 180),
      chargingPoints: count(h.chargingPoints), totalPoints: count(h.totalPoints),
      batteryStock: count(h.batteryStock), swapAvailable: count(h.swapAvailable),
      hours: text(h.hours), contact: text(h.contact), manager: text(h.manager), status: text(h.status),
    };
  });
}

const creatingBikes = new Set<string>();
export const registrationKey = (value: string) => value.toUpperCase().replace(/[\s-]/g, "");

export async function createAdminBike(payload: CreateAdminBikeRequest): Promise<{message?:string; id?:string}> {
  // The POST is an upsert. Sending an existing ID would edit that bike.
  if (payload.id !== "") throw new ApiError(400, "A new bike must use a server-generated ID.");
  const key = registrationKey(payload.regNo);
  if (!key || creatingBikes.has(key)) throw new ApiError(409, "Check the registration or wait for the pending request.");
  creatingBikes.add(key);
  try {
    const result = await apiFetch<unknown>("/admin/bikes", {
      method: "POST", headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (typeof result === "string") return { message: result.trim() };
    if (result === false) throw new ApiError(400, "Bike creation was rejected.");
    if (!result || typeof result !== "object") return {};
    const message = "message" in result && typeof result.message === "string" ? result.message.trim() : "";
    if ("error" in result && typeof result.error === "string" && result.error) throw new ApiError(400, result.error);
    if (("ok" in result && result.ok === false) || ("success" in result && result.success === false))
      throw new ApiError(400, message || "Bike creation was rejected.");
    return { message, id: "id" in result && typeof result.id === "string" ? result.id : undefined };
  } finally {
    creatingBikes.delete(key);
  }
}

export type AdminBikeResponse = { [K in keyof Bike]?: Bike[K] | null };

export async function getAdminBikes(signal?: AbortSignal, requireList = false): Promise<Bike[]> {
  const timeout = AbortSignal.timeout(20000);
  const rows = await apiFetch<AdminBikeResponse[] | string | null>("/admin/bikes", {
    method: "GET", headers: { Accept: "text/plain" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!requireList && (rows == null || (typeof rows === "string" && !rows.trim()))) return [];
  if (!Array.isArray(rows)) throw new Error("Expected a list of bikes.");
  const ids = new Set<string>();
  return rows.map(row => {
    const bike = readAdminBike(row);
    if (ids.has(bike.id)) throw new Error("Duplicate bike ID in the fleet response.");
    ids.add(bike.id);
    return bike;
  });
}

function readAdminBike(b: AdminBikeResponse): Bike {
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  // Shared Bike consumers use numbers. Missing readings must never count as zero.
  const number = (v: unknown, max = Infinity, min = 0) =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : Number.NaN;
  const id = text(b?.id);
  if (!id || id === "." || id === "..") throw new Error("Invalid bike ID in the server response.");
  return {
    id, name: text(b.name), brand: text(b.brand), model: text(b.model), regNo: text(b.regNo),
    category: b.category && ["Standard","Premium","Cargo","Commuter"].includes(b.category) ? b.category : "Unknown",
    status: b.status && adminBikeStatuses.includes(b.status) ? b.status : "Unknown",
    battery: number(b.battery,100), health: number(b.health,100), range: number(b.range),
    hourly: number(b.hourly), daily: number(b.daily), weekly: number(b.weekly), monthly: number(b.monthly),
    deposit: number(b.deposit), area: text(b.area), hubId: text(b.hubId), odo: number(b.odo),
    lat: number(b.lat,90,-90), lng: number(b.lng,180,-180), image: text(b.image),
    chargingTime: text(b.chargingTime), topSpeed: number(b.topSpeed), load: text(b.load),
    rating: number(b.rating,5), reviews: Number.isInteger(b.reviews) ? number(b.reviews) : NaN, color: text(b.color), year: Number.isInteger(b.year) ? number(b.year,9999,1) : NaN,
    features: Array.isArray(b.features) ? b.features.map(text).filter(Boolean) : [],
  };
}

export interface AdminBatteryOverview {
  averageBattery: number;
  lowBatteryCount: number;
  averageHealth: number;
  swapReadyPacks: number;
  swapTasksCount: number;
  completedSwapsCount: number;
  lowStockHubsCount: number;
  bikes: Bike[];
  hubs: Pick<AdminHubResponse, "id" | "name" | "area" | "batteryStock" | "swapAvailable">[];
}

async function getAdminBattery(signal: AbortSignal): Promise<AdminBatteryOverview> {
  const data = await apiFetch<unknown>("/admin/battery", {
    method: "GET", headers: { Accept: "*/*" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });
  const invalid = new Error("The server returned an invalid battery overview.");
  if (!data || typeof data !== "object") throw invalid;
  const overview = data as Record<string, unknown>;
  const count = (value: unknown, max = Number.MAX_SAFE_INTEGER) => {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > max) throw invalid;
    return value;
  };
  if (!Array.isArray(overview.bikes) || !Array.isArray(overview.hubs)) throw invalid;
  const bikes = overview.bikes.map((row: AdminBikeResponse) => readAdminBike(row));
  const hubs = overview.hubs.map((row: Partial<AdminHubResponse>) => {
    if (typeof row?.id !== "string" || !row.id.trim()) throw invalid;
    return {
      id: row.id.trim(),
      name: typeof row.name === "string" ? row.name.trim() : "",
      area: typeof row.area === "string" ? row.area.trim() : "",
      batteryStock: count(row.batteryStock),
      swapAvailable: count(row.swapAvailable),
    };
  });
  if (new Set(bikes.map(b => b.id)).size !== bikes.length ||
      new Set(hubs.map(h => h.id)).size !== hubs.length) throw invalid;
  return {
    averageBattery: count(overview.averageBattery, 100),
    lowBatteryCount: count(overview.lowBatteryCount),
    averageHealth: count(overview.averageHealth, 100),
    swapReadyPacks: count(overview.swapReadyPacks),
    swapTasksCount: count(overview.swapTasksCount),
    completedSwapsCount: count(overview.completedSwapsCount),
    lowStockHubsCount: count(overview.lowStockHubsCount),
    bikes, hubs,
  };
}

export async function getAdminBikeById(id: string, signal?: AbortSignal): Promise<Bike> {
  if (!id?.trim() || id === "." || id === "..") throw new ApiError(400, "Select a valid bike.");
  const timeout = AbortSignal.timeout(20000);
  const result = await apiFetch<AdminBikeResponse | string | null>("/admin/bikes/" + encodeURIComponent(id), {
    method: "GET", headers: { Accept: "text/plain" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("The server did not return a bike record.");
  }
  const bike = readAdminBike(result);
  if (bike.id !== id) throw new Error("The returned bike ID does not match the selection.");
  return bike;
}

export interface AdminSettlementResponse {
  booking?: AdminBookingResponse;
  payments?: Payment[];
  message?: string;
}

export const adminPaymentStatuses = ["Paid", "Pending", "Failed", "Refunded", "Refund initiated", "Refund processing"] as const;

export interface AdminPaymentResponse {
  id: string;
  customer?: string | null;
  bookingId?: string | null;
  amount: number;
  method?: string | null;
  status: string;
  date?: string | null;
  type?: string | null;
}

// Method is free text in the backend. Never retain account or card details.
function paymentMethod(value: string): Payment["method"] {
  const rail = value.match(/^(upi|(?:credit |debit )?card|net ?banking|cash|wallet|bank transfer|emi|neft|imps|online)\b/i)?.[0];
  if (!rail) return "Other";
  if (/card/i.test(rail)) return "Card";
  if (/banking/i.test(rail)) return "Net banking";
  return (["UPI","Cash","Wallet","Bank transfer","EMI","NEFT","IMPS","Online"] as const)
    .find(m => m.toLowerCase() === rail.toLowerCase()) ?? "Other";
}

function validPaymentId(id: string) {
  return typeof id === "string" && !!id && id === id.trim() && id.length <= 20 &&
    id !== "." && id !== ".." && !/[\/\\\x00-\x1f\x7f]/.test(id);
}

export async function getAdminPayments(signal?: AbortSignal): Promise<Payment[]> {
  const timeout = AbortSignal.timeout(20000);
  const rows = await apiFetch<AdminPaymentResponse[]>("/admin/payments", {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  return readPaymentList(rows);
}

function readPaymentList(rows: AdminPaymentResponse[]): Payment[] {
  if (!Array.isArray(rows)) throw new Error("Expected a list of payments.");
  const records = new Map<string, Payment>();
  const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
  for (const row of rows) {
    const id = text(row?.id);
    const status = adminPaymentStatuses
      .find(s => s.toLowerCase() === text(row?.status).toLowerCase());
    if (!validPaymentId(id) ||
        !status || !Number.isFinite(row.amount) ||
        !Number.isSafeInteger(Math.round(row.amount * 100))) {
      throw new Error("Incomplete payment record. Totals are unavailable.");
    }
    const category = text(row.type).toLowerCase();
    const type = (["Rental","Deposit","Membership","Late fee","Refund","Driver"] as const)
      .find(t => t.toLowerCase() === category) ?? (category === "driver payment" ? "Driver" : "Other");
    const date = text(row.date);
    const payment: Payment = {
      id, customer: text(row.customer), bookingId: text(row.bookingId), amount: row.amount,
      status, type, method: paymentMethod(text(row.method)),
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().startsWith(date) ? date : "",
    };
    const prior = records.get(id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(payment))
      throw new Error("Conflicting payment IDs. Refresh before using totals.");
    records.set(id, payment);
  }
  return [...records.values()];
}

export interface AdminRefundResponse {
  status?: string;
  message?: string;
}

const refundRequests = new Set<string>();

export async function refundAdminPayment(id: string): Promise<AdminRefundResponse> {
  if (!validPaymentId(id)) throw new ApiError(400, "Invalid payment ID.");
  if (refundRequests.has(id)) throw new ApiError(409, "A refund request is already in progress.");
  refundRequests.add(id);
  try {
    // The controller returns the updated payment directly. Only retain status and message.
    const result = await apiFetch<(AdminRefundResponse & { id?: string }) | string | null>(
      `/admin/payments/${encodeURIComponent(id)}/refund`,
      { method: "POST", headers: { Accept: "text/plain" } },
    );
    if (typeof result === "string") return { message: result.trim() };
    if (!result) return {};
    if (result.id != null && result.id !== id) throw new Error("Unexpected refund response.");
    return {
      status: typeof result.status === "string" ? result.status.trim() : undefined,
      message: typeof result.message === "string" ? result.message.trim() : undefined,
    };
  } finally {
    refundRequests.delete(id);
  }
}

export interface MarkPaymentPaidResponse {
  payment?: AdminPaymentResponse;
  booking?: AdminBookingResponse | null;
  message?: string;
}

const markingPaid = new Set<string>();

export async function markAdminPaymentAsPaid(id: string): Promise<MarkPaymentPaidResponse> {
  if (!validPaymentId(id)) throw new ApiError(400, "Invalid payment ID.");
  if (markingPaid.has(id)) throw new ApiError(409, "This payment is already being updated.");
  markingPaid.add(id);
  try {
    const result = await apiFetch<MarkPaymentPaidResponse | string | null>(
      `/admin/payments/${encodeURIComponent(id)}/mark-paid`,
      { method: "POST", headers: { Accept: "*/*" } },
    );
    if (typeof result === "string") return { message: result.trim() };
    if (result?.payment && result.payment.id !== id) throw new Error("Unexpected payment response.");
    return result ?? {};
  } finally {
    markingPaid.delete(id);
  }
}

export async function getBookingPayments(id: string, signal: AbortSignal): Promise<Payment[]> {
  validateBookingId(id);
  return (await getAdminPayments(signal)).filter(p => p.bookingId === id);
}

const pendingSettlements = new Set<string>();

export async function settleAdminBooking(id: string): Promise<AdminSettlementResponse> {
  validateBookingId(id);
  if (pendingSettlements.has(id)) throw new ApiError(409, "Settlement is already in progress.");
  pendingSettlements.add(id);
  try {
    const result = await apiFetch<AdminSettlementResponse | string | null>(
      `/admin/bookings/${encodeURIComponent(id)}/settle`,
      { method: "POST", headers: { Accept: "*/*" } },
    );
    if (typeof result === "string") return { message: result.trim() };
    if (result?.booking && result.booking.id !== id) throw new Error("Unexpected settlement response.");
    return result ?? {};
  } finally {
    pendingSettlements.delete(id);
  }
}

export type { WorkReport as AdminReport } from "../data/seed";
import type { WorkReport } from "../data/seed";

export async function getAdminReports(signal?: AbortSignal): Promise<WorkReport[]> {
  const timeout = AbortSignal.timeout(20000);
  const rows = await apiFetch<unknown>("/admin/reports", {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!Array.isArray(rows)) throw new Error("Expected a list of work reports.");
  const ids = new Set<string>();
  return rows.map((row: Partial<WorkReport> | null) => {
    const { id, rider, date, deliveries, pickups, distance, earnings, rating } = row ?? {};
    if (typeof id !== "string" || !id.trim() || ids.has(id.trim()) ||
        typeof rider !== "string" || !rider.trim() || typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        !new Date(date).toISOString().startsWith(date) ||
        typeof deliveries !== "number" || !Number.isInteger(deliveries) ||
        typeof pickups !== "number" || !Number.isInteger(pickups) ||
        typeof distance !== "number" || !Number.isFinite(distance) ||
        typeof earnings !== "number" || !Number.isFinite(earnings) ||
        typeof rating !== "number" || !Number.isFinite(rating)) {
      throw new Error("Invalid or duplicate work report. Check the reports API response.");
    }
    ids.add(id.trim());
    return { id: id.trim(), rider: rider.trim(), date, deliveries, pickups, distance, earnings, rating };
  });
}

export interface AdminMembershipPlanResponse {
  id?: string | null;
  name?: string | null;
  price?: number | null;
  period?: string | null;
  discount?: string | null;
  perks?: Array<string | null> | null;
  popular?: boolean | null;
}

export interface AdminMembershipPlan {
  id: string;
  name: string;
  price: number | null;
  period: string;
  discount: string;
  perks: string[];
  popular: boolean;
}

// GET /admin/memberships returns membership plans only. Customer memberships
// are read from the customers endpoint (field: membership).
export async function getAdminMemberships(signal?: AbortSignal): Promise<AdminMembershipPlan[]> {
  const timeout = AbortSignal.timeout(20000);
  const rows = await apiFetch<AdminMembershipPlanResponse[]>("/admin/memberships", {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!Array.isArray(rows)) throw new Error("Expected a list of membership plans.");
  const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
  const ids = new Set<string>();
  return rows.map(row => {
    const id = text(row?.id);
    const name = text(row?.name);
    if (!id || !name || ids.has(id)) throw new Error("Invalid or duplicate membership plan.");
    ids.add(id);
    const price = row.price == null ? null : row.price;
    if (price !== null && (typeof price !== "number" || !Number.isFinite(price) || price < 0)) {
      throw new Error("Invalid membership price in response.");
    }
    return {
      id, name, price: price as number | null,
      period: text(row.period), discount: text(row.discount),
      perks: Array.isArray(row.perks) ? row.perks.map(text).filter(Boolean) : [],
      popular: row.popular === true,
    };
  });
}

// GET /admin/offers returns an array of Offer entities, without redemption or date fields.
export interface CreateAdminNotificationRequest {
  title: string;
  body: string;
  audience: string;
  type: string;
}

export const notificationAudiences = [
  { value: "admin", label: "All Admins" },
  { value: "customer", label: "All Customers" },
  { value: "delivery", label: "All Delivery Persons" },
  { value: "all", label: "All Users" },
] as const;

export const notificationTypes = ["Rental", "Payment", "System", "Offer"] as const;

export function notificationValidation(input: CreateAdminNotificationRequest) {
  if (!input.title.trim() || input.title.trim().length > 150) return "Enter a title of up to 150 characters.";
  if (!input.body.trim() || input.body.trim().length > 500) return "Enter a message of up to 500 characters.";
  if (!notificationAudiences.some(item => item.value === input.audience)) return "Select an audience.";
  if (!notificationTypes.some(type => type === input.type)) return "Select a notification type.";
  return "";
}

export interface CreateAdminNotificationResponse {
  id?: string;
  message?: string;
}

let creatingNotification = false;

export async function createAdminNotification(input: CreateAdminNotificationRequest): Promise<CreateAdminNotificationResponse> {
  const problem = notificationValidation(input);
  if (problem) throw new ApiError(400, problem);
  if (creatingNotification) throw new ApiError(409, "Notification creation is already in progress.");
  creatingNotification = true;
  try {
    const payload: CreateAdminNotificationRequest = {
      title: input.title.trim(), body: input.body.trim(), audience: input.audience, type: input.type,
    };
    const result = await apiFetch<unknown>("/admin/notifications", {
      method: "POST", headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (typeof result === "string") return { message: result.trim() };
    if (!result || typeof result !== "object") return {};
    if ("error" in result && typeof result.error === "string" && result.error) throw new Error(result.error);
    return {
      id: "id" in result && typeof result.id === "string" ? result.id.trim() : undefined,
      message: "message" in result && typeof result.message === "string" ? result.message.trim() : undefined,
    };
  } finally {
    creatingNotification = false;
  }
}

export interface UpdateAdminSettingsRequest {
  company: string;
  city: string;
  supportPhone: string;
  supportEmail: string;
  deliveryFee: number;
  securityDeposit: number;
  lateFee: number;
  autoApproveKyc: boolean;
  maintenanceMode: boolean;
}

export type AdminSettingsResponse = {
  [K in keyof UpdateAdminSettingsRequest]: UpdateAdminSettingsRequest[K] | null;
};

export async function updateAdminSettings(payload: UpdateAdminSettingsRequest, signal?: AbortSignal) {
  const { company, city, supportPhone, supportEmail, deliveryFee, securityDeposit, lateFee,
    autoApproveKyc, maintenanceMode } = payload;
  const timeout = AbortSignal.timeout(20000);
  const result = await apiFetch<unknown>("/admin/settings", {
    method: "PUT", headers: { Accept: "text/plain", "Content-Type": "application/json" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    body: JSON.stringify({ company, city, supportPhone, supportEmail, deliveryFee, securityDeposit,
      lateFee, autoApproveKyc, maintenanceMode }),
  });
  return settingsMessage(result);
}

// ResetDatabase currently calls SeedAsync(forceReset: true), deleting operational
// records. Keep this closed until the server implements a settings-only reset.
export const settingsResetIsScoped = false;

export async function resetAdminSettings(signal?: AbortSignal) {
  if (!getAuthToken()) throw new ApiError(401, "Sign in as an administrator.");
  if (!settingsResetIsScoped) throw new ApiError(403, "The server reset would delete operational records.");
  const timeout = AbortSignal.timeout(20000);
  const result = await apiFetch<unknown>("/admin/settings/reset", {
    method: "POST", headers: { Accept: "*/*" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  return settingsMessage(result);
}

function settingsMessage(result: unknown) {
  if (typeof result === "string") return result.trim();
  if (result === false) throw new ApiError(400, "The server rejected the settings operation.");
  if (!result || typeof result !== "object") return "";
  const message = "message" in result && typeof result.message === "string" ? result.message.trim() : "";
  if ("error" in result && typeof result.error === "string" && result.error) throw new ApiError(400, result.error);
  if (("success" in result && result.success === false) || ("ok" in result && result.ok === false)) {
    throw new ApiError(400, message || "The server rejected the settings operation.");
  }
  return message;
}

export async function getAdminSettings(signal?: AbortSignal): Promise<AdminSettingsResponse | null> {
  const timeout = AbortSignal.timeout(20000);
  const raw = await apiFetch<unknown>("/admin/settings", {
    method: "GET", headers: { Accept: "text/plain" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (raw == null || (typeof raw === "string" && !raw.trim())) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid settings response.");
  const data = raw as Record<string, unknown>;
  const text = (v: unknown) => typeof v === "string" ? v.trim() || null : null;
  const amount = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : null;
  const flag = (v: unknown) => typeof v === "boolean" ? v : null;
  const settings: AdminSettingsResponse = {
    company: text(data.company), city: text(data.city),
    supportPhone: text(data.supportPhone), supportEmail: text(data.supportEmail),
    deliveryFee: amount(data.deliveryFee), securityDeposit: amount(data.securityDeposit),
    lateFee: amount(data.lateFee), autoApproveKyc: flag(data.autoApproveKyc),
    maintenanceMode: flag(data.maintenanceMode),
  };
  return Object.values(settings).some(value => value !== null) ? settings : null;
}

export interface AdminNotificationResponse {
  id: string;
  title?: string | null;
  body?: string | null;
  type?: string | null;
  time?: string | null;
  audience?: string | null;
  read?: boolean | null;
  createdUtc?: string | null;
}

export interface AdminNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  time: string;
  audience: string;
  read: boolean | null;
  created: number | null;
}

export interface MarkNotificationReadResponse {
  message?: string;
  read?: boolean;
}

const pendingNotificationReads = new Set<string>();

// AdminOperationsController.MarkAllRead currently updates every Notice.Read.
// Enable only after verifying per-user storage and filtering on the server.
export const adminBulkReadIsScoped = false;
let bulkReadPending = false;

export async function markAllAdminNotificationsAsRead(): Promise<MarkNotificationReadResponse> {
  if (!getAuthToken()) throw new ApiError(401, "Sign in as an administrator.");
  if (!adminBulkReadIsScoped) throw new ApiError(403, "This server would change other users' notifications.");
  if (bulkReadPending || pendingNotificationReads.size) throw new ApiError(409, "Read update already in progress.");
  bulkReadPending = true;
  try {
    const result = await apiFetch<unknown>("/admin/notifications/mark-all-read", {
      method: "POST", headers: { Accept: "*/*" },
    });
    if (typeof result === "string") return { message: result.trim() };
    if (!result || typeof result !== "object") return {};
    const message = "message" in result && typeof result.message === "string" ? result.message.trim() : undefined;
    if ("error" in result && typeof result.error === "string" && result.error) throw new Error(result.error);
    if (("ok" in result && result.ok === false) || ("success" in result && result.success === false)) {
      throw new Error(message || "Notification update failed.");
    }
    return { message };
  } finally {
    bulkReadPending = false;
  }
}

export async function markAdminNotificationAsRead(id: string): Promise<MarkNotificationReadResponse> {
  if (!id?.trim() || id === "." || id === "..") throw new ApiError(400, "Invalid notification ID.");
  if (bulkReadPending || pendingNotificationReads.has(id)) throw new ApiError(409, "Read update already in progress.");
  pendingNotificationReads.add(id);
  try {
    const result = await apiFetch<unknown>("/admin/notifications/" + encodeURIComponent(id) + "/read", {
      method: "PATCH", headers: { Accept: "text/plain" },
    });
    if (typeof result === "string") return { message: result.trim() };
    if (!result || typeof result !== "object") return {};
    if ("id" in result && result.id !== id) throw new Error("Unexpected notification ID in response.");
    if ("error" in result && typeof result.error === "string" && result.error) throw new Error(result.error);
    return {
      read: "read" in result && typeof result.read === "boolean" ? result.read : undefined,
      message: "message" in result && typeof result.message === "string" ? result.message.trim() : undefined,
    };
  } finally {
    pendingNotificationReads.delete(id);
  }
}

export async function getAdminNotifications(signal?: AbortSignal): Promise<AdminNotification[]> {
  const timeout = AbortSignal.timeout(20000);
  const response = await apiFetch<AdminNotificationResponse[] | string | null>("/admin/notifications", {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  return readNotificationList(response);
}

function readNotificationList(response: AdminNotificationResponse[] | string | null): AdminNotification[] {
  if (!Array.isArray(response)) throw new Error("Expected a list of notifications.");
  const ids = new Set<string>();
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  return response.map(row => {
    const id = text(row?.id);
    if (!id || ids.has(id)) throw new Error("Missing or duplicate notification ID.");
    ids.add(id);
    const utc = text(row.createdUtc);
    // Database DateTime values can arrive without the UTC suffix.
    const ms = /^\d{4}-\d{2}-\d{2}T/.test(utc)
      ? Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(utc) ? utc : utc + "Z") : NaN;
    return { id, title: text(row.title), body: text(row.body), type: text(row.type),
      time: text(row.time), audience: text(row.audience).toLowerCase(),
      read: typeof row.read === "boolean" ? row.read : null,
      created: Number.isFinite(ms) ? ms : null };
  }).sort((a,b) => (b.created ?? 0) - (a.created ?? 0));
}

export interface AdminRequestResponse {
  id: string;
  customer?: string | null;
  type?: string | null;
  detail?: string | null;
  status?: string | null;
  date?: string | null;
}

export async function getAdminRequests(signal?: AbortSignal): Promise<SupportRequest[]> {
  const timeout = AbortSignal.timeout(20000);
  const result = await apiFetch<AdminRequestResponse[] | string | null>("/admin/requests", {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (result == null || (typeof result === "string" && !result.trim())) return [];
  if (!Array.isArray(result)) throw new Error("Expected a list of support requests.");
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const ids = new Set<string>();
  return result.map(row => {
    const id = text(row?.id);
    if (!id || ids.has(id)) throw new Error("Missing or duplicate request ID.");
    ids.add(id);
    return {
      id, customer: text(row.customer), type: text(row.type), detail: text(row.detail),
      status: text(row.status), date: text(row.date),
    };
  });
}

export type AdminComplaintResponse = {
  [K in keyof Complaint]?: Complaint[K] | null;
};

export const complaintStatuses = ["Open", "In review", "Resolved"] as const;

export interface UpdateComplaintStatusRequest {
  status: string;
}

export interface UpdateComplaintStatusResponse {
  status?: string;
  message?: string;
}

export const requestStatuses = ["Pending", "Approved", "Declined"] as const;

export interface UpdateRequestStatusRequest {
  status: string;
}

const pendingSupportUpdates = new Set<string>();

export async function updateAdminRequestStatus(id: string, status: string) {
  if (!requestStatuses.some(value => value === status)) throw new ApiError(400, "Invalid request status.");
  const payload: UpdateRequestStatusRequest = { status };
  return patchSupportStatus("requests", id, payload);
}

export async function updateAdminComplaintStatus(id: string, status: string): Promise<UpdateComplaintStatusResponse> {
  if (!complaintStatuses.some(value => value === status)) throw new ApiError(400, "Invalid complaint status.");
  const payload: UpdateComplaintStatusRequest = { status };
  return patchSupportStatus("complaints", id, payload);
}

async function patchSupportStatus(resource: "requests" | "complaints", id: string,
  payload: UpdateComplaintStatusRequest | UpdateRequestStatusRequest): Promise<{status?: string; message?: string}> {
  if (!id?.trim() || id === "." || id === "..") throw new ApiError(400, "Invalid record ID.");
  const path = "/admin/" + resource + "/" + encodeURIComponent(id) + "/status";
  if (pendingSupportUpdates.has(path)) throw new ApiError(409, "A status update is already in progress.");
  pendingSupportUpdates.add(path);
  try {
    const result = await apiFetch<unknown>(path, {
      method: "PATCH", headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (typeof result === "string") return { message: result.trim() };
    if (!result || typeof result !== "object") return {};
    if ("id" in result && result.id !== id) throw new Error("Unexpected record ID in response.");
    return {
      status: "status" in result && typeof result.status === "string" ? result.status : undefined,
      message: "message" in result && typeof result.message === "string" ? result.message : undefined,
    };
  } finally {
    pendingSupportUpdates.delete(path);
  }
}

export async function getAdminComplaints(signal?: AbortSignal): Promise<Complaint[]> {
  const timeout = AbortSignal.timeout(20000);
  const response = await apiFetch<AdminComplaintResponse[] | string | null>("/admin/complaints", {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response == null || (typeof response === "string" && !response.trim())) return [];
  if (!Array.isArray(response)) throw new Error("Expected a list of complaints.");
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const ids = new Set<string>();
  return response.map(row => {
    const id = text(row?.id);
    if (!id || ids.has(id)) throw new Error("Missing or duplicate complaint ID.");
    ids.add(id);
    return {
      id, customer: text(row.customer), subject: text(row.subject), description: text(row.description),
      category: text(row.category), bikeName: text(row.bikeName), date: text(row.date),
      priority: text(row.priority), status: text(row.status),
    };
  });
}

export type { Offer as AdminOfferResponse };

export interface CreateAdminOfferRequest {
  title: string;
  code: string;
  detail: string;
  discount: string;
  active: boolean;
  color: string;
}

export interface ToggleAdminOfferResponse {
  active?: boolean;
  message?: string;
}

const togglingOffers = new Set<string>();

export async function toggleAdminOffer(id: string): Promise<ToggleAdminOfferResponse> {
  if (!id?.trim() || id === "." || id === "..") throw new ApiError(400, "Invalid offer ID.");
  if (togglingOffers.has(id)) throw new ApiError(409, "Offer update already in progress.");
  togglingOffers.add(id);
  try {
    const result = await apiFetch<unknown>("/admin/offers/" + encodeURIComponent(id) + "/toggle", {
      method: "PATCH", headers: { Accept: "text/plain" },
    });
    if (typeof result === "string") return { message: result.trim() };
    if (!result || typeof result !== "object") return {};
    if ("id" in result && result.id !== id) throw new Error("Unexpected offer ID in response.");
    return {
      active: "active" in result && typeof result.active === "boolean" ? result.active : undefined,
      message: "message" in result && typeof result.message === "string" ? result.message : undefined,
    };
  } finally {
    togglingOffers.delete(id);
  }
}

const pendingOffers = new Set<string>();

export async function createAdminOffer(payload: CreateAdminOfferRequest): Promise<Offer> {
  const { title, detail, discount, active, color } = payload;
  const code = payload.code.trim().toUpperCase();
  if (pendingOffers.has(code)) throw new ApiError(409, "This code is already being submitted.");
  pendingOffers.add(code);
  try {
    const offer = await apiFetch<Offer>("/admin/offers", {
      method: "POST",
      headers: { Accept: "text/plain" },
      body: JSON.stringify({ title: title.trim(), code, detail: detail.trim(), discount: discount.trim(), active, color }),
    });
    if (!offer || typeof offer.id !== "string" || !offer.id.trim() || offer.code !== code ||
        typeof offer.active !== "boolean") throw new Error("Unexpected creation response.");
    return offer;
  } finally {
    pendingOffers.delete(code);
  }
}

export async function getAdminOffers(signal?: AbortSignal): Promise<Offer[]> {
  const timeout = AbortSignal.timeout(20000);
  const rows = await apiFetch<Offer[]>("/admin/offers", {
    method: "GET", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!Array.isArray(rows)) throw new Error("Expected a list of offers.");
  const seen = new Set<string>();
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  return rows.map(row => {
    const id = text(row?.id);
    if (!id || seen.has(id) || typeof row.active !== "boolean")
      throw new Error("Invalid offer ID, duplicate ID or missing status.");
    seen.add(id);
    return { id, title: text(row.title), code: text(row.code), detail: text(row.detail),
      discount: text(row.discount), active: row.active, color: text(row.color) };
  });
}

export interface AssignMembershipRequest {
  customerId: string;
  plan: string;
}

export interface AssignMembershipResponse {
  customer: Customer;
  payment?: Payment | null;
  message?: string;
}

const assigningCustomers = new Set<string>();

export async function assignAdminMembership({ customerId, plan }: AssignMembershipRequest) {
  if (!getAuthToken()) throw new ApiError(401, "Sign in again.");
  if (!customerId.trim() || !plan.trim() || plan.trim().toLowerCase() === "none")
    throw new ApiError(400, "Select a customer and a membership plan.");
  if (assigningCustomers.has(customerId)) throw new ApiError(409, "Assignment already in progress.");
  assigningCustomers.add(customerId);
  try {
    return await apiFetch<AssignMembershipResponse>("/admin/memberships/assign", {
      method: "POST", headers: { Accept: "*/*" }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ customerId, plan }),
    });
  } finally {
    assigningCustomers.delete(customerId);
  }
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
  if (!tab.trim()) throw new Error("Attendance tab is required.");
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

// A remounted inventory page must not start another write for an item still being updated.
const pendingStockWrites = new Set<string>();

async function writeInventoryStock(id: string, send: () => Promise<unknown>): Promise<void> {
  if (pendingStockWrites.has(id)) throw new ApiError(409, "A stock update is already in progress for this item.");
  pendingStockWrites.add(id);
  try {
    const result = await send();
    if (result && typeof result === "object" && "id" in result && result.id !== id) {
      throw new Error("The response identified a different inventory item.");
    }
  } finally {
    pendingStockWrites.delete(id);
  }
}

export async function restockInventory(id: string, quantity: number): Promise<void> {
  if (!id.trim() || id === "." || id === ".." || !Number.isInteger(quantity) || quantity < 1 || quantity > 2147483647) {
    throw new ApiError(400, "Select an inventory item and enter a positive whole quantity.");
  }
  const query = new URLSearchParams({ quantity: String(quantity) });
  return writeInventoryStock(id, () => apiFetch<unknown>(`/admin/inventory/${encodeURIComponent(id)}/restock?${query}`, {
    method: "POST",
    headers: { Accept: "text/plain" },
  }));
}

export interface UpdateInventoryStockRequest {
  delta: number;
}

export interface CreateInventoryRequest {
  name: string;
  category: string;
  sku: string;
  stock: number;
  reorder: number;
  price: number;
  supplier: string;
}

async function getAdminInventory(lowOnly: boolean, signal: AbortSignal): Promise<Part[]> {
  const data = await apiFetch<unknown>(`/admin/inventory?lowOnly=${lowOnly}`, {
    method: "GET", headers: { Accept: "text/plain" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });
  if (data == null || (typeof data === "string" && !data.trim())) return [];
  if (!Array.isArray(data)) throw new Error("Expected a list of inventory items.");
  const seen = new Set<string>();
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const quantity = (value: unknown) => {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
      throw new Error("The inventory response contains an invalid stock or reorder quantity.");
    }
    return value;
  };
  return data.map((item: unknown): Part => {
    if (!item || typeof item !== "object") throw new Error("Invalid inventory record.");
    const row = item as Partial<Part>;
    const id = text(row.id);
    if (!id || seen.has(id)) throw new Error("Missing or duplicate inventory ID.");
    seen.add(id);
    if (typeof row.price !== "number" || !Number.isFinite(row.price) || row.price < 0) {
      throw new Error("Invalid unit price for " + id + ".");
    }
    return {
      id, name: text(row.name), category: text(row.category), sku: text(row.sku),
      stock: quantity(row.stock), reorder: quantity(row.reorder), price: row.price, supplier: text(row.supplier),
    };
  });
}

export const repairStages = ["Reported", "In repair", "Quality check", "Resolved"] as const;

export interface UpdateRepairStatusRequest {
  status: typeof repairStages[number];
}

export interface CreateRepairRequest {
  bikeId: string;
  issue: string;
  severity: string;
  cost: number;
  assigned: string;
}

export interface AdminRepair extends Omit<Repair, "severity" | "status"> {
  severity: string;
  status: string;
}

async function getAdminRepairs(signal: AbortSignal): Promise<AdminRepair[]> {
  const data = await apiFetch<unknown>("/admin/repairs", {
    method: "GET", headers: { Accept: "text/plain" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });
  if (data == null || (typeof data === "string" && !data.trim())) return [];
  if (!Array.isArray(data)) throw new Error("Expected a list of repairs.");
  const ids = new Set<string>();
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  return data.map((item: unknown): AdminRepair => {
    if (!item || typeof item !== "object") throw new Error("Invalid repair record.");
    const row = item as Partial<AdminRepair>;
    const id = text(row.id);
    const bikeId = text(row.bikeId);
    const status = text(row.status);
    if (!id || ids.has(id) || !bikeId || !status) throw new Error("Missing repair details or duplicate repair ID.");
    if (typeof row.cost !== "number" || !Number.isFinite(row.cost)) throw new Error("Invalid repair cost for " + id + ".");
    ids.add(id);
    return {
      id, bikeId, status, cost: row.cost, bikeName: text(row.bikeName), issue: text(row.issue),
      assigned: text(row.assigned), severity: text(row.severity), date: text(row.date),
    };
  });
}

export interface CreateInspectionRequest {
  bikeId: string;
  score: number;
  notes: string;
  status: string;
  inspector: string;
}

export interface AdminInspection extends Omit<Inspection, "status"> {
  status: string;
}

async function getAdminInspections(signal: AbortSignal): Promise<AdminInspection[]> {
  const result = await apiFetch<unknown>("/admin/inspections", {
    method: "GET", headers: { Accept: "text/plain" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]),
  });
  if (result == null || (typeof result === "string" && !result.trim())) return [];
  if (!Array.isArray(result)) throw new Error("Expected a list of inspections.");
  const ids = new Set<string>();
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  return result.map((item: unknown): AdminInspection => {
    if (!item || typeof item !== "object") throw new Error("Invalid inspection record.");
    const row = item as Partial<AdminInspection>;
    const id = text(row.id);
    const bikeId = text(row.bikeId);
    if (!id || ids.has(id) || !bikeId) throw new Error("Missing or duplicate inspection identifiers.");
    ids.add(id);
    const score = row.score;
    if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 100) {
      throw new Error("Invalid score for inspection " + id + ".");
    }
    return {
      id, bikeId, score, bikeName: text(row.bikeName), inspector: text(row.inspector),
      date: text(row.date), notes: text(row.notes), status: text(row.status),
    };
  });
}

export interface CreateSwapTaskRequest {
  bikeId: string;
  customer: string;
  phone: string;
  address: string;
  riderId: string;
  notes: string;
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

export interface AdminBikeChargeResponse {
  message?: string;
  bike?: Bike;
}

const chargingBikes = new Set<string>();

// PATCH /admin/bikes/{id}/charge returns plain text, JSON or an empty body.
export async function chargeAdminBike(id: string): Promise<AdminBikeChargeResponse> {
  if (!getAuthToken()) throw new ApiError(401, "Sign in as an administrator.");
  if (typeof id !== "string" || !id.trim() || id !== id.trim() || id.length > 40 || id === "." || id === ".." ||
      /[\/\\\x00-\x1f\x7f]/.test(id)) {
    throw new ApiError(400, "Select a valid bike ID.");
  }
  if (chargingBikes.has(id)) throw new ApiError(409, "A charge request is already in progress for this bike.");
  chargingBikes.add(id);
  try {
    const result = await apiFetch<unknown>(`/admin/bikes/${encodeURIComponent(id)}/charge`, {
      method: "PATCH", headers: { Accept: "text/plain" },
    });
    if (result == null) return {};
    if (typeof result === "string") {
      const text = result.trim();
      if (!text) return {};
      if (/^[{[]/.test(text)) {
        try {
          const parsed = JSON.parse(text) as unknown;
          if (parsed && typeof parsed === "object") return readChargeResult(parsed, id);
        } catch {
          /* treat as plain text */
        }
      }
      return { message: text };
    }
    return readChargeResult(result, id);
  } finally {
    chargingBikes.delete(id);
  }
}

function readChargeResult(result: unknown, id: string): AdminBikeChargeResponse {
  if (typeof result === "string") return { message: result.trim() || undefined };
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw new Error("Unexpected bike charge response.");
  }
  const record = result as Record<string, unknown>;
  const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const message = text(record.message);
  if (text(record.error)) throw new ApiError(400, text(record.error));
  if (record.ok === false || record.success === false) {
    throw new ApiError(400, message || "The bike charge request was rejected.");
  }
  if (typeof record.id === "string" && record.id !== id) {
    throw new Error("The server returned a different bike ID.");
  }
  // The controller can return the updated bike directly or wrap it in { bike }.
  const nested = record.bike && typeof record.bike === "object" && !Array.isArray(record.bike)
    ? record.bike as Record<string, unknown> : record;
  let bike: Bike | undefined;
  if (["id", "battery", "name", "regNo", "status"].some(key => key in nested)) {
    try {
      const parsed = readAdminBike(nested as AdminBikeResponse);
      if (parsed.id === id) bike = parsed;
    } catch {
      /* the response may hold only a status message */
    }
  }
  return { message: message || undefined, bike };
}

// GET /admin/dashboard/overview returns { kpis, recentBookings, hubStockHealth }.
// Missing or invalid fields stay null so the UI never shows an invented zero.
export interface AdminDashboardOverviewKpis {
  totalFleet: number | null;
  availableBikes: number | null;
  rentedNow: number | null;
  reservedBikes: number | null;
  maintenanceBikes: number | null;
  utilisationPct: number | null;
  monthlyRevenue: number | null;
  outstandingAmount: number | null;
  activeBookings: number | null;
  totalBookings: number | null;
  totalCustomers: number | null;
  pendingKyc: number | null;
  openComplaints: number | null;
  pendingRequests: number | null;
  pendingRepairs: number | null;
  lowStockParts: number | null;
  pendingInspections: number | null;
  onlineRiders: number | null;
}

export interface AdminDashboardOverviewHubStock {
  id: string;
  name: string;
  area: string;
  swapAvailable: number | null;
  batteryStock: number | null;
  percent: number | null;
}

export interface AdminDashboardOverviewResponse {
  kpis: AdminDashboardOverviewKpis;
  recentBookings: AdminBooking[];
  hubStockHealth: AdminDashboardOverviewHubStock[];
  sections: { kpis: boolean; recentBookings: boolean; hubStockHealth: boolean };
}

export const emptyAdminOverviewKpis: AdminDashboardOverviewKpis = {
  totalFleet: null, availableBikes: null, rentedNow: null, reservedBikes: null, maintenanceBikes: null,
  utilisationPct: null, monthlyRevenue: null, outstandingAmount: null, activeBookings: null, totalBookings: null,
  totalCustomers: null, pendingKyc: null, openComplaints: null, pendingRequests: null, pendingRepairs: null,
  lowStockParts: null, pendingInspections: null, onlineRiders: null,
};

export function readAdminDashboardOverview(raw: unknown): AdminDashboardOverviewResponse {
  if (raw == null || (typeof raw === "string" && !raw.trim())) {
    throw new Error("The dashboard overview returned an empty response.");
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("The dashboard overview returned an unreadable response.");
  }
  const source = raw as Record<string, unknown>;
  const known = ["kpis", "recentBookings", "hubStockHealth"].filter(key => key in source);
  if (!known.length) throw new Error("The dashboard overview response format is unexpected.");

  const amount = (value: unknown, max = Number.MAX_SAFE_INTEGER) => {
    if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())) value = Number(value);
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
  };
  const count = (value: unknown) => {
    const n = amount(value);
    return n !== null && Number.isSafeInteger(n) ? n : null;
  };

  const kpis: AdminDashboardOverviewKpis = { ...emptyAdminOverviewKpis };
  let hasKpis = false;
  if (source.kpis && typeof source.kpis === "object" && !Array.isArray(source.kpis)) {
    const row = source.kpis as Record<string, unknown>;
    hasKpis = true;
    kpis.totalFleet = count(row.totalFleet);
    kpis.availableBikes = count(row.availableBikes);
    kpis.rentedNow = count(row.rentedNow);
    kpis.reservedBikes = count(row.reservedBikes);
    kpis.maintenanceBikes = count(row.maintenanceBikes);
    kpis.utilisationPct = amount(row.utilisationPct, 100);
    kpis.monthlyRevenue = amount(row.monthlyRevenue);
    kpis.outstandingAmount = amount(row.outstandingAmount);
    kpis.activeBookings = count(row.activeBookings);
    kpis.totalBookings = count(row.totalBookings);
    kpis.totalCustomers = count(row.totalCustomers);
    kpis.pendingKyc = count(row.pendingKyc);
    kpis.openComplaints = count(row.openComplaints);
    kpis.pendingRequests = count(row.pendingRequests);
    kpis.pendingRepairs = count(row.pendingRepairs);
    kpis.lowStockParts = count(row.lowStockParts);
    kpis.pendingInspections = count(row.pendingInspections);
    kpis.onlineRiders = count(row.onlineRiders);
  }

  let recentBookings: AdminBooking[] = [];
  const hasRecent = Array.isArray(source.recentBookings);
  if (hasRecent) {
    const seen = new Set<string>();
    for (const row of source.recentBookings as (AdminBookingResponse | null)[]) {
      try {
        const booking = readAdminBooking(row);
        if (seen.has(booking.id)) continue;
        seen.add(booking.id);
        recentBookings.push(booking);
      } catch {
        // Skip one incomplete row without discarding the other records.
      }
    }
  }

  let hubStockHealth: AdminDashboardOverviewHubStock[] = [];
  const hasHubs = Array.isArray(source.hubStockHealth);
  if (hasHubs) {
    const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
    const seen = new Set<string>();
    for (const item of source.hubStockHealth as (Partial<AdminDashboardOverviewHubStock> | null)[]) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const id = text(item.id);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      hubStockHealth.push({
        id, name: text(item.name), area: text(item.area),
        swapAvailable: count(item.swapAvailable), batteryStock: count(item.batteryStock),
        percent: amount(item.percent, 100),
      });
    }
  }

  if (!Object.values(kpis).some(value => value != null) && !hasRecent && !hasHubs) {
    throw new Error("The dashboard overview returned no usable data.");
  }
  return {
    kpis, recentBookings, hubStockHealth,
    sections: { kpis: hasKpis, recentBookings: hasRecent, hubStockHealth: hasHubs },
  };
}

export interface AdminFleetMapRecord {
  id: string;
  type: "hub" | "available" | "rented" | "maintenance";
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
}

export function validFleetLocation(point: { lat: number; lng: number }) {
  return Number.isFinite(point.lat) && Math.abs(point.lat) <= 90 &&
    Number.isFinite(point.lng) && Math.abs(point.lng) <= 180 &&
    (point.lat !== 0 || point.lng !== 0);
}

function readFleetMap(raw: unknown): AdminFleetMapRecord[] {
  if (!Array.isArray(raw)) throw new Error("Expected a list of fleet locations. The response was empty or invalid.");
  const records: AdminFleetMapRecord[] = [];
  const seen = new Set<string>();
  const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
  const coordinate = (v: unknown) => typeof v === "number" ? v :
    /^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(text(v)) ? Number(v) : NaN;
  let recognized = false;
  for (const row of raw) {
    const type: unknown = row?.type;
    // The controller generates rider positions from list order. Never retain them.
    if (type === "rider") { recognized = true; continue; }
    if (type !== "hub" && type !== "available" && type !== "rented" && type !== "maintenance") continue;
    recognized = true;
    const sourceId = text(row.id);
    const id = type === "maintenance" ? sourceId.replace(/^att-/, "") : sourceId;
    const key = (type === "hub" ? "hub:" : "bike:") + id;
    const point = { lat: coordinate(row.lat), lng: coordinate(row.lng) };
    if (!id || seen.has(key) || !validFleetLocation(point)) continue;
    seen.add(key);
    // Build admin links locally rather than following the public href in the response.
    records.push({ id, type, title: text(row.title), subtitle: text(row.subtitle), ...point });
  }
  if (raw.length && !recognized) throw new Error("Unrecognized fleet map response.");
  return records;
}

export async function getAdminFleetMap(type: string = "all", area: string = "All", signal?: AbortSignal) {
  const params = new URLSearchParams({ type, area });
  const timeout = AbortSignal.timeout(20000);
  const raw = await apiFetch<unknown>(`/admin/fleet-map?${params.toString()}`, {
    method: "GET", headers: { Accept: "*/*" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  return readFleetMap(raw);
}

export interface AnalyticsCount {
  name: string;
  value: number;
}

export interface AdminAnalytics {
  range: string;
  grossRevenue: number | null;
  averageRentalValue: number | null;
  fleetCount: number | null;
  availableFleet: number | null;
  bookingCompletionRate: number | null;
  kycCoverageRate: number | null;
  complaintResolutionRate: number | null;
  lowStockCount: number | null;
  riderOnlineRate: number | null;
  fleetBreakdown: AnalyticsCount[] | null;
  batteryDistribution: { range: string; bikes: number }[] | null;
  complaintMix: AnalyticsCount[] | null;
}

function readAdminAnalytics(raw: unknown, range: string): AdminAnalytics {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Analytics returned an empty or invalid response.");
  }
  const row = raw as Record<string, unknown>;
  if (row.range != null && row.range !== range) throw new Error("Analytics returned a different date range.");
  const number = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
  const count = (v: unknown) => Number.isSafeInteger(v) ? number(v) : null;
  const rate = (v: unknown) => (number(v) ?? Infinity) <= 100 ? number(v) : null;
  function groups(value: unknown, label = "name", key = "value"): AnalyticsCount[] | null {
    if (!Array.isArray(value)) return null;
    const result: AnalyticsCount[] = [];
    const seen = new Set<string>();
    for (const item of value) {
      const name = typeof item?.[label] === "string" ? item[label].trim() : "";
      const total = count(item?.[key]);
      // A partial distribution would give misleading shares.
      if (!name || seen.has(name) || total == null) return null;
      seen.add(name);
      result.push({ name, value: total });
    }
    return result;
  }
  const fields = {
    grossRevenue: number(row.grossRevenue),
    averageRentalValue: number(row.averageRentalValue),
    fleetCount: count(row.fleetCount),
    availableFleet: count(row.availableFleet),
    bookingCompletionRate: rate(row.bookingCompletionRate),
    kycCoverageRate: rate(row.kycCoverageRate),
    complaintResolutionRate: rate(row.complaintResolutionRate),
    lowStockCount: count(row.lowStockCount),
    riderOnlineRate: rate(row.riderOnlineRate),
    fleetBreakdown: groups(row.fleetBreakdown),
    batteryDistribution: groups(row.batteryDistribution, "range", "bikes")
      ?.map(({ name, value }) => ({ range: name, bikes: value })) ?? null,
    complaintMix: groups(row.complaintMix),
  };
  if (Object.values(fields).every(v => v == null)) throw new Error("No usable analytics fields were returned.");
  return { range, ...fields };
}

let analyticsRead: { token: string; range: string; controller: AbortController; promise: Promise<AdminAnalytics> } | undefined;

export async function getAdminAnalytics(range: string = "6m"): Promise<AdminAnalytics> {
  const token = getAuthToken();
  if (!token) throw new ApiError(401, "Sign in as an administrator.");
  if (analyticsRead?.token === token && analyticsRead.range === range) return analyticsRead.promise;
  analyticsRead?.controller.abort();
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
  async function read() {
    // Share the dashboard write revision. Discard snapshots overtaken by a mutation.
    while (true) {
      const revision = overviewRevision;
      const raw = await apiFetch<unknown>(`/admin/analytics?range=${encodeURIComponent(range)}`, {
        method: "GET", headers: { Accept: "*/*" }, signal,
      });
      signal.throwIfAborted();
      if (getAuthToken() !== token) throw new DOMException("Session changed", "AbortError");
      if (revision === overviewRevision) return readAdminAnalytics(raw, range);
    }
  }
  const promise = read().finally(() => {
    if (analyticsRead?.controller === controller) analyticsRead = undefined;
  });
  analyticsRead = { token, range, controller, promise };
  return promise;
}

export interface BackendHealth {
  status?: string;
  connected?: boolean;
}

export function getBackendHealth(signal: AbortSignal) {
  // The development proxy routes /health to localhost. Use the configured API origin.
  return apiFetch<BackendHealth | null>("/health", {
    signal, cache: "no-store", headers: { Accept: "*/*" },
  }, { base: apiAssetBase + "/api" });
}

let overviewRevision = 0;
let overviewTimer: number | undefined;
let overviewInFlight: { token: string; signal: AbortSignal; promise: Promise<AdminDashboardOverviewResponse> } | null = null;
const overviewListeners = new Set<(data: AdminDashboardOverviewResponse) => void>();

/** Subscribes to every successful Dashboard Overview read, including module refresh calls. */
export function subscribeAdminOverview(listener: (data: AdminDashboardOverviewResponse) => void) {
  overviewListeners.add(listener);
  return () => { overviewListeners.delete(listener); };
}

export async function getAdminDashboardOverview(signal?: AbortSignal): Promise<AdminDashboardOverviewResponse> {
  const token = getAuthToken() ?? "";
  if (overviewInFlight && overviewInFlight.token === token && !overviewInFlight.signal.aborted) return overviewInFlight.promise;
  const timeout = AbortSignal.timeout(20000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const readLatest = async () => {
    // A write during a read requires one subsequent snapshot, never parallel reads.
    while (true) {
      requestSignal.throwIfAborted();
      if (token !== getAuthToken()) throw new DOMException("Session changed", "AbortError");
      window.clearTimeout(overviewTimer);
      const revision = overviewRevision;
      let raw: unknown;
      try {
        raw = await apiFetch<unknown>("/admin/dashboard/overview", {
          method: "GET", headers: { Accept: "*/*" }, signal: requestSignal,
        });
      } catch (error) {
        if (revision === overviewRevision || requestSignal.aborted ||
            (error instanceof ApiError && [401, 403].includes(error.status))) throw error;
        continue;
      }
      requestSignal.throwIfAborted();
      if (token !== getAuthToken()) throw new DOMException("Session changed", "AbortError");
      if (revision === overviewRevision) return readAdminDashboardOverview(raw);
    }
  };
  const promise = readLatest().then(data => {
    overviewListeners.forEach(listener => {
      try { listener(data); } catch { /* listener errors must not fail the request */ }
    });
    return data;
  }).finally(() => {
    if (overviewInFlight?.promise === promise) overviewInFlight = null;
  });
  overviewInFlight = { token, signal: requestSignal, promise };
  return promise;
}

// Normalized bootstrap sections. A missing section is distinct from a confirmed empty list.
export interface AdminBootstrapResponse extends Partial<Pick<DB,
  "version" | "bikes" | "customers" | "payments" | "hubs" | "parts" | "inspections" |
  "repairs" | "offers" | "reports" | "membershipPlans" | "admins" | "settings" | "requests" | "complaints">> {
  notifications?: AdminNotification[];
  bookings?: AdminBooking[];
  riders?: AdminRider[];
  tasks?: AdminTask[];
  attendance?: AdminAttendanceRecord[];
}

export async function getAdminBootstrap(signal?: AbortSignal, pendingToken?: string): Promise<AdminBootstrapResponse> {
  const timeout = AbortSignal.timeout(20000);
  const raw = await apiFetch<unknown>("/admin/bootstrap", {
    method: "GET", headers: { Accept: "text/plain" },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    cache: "no-store", redirect: "error",
  }, pendingToken ? { ...customerConnection, token: pendingToken } : undefined);
  return readAdminBootstrap(raw);
}

export function readAdminBootstrap(raw: unknown): AdminBootstrapResponse {
  if (raw == null || raw === "") throw new Error("The dashboard returned an empty response.");
  if (typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid dashboard response.");
  const source = raw as Record<string, unknown>;
  const data: AdminBootstrapResponse = {};
  // Validate each collection independently. Never commit a truncated collection or spread raw entities into state.
  function list<K extends Exclude<keyof AdminBootstrapResponse, "version" | "settings">>(
    key: K, strings: string[], numbers: string[], decode?: (rows: Record<string, unknown>[]) => AdminBootstrapResponse[K],
  ) {
    const rows = source[key];
    if (!Array.isArray(rows)) return;
    const ids = new Set<string>();
    for (const row of rows) {
      if (!row || typeof row.id !== "string" || !row.id.trim() || ids.has(row.id.trim()) ||
          strings.some(field => typeof row[field] !== "string") ||
          numbers.some(field => !Number.isFinite(row[field]))) return;
      ids.add(row.id.trim());
    }
    try {
      const fields = ["id", ...strings, ...numbers];
      data[key] = decode ? decode(rows) : rows.map(row =>
        Object.fromEntries(fields.map(field => [field, row[field]]))) as AdminBootstrapResponse[K];
    } catch {
      // The module reader rejected this collection. Its dedicated GET can still load it.
    }
  }
  list("bikes", ["name", "regNo", "status", "hubId", "area", "brand", "category"],
    ["battery", "health", "range", "hourly", "daily", "weekly", "monthly", "deposit", "odo"],
    rows => rows.map(row => readAdminBike(row)));
  list("customers", ["name", "phone", "status", "kycStatus", "membership", "joined"], ["trips", "spend"],
    rows => rows.every(r => Array.isArray(r.documents)) ? readCustomerList(rows as unknown as AdminCustomerResponse[]) : undefined);
  list("bookings", ["customerId", "customerName", "bikeId", "bikeName", "status", "paymentStatus", "start", "end", "plan"],
    ["amount", "deposit"], rows => rows.map(row => readAdminBooking(row)));
  list("payments", ["status", "type", "date", "method", "customer", "bookingId"], ["amount"],
    rows => readPaymentList(rows as unknown as AdminPaymentResponse[]));
  list("riders", ["name", "status", "phone", "zone"], [], rows => rows.map(row => readAdminRider(row as unknown as AdminRiderResponse)));
  list("tasks", ["status", "type", "riderId", "customer", "address", "bikeName"], [],
    rows => rows.map(row => readAdminTask(row as unknown as AdminTaskResponse)));
  list("attendance", ["rider", "date", "status"], [], rows => rows.map(row => readAttendance(row as unknown as AdminAttendanceResponse)));
  list("hubs", ["name", "address", "area", "hours", "contact", "manager", "status"],
    ["lat", "lng", "chargingPoints", "totalPoints", "batteryStock", "swapAvailable"]);
  if (data.hubs?.some(h => Math.abs(h.lat) > 90 || Math.abs(h.lng) > 180)) delete data.hubs;
  list("parts", ["name", "category", "sku", "supplier"], ["stock", "reorder", "price"]);
  if (data.parts?.some(p => !Number.isSafeInteger(p.stock) || !Number.isSafeInteger(p.reorder) ||
      p.stock < 0 || p.reorder < 0 || p.price < 0)) delete data.parts;
  list("repairs", ["bikeId", "bikeName", "issue", "severity", "assigned", "status", "date"], ["cost"]);
  list("inspections", ["bikeId", "bikeName", "inspector", "date", "notes", "status"], ["score"]);
  list("reports", ["rider", "date"], ["deliveries", "pickups", "distance", "earnings", "rating"]);
  list("admins", ["name", "phone", "email", "role"], []);
  list("requests", ["customer", "type", "detail", "status", "date"], []);
  list("complaints", ["customer", "subject", "description", "category", "bikeName", "date", "priority", "status"], []);
  list("notifications", ["title", "body", "audience", "type"], [],
    rows => rows.every(r => typeof r.read === "boolean") ? readNotificationList(rows as unknown as AdminNotificationResponse[]) : undefined);
  list("offers", ["title", "code", "detail", "discount", "color"], [], rows =>
    rows.every(r => typeof r.active === "boolean") ? rows.map(({ id, title, code, detail, discount, color, active }) =>
      ({ id, title, code, detail, discount, color, active } as DB["offers"][number])) : undefined);
  list("membershipPlans", ["name", "period", "discount"], ["price"], rows =>
    rows.every(r => Array.isArray(r.perks) && r.perks.every(p => typeof p === "string")) ?
      rows.map(({ id, name, period, discount, price, perks, popular }) =>
        ({ id, name, period, discount, price, perks, popular } as DB["membershipPlans"][number])) : undefined);
  if (source.settings && typeof source.settings === "object") {
    const settings = source.settings as Record<string, unknown>;
    const text = ["company", "city", "supportPhone", "supportEmail"];
    const fees = ["deliveryFee", "securityDeposit", "lateFee"];
    const flags = ["autoApproveKyc", "maintenanceMode"];
    if (text.every(k => typeof settings[k] === "string") && fees.every(k => Number.isFinite(settings[k])) &&
        flags.every(k => typeof settings[k] === "boolean")) {
      data.settings = Object.fromEntries([...text, ...fees, ...flags].map(k => [k, settings[k]])) as unknown as DB["settings"];
    }
  }
  if (!Object.values(data).some(Boolean)) throw new Error("No usable dashboard sections were returned.");
  if (typeof source.version === "number" && Number.isInteger(source.version)) data.version = source.version;
  return data;
}

const rebalancingHubs = new Set<string>();

export interface AdminExportFile {
  blob: Blob;
  filename: string;
}

// ExportAll returns BootstrapResponse. Only copy business fields, never entire
// customer, rider, task, booking, settings or admin objects.
const exportFields = {
  bikes: "id name brand model category regNo battery range health hourly daily weekly monthly deposit area hubId status odo chargingTime topSpeed load rating reviews color year",
  hubs: "id name area chargingPoints totalPoints batteryStock swapAvailable hours status",
  customers: "id area joined kycStatus membership trips spend status bikeId",
  riders: "id zone rating status tasksDone earningsToday deliveriesToday vehicle joined employmentType dailyCharge isAvailable",
  bookings: "id customerId bikeId bikeName start end plan amount deposit status paymentStatus fulfilment hubId createdAt withDriver driverId driverCharge",
  payments: "id bookingId amount method status date type",
  tasks: "id type bikeName riderId status time amount bookingId updatedAt",
  repairs: "id bikeId bikeName severity status cost date",
  complaints: "id category priority status date bikeName",
  inspections: "id bikeId bikeName date score status",
  parts: "id name category sku stock reorder price supplier",
  requests: "id type status date",
  notifications: "id type time read audience createdUtc",
  attendance: "id rider date checkIn checkOut status hours",
  reports: "id rider date deliveries pickups distance earnings rating",
  offers: "id title code discount active color",
  membershipPlans: "id name price period discount popular",
  admins: "id role",
  settings: "id company city deliveryFee securityDeposit lateFee autoApproveKyc maintenanceMode",
} satisfies Record<Exclude<keyof AdminBootstrapResponse, "version">, string>;

function exportSnapshot(source: Record<string, unknown>) {
  const output: Record<string, unknown> = {};
  if (source.error || source.success === false || source.ok === false) {
    throw new Error(String(source.error || source.message || "Export failed.").slice(0, 300));
  }
  for (const [section, fields] of Object.entries(exportFields)) {
    const records = source[section];
    if (records == null) continue;
    const keys = fields.split(" ");
    const select = (record: unknown) => {
      if (!record || typeof record !== "object" || Array.isArray(record)) throw new Error("Invalid export record.");
      const row = record as Record<string, unknown>;
      const entries = keys.filter(key => Object.prototype.hasOwnProperty.call(row, key) &&
        (row[key] === null || ["number", "boolean", "string"].includes(typeof row[key])));
      if (!entries.length) throw new Error("No recognized fields in " + section + ".");
      return Object.fromEntries(entries.map(key => [key, row[key]]));
    };
    if (section === "settings") output[section] = select(records);
    else if (Array.isArray(records)) output[section] = records.map(select);
    else throw new Error("Invalid export section: " + section);
  }
  if (!Object.keys(output).length) {
    throw new Error(typeof source.message === "string" && source.message.trim()
      ? source.message.slice(0, 300) : "The export contained no recognized administrative data.");
  }
  if (typeof source.version === "number") output.version = source.version;
  return new Blob([JSON.stringify(output, null, 2)], { type: "application/json" });
}

function exportFilename(disposition: string, extension: string) {
  const encoded = /(?:^|;)\s*filename\*\s*=\s*UTF-8'[^']*'([^;]+)/i.exec(disposition);
  const plain = /(?:^|;)\s*filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(disposition);
  let name = plain?.[1] || plain?.[2] || "";
  if (encoded) {
    try { name = decodeURIComponent(encoded[1].trim()); } catch { /* use plain filename */ }
  }
  const base = (name.split(/[\\/]/).pop() ?? "").normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]/g, "")
    .replace(/^\.+|\.[^.]*$/g, "").replace(/\./g, "_").trim().slice(0, 110).trim();
  const fallback = "EV-Rental-Hub-Export-" + new Date().toISOString().slice(0, 10);
  return (base && !/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base) ? base : fallback) + "." + extension;
}

async function readAdminExport(response: Response): Promise<AdminExportFile> {
  const mime = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() ?? "";
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const file = await response.blob();
  if (!file.size) throw new Error("The export response was empty.");
  const prefix = (await file.slice(0, 512).text()).trimStart();
  if (mime === "text/html" || prefix.startsWith("<") || prefix.includes("ERR_NGROK_")) {
    throw new Error(prefix.includes("ERR_NGROK_3200") ? "API tunnel offline (ERR_NGROK_3200)." : "The server returned a web page instead of an export.");
  }

  // Decode the documented snapshot even if a gateway labels it text/plain.
  if (mime === "application/json" || mime === "text/json" || mime.endsWith("+json") || prefix.startsWith("{")) {
    let raw: unknown;
    try { raw = JSON.parse(await file.text()); }
    catch { throw new Error("The server returned invalid JSON. Please retry the export."); }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Unexpected administrative export format.");
    return { blob: exportSnapshot(raw as Record<string, unknown>), filename: exportFilename(disposition, "json") };
  }

  // Only accept recognizable server files. Never save an arbitrary error body.
  const binary = mime === "application/octet-stream";
  const spreadsheet = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if ((mime === "application/pdf" || binary) && prefix.startsWith("%PDF-") &&
      (await file.slice(-1024).text()).includes("%%EOF")) {
    return { blob: file.slice(0, file.size, "application/pdf"), filename: exportFilename(disposition, "pdf") };
  }
  if ((mime === "application/zip" || mime === spreadsheet || binary) && prefix.startsWith("PK\u0003\u0004")) {
    const tail = await file.slice(-65557).text();
    if (!tail.includes("PK\u0005\u0006")) throw new Error("Incomplete export archive.");
    const xlsx = tail.includes("xl/workbook.xml");
    if (mime === spreadsheet && !xlsx) throw new Error("Invalid spreadsheet export.");
    return { blob: file.slice(0, file.size, xlsx ? spreadsheet : "application/zip"), filename: exportFilename(disposition, xlsx ? "xlsx" : "zip") };
  }
  if (mime === "text/csv" && prefix.split(/\r?\n/)[0].includes(",")) {
    if (/password|token|\botp\b|licen[cs]e.?number/i.test(prefix.split(/\r?\n/)[0])) throw new Error("Export contains restricted columns.");
    return { blob: file, filename: exportFilename(disposition, "csv") };
  }
  if (mime === "text/plain" && prefix.trim()) throw new Error(prefix.slice(0, 300));
  throw new Error("Unsupported or invalid export response.");
}

export async function exportAdminData(signal?: AbortSignal): Promise<AdminExportFile> {
  const token = getAuthToken();
  const timeout = AbortSignal.timeout(60000);
  const request = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const file = await apiFetch<AdminExportFile>("/admin/export", {
    method: "GET", headers: { Accept: "*/*" }, signal: request,
  }, undefined, readAdminExport);
  request.throwIfAborted();
  if (token !== getAuthToken()) throw new ApiError(401, "The admin session changed. Please retry.");
  return file;
}

export const adminApi = {
  getAdminInventory,
  getAdminRepairs,
  getAdminInspections,
  getAdminBattery,
  getAdminPayments,
  getAdminBookings,
  getAdminBookingById,
  settleAdminBooking,
  getBookingPayments,
  getAdminReports,
  getAdminMemberships,
  getAdminCustomers,
  getAdminRiders,
  getAdminAttendance,
  createAdminAttendance,
  getAdminTasks,
  getAdminKyc,
  getAdminCustomerById,
  login: loginUser,

  getAdminBootstrap,
  getAdminDashboardOverview,
  getOverview: getAdminDashboardOverview,
  getAdminFleetMap,
  getAdminAnalytics,
  getAnalytics: getAdminAnalytics,
  exportAdminData,

  updateAdminBike,

  updateAdminBikeStatus,

  chargeBike: chargeAdminBike,

  deleteAdminBike,
  getBikeMaintenanceLinks,

  updateHub: (id: string, request: UpdateHubRequest) =>
    apiFetch<unknown>(`/admin/hubs/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(request),
    }),

  async rebalanceHub(id: string): Promise<void> {
    if (rebalancingHubs.has(id)) throw new ApiError(409, "This hub is already being rebalanced.");
    rebalancingHubs.add(id);
    try {
      await apiFetch<unknown>(`/admin/hubs/${encodeURIComponent(id)}/rebalance`, {
        method: "POST",
        headers: { Accept: "text/plain" },
        body: "",
      });
    } finally {
      rebalancingHubs.delete(id);
    }
  },

  createSwapTask: async (input: CreateSwapTaskRequest) => {
    const result = await apiFetch<unknown>("/admin/battery/swap-task", {
      method: "POST",
      headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    // A successful POST can have no body. Only expose task identifiers and status.
    if (typeof result === "string") {
      return { id: /^TSK-\d+$/.test(result.trim()) ? result.trim() : "", status: "" };
    }
    const row = (result ?? {}) as Partial<AdminTaskResponse>;
    return {
      id: row.id && validTaskId(row.id) ? row.id : "",
      status: typeof row.status === "string" ? row.status.trim() : "",
    };
  },

  async addInspection(input: CreateInspectionRequest): Promise<string | undefined> {
    const result = await apiFetch<unknown>("/admin/inspections", {
      method: "POST",
      headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (typeof result === "string") return result.trim().match(/^INS-\d+$/i)?.[0];
    if (result && typeof result === "object" && "id" in result && typeof result.id === "string") {
      return result.id.trim() || undefined;
    }
    return undefined;
  },

  async addRepair(input: CreateRepairRequest): Promise<Partial<Pick<AdminRepair, "id" | "status">>> {
    const result = await apiFetch<unknown>("/admin/repairs", {
      method: "POST",
      headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (typeof result === "string") return { id: result.match(/\bREP-\d+\b/i)?.[0] };
    if (!result || typeof result !== "object") return {};
    return {
      id: "id" in result && typeof result.id === "string" ? result.id.trim() : undefined,
      status: "status" in result && typeof result.status === "string" ? result.status.trim() : undefined,
    };
  },

  async updateRepairStatus(id: string, { status }: UpdateRepairStatusRequest): Promise<void> {
    if (!id.trim() || id === "." || id === ".." || !repairStages.includes(status)) {
      throw new ApiError(400, "Select a valid repair and status.");
    }
    const result = await apiFetch<unknown>(`/admin/repairs/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (result && typeof result === "object" &&
        (("id" in result && result.id !== id) || ("status" in result && result.status !== status))) {
      throw new Error("The server returned a different repair or status. Refresh repairs before retrying.");
    }
  },

  async addPart(input: CreateInventoryRequest): Promise<string | undefined> {
    const result = await apiFetch<unknown>("/admin/inventory", {
      method: "POST",
      headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (typeof result === "string") return result.match(/\bPRT-\d+\b/i)?.[0];
    if (result && typeof result === "object" && "id" in result && typeof result.id === "string") {
      return result.id.trim() || undefined;
    }
    return undefined;
  },

  async adjustPartStock(id: string, { delta }: UpdateInventoryStockRequest): Promise<void> {
    if (!id.trim() || id === "." || id === ".." || !Number.isInteger(delta) || !delta || Math.abs(delta) > 2147483647) {
      throw new ApiError(400, "Select a valid item and enter a non-zero whole number.");
    }
    return writeInventoryStock(id, () => apiFetch<unknown>(`/admin/inventory/${encodeURIComponent(id)}/stock`, {
      method: "PATCH",
      headers: { Accept: "text/plain", "Content-Type": "application/json" },
      body: JSON.stringify({ delta }),
    }));
  },

  restockInventory,

  createAdminCustomer,

  updateAdminCustomer,

  updateCustomerKyc,

  createAdminRider,

  updateAdminRiderStatus,

  updateAdminTaskStatus,

  logAttendance: (input: CreateAdminAttendanceRequest) => createAdminAttendance(input),

  cancelAdminBooking,
  getAdminBikes,
  getAdminBikeById,
  createAdminBike,
  getAdminHubs,

  completeAdminBookingReturn,

  markAdminPaymentAsPaid,

  refundAdminPayment,

  assignAdminMembership,

  getAdminOffers,
  createAdminOffer,
  toggleAdminOffer,

  getAdminComplaints,
  updateAdminComplaintStatus,

  getAdminRequests,
  updateAdminRequestStatus,

  getAdminNotifications,
  markAllAdminNotificationsAsRead,
  markAdminNotificationAsRead,
  createAdminNotification,

  getAdminSettings,
  updateAdminSettings,

  resetAdminSettings,
};
