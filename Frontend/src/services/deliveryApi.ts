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
const base = (env.DEV ? "" : (env.VITE_API_BASE_URL || "").replace(/\/$/, "")) + "/api/delivery";

async function request<T>(path: string, token?: string, body?: DeliveryLoginRequest | DeliveryRegisterRequest) {
  if (!env.VITE_API_BASE_URL) throw new Error("Delivery API URL is missing.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await apiFetch<T>(path, {
      headers: { Accept: "text/plain", "ngrok-skip-browser-warning": "true" },
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      cache: "no-store",
      redirect: "error",
    }, { base, token });
  } catch (err) {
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

function checkRequests(rows: DeliveryRequest[], id: string) {
  if (!Array.isArray(rows) || rows.some(row => !row || row.riderId !== id ||
      ![row.taskId, row.type, row.status, row.customer, row.address, row.phone, row.time, row.bikeName]
        .every(v => typeof v === "string") || !Number.isFinite(row.amount) ||
      (row.notes != null && typeof row.notes !== "string"))) invalid();
  return rows;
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
  checkRequests(dashboard.activeRequests, id);
  return dashboard;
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
    request<DeliveryProfile>("/profile", token),
    getDeliveryDashboard(token, driver.id),
  ]);
  checkProfile(profile, driver.id);
  if (expiresAt <= Date.now()) throw new Error("Session expired. Sign in again.");
  return { token, expiresAt, profile, dashboard };
}

export async function registerDeliveryPerson(payload: DeliveryRegisterRequest) {
  const result = await request<DeliveryAuthResponse>("/auth/register", undefined, payload);
  if (result?.role !== "delivery" || !result.driver?.id) invalid();
}

export async function getDeliveryRequests(token: string, id: string, history: boolean) {
  const rows = await request<DeliveryRequest[]>(history ? "/requests/history" : "/requests", token);
  return checkRequests(rows, id);
}
