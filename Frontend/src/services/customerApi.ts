import { imageUrl } from "../utils/bikeImage";
import type { Session } from "../data/seed";
import { customerAuthRequest, apiFetch, ApiError, customerConnection, getAuthToken } from "./adminApi";

export interface CustomerLoginRequest {
  email: string;
  password: string;
}

const connectionError = "Unable to connect to the server. Please try again later.";
export interface CustomerRegisterRequest {
  name: string;
  email: string;
  phone: string;
  password: string;
  area: string;
  referralCode?: string;
}

const registrationErrors: Record<number, string> = {
  400: "Please enter valid registration details.",
  401: "Registration could not be authorized.",
  403: "Registration is currently restricted. Please contact support.",
  404: "Registration is unavailable. Please try again later.",
  409: "Unable to create your account. Check your details or try signing in.",
  422: "Please check your registration details.",
  429: "Too many attempts. Please wait before trying again.",
};

export async function registerCustomer(payload: CustomerRegisterRequest, signal?: AbortSignal) {
  const { name, email, phone, password, area, referralCode } = payload;
  const request = {
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim(),
    password,
    area: area.trim(),
    ...(referralCode?.trim() ? { referralCode: referralCode.trim().toUpperCase() } : {}),
  };
  const uncertain = "Account creation could not be confirmed. Try signing in before submitting again.";
  try {
    const { customer } = await customerAuthRequest("register", request, signal);
    if (!customer || !text(customer.id) || text(customer.email)?.toLowerCase() !== request.email.toLowerCase() ||
        text(customer.phone)?.replace(/^\+91/, "") !== request.phone.replace(/^\+91/, "")) {
      throw new Error(uncertain);
    }
    // Registration issues a token, but the existing flow requires a separate sign-in.
    return { customerId: customer.id };
  } catch (err) {
    signal?.throwIfAborted();
    if (err instanceof TypeError || (err instanceof ApiError && (/ERR_NGROK_/.test(err.message) || [502, 503, 504].includes(err.status)))) {
      throw new Error("Unable to connect to the server. Try signing in before submitting again.");
    }
    throw new Error(err instanceof ApiError ? registrationErrors[err.status] ?? uncertain : uncertain);
  }
}

const loginErrors: Record<number, string> = {
  400: "Check your email and password and try again.",
  401: "Invalid email or password. Please try again.",
  403: "Access denied. Please contact support.",
  404: "Sign-in is currently unavailable. Please try again later.",
  429: "Too many sign-in attempts. Please wait before trying again.",
  500: "The server could not complete sign-in. Please try again later.",
  502: connectionError, 503: connectionError, 504: connectionError,
};

export async function customerLogin({ email, password }: CustomerLoginRequest, signal?: AbortSignal) {
  const address = email.trim();
  const invalid = "Unable to verify your customer account. Please sign in again.";
  try {
    const { token, customer } = await customerAuthRequest("login", { email: address, password }, signal);
    if (!text(token) || !token || !customer || !text(customer.id) ||
        text(customer.email)?.toLowerCase() !== address.toLowerCase()) throw new Error(invalid);

    // Verify the new bearer with the customer-only endpoint before committing it to storage.
    const profile = await getCustomerProfile(signal, token);
    if (!profile || profile.id !== customer.id || !text(profile.name) || !text(profile.phone) ||
        text(profile.email)?.toLowerCase() !== address.toLowerCase()) throw new Error(invalid);

    const { id, name, phone, email: verifiedEmail } = profile;
    const session: Session = { role: "customer", userId: id, name, phone, email: verifiedEmail };
    return { session, token, profile };
  } catch (err) {
    signal?.throwIfAborted();
    if (err instanceof TypeError || (err instanceof ApiError && /ERR_NGROK_/.test(err.message))) {
      throw new Error(connectionError);
    }
    throw new Error(err instanceof ApiError ? loginErrors[err.status] ?? invalid : invalid);
  }
}

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  area: string;
  email: string;
  membership: string;
  joined?: string | null;
  kycStatus?: string | null;
  trips?: number | null;
  spend?: number | null;
  status?: string | null;
}

export interface CustomerPayment {
  id: string;
  customer: string;
  bookingId: string;
  amount: number | null;
  method: string | null;
  status: string | null;
  date: string | null;
  type: string | null;
}

export interface BillingBooking extends CustomerBookingRecord {
  customerId: string;
  customerName: string | null;
}

function customerRequest<T>(path: string, signal?: AbortSignal, body?: object, verb = body ? "PUT" : "GET", anonymous = false) {
  const token = anonymous ? null : getAuthToken();
  const publicRoute = (verb === "GET" && /^\/bikes(?:\/[^/]+(?:\/availability)?)?$/.test(path)) || path === "/bookings/estimate";
  if (!token && !publicRoute) throw new ApiError(401, "Sign in to access your account.");
  return apiFetch<T>("/customer" + path, {
    method: verb,
    body: body ? JSON.stringify(body) : undefined,
    signal, cache: "no-store", redirect: "error",
  }, { ...customerConnection, token: token ?? undefined });
}

export const getCustomerProfile = (signal?: AbortSignal, pendingToken?: string) =>
  pendingToken ? apiFetch<CustomerProfile>("/customer/profile", {
    method: "GET", signal, cache: "no-store", redirect: "error",
  }, { ...customerConnection, token: pendingToken }) : customerRequest<CustomerProfile>("/profile", signal);

export const updateCustomerProfile = (payload: Pick<CustomerProfile, "name" | "phone" | "area">, signal?: AbortSignal) =>
  customerRequest<CustomerProfile>("/profile", signal, payload);

const text = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;
const amount = (value: unknown) => typeof value === "number" && Number.isSafeInteger(Math.round(value * 100))
  && Math.round(value * 100) / 100 === value ? value : null;

function date(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : null;
}

// Method is free text in the API. Only retain payment rail names, never account details.
function method(value: unknown) {
  return text(value)?.match(/^(UPI|Debit Card|Credit Card|Card|Net ?Banking|Cash|Wallet|Bank Transfer|EMI|NEFT|IMPS)\b/i)?.[0] ?? null;
}

export function validPaymentId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id === id.trim() &&
    !/^(?:null$|undefined$|\.{1,2}$|BK-|CUS-|C-\d+$)/i.test(id) && !/[\\/\x00-\x1f\x7f]/.test(id);
}

// GET /api/customer/payments/{id} returns CustomerPaymentDto (Swagger:
// id, customer, bookingId, amount, method, status, date, type).
// The API marks the string fields nullable, so the parser keeps null.
export interface CustomerPaymentDetails {
  id: string;
  customer: string | null;
  bookingId: string | null;
  amount: number | null;
  method: string | null;
  status: string | null;
  date: string | null;
  type: string | null;
}

const genericError = (message: string) =>
  /^(Check the submitted details\.|Session expired\. Sign in again\.|Invalid email, phone or password\.|Access denied\. Check account permissions\.|API resource not found\.|Server error\. Try again later\.|A conflicting record exists\. Check payment history\.|Too many requests\. Try again later\.|API service unavailable\.|Request failed \(\d+\))$/.test(message);

const detailFallback: Record<number, string> = {
  400: "Invalid payment ID.",
  401: "Authentication required. Sign in again.",
  403: "You cannot access this payment.",
  404: "Payment not found.",
  429: "Too many payment requests. Please wait before retrying.",
  500: "Payment service error. Try again later.",
  502: "Payment service unavailable. Try again later.",
  503: "Payment service unavailable. Try again later.",
};

function dateOrTime(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? value.trim() : null;
}

// Accept a plain date or a timestamp, but keep only a valid calendar day.
function dayOf(value: unknown) {
  if (typeof value !== "string") return null;
  const timestamp = dateOrTime(value);
  if (!timestamp) return null;
  return date(timestamp.slice(0, 10));
}

function parsePaymentDetails(payload: unknown, id: string): CustomerPaymentDetails {
  const row = asRecord(payload);
  if (!row) throw new Error("Unexpected payment details format.");
  const base = asRecord(row.data) ?? asRecord(row.result) ?? row;
  for (const part of [row, base]) {
    if (part.success === false || part.ok === false || part.error) {
      throw new Error(text(part.message) ?? text(part.error) ?? "Payment details are unavailable.");
    }
  }
  if (asText(base.id) !== id) throw new Error("The response did not match the selected payment.");
  return {
    id,
    customer: asText(base.customer),
    bookingId: asText(base.bookingId),
    amount: amount(base.amount),
    method: method(base.method),
    status: asText(base.status),
    date: dayOf(base.date),
    type: asText(base.type),
  };
}

export async function getCustomerPaymentById(paymentId: string, signal?: AbortSignal): Promise<CustomerPaymentDetails> {
  const id = typeof paymentId === "string" ? paymentId.trim() : "";
  signal?.throwIfAborted();
  if (!validPaymentId(id)) throw new ApiError(400, "A valid payment ID is required.");
  const token = getAuthToken();
  const endpoint = `/payments/${encodeURIComponent(id)}`;
  let result: unknown;
  try {
    result = await customerRequest<unknown>(endpoint, signal);
    signal?.throwIfAborted();
  } catch (error) {
    if (error instanceof ApiError && genericError(error.message)) {
      throw new ApiError(error.status, detailFallback[error.status] ?? error.message);
    }
    throw error;
  }
  if (token !== getAuthToken()) throw new ApiError(401, "Your session changed. Sign in again.");
  if (typeof result === "string") {
    if (result.includes("ERR_NGROK_3200")) throw new Error("The payment API tunnel is offline (ERR_NGROK_3200).");
    throw new Error(result.trim() ? "Unexpected payment details format." : "Payment details are unavailable.");
  }
  if (!result) throw new Error("Payment details are unavailable.");
  const details = parsePaymentDetails(result, id);
  if ([details.amount, details.type, details.date, details.method, details.status].every(value => value == null)) {
    throw new Error("Payment details are unavailable.");
  }
  return details;
}

// CustomerPaymentService.AllowedStatuses is broader than customer write permissions.
export type CustomerPaymentStatus = "Pending" | "Paid" | "Failed" | "Refunded";
export interface UpdatePaymentStatusRequest {
  status: Extract<CustomerPaymentStatus, "Failed">;
}
export type UpdateCustomerPaymentStatusRequest = UpdatePaymentStatusRequest;
const pendingUpdates = new Set<string>();

const patchFallback: Record<number, string> = {
  400: "The backend rejected the payment status.",
  401: "Authentication required. Sign in again.",
  403: "You cannot update this payment.",
  404: "Payment not found.",
  409: "The backend does not allow this status change.",
  422: "The payment status failed validation.",
  429: "Too many requests. Try again later.",
  500: "Payment service error. Try again later.",
  502: "Payment service unavailable. Try again later.",
  503: "Payment service unavailable. Try again later.",
};

// Returns the updated payment when the backend sends it, or null for an empty
// successful response. Never invents a status: the caller must refresh.
export async function updateCustomerPaymentStatus(
  paymentId: string,
  payload: UpdateCustomerPaymentStatusRequest,
  signal?: AbortSignal,
): Promise<CustomerPaymentDetails | null> {
  paymentId = text(paymentId) ?? "";
  const status = payload?.status;
  if (!validPaymentId(paymentId)) throw new ApiError(400, "A valid payment ID is required.");
  if (typeof status !== "string" || !status.trim() || status !== status.trim()) {
    throw new ApiError(400, "Payment status is required.");
  }
  if (status !== "Failed") {
    throw new ApiError(400, "This payment status cannot be changed from the app.");
  }
  const token = getAuthToken();
  if (pendingUpdates.has(paymentId)) throw new ApiError(409, "This payment is already being updated.");
  signal?.throwIfAborted();
  pendingUpdates.add(paymentId);
  const body: UpdateCustomerPaymentStatusRequest = { status };
  let result: unknown;
  try {
    result = await customerRequest<unknown>(
      `/payments/${encodeURIComponent(paymentId)}/status`, signal ?? AbortSignal.timeout(20000), body, "PATCH");
  } catch (error) {
    if (error instanceof ApiError && genericError(error.message)) {
      throw new ApiError(error.status, patchFallback[error.status] ?? error.message);
    }
    if (error instanceof DOMException && ["TimeoutError", "AbortError"].includes(error.name)) {
      throw new Error("The request timed out. The update outcome is unknown. Refresh the payment before you retry.");
    }
    if (error instanceof TypeError) throw new Error("Could not connect to the payment API.");
    throw error;
  } finally {
    pendingUpdates.delete(paymentId);
  }
  if (token !== getAuthToken()) throw new ApiError(401, "Session changed.");
  if (typeof result === "string") {
    if (result.includes("ERR_NGROK_3200")) throw new Error("The payment API tunnel is offline (ERR_NGROK_3200).");
    if (/^\s*[<{\[]/.test(result)) throw new Error("Unexpected payment status response.");
    return null;
  }
  if (result == null) return null;
  const updated = parsePaymentDetails(result, paymentId);
  if (!updated.bookingId || !updated.customer || updated.amount == null || !updated.date || !updated.type) {
    throw new Error("Incomplete payment status response. Refresh payment details.");
  }
  if (updated.status !== status) throw new Error("The backend returned a different payment status. Refresh the payment details.");
  return updated;
}

export async function getCustomerPayments(signal?: AbortSignal) {
  const rows = await customerRequest<CustomerPayment[]>("/payments", signal);
  if (!Array.isArray(rows)) throw new Error("Unexpected customer payments response.");
  const seen = new Set<string>();
  return rows.map(row => {
    const payment = parsePayment(row);
    if (seen.has(payment.id)) throw new Error("Duplicate payment records. Please contact support.");
    seen.add(payment.id);
    return payment;
  }).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || b.id.localeCompare(a.id));
}

// Both endpoints return CustomerBookingDto[]. Keep their request paths independent.
export function getCustomerBookings(customerId: string, signal?: AbortSignal) {
  return fetchBookingRecords("/bookings", customerId, signal);
}

export function getCustomerBookingHistory(customerId: string, signal?: AbortSignal) {
  return fetchBookingRecords("/bookings/history", customerId, signal);
}

export type CustomerBookingDetails = BillingBooking & { otp: null };

const bookingErrors: Record<number, string> = {
  400: "Invalid booking ID.", 401: "Sign in again to view bookings.", 403: "Booking access denied.",
  404: "Booking not found.", 429: "Too many requests. Please try again later.",
  500: "Booking service error.", 502: "Booking service unavailable.", 503: "Booking service unavailable.",
};

function mapBookingDetails(value: unknown, id: string, customerId: string): CustomerBookingDetails {
  const raw = asRecord(value);
  const row = parseBooking(raw);
  if (!raw || raw.error || raw.success === false || raw.ok === false || !row ||
      row.id !== id || !row.customerId || !row.status) {
    throw new Error("Invalid booking details. Please retry.");
  }
  if (!customerId || row.customerId !== customerId) throw new ApiError(403, bookingErrors[403]);
  return {
    ...row, customerId, customerName: text(raw.customerName), otp: null,
    amount: amount(metric(row.amount)), deposit: amount(metric(row.deposit)),
    driverCharge: amount(metric(row.driverCharge)),
  };
}

function requireBookingId(bookingId: string) {
  const id = text(bookingId);
  if (!id || /^(?:null$|undefined$|history$|estimate$|\d+$|\.{1,2}$|PAY-|CUS-|C-|DP-|R-|TSK-|BIKE-|EV-|E-)|[\\/\x00-\x1f\x7f]/i.test(id)) {
    throw new ApiError(400, bookingErrors[400]);
  }
  return id;
}

export async function getCustomerBookingById(
  bookingId: string, signal?: AbortSignal, customerId?: string,
): Promise<CustomerBookingDetails> {
  const id = requireBookingId(bookingId);
  const token = getAuthToken();
  const timeout = AbortSignal.timeout(20000);
  const request = signal ? AbortSignal.any([signal, timeout]) : timeout;
  request.throwIfAborted();
  try {
    const owner = customerId ?? (await getCustomerProfile(request)).id;
    if (!owner || token !== getAuthToken()) throw new ApiError(401, bookingErrors[401]);
    const raw = await customerRequest<unknown>("/bookings/" + encodeURIComponent(id), request);
    request.throwIfAborted();
    if (token !== getAuthToken()) throw new ApiError(401, bookingErrors[401]);
    return mapBookingDetails(raw, id, owner);
  } catch (err) {
    signal?.throwIfAborted();
    if (timeout.aborted) throw new Error("Booking details timed out. Please retry.");
    if (err instanceof ApiError) throw new ApiError(err.status, bookingErrors[err.status] ?? "Unexpected booking service response.");
    if (err instanceof TypeError) throw new Error("Could not reach the booking service. Check your connection, CORS or API tunnel.");
    throw err;
  }
}

async function fetchBookingRecords(path: "/bookings" | "/bookings/history", customerId: string, signal?: AbortSignal): Promise<BillingBooking[]> {
  if (!text(customerId)) throw new ApiError(403, "Customer identity unavailable.");
  const payload = await customerRequest<unknown>(path, signal);
  if (!Array.isArray(payload)) throw new Error("Invalid booking list. Please retry.");
  const records = new Map<string, BillingBooking>();
  for (const raw of payload) {
    const item = asRecord(raw);
    if (!item || !text(item.customerId)) throw new Error("Could not verify booking ownership.");
    if (item.customerId !== customerId) continue;
    const row = parseBooking(item);
    if (!row) throw new Error("Incomplete booking list. Please retry.");
    const previous = records.get(row.id);
    if (previous && (previous.status !== row.status || previous.paymentStatus !== row.paymentStatus ||
        previous.amount !== row.amount || previous.deposit !== row.deposit || previous.bikeId !== row.bikeId)) {
      throw new Error("Conflicting booking records. Please refresh.");
    }
    records.set(row.id, { ...row, customerId, customerName: text(item.customerName),
      amount: amount(item.amount), deposit: amount(item.deposit), driverCharge: amount(item.driverCharge) });
  }
  return [...records.values()];
}

const cancellations = new Set<string>();
const cancellationErrors: Record<number, string> = {
  ...bookingErrors, 400: "Invalid cancellation request.", 403: "Cancellation access denied.",
  409: "Booking changed or already cancelled. Refresh your bookings.",
  422: "Cancellation is not permitted for this booking.",
};

export function canCancelBooking(booking: CustomerBookingRecord, customerId: string) {
  // Only pre-handover bookings. Cancellation releases the bike without a return inspection.
  return !!customerId && booking.customerId === customerId && booking.status === "Upcoming" &&
    !!text(booking.id);
}

export type CancelledBooking = CustomerBookingDetails & { status: "Cancelled" };

function confirmedCancellation(row: CustomerBookingDetails): CancelledBooking {
  if (row.status !== "Cancelled") throw new Error("Cancellation not confirmed. Review the latest booking status.");
  return { ...row, status: row.status };
}

export async function cancelCustomerBooking(
  bookingId: string, signal?: AbortSignal, reviewed?: CustomerBookingRecord,
): Promise<CancelledBooking> {
  const id = requireBookingId(bookingId);
  if (cancellations.has(id)) throw new ApiError(409, "Cancellation already in progress.");
  const token = getAuthToken();
  if (!token) throw new ApiError(401, bookingErrors[401]);
  const checkSession = () => {
    signal?.throwIfAborted();
    if (token !== getAuthToken()) throw new ApiError(401, bookingErrors[401]);
  };
  checkSession();
  cancellations.add(id);
  try {
    const timeout = AbortSignal.timeout(20000);
    const request = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const profile = await getCustomerProfile(request);
    checkSession();
    if (!text(profile?.id) || (reviewed && !canCancelBooking(reviewed, profile.id))) {
      throw new ApiError(403, cancellationErrors[403]);
    }
    const current = await getCustomerBookingById(id, request, profile.id);
    checkSession();
    if (!canCancelBooking(current, profile.id)) {
      throw new ApiError(409, current.status === "Cancelled" ? "Booking already cancelled." : cancellationErrors[422]);
    }
    if (reviewed && (["id", "bikeId", "start", "end", "plan", "amount", "deposit", "paymentStatus", "driverId"] as const)
      .some(key => current[key] !== reviewed[key])) {
      throw new ApiError(409, "Booking details changed. Review them before cancelling.");
    }
    let response: unknown;
    try {
      response = await customerRequest<unknown>("/bookings/" + encodeURIComponent(id) + "/cancel", request, undefined, "PATCH");
    } catch (err) {
      checkSession();
      if (err instanceof ApiError && err.status < 500 && err.status !== 408) throw err;
      // A dropped connection may follow a committed write. Retry only the read.
      const latest = await getCustomerBookingById(id, signal, profile.id);
      if (latest.status === "Cancelled") return confirmedCancellation(latest);
      throw err;
    }
    checkSession();
    if (response != null && typeof response !== "string") {
      return confirmedCancellation(mapBookingDetails(response, id, profile.id));
    }
    // Empty and text acknowledgements contain no trustworthy booking status.
    return confirmedCancellation(await getCustomerBookingById(id, signal, profile.id));
  } catch (err) {
    checkSession();
    if (err instanceof ApiError) {
      if (err.status === 409) throw err;
      throw new ApiError(err.status, cancellationErrors[err.status] ?? "Unexpected cancellation response.");
    }
    if (err instanceof DOMException && err.name === "TimeoutError") throw new Error("Cancellation timed out. Check the booking before trying again.");
    if (err instanceof TypeError) throw new Error("Cannot reach the booking service. Check your connection.");
    throw err;
  } finally {
    cancellations.delete(id);
  }
}

export async function verifiedCustomerProfile(userId: string, signal: AbortSignal) {
  const token = getAuthToken();
  const profile = await getCustomerProfile(signal);
  if (!userId || profile?.id !== userId || !text(profile.name) || token !== getAuthToken()) {
    throw new ApiError(403, "The signed-in customer could not be verified.");
  }
  return profile;
}

export async function loadCustomerBilling(userId: string, signal: AbortSignal, onBookings?: (rows: BillingBooking[]) => void, history = false, onProfile?: (profile: CustomerProfile) => void) {
  const token = getAuthToken();
  const profile = await verifiedCustomerProfile(userId, signal);
  onProfile?.(profile);
  const rows = history ? await getCustomerBookingHistory(userId, signal) : await getCustomerBookings(userId, signal);
  if (signal.aborted || token !== getAuthToken()) throw new Error("Session changed.");
  onBookings?.(rows);
  const bookings = new Map(rows.map(row => [row.id, row]));
  const allPayments = await getCustomerPayments(signal);
  const payments = history ? allPayments.filter(p => bookings.has(p.bookingId)) : allPayments;
  if (signal.aborted || token !== getAuthToken()) throw new Error("Session changed.");
  const verified = payments.filter(p => p.customer === profile.name && bookings.has(p.bookingId));
  const blocked = new Set(payments.filter(p => p.status !== "Failed" || p.customer !== profile.name).map(p => p.bookingId));
  return { customerName: profile.name, payments: verified, bookings, blocked, complete: verified.length === payments.length };
}

function parsePayment(row: CustomerPayment): CustomerPayment {
  if (!validPaymentId(row?.id) || !text(row.customer) || !text(row.bookingId)) {
    throw new Error("Incomplete payment response. Check payment history.");
  }
  return {
    id: row.id, customer: row.customer, bookingId: row.bookingId,
    amount: amount(row.amount), status: text(row.status), method: method(row.method),
    date: date(row.date), type: text(row.type),
  };
}

// --- Customer dashboard -------------------------------------------------------
// GET /api/customer/dashboard returns CustomerDashboardDto (see the backend DTO):
// { profile, currentBookings, upcomingBookings, completedBookings, cancelledBookings,
//   payments, bookingHistory }. The DTO is returned directly, without a data wrapper.

export interface CustomerBookingRecord {
  id: string;
  customerId: string | null;
  bikeId: string | null;
  bikeName: string | null;
  bikeImage: string | null;
  start: string | null;
  end: string | null;
  plan: string | null;
  amount: number | null;
  deposit: number | null;
  status: string | null;
  paymentStatus: string | null;
  fulfilment: string | null;
  address: string | null;
  hubId: string | null;
  otp: string | null;
  createdAt: string | null;
  withDriver: boolean | null;
  driverId: string | null;
  driverName: string | null;
  driverCharge: number | null;
}

export interface CustomerDashboard {
  profile: CustomerProfile;
  // null means the field was absent from the response, [] means it was confirmed empty.
  currentBookings: CustomerBookingRecord[] | null;
  upcomingBookings: CustomerBookingRecord[] | null;
  completedBookings: CustomerBookingRecord[] | null;
  cancelledBookings: CustomerBookingRecord[] | null;
  payments: CustomerPayment[] | null;
  bookingHistory: CustomerBookingRecord[] | null;
}

const asText = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;
const asNumber = (value: unknown) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};
const asDate = (value: unknown) => {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
  if (!match) return null;
  const parsed = new Date(match[1] + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(match[1]) ? match[1] : null;
};
const asBool = (value: unknown) => typeof value === "boolean" ? value : null;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function unwrapDashboard(payload: unknown): Record<string, unknown> | null {
  const body = asRecord(payload);
  if (!body) return null;
  // Accept a plain DTO or a { data: {...} } / { result: {...} } wrapper.
  return asRecord(body.data) ?? asRecord(body.result) ?? body;
}

function parseProfile(value: unknown): CustomerProfile | null {
  const row = asRecord(value);
  const id = asText(row?.id);
  const name = asText(row?.name);
  if (!row || !id || !name) return null;
  return {
    id, name,
    phone: asText(row.phone) ?? "",
    email: asText(row.email) ?? "",
    area: asText(row.area) ?? "",
    membership: asText(row.membership) ?? "None",
    joined: asDate(row.joined),
    kycStatus: asText(row.kycStatus),
    trips: asNumber(row.trips),
    spend: asNumber(row.spend),
    status: asText(row.status),
  };
}

function parseBooking(value: unknown): CustomerBookingRecord | null {
  const row = asRecord(value);
  const id = asText(row?.id);
  if (!row || !id) return null;
  return {
    id,
    customerId: asText(row.customerId),
    bikeId: asText(row.bikeId),
    bikeName: asText(row.bikeName),
    bikeImage: imageUrl(asText(row.bikeImage) ?? "", asText(row.bikeName)) || null,
    start: asDate(row.start),
    end: asDate(row.end),
    plan: asText(row.plan),
    amount: asNumber(row.amount),
    deposit: asNumber(row.deposit),
    status: asText(row.status),
    paymentStatus: asText(row.paymentStatus),
    fulfilment: asText(row.fulfilment),
    address: asText(row.address),
    hubId: asText(row.hubId),
    otp: asText(row.otp),
    createdAt: asDate(row.createdAt),
    withDriver: asBool(row.withDriver),
    driverId: asText(row.driverId),
    driverName: asText(row.driverName),
    driverCharge: asNumber(row.driverCharge),
  };
}

function parseBookingList(value: unknown, customerId: string): CustomerBookingRecord[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const rows: CustomerBookingRecord[] = [];
  for (const item of value) {
    const booking = parseBooking(item);
    if (!booking || booking.customerId !== customerId || seen.has(booking.id)) continue;
    seen.add(booking.id);
    rows.push(booking);
  }
  return rows;
}

function parseDashboardPayment(value: unknown): CustomerPayment | null {
  const row = asRecord(value);
  const id = asText(row?.id);
  if (!row || !id) return null;
  return {
    id,
    customer: asText(row.customer) ?? "",
    bookingId: asText(row.bookingId) ?? "",
    amount: asNumber(row.amount),
    method: method(row.method),
    status: asText(row.status),
    date: asDate(row.date),
    type: asText(row.type),
  };
}

export async function getCustomerDashboard(signal?: AbortSignal): Promise<CustomerDashboard> {
  const payload = await customerRequest<unknown>("/dashboard", signal);
  const body = unwrapDashboard(payload);
  if (!body) throw new Error("Unexpected dashboard response. The API did not return a JSON object.");
  const profile = parseProfile(body.profile);
  if (!profile) throw new Error("The dashboard response did not include a customer profile.");
  const payments = Array.isArray(body.payments)
    ? body.payments.map(parseDashboardPayment).filter((row): row is CustomerPayment => row != null)
    : null;
  return {
    profile,
    currentBookings: parseBookingList(body.currentBookings, profile.id),
    upcomingBookings: parseBookingList(body.upcomingBookings, profile.id),
    completedBookings: parseBookingList(body.completedBookings, profile.id),
    cancelledBookings: parseBookingList(body.cancelledBookings, profile.id),
    payments: payments?.filter(p => p.customer === profile.name) ?? null,
    bookingHistory: parseBookingList(body.bookingHistory, profile.id),
  };
}

export interface CreateCustomerPaymentRequest {
  bookingId: string;
  method: string;
  type: string;
  status: string;
}

// The API accepts a free-text method. Limit choices to labels in the backend's payment records.
export const rentalMethods = ["UPI", "Card", "Net banking", "Wallet"] as const;

export function rentalTotal(booking: Pick<BillingBooking, "amount" | "deposit">) {
  const { amount, deposit } = booking;
  if (amount == null || deposit == null || amount < 0 || deposit < 0) return null;
  const paise = Math.round(amount * 100) + Math.round(deposit * 100);
  return Number.isSafeInteger(paise) && paise > 0 ? paise / 100 : null;
}

export function eligibleRental(booking: BillingBooking) {
  return (booking.status === "Active" || booking.status === "Upcoming") &&
    (booking.paymentStatus === "Pending" || booking.paymentStatus === "Failed") &&
    rentalTotal(booking) != null;
}

export async function createCustomerPayment(
  payload: CreateCustomerPaymentRequest,
  signal?: AbortSignal,
): Promise<CustomerPayment> {
  const { bookingId, method, type, status } = payload;
  if (!bookingId.trim() || !rentalMethods.some(m => m === method) || type !== "Rental" || status !== "Pending") {
    throw new Error("Choose a valid rental booking and payment method.");
  }
  // Never rely on the server's Paid default or forward extra form properties.
  const result = await customerRequest<CustomerPayment>("/payments", signal, {
    bookingId, method, type: "Rental", status: "Pending",
  }, "POST");
  const payment = parsePayment(result);
  if (payment.bookingId !== bookingId || payment.type !== type || payment.method !== method ||
      payment.status !== status || payment.amount == null) {
    throw new Error("Could not confirm the payment record. Check payment history.");
  }
  return payment;
}

// Keep only customer-facing fields. In particular, never spread the raw rider object.
export interface CustomerDriver {
  dailyCharge: number | null;
  id: string;
  name: string;
  zone: string | null;
  vehicle: string | null;
  employmentType: string | null;
  rating: number | null;
  status: string;
  isAvailable: boolean;
}

export type CustomerDriverDetails = CustomerDriver;

// Driver IDs include both DP- and R- records. Do not accept other resource IDs.
function validDriverId(id: string | null): id is string {
  return !!id && id === id.trim() &&
    !/^(?:null$|undefined$|\.{1,2}$|\d+$|BK-|CUS-|C-|TSK-|PAY-|BIKE-)|[\\/\x00-\x1f\x7f]/i.test(id);
}

export function driverAvailable(driver: CustomerDriver) {
  return driver.status === "Online" && driver.isAvailable === true;
}

function mapDriverDetails(value: unknown): CustomerDriverDetails {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Driver details are unavailable.");
  const row = value as Record<string, unknown>;
  const id = text(row.id);
  const name = text(row.name);
  const status = text(row.status);
  if (!validDriverId(id) || !name || !status || typeof row.isAvailable !== "boolean" ||
      row.error || row.success === false || row.ok === false) throw new Error("Driver details are unavailable.");
  // The anonymous DTO includes phone. No customer contact permission is supplied.
  const charge = amount(row.dailyCharge);
  return {
    id, name, status, isAvailable: row.isAvailable, vehicle: text(row.vehicle), zone: text(row.zone),
    employmentType: text(row.employmentType), dailyCharge: charge != null && charge >= 0 ? charge : null,
    rating: typeof row.rating === "number" && row.rating >= 0 && row.rating <= 5 ? row.rating : null,
  };
}

const driverErrors: Record<number, string> = {
  400: "Invalid driver ID.", 401: "Sign in again to access drivers.", 403: "Driver access denied.",
  404: "Driver not found.", 429: "Too many requests. Try again later.",
  500: "Driver service error.", 502: "Driver service unavailable.", 503: "Driver service unavailable.",
};

async function requestDrivers(path: string, signal?: AbortSignal): Promise<unknown> {
  const token = getAuthToken();
  const timeout = AbortSignal.timeout(15000);
  const request = signal ? AbortSignal.any([signal, timeout]) : timeout;
  request.throwIfAborted();
  try {
    const result = await customerRequest<unknown>(path, request);
    request.throwIfAborted();
    if (token !== getAuthToken()) throw new ApiError(401, driverErrors[401]);
    return result;
  } catch (err) {
    signal?.throwIfAborted();
    if (timeout.aborted) throw new Error("Driver request timed out. Please retry.");
    if (err instanceof ApiError) throw new ApiError(err.status, driverErrors[err.status] ?? "Unexpected driver service response.");
    if (err instanceof TypeError) throw new Error("Could not reach the driver service. Check your connection, CORS or the API tunnel.");
    throw err;
  }
}

export async function getCustomerDriverById(driverId: string, signal?: AbortSignal): Promise<CustomerDriverDetails> {
  const id = text(driverId);
  if (!validDriverId(id)) throw new ApiError(400, driverErrors[400]);
  const driver = mapDriverDetails(await requestDrivers("/drivers/" + encodeURIComponent(id), signal));
  if (driver.id !== id) throw new Error("The returned driver does not match the selection.");
  return driver;
}

export async function getCustomerDrivers(availableOnly = true, signal?: AbortSignal): Promise<CustomerDriver[]> {
  const query = new URLSearchParams({ availableOnly: String(availableOnly) });
  const rows = await requestDrivers("/drivers?" + query, signal);
  if (!Array.isArray(rows)) throw new Error("Invalid driver list. Please retry.");
  const seen = new Set<string>();
  const drivers: CustomerDriver[] = [];
  for (const value of rows) {
    const driver = mapDriverDetails(value);
    if (seen.has(driver.id)) throw new Error("Duplicate driver information. Refresh availability.");
    seen.add(driver.id);
    if (!availableOnly || driverAvailable(driver)) drivers.push(driver);
  }
  return drivers;
}

// Customer-facing fields from GET /customer/bikes. Omit internal fleet data.
export interface CustomerBike {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: string;
  regNo: string;
  battery: number | null;
  health: number | null;
  range: number | null;
  hourly: number | null;
  daily: number | null;
  weekly: number | null;
  monthly: number | null;
  deposit: number | null;
  area: string;
  hubId: string;
  status: string;
  chargingTime: string;
  topSpeed: number | null;
  load: string;
  rating: number | null;
  reviews: number | null;
  image: string;
  color: string;
  year: number | null;
  features: string[];
  lat: number | null;
  lng: number | null;
}

function metric(value: unknown, max = Number.MAX_SAFE_INTEGER) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max ? value : null;
}

export function canRentBike(bike: CustomerBike) {
  return bike.status === "Available" && bike.daily != null && !!bike.hubId;
}

export async function getCustomerBikes(signal?: AbortSignal, anonymous = false): Promise<CustomerBike[]> {
  const rows = await customerRequest<unknown>("/bikes", signal, undefined, "GET", anonymous);
  if (!Array.isArray(rows)) throw new Error("Invalid bike catalogue. Please retry.");
  const seen = new Set<string>();
  return rows.map(value => {
    const bike = mapCustomerBike(value);
    if (seen.has(bike.id)) throw new Error("Duplicate bike information. Refresh the fleet.");
    seen.add(bike.id);
    return bike;
  });
}

export type CustomerBikeDetails = CustomerBike & { lat: null; lng: null };

function requireBikeId(bikeId: string) {
  const id = text(bikeId);
  if (!id || /^(?:null$|undefined$|\.{1,2}$|\d+$|BK-|PAY-|CUS-|C-|HUB-|H-|DP-|TSK-|R-)|[\\/\s\x00-\x1f\x7f]/i.test(id)) {
    throw new ApiError(400, "Invalid bike ID.");
  }
  return id;
}

const bikeErrors: Record<number, string> = {
  400: "Invalid bike ID.", 401: "Sign in again to view this bike.", 403: "Bike access denied.",
  404: "Bike not found.", 409: "This bike is no longer available.", 429: "Too many requests. Try again later.",
  500: "Bike service error.", 502: "Bike service unavailable.", 503: "Bike service unavailable.",
};

async function readBike(bikeId: string, availability: boolean, signal?: AbortSignal, anonymous = false) {
  const id = requireBikeId(bikeId);
  const token = anonymous ? null : getAuthToken();
  const timeout = AbortSignal.timeout(15000);
  const request = signal ? AbortSignal.any([signal, timeout]) : timeout;
  request.throwIfAborted();
  try {
    const path = "/bikes/" + encodeURIComponent(id) + (availability ? "/availability" : "");
    const raw = await customerRequest<unknown>(path, request, undefined, "GET", anonymous);
    request.throwIfAborted();
    if (!anonymous && token !== getAuthToken()) throw new ApiError(401, bikeErrors[401]);
    return raw;
  } catch (err) {
    signal?.throwIfAborted();
    if (timeout.aborted) throw new Error("Bike request timed out. Please retry.");
    if (err instanceof ApiError) throw new ApiError(err.status, bikeErrors[err.status] ?? "Unexpected bike service response.");
    if (err instanceof TypeError) throw new Error("Cannot reach the bike service. Check your connection and API tunnel.");
    throw err;
  }
}

export async function getCustomerBikeById(bikeId: string, signal?: AbortSignal, anonymous = false): Promise<CustomerBikeDetails> {
  const id = requireBikeId(bikeId);
  const bike = mapCustomerBike(await readBike(id, false, signal, anonymous));
  if (bike.id !== id) throw new Error("Bike details do not match the selected bike.");
  return { ...bike, lat: null, lng: null };
}

// CustomerBikesController returns BikeAvailabilityDto. No dates or reservation token.
export interface CustomerBikeAvailability {
  bikeId: string;
  bikeName: string;
  status: string;
  isAvailable: boolean;
  battery: number | null;
  range: number | null;
  area: string;
  hubId: string;
}

export async function getCustomerBikeAvailability(
  bikeId: string, signal?: AbortSignal, anonymous = false,
): Promise<CustomerBikeAvailability> {
  const id = requireBikeId(bikeId);
  const row = asRecord(await readBike(id, true, signal, anonymous));
  const status = text(row?.status);
  const bikeName = text(row?.bikeName);
  if (!row || row.bikeId !== id || !bikeName || !status || typeof row.isAvailable !== "boolean" ||
      row.error || row.success === false || row.ok === false || (row.isAvailable && status !== "Available")) {
    throw new Error("Bike availability could not be verified.");
  }
  return {
    bikeId: id, bikeName, status, isAvailable: row.isAvailable,
    battery: metric(row.battery, 100), range: metric(row.range),
    area: text(row.area) ?? "", hubId: text(row.hubId) ?? "",
  };
}

function mapCustomerBike(value: unknown): CustomerBike {
  const row = asRecord(value);
  const id = text(row?.id);
  const name = text(row?.name);
  if (!row || !id || !name || row.error || row.ok === false || row.success === false)
    throw new Error("Missing bike information. Refresh the fleet.");
  requireBikeId(id);
  const image = text(row.image) ?? "";
  return {
    id, name, brand: text(row.brand) ?? "", model: text(row.model) ?? "",
    category: text(row.category) ?? "", regNo: text(row.regNo) ?? "",
    battery: metric(row.battery, 100), health: metric(row.health, 100), range: metric(row.range),
    hourly: amount(metric(row.hourly)), daily: amount(metric(row.daily)),
    weekly: amount(metric(row.weekly)), monthly: amount(metric(row.monthly)), deposit: amount(metric(row.deposit)),
    area: text(row.area) ?? "", hubId: text(row.hubId) ?? "", status: text(row.status) ?? "Unavailable",
    chargingTime: text(row.chargingTime) ?? "", topSpeed: metric(row.topSpeed), load: text(row.load) ?? "",
    rating: metric(row.reviews) ? metric(row.rating, 5) : null, reviews: metric(row.reviews), color: text(row.color) ?? "", year: metric(row.year),
    image: /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(image) ? image : imageUrl(image, name),
    lat: row.status === "Available" && typeof row.lat === "number" && Math.abs(row.lat) <= 90 ? row.lat : null,
    lng: row.status === "Available" && typeof row.lng === "number" && Math.abs(row.lng) <= 180 ? row.lng : null,
    features: Array.isArray(row.features) ? [...new Set(row.features.flatMap(f => text(f) ? [text(f)!] : []))] : [],
  };
}

export interface BookingEstimateRequest {
  bikeId: string;
  pickupDate: string;
  returnDate: string;
  fulfilment: "Hub pickup" | "Doorstep delivery";
  withDriver: boolean;
  driverId: string | null;
  promoCode: string | null;
}

export interface BookingEstimateResponse {
  bikeId: string;
  bikeName: string;
  days: number;
  bikeRentalAmount: number;
  gstAmount: number;
  deliveryFee: number;
  driverCharge: number;
  discountAmount: number;
  depositAmount: number;
  totalRentalAmount: number;
  appliedPromoCode: string | null;
  totalPayable: number;
}

export async function estimateCustomerBooking(input: BookingEstimateRequest, signal?: AbortSignal, anonymous = false) {
  if (input.pickupDate < new Date().toISOString().slice(0, 10)) throw new Error("Pickup cannot be in the past.");
  if (!date(input.pickupDate) || !date(input.returnDate) || input.returnDate <= input.pickupDate)
    throw new Error("Return date must be after pickup.");
  if (input.withDriver ? !validDriverId(input.driverId) : input.driverId != null) throw new Error("Check driver selection.");
  const availability = await getCustomerBikeAvailability(input.bikeId, signal, anonymous);
  if (!availability.isAvailable) throw new ApiError(409, "This bike is currently unavailable. Please select another bike.");
  const estimate = await customerRequest<BookingEstimateResponse>("/bookings/estimate", signal, input, "POST", anonymous);
  if (estimate?.bikeId !== input.bikeId || !text(estimate.bikeName) || !Number.isInteger(estimate.days) ||
      estimate.days !== (Date.parse(input.returnDate) - Date.parse(input.pickupDate)) / 86400000 || [estimate.bikeRentalAmount, estimate.gstAmount, estimate.deliveryFee, estimate.driverCharge,
        estimate.totalRentalAmount, estimate.discountAmount, estimate.depositAmount, estimate.totalPayable].some(v => amount(v) == null || v < 0)) {
    throw new Error("Invalid booking estimate. Please review the rental.");
  }
  if (estimate.appliedPromoCode != null && !text(estimate.appliedPromoCode)) throw new Error("Invalid promo response.");
  if (input.promoCode && text(estimate.appliedPromoCode)?.toUpperCase() !== input.promoCode.toUpperCase())
    throw new Error("Promo code invalid, expired or unsupported. Change or remove it.");
  return estimate;
}

export interface CreateCustomerBookingRequest extends BookingEstimateRequest {
  pickupLocation: string | null;
  hubId: string;
  driverEmploymentType: string | null;
  paymentMethod: string;
}

export interface CreateCustomerBookingResponse extends CustomerBookingRecord {
  customerId: string;
  customerName: string | null;
  bikeId: string;
  start: string;
  end: string;
  amount: number;
  deposit: number;
  status: string;
  paymentStatus: string;
  withDriver: boolean;
}

function readCreatedBooking(raw: unknown, input: CreateCustomerBookingRequest, customerId: string): CreateCustomerBookingResponse {
  const row = parseBooking(raw);
  const customerName = text(asRecord(raw)?.customerName);
  if (!row || row.customerId !== customerId || row.bikeId !== input.bikeId ||
      row.start !== input.pickupDate || row.end !== input.returnDate ||
      row.withDriver !== input.withDriver || row.driverId !== input.driverId ||
      row.fulfilment !== input.fulfilment || row.hubId !== input.hubId ||
      !row.status || !row.paymentStatus || row.amount == null || row.amount < 0 ||
      row.deposit == null || row.deposit < 0 || amount(row.amount) == null || amount(row.deposit) == null) {
    throw new Error("Booking response incomplete or inconsistent. Check My bookings.");
  }
  return {
    ...row, customerName, customerId, bikeId: row.bikeId, start: row.start, end: row.end,
    status: row.status, paymentStatus: row.paymentStatus, amount: row.amount,
    deposit: row.deposit, withDriver: row.withDriver,
  };
}

// Capture existing IDs before POST so a lost response cannot be mistaken for an older booking.
async function getBikeBookings(customerId: string, bikeId: string, signal: AbortSignal) {
  const rows = await getCustomerBookings(customerId, signal);
  const bookings = rows.filter(row => row.bikeId === bikeId);
  if (bookings.some(row => !text(row.id) || !text(row.status))) throw new Error("Incomplete booking history.");
  return bookings;
}

export class BookingOutcomeUnknown extends Error {}

export async function createCustomerBooking(input: CreateCustomerBookingRequest, customerId: string, signal: AbortSignal) {
  const { bikeId, pickupDate, returnDate, fulfilment, withDriver, driverId, driverEmploymentType,
    pickupLocation, hubId, paymentMethod, promoCode } = input;
  if (requireBikeId(bikeId) !== bikeId || !text(hubId)) throw new Error("Choose an available bike and hub.");
  if (!date(pickupDate) || !date(returnDate) || pickupDate < new Date().toISOString().slice(0, 10) || returnDate <= pickupDate)
    throw new Error("Check the pickup and return dates.");
  if (fulfilment !== "Hub pickup" && fulfilment !== "Doorstep delivery") throw new Error("Choose a handover method.");
  if (fulfilment === "Doorstep delivery" && !text(pickupLocation)) throw new Error("Enter a delivery address.");
  if (withDriver ? !validDriverId(driverId) : driverId != null) throw new Error("Check the selected driver.");
  if (!rentalMethods.some(m => m === paymentMethod)) throw new Error("Choose a payment method.");

  const token = getAuthToken();
  const existing = await getBikeBookings(customerId, bikeId, signal);
  if (!token || token !== getAuthToken()) throw new ApiError(401, "Account changed.");
  if (existing.some(row => ["Active", "Upcoming", "Pending"].includes(row.status ?? "")))
    throw new ApiError(409, "You already have a booking for this bike. Check My bookings.");
  signal.throwIfAborted();
  try {
    const response = await customerRequest<unknown>("/bookings", signal, {
      bikeId, pickupDate, returnDate, hubId, fulfilment, withDriver, paymentMethod, promoCode,
      pickupLocation: fulfilment === "Doorstep delivery" ? text(pickupLocation) : null,
      driverId: withDriver ? driverId : null,
      driverEmploymentType: withDriver ? driverEmploymentType : null,
    }, "POST");
    return readCreatedBooking(response, input, customerId);
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408) throw error;
    // A timeout, gateway error or empty success can follow a committed write. Only retry the read.
    const reason = signal.aborted ? "Booking request timed out." :
      error instanceof TypeError ? "Connection interrupted." :
      error instanceof Error ? error.message : "No booking confirmation received.";
    const unknown = new BookingOutcomeUnknown(reason);
    if (token !== getAuthToken()) throw unknown;
    try {
      const rows = await getBikeBookings(customerId, bikeId, AbortSignal.timeout(10000));
      const matches = rows.filter(row => row.start === pickupDate && row.end === returnDate &&
        !existing.some(old => old.id === row.id));
      if (matches.length === 1 && token === getAuthToken()) return readCreatedBooking(matches[0], input, customerId);
    } catch (readError) {
      if (readError instanceof ApiError && readError.status === 401) throw readError;
    }
    throw unknown;
  }
}
