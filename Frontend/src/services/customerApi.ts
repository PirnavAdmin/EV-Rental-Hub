import { imageUrl } from "../utils/bikeImage";
import type { Session } from "../data/seed";
import { customerAuthRequest, apiFetch, ApiError, customerConnection, getAuthToken } from "./adminApi";

export interface CustomerLoginRequest {
  email: string;
  password: string;
}

export async function loginCustomer({ email, password }: CustomerLoginRequest, signal?: AbortSignal) {
  const { token, customer, message } = await customerAuthRequest("login", { email, password }, signal);
  if (![token, customer?.id, customer?.name, customer?.phone].every(v => typeof v === "string" && v.trim()) ||
      !customer || !token) throw new Error("Incomplete customer sign-in response.");
  const { id, name, phone } = customer;
  const session: Session = { role: "customer", userId: id, name, phone,
    email: typeof customer.email === "string" ? customer.email : email };
  return { session, token, message };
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

function customerRequest<T>(path: string, signal?: AbortSignal, body?: object, verb = body ? "PUT" : "GET") {
  const token = getAuthToken();
  const publicRoute = path === "/bikes" || /^\/bikes\/[^/]+\/availability$/.test(path) || path === "/bookings/estimate";
  if (!token && !publicRoute) throw new ApiError(401, "Sign in to access your account.");
  return apiFetch<T>("/customer" + path, {
    method: verb,
    body: body ? JSON.stringify(body) : undefined,
    signal, cache: "no-store", redirect: "error",
  }, { ...customerConnection, token: token ?? undefined });
}

export const getCustomerProfile = (signal?: AbortSignal) =>
  customerRequest<CustomerProfile>("/profile", signal);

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

export async function cancelCustomerBooking(booking: BillingBooking, signal: AbortSignal) {
  const raw = await customerRequest<unknown>("/bookings/" + encodeURIComponent(booking.id) + "/cancel", signal, undefined, "PATCH");
  const row = parseBooking(raw);
  if (!row || row.customerId !== booking.customerId || row.id !== booking.id || row.status !== "Cancelled")
    throw new Error("Cancellation could not be confirmed. Check your refreshed bookings.");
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
  if (!text(row?.id) || !text(row.customer) || !text(row.bookingId)) {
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
    bikeImage: asText(row.bikeImage),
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
      payment.status == null || payment.amount == null) {
    throw new Error("Could not confirm the payment record. Check payment history.");
  }
  return payment;
}

// Keep only customer-facing fields. In particular, never spread the raw rider object.
export interface CustomerDriver {
  id: string;
  name: string;
  phone: string | null;
  zone: string | null;
  vehicle: string | null;
  employmentType: string | null;
  rating: number | null;
  status: string;
  isAvailable: boolean;
}

export async function getCustomerDrivers(availableOnly = true, signal?: AbortSignal): Promise<CustomerDriver[]> {
  const query = new URLSearchParams({ availableOnly: String(availableOnly) });
  const rows = await customerRequest<CustomerDriver[]>("/drivers?" + query, signal);
  if (!Array.isArray(rows)) throw new Error("Invalid driver list. Please retry.");
  const seen = new Set<string>();
  const drivers: CustomerDriver[] = [];
  for (const row of rows) {
    if (!text(row?.id) || !text(row.name) || !text(row.status) || typeof row.isAvailable !== "boolean" || seen.has(row.id)) {
      throw new Error("Driver information is incomplete or duplicated. Refresh availability.");
    }
    seen.add(row.id);
    if (availableOnly && (!row.isAvailable || row.status !== "Online")) continue;
    const phone = text(row.phone);
    drivers.push({
      id: row.id, name: row.name, zone: text(row.zone), vehicle: text(row.vehicle),
      employmentType: text(row.employmentType), status: row.status, isAvailable: row.isAvailable,
      phone: phone && /^\+?[\d -]{8,20}$/.test(phone) ? phone : null,
      rating: typeof row.rating === "number" && row.rating >= 0 && row.rating <= 5 ? row.rating : null,
    });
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

export async function getCustomerBikes(signal?: AbortSignal): Promise<CustomerBike[]> {
  const rows = await customerRequest<unknown>("/bikes", signal);
  if (!Array.isArray(rows)) throw new Error("Invalid bike catalogue. Please retry.");
  const seen = new Set<string>();
  return rows.map(value => {
    const row = asRecord(value);
    const id = text(row?.id);
    const name = text(row?.name);
    if (!row || !id || !name || seen.has(id)) throw new Error("Missing or duplicate bike information. Refresh the fleet.");
    seen.add(id);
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
      image: /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(image) ? image
        : /^(?:https?:\/\/|\/?(?:images|uploads)\/)/i.test(image) ? imageUrl(image) : "",
      lat: row.status === "Available" && typeof row.lat === "number" && Math.abs(row.lat) <= 90 ? row.lat : null,
      lng: row.status === "Available" && typeof row.lng === "number" && Math.abs(row.lng) <= 180 ? row.lng : null,
      features: Array.isArray(row.features) ? [...new Set(row.features.flatMap(f => text(f) ? [text(f)!] : []))] : [],
    };
  });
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

export async function estimateCustomerBooking(input: BookingEstimateRequest, signal?: AbortSignal) {
  if (input.pickupDate < new Date().toISOString().slice(0, 10)) throw new Error("Pickup cannot be in the past.");
  if (!date(input.pickupDate) || !date(input.returnDate) || input.returnDate <= input.pickupDate)
    throw new Error("Return date must be after pickup.");
  if (input.withDriver !== Boolean(text(input.driverId))) throw new Error("Check driver selection.");
  const availability = await customerRequest<{ bikeId: string; isAvailable: boolean }>(
    "/bikes/" + encodeURIComponent(input.bikeId) + "/availability", signal);
  if (availability?.bikeId !== input.bikeId || availability.isAvailable !== true)
    throw new Error("Bike unavailable. Select another bike or retry.");
  const estimate = await customerRequest<BookingEstimateResponse>("/bookings/estimate", signal, input, "POST");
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
  if (!text(bikeId) || !text(hubId)) throw new Error("Choose an available bike and hub.");
  if (!date(pickupDate) || !date(returnDate) || pickupDate < new Date().toISOString().slice(0, 10) || returnDate <= pickupDate)
    throw new Error("Check the pickup and return dates.");
  if (fulfilment !== "Hub pickup" && fulfilment !== "Doorstep delivery") throw new Error("Choose a handover method.");
  if (fulfilment === "Doorstep delivery" && !text(pickupLocation)) throw new Error("Enter a delivery address.");
  if (withDriver !== Boolean(text(driverId))) throw new Error("Check the selected driver.");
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
