import type {
  Attendance, Bike, Booking, Complaint, Customer, DB, Hub, Inspection,
  Notice, Offer, Part, Payment, Repair, Rider, Role, Session, Settings, SupportRequest, Task,
} from "../data/seed";

const TOKEN_KEY = "evhub_token";
const API_BASE = ((import.meta as unknown as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");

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

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const text = await res.text();
  let payload: any = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!res.ok) {
    const msg = payload?.error || payload?.message || payload?.title || `Request failed (${res.status})`;
    if (res.status === 401) {
      clearAuthToken();
    }
    throw new ApiError(res.status, msg);
  }

  return payload as T;
}

export interface AuthApiResponse {
  ok: boolean;
  error?: string;
  token?: string;
  session?: Session;
}

export const adminApi = {
  login: (role: Role, phone: string, password?: string, name?: string) =>
    apiFetch<AuthApiResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ role, phone, password, name }),
    }),

  register: (input: { name: string; phone: string; email: string; area: string }) =>
    apiFetch<AuthApiResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  getBootstrap: () => apiFetch<DB>("/admin/bootstrap"),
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

  createSwapTask: (input: { bikeId: string; customer?: string; notes?: string }) =>
    apiFetch<Task>("/admin/battery/swap-task", {
      method: "POST",
      body: JSON.stringify(input),
    }),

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

  createCustomer: (input: { name: string; phone: string; email: string; area: string }) =>
    apiFetch<Customer>("/admin/customers", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateCustomer: (id: string, patch: Partial<Customer>) =>
    apiFetch<Customer>(`/admin/customers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  decideKyc: (id: string, approve: boolean) =>
    apiFetch<Customer>(`/admin/customers/${encodeURIComponent(id)}/kyc`, {
      method: "POST",
      body: JSON.stringify({ approve }),
    }),

  createRider: (input: { name: string; phone: string; zone: string; vehicle?: string }) =>
    apiFetch<Rider>("/admin/riders", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateRiderStatus: (id: string, status: Rider["status"]) =>
    apiFetch<Rider>(`/admin/riders/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  updateTaskStatus: (id: string, status: Task["status"]) =>
    apiFetch<Task>(`/admin/tasks/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  logAttendance: (input: { rider: string; date?: string; checkIn?: string; checkOut?: string; status?: string; hours: number }) =>
    apiFetch<Attendance>("/admin/attendance", {
      method: "POST",
      body: JSON.stringify(input),
    }),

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
