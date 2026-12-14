import { apiFetch, ApiError, customerConnection, getAuthToken } from "./adminApi";

export interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  area: string;
  email: string;
  membership: string;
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

export interface BillingBooking {
  id: string;
  customerId: string;
  status: string | null;
  paymentStatus: string | null;
  driverId: string | null;
  driverName: string | null;
  bikeId: string | null;
  bikeName: string | null;
  bikeImage: string | null;
  fulfilment: string | null;
  start: string | null;
  end: string | null;
  plan: string | null;
  deposit: number | null;
  amount: number | null;
}

function customerRequest<T>(path: string, signal?: AbortSignal, body?: object, verb = body ? "PUT" : "GET") {
  const token = getAuthToken();
  if (!token) throw new ApiError(401, "Sign in to access your account.");
  return apiFetch<T>("/customer" + path, {
    method: verb,
    body: body ? JSON.stringify(body) : undefined,
    signal, cache: "no-store", redirect: "error",
  }, { ...customerConnection, token });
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

export async function loadCustomerBilling(userId: string, signal: AbortSignal) {
  const token = getAuthToken();
  const profile = await getCustomerProfile(signal);
  if (!userId || profile?.id !== userId || !text(profile.name) || token !== getAuthToken()) {
    throw new ApiError(403, "The signed-in customer could not be verified.");
  }
  const payments = await getCustomerPayments(signal);
  const bookings = new Map<string, BillingBooking>();
  // Bookings without a payment record must also be available for checkout.
  const rows = await customerRequest<BillingBooking[]>("/bookings", signal);
  if (!Array.isArray(rows)) throw new Error("Could not verify payment bookings.");
  // The repository can also return same-name customers. Never use name alone for ownership.
  for (const row of rows) {
    if (!text(row?.id) || row.customerId !== userId) continue;
    bookings.set(row.id, {
      id: row.id, customerId: row.customerId, status: text(row.status), paymentStatus: text(row.paymentStatus),
      driverId: text(row.driverId), driverName: text(row.driverName),
      bikeImage: text(row.bikeImage), fulfilment: text(row.fulfilment),
      bikeId: text(row.bikeId), bikeName: text(row.bikeName),
      start: date(row.start), end: date(row.end), plan: text(row.plan),
      deposit: amount(row.deposit), amount: amount(row.amount),
    });
  }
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

export interface CreateCustomerPaymentRequest {
  bookingId: string;
  method: string;
  type: string;
  status: string;
}

// The API accepts a free-text method. Limit choices to labels in the backend's payment records.
export const rentalMethods = ["UPI", "Card", "Net banking", "Wallet"] as const;

export function rentalTotal(booking: BillingBooking) {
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

export interface DriverRental {
  bikeId: string;
  pickupDate: string;
  returnDate: string;
  fulfilment: "Hub pickup" | "Doorstep delivery";
  driverId: string;
  promoCode?: string;
}

export interface DriverEstimate {
  bikeId: string;
  bikeName: string;
  days: number;
  bikeRentalAmount: number;
  gstAmount: number;
  deliveryFee: number;
  driverCharge: number;
  discountAmount: number;
  depositAmount: number;
  totalPayable: number;
}

export async function estimateDriverRental(input: DriverRental, signal: AbortSignal) {
  const estimate = await customerRequest<DriverEstimate>("/bookings/estimate", signal,
    { ...input, withDriver: true }, "POST");
  if (estimate?.bikeId !== input.bikeId || !text(estimate.bikeName) || !Number.isInteger(estimate.days) ||
      estimate.days < 1 || [estimate.bikeRentalAmount, estimate.gstAmount, estimate.deliveryFee, estimate.driverCharge,
        estimate.discountAmount, estimate.depositAmount, estimate.totalPayable].some(v => amount(v) == null || v < 0)) {
    throw new Error("Invalid booking estimate. Please review the rental.");
  }
  return estimate;
}

interface AssignedBooking {
  id: string;
  customerId: string;
  bikeId: string;
  withDriver: boolean;
  driverId: string;
  driverName: string;
}

export async function bookWithDriver(input: DriverRental, customerId: string, location: string, paymentMethod: string, signal: AbortSignal) {
  if (!rentalMethods.some(m => m === paymentMethod) || !text(input.driverId) || !location.trim()) throw new Error("Select a driver and handover location.");
  const result = await customerRequest<AssignedBooking>("/bookings", signal, {
    bikeId: input.bikeId, pickupDate: input.pickupDate, returnDate: input.returnDate,
    fulfilment: input.fulfilment, promoCode: input.promoCode, driverId: input.driverId,
    withDriver: true, paymentMethod,
    ...(input.fulfilment === "Hub pickup" ? { hubId: location } : { pickupLocation: location.trim() }),
  }, "POST");
  if (!text(result?.id) || result.customerId !== customerId || result.bikeId !== input.bikeId ||
      result.withDriver !== true || result.driverId !== input.driverId || !text(result.driverName)) {
    throw new Error("Assignment unconfirmed. Check My bookings before trying again.");
  }
  return { id: result.id, driverId: result.driverId, driverName: result.driverName };
}
