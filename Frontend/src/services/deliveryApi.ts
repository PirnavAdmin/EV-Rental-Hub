import { apiFetch, ApiError } from "./adminApi";
import type { Rider } from "../data/seed";

export interface DeliveryLoginRequest {
  emailOrPhone: string;
  password: string;
}

export interface DeliveryRegisterRequest {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export interface DeliveryProfile extends Rider {
  email?: string | null;
  isAvailable: boolean;
}

export interface DeliveryAuthResponse {
  token: string;
  role: string;
  driver: DeliveryProfile;
}

export interface DeliveryRequest {
  bookingId?: string | null;
  taskId: string;
  riderId: string;
  type: string;
  customer: string;
  phone: string;
  address: string;
  bikeName: string;
  time: string;
  amount: number;
  status: string;
  notes?: string | null;
}

export interface DeliveryDashboard {
  profile: DeliveryProfile;
  assignedCount: number;
  activeCount: number;
  completedCount: number;
  cancelledCount: number;
  activeRequests: DeliveryRequest[];
}

const env = (import.meta as ImportMeta & { env: { DEV: boolean; VITE_API_BASE_URL: string } }).env;
const base = (env.DEV ? "" : (env.VITE_API_BASE_URL || "").replace(/(?:\/api)?\/?$/, "")) + "/api/delivery";

async function request<T>(path: string, token?: string, body?: DeliveryLoginRequest | DeliveryRegisterRequest | AcceptDeliveryTaskRequest | RejectDeliveryTaskRequest | UpdateDeliveryTaskStatusRequest, signal?: AbortSignal, method?: "PATCH") {
  if (!env.VITE_API_BASE_URL) throw new Error("Delivery API URL is missing.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await apiFetch<T>(path, {
      headers: { Accept: "text/plain", "ngrok-skip-browser-warning": "true" },
      method: method ?? (body ? "POST" : "GET"),
      body: body ? JSON.stringify(body) : undefined,
      signal: signal ? AbortSignal.any([controller.signal, signal]) : controller.signal,
      cache: "no-store",
      redirect: "error",
    }, { base, token });
  } catch (err) {
    signal?.throwIfAborted();
    if (err instanceof ApiError) throw err;
    throw new Error(controller.signal.aborted ? "Delivery request timed out. Try again."
      : "Could not reach the delivery API. Check your connection, CORS or the ngrok tunnel.");
  } finally {
    clearTimeout(timer);
  }
}

function invalid(): never {
  throw new Error("Invalid delivery API response. Please try again.");
}

function checkProfile(profile: DeliveryProfile, id: string) {
  if (!profile || !id || profile.id !== id ||
      ![profile.id, profile.name, profile.phone, profile.vehicle, profile.zone, profile.status, profile.joined]
        .every(value => typeof value === "string" && value.trim()) ||
      ![profile.rating, profile.tasksDone, profile.earningsToday, profile.deliveriesToday].every(Number.isFinite) ||
      typeof profile.isAvailable !== "boolean") invalid();
  if (/pending|inactive|suspended|disabled|blocked|rejected/i.test(profile.status)) {
    throw new Error("Delivery account status: " + profile.status);
  }
}

function checkRequests(rows: DeliveryRequest[], id: string): DeliveryRequest[] {
  if (!Array.isArray(rows) || rows.some(row => !row || row.riderId !== id ||
      ![row.type, row.status, row.customer, row.address, row.phone, row.time, row.bikeName]
        .every(v => typeof v === "string") || !Number.isFinite(row.amount) ||
      (row.notes != null && typeof row.notes !== "string"))) invalid();
  // Drop nested booking data and handover codes from the list and dashboard.
  return rows.map(row => ({
    bookingId: row.bookingId !== row.taskId && validDeliveryBookingId(row.bookingId) ? row.bookingId : null,
    taskId: validDeliveryTaskId(row.taskId) && row.taskId !== row.riderId && row.taskId !== row.bookingId ? row.taskId : "", riderId: row.riderId, type: row.type, status: row.status,
    customer: row.customer, phone: row.phone, address: row.address, bikeName: row.bikeName,
    time: row.time, amount: row.amount, notes: row.notes,
  }));
}

function expiry(token: string) {
  // Only use exp for local timeout. The protected endpoints validate the signature and role.
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(part));
    if (Number.isSafeInteger(exp)) return exp * 1000;
  } catch { /* malformed JWT */ }
  return invalid();
}

export async function getDeliveryDashboard(token: string, id: string) {
  const dashboard = await request<DeliveryDashboard>("/dashboard", token);
  checkProfile(dashboard?.profile, id);
  if (![dashboard.assignedCount, dashboard.activeCount, dashboard.completedCount, dashboard.cancelledCount]
    .every(Number.isInteger)) invalid();
  return { ...dashboard, activeRequests: checkRequests(dashboard.activeRequests, id) };
}

export async function loginDeliveryPerson({ emailOrPhone, password }: DeliveryLoginRequest) {
  const auth = await request<DeliveryAuthResponse>("/auth/login", undefined, { emailOrPhone, password });
  if (typeof auth?.token !== "string" || !auth.token || !auth.driver?.id) invalid();
  if (auth.role !== "delivery") throw new Error("Delivery access required.");
  const { token, driver } = auth;
  checkProfile(driver, driver.id);
  const expiresAt = expiry(token);
  if (expiresAt <= Date.now()) throw new Error("Session expired. Sign in again.");
  const [profile, dashboard] = await Promise.all([
    getDeliveryProfile(token, driver.id),
    getDeliveryDashboard(token, driver.id),
  ]);
  if (expiresAt <= Date.now()) throw new Error("Session expired. Sign in again.");
  return { token, expiresAt, profile, dashboard };
}

export async function registerDeliveryPerson(payload: DeliveryRegisterRequest) {
  const result = await request<DeliveryAuthResponse>("/auth/register", undefined, payload);
  if (result?.role !== "delivery" || !result.driver?.id) invalid();
}

export interface DeliveryBookingDetails {
  bookingId: string;
  bookingStatus: string | null;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  bikeId: string | null;
  bikeName: string | null;
  bikeImage: string | null;
  start: string | null;
  end: string | null;
  plan: string | null;
  fulfilment: string | null;
  address: string | null;
  hubId: string | null;
  paymentStatus: string | null;
  amount: number | null;
  deposit: number | null;
  withDriver: boolean | null;
  driverCharge: number | null;
}

function validDeliveryId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= 20 && id === id.trim() &&
    id !== "." && id !== ".." && !/[\\/\x00-\x1f\x7f]/.test(id);
}

export function validDeliveryBookingId(id: unknown): id is string {
  return validDeliveryId(id) && !/^(?:null$|undefined$|TSK-|T-\d+$)/i.test(id);
}

const text = (v: unknown) => typeof v === "string" && v.trim() ? v.trim() : null;
const money = (v: unknown) => typeof v === "number" && v >= 0 && Number.isSafeInteger(Math.round(v * 100)) ? v : null;

export interface DeliveryTaskDetails {
  hasHandoverCode: boolean;
  taskId: string;
  riderId: string;
  type: string | null;
  status: string | null;
  customer: string | null;
  phone: string | null;
  address: string | null;
  bikeName: string | null;
  time: string | null;
  amount: number | null;
  notes: string | null;
  updatedAt: string | null;
  bookingId: string | null;
  booking: DeliveryBookingDetails | null;
}

export function validDeliveryTaskId(id: unknown): id is string {
  // "history" resolves to the collection route, not an individual task.
  return validDeliveryId(id) && !/^(?:history$|null$|undefined$|BK-|R-\d+$|C-\d+$|CUS-)/i.test(id);
}

export async function getDeliveryTaskDetails(
  taskId: string, token: string, riderId: string, signal?: AbortSignal,
): Promise<DeliveryTaskDetails> {
  if (!validDeliveryTaskId(taskId)) throw new ApiError(400, "A valid task ID is required.");
  if (!token?.trim() || !riderId?.trim()) throw new ApiError(401, "Sign in to view this task.");
  if (taskId === riderId) throw new ApiError(400, "A task ID is required.");
  const raw = await request<unknown>("/requests/" + encodeURIComponent(taskId), token, undefined, signal);
  signal?.throwIfAborted();
  return readDeliveryTask(raw, taskId, riderId);
}

// Swagger returns the DTO directly. Accept a single data/result envelope as well.
function detailRecord(raw: unknown, key: "taskId" | "bookingId"): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) invalid();
  const envelope = raw as Record<string, unknown>;
  const payload = key in envelope ? envelope : envelope.data ?? envelope.result ?? envelope;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) invalid();
  const row = payload as Record<string, unknown>;
  for (const source of [envelope, row]) {
    if (source.success === false || source.ok === false || source.error) {
      throw new Error(text(source.message) ?? text(source.error) ?? "The detail request failed.");
    }
  }
  return row;
}

function readDeliveryTask(raw: unknown, taskId: string, riderId: string): DeliveryTaskDetails {
  if (raw == null || raw === "") throw new Error("No task details were returned.");
  if (typeof raw === "string" && raw.includes("ERR_NGROK_3200")) {
    throw new Error("The API tunnel is offline (ERR_NGROK_3200).");
  }
  const row = detailRecord(raw, "taskId");
  if (row.taskId !== taskId) {
    const message = text(row.error) ?? text(row.message);
    if (!row.taskId && message) throw new Error(message);
    throw new Error("The response did not match the selected task.");
  }
  if (row.riderId !== riderId) throw new ApiError(403, "This task is not assigned to you.");
  const bookingId = row.bookingId !== taskId && validDeliveryBookingId(row.bookingId) ? row.bookingId : null;
  const nested = row.booking;
  const booking = bookingId && nested && typeof nested === "object" && !Array.isArray(nested) &&
    "bookingId" in nested && nested.bookingId === bookingId ? readBooking(nested, bookingId) : null;
  return {
    // Keep only the presence flag. Never pass the server code to the form.
    hasHandoverCode: !!text(row.otp),
    taskId, riderId, bookingId, booking, type: text(row.type), status: text(row.status),
    customer: text(row.customer), phone: text(row.phone), address: text(row.address),
    bikeName: text(row.bikeName), time: text(row.time), amount: money(row.amount),
    notes: text(row.notes), updatedAt: text(row.updatedAt),
  };
}

export interface AcceptDeliveryTaskRequest {
  notes: string;
}

export interface RejectDeliveryTaskRequest {
  notes: string;
}

export interface UpdateDeliveryTaskStatusRequest {
  status: string;
  notes: string;
  otp: string;
}

// The backend accepts these forward moves. Assignment decisions use separate POSTs.
export function nextDeliveryStatuses(current: string | null): string[] {
  switch (current) {
    case "Accepted": return ["Picked Up", "In Transit", "Delivered", "Cancelled"];
    case "Picked Up":
    case "In progress": return ["In Transit", "Delivered", "Cancelled"];
    case "In Transit": return ["Delivered", "Cancelled"];
    default: return [];
  }
}

export const deliveryStatusNotesLimit = 300;
export function statusNotesError(notes: string): string | undefined {
  if (typeof notes !== "string" || notes.trim().length > deliveryStatusNotesLimit) {
    return "Task notes must be at most 300 characters.";
  }
  if (notes.trim() === "string") return "Enter your own notes or leave this field blank.";
}

export const validHandoverCode = (value: string) => /^\d{4}$/.test(value);

export async function updateDeliveryTaskStatus(
  taskId: string, input: UpdateDeliveryTaskStatusRequest, token: string, riderId: string,
  task: Pick<DeliveryTaskDetails, "taskId" | "riderId" | "status" | "hasHandoverCode">,
): Promise<DeliveryTaskDetails | null> {
  if (!validDeliveryTaskId(taskId) || taskId === riderId) throw new ApiError(400, "A valid task ID is required.");
  if (!token?.trim() || !riderId?.trim()) throw new ApiError(401, "Sign in to update this task.");
  if (!text(input?.status)) throw new ApiError(400, "Please select a task status.");
  if (task.taskId !== taskId || task.riderId !== riderId) throw new ApiError(403, "This assignment does not match your session.");
  if (!nextDeliveryStatuses(task.status).includes(input.status)) throw new ApiError(400, "Invalid task status transition.");
  const validation = statusNotesError(input.notes);
  if (validation) throw new ApiError(400, validation);
  const verify = input.status === "Delivered" && task.hasHandoverCode;
  const otp = verify && typeof input.otp === "string" ? input.otp.trim() : "";
  if (verify && !validHandoverCode(otp)) throw new ApiError(400, "Enter the customer's four-digit verification code.");
  const payload: UpdateDeliveryTaskStatusRequest = { status: input.status, notes: input.notes.trim(), otp };
  try {
    const raw = await request<unknown>("/requests/" + encodeURIComponent(taskId) + "/status", token, payload, undefined, "PATCH");
    if (needsDecisionRead(raw)) return null;
    const result = readDeliveryTask(raw, taskId, riderId);
    if (result.status !== payload.status) throw new Error("The server did not confirm the requested task status.");
    return result;
  } catch (error) {
    if (error instanceof Error && verify) {
      const safe = error.message.split(otp).join("[hidden]").replace(/\b\d{4,10}\b/g, "[hidden]");
      throw error instanceof ApiError ? new ApiError(error.status, safe) : new Error(safe);
    }
    throw error;
  }
}

export type DeliveryDecision = "accept" | "reject" | "status";
export const acceptanceNotesLimit = 300;
// RejectRequestAsync adds this prefix before writing the 300-character task column.
export const rejectionNotesLimit = 300 - "Rejected by driver: ".length;
export const canDecideDeliveryTask = (status: string | null) => status === "Assigned" || status === "Pending";

export function acceptanceNotesError(notes: string): string | undefined {
  if (typeof notes !== "string" || notes.trim().length > acceptanceNotesLimit) {
    return "Acceptance notes must be at most 300 characters.";
  }
  if (notes.trim() === "string") return "Enter your own acceptance notes or leave this field blank.";
}

// A successful HTTP acknowledgement without a DTO still needs a task GET.
function needsDecisionRead(raw: unknown): boolean {
  if (typeof raw === "string" && raw.includes("ERR_NGROK_3200")) {
    throw new Error("The API tunnel is offline (ERR_NGROK_3200). Check the task before retrying.");
  }
  return raw == null || typeof raw === "string";
}

export async function acceptDeliveryTask(
  taskId: string, notes: string, token: string, riderId: string,
): Promise<DeliveryTaskDetails | null> {
  if (!validDeliveryTaskId(taskId) || taskId === riderId) throw new ApiError(400, "A valid task ID is required.");
  if (!token?.trim() || !riderId?.trim()) throw new ApiError(401, "Sign in to accept this task.");
  const validation = acceptanceNotesError(notes);
  if (validation) throw new ApiError(400, validation);
  const payload: AcceptDeliveryTaskRequest = { notes: notes.trim() };
  const endpoint = "/requests/" + encodeURIComponent(taskId) + "/accept";
  const raw = await request<unknown>(endpoint, token, payload);
  if (needsDecisionRead(raw)) return null;
  const result = readDeliveryTask(raw, taskId, riderId);
  if (result.status !== "Accepted") throw new Error("The server did not confirm task acceptance.");
  return result;
}

export function rejectionNotesError(notes: string): string | undefined {
  if (typeof notes !== "string" || notes.trim().length > rejectionNotesLimit) {
    return "Keep the combined reason and notes within " + rejectionNotesLimit + " characters.";
  }
  if (notes.trim() === "string") return "Enter your own reason or leave the notes blank.";
}

export async function rejectDeliveryTask(
  taskId: string, notes: string, token: string, riderId: string,
): Promise<DeliveryTaskDetails | null> {
  if (!validDeliveryTaskId(taskId) || taskId === riderId) throw new ApiError(400, "A valid task ID is required.");
  if (!token?.trim() || !riderId?.trim()) throw new ApiError(401, "Sign in to reject this task.");
  const validation = rejectionNotesError(notes);
  if (validation) throw new ApiError(400, validation);
  const payload: RejectDeliveryTaskRequest = { notes: notes.trim() };
  const endpoint = "/requests/" + encodeURIComponent(taskId) + "/reject";
  const raw = await request<unknown>(endpoint, token, payload);
  if (needsDecisionRead(raw)) return null;
  const result = readDeliveryTask(raw, taskId, riderId);
  if (result.status !== "Cancelled") throw new Error("The server did not confirm task rejection.");
  return result;
}

export async function getDeliveryProfile(token: string, riderId: string) {
  const profile = await request<DeliveryProfile>("/profile", token);
  checkProfile(profile, riderId);
  return profile;
}

// The delivery JWT stays in AppContext, separate from the admin/customer token.
export async function getDeliveryBookingDetails(
  bookingId: string, token: string, signal?: AbortSignal,
): Promise<DeliveryBookingDetails> {
  if (!validDeliveryBookingId(bookingId)) throw new ApiError(400, "A valid booking ID is required.");
  if (!token?.trim()) throw new ApiError(401, "Sign in to view this booking.");
  const raw = await request<unknown>("/requests/bookings/" + encodeURIComponent(bookingId), token, undefined, signal);
  signal?.throwIfAborted();
  return readBooking(raw, bookingId);
}

function readBooking(raw: unknown, bookingId: string): DeliveryBookingDetails {
  if (raw == null || raw === "") throw new Error("No booking details were returned.");
  if (typeof raw === "string") {
    if (raw.includes("ERR_NGROK_3200")) throw new Error("The API tunnel is offline (ERR_NGROK_3200).");
    throw new Error("The delivery API returned invalid booking details.");
  }
  const row = detailRecord(raw, "bookingId");
  if (row.bookingId !== bookingId) {
    const message = row.error ?? row.message;
    if (!row.bookingId && typeof message === "string" && message.trim()) throw new Error(message);
    throw new Error("The response did not match the selected booking.");
  }
  // Allowlist the DTO fields. The server also sends a handover OTP.
  return {
    bookingId, bookingStatus: text(row.bookingStatus),
    customerId: text(row.customerId), customerName: text(row.customerName), customerPhone: text(row.customerPhone),
    bikeId: text(row.bikeId), bikeName: text(row.bikeName), bikeImage: text(row.bikeImage),
    start: text(row.start), end: text(row.end), plan: text(row.plan), fulfilment: text(row.fulfilment),
    address: text(row.address), hubId: text(row.hubId), paymentStatus: text(row.paymentStatus),
    amount: money(row.amount), deposit: money(row.deposit), driverCharge: money(row.driverCharge),
    withDriver: typeof row.withDriver === "boolean" ? row.withDriver : null,
  };
}

export async function getDeliveryRequests(token: string, id: string, history: boolean) {
  const rows = await request<DeliveryRequest[]>(history ? "/requests/history" : "/requests", token);
  return checkRequests(rows, id);
}
