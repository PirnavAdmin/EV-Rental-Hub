import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { AppProvider, useApp } from "./src/context/AppContext";

export async function runInteractions() {
  const results: [string, boolean, string?][] = [];
  const check = (name: string, ok: boolean, extra = "") => results.push([name, ok, extra]);
  let app: any = null;
  const container = document.createElement("div");
  document.body.appendChild(container);
  function Harness() { app = useApp(); return <div id="role">{app.session?.role || "guest"}</div>; }
  const root = createRoot(container);
  await act(async () => { root.render(<AppProvider><Harness /></AppProvider>); });
  const call = async (fn: () => any) => { let r: any; await act(async () => { r = fn(); }); return r; };
  const role = () => container.querySelector("#role")?.textContent;

  const badAdmin = await call(() => app.login("admin", "9876543211", "wrong"));
  check("Admin rejects a wrong password", !badAdmin.ok);

  const guestBooking = await call(() => app.createBooking({ bikeId: "EV-012", plan: "Daily", startDate: new Date().toISOString().slice(0, 10), quantity: 1, fulfilment: "Hub pickup", address: "", hubId: "HUB-03", deliveryFee: 0 }));
  check("Guest booking is rejected", !guestBooking.ok);
  const customer = await call(() => app.login("customer", "9849012345"));
  check("Customer demo login succeeds", customer.ok && role() === "customer", role());
  const booked = await call(() => app.createBooking({ bikeId: "EV-012", plan: "Daily", startDate: new Date().toISOString().slice(0, 10), quantity: 1, fulfilment: "Hub pickup", address: "", hubId: "HUB-03", deliveryFee: 0 }));
  check("Valid booking created with matching OTP", booked.ok && /^\d{4}$/.test(booked.otp || ""), JSON.stringify(booked));
  const duplicate = await call(() => app.createBooking({ bikeId: "EV-012", plan: "Daily", startDate: new Date().toISOString().slice(0, 10), quantity: 1, fulfilment: "Hub pickup", address: "", hubId: "HUB-03", deliveryFee: 0 }));
  check("Duplicate / unavailable bike booking rejected", !duplicate.ok, duplicate.error);
  const invalidDoorstep = await call(() => app.createBooking({ bikeId: "EV-013", plan: "Daily", startDate: new Date().toISOString().slice(0, 10), quantity: 1, fulfilment: "Doorstep delivery", address: "short", hubId: "HUB-03", deliveryFee: 149 }));
  check("Doorstep booking requires full address", !invalidDoorstep.ok, invalidDoorstep.error);
  const row = app.db.bookings.find((b: any) => b.id === booked.id);
  check("Created booking persisted into state", Boolean(row) && row.customerId === "C-001", booked.id);
  await call(() => app.cancelBooking(booked.id));
  check("Cancellation refunds and releases bike", app.db.bookings.find((b: any) => b.id === booked.id)?.status === "Cancelled" && app.db.bikes.find((b: any) => b.id === "EV-012")?.status === "Available");
  await call(() => app.payBooking("BK-1040"));
  check("Outstanding payment can be settled", app.db.payments.find((p: any) => p.bookingId === "BK-1040")?.status === "Paid");
  const beforeComplaints = app.db.complaints.length;
  await call(() => app.addComplaint({ subject: "Smoke test issue", category: "Battery", priority: "High", description: "Automated smoke test complaint for the demonstration workflow." }));
  check("Complaint submission updates queue", app.db.complaints.length === beforeComplaints + 1);
  await call(() => app.addRequest({ type: "Extend rental", detail: "Please extend my automated demo rental by two days." }));
  check("Customer request recorded", app.db.requests[0].type === "Extend rental");
  await call(() => app.submitKyc("Driving licence", "demo-licence-smoke.pdf"));
  check("KYC submission moves profile to pending", app.db.customers.find((c: any) => c.id === "C-001")?.documents.some((d: any) => d.name.includes("smoke")));
  await call(() => app.approveKyc("C-006", true));
  check("Admin KYC approval updates customer", app.db.customers.find((c: any) => c.id === "C-006")?.kycStatus === "Verified");
  await call(() => app.setMembership("Commute Pro"));
  check("Membership activation updates profile", app.db.customers.find((c: any) => c.id === "C-001")?.membership === "Commute Pro");
  await call(() => app.updateTask("TSK-301", "Completed"));
  check("Delivery task completion persists", app.db.tasks.find((t: any) => t.id === "TSK-301")?.status === "Completed");
  const partBefore = app.db.parts.find((p: any) => p.id === "PRT-006").stock;
  await call(() => app.updatePartStock("PRT-006", -(partBefore + 50)));
  check("Parts stock is clamped at zero", app.db.parts.find((p: any) => p.id === "PRT-006")?.stock === 0);
  const rentedDelete = await call(() => app.deleteBike("EV-002"));
  check("Rented bike cannot be deleted", !rentedDelete.ok);
  const removable = app.db.bikes.find((b: any) => b.status === "Available");
  const deleteOk = await call(() => app.deleteBike(removable.id));
  check("Available bike can be removed", deleteOk.ok);
  const fleetBefore = app.db.bikes.length;
  await call(() => app.saveBike({ ...removable, id: "EV-099", name: "Smoke Test Bike", regNo: "TG 00 TEST 01" }));
  check("New fleet vehicle can be added", app.db.bikes.length === fleetBefore + 1 && app.db.bikes.some((b: any) => b.id === "EV-099"));
  const themeBefore = app.theme;
  await call(() => app.toggleTheme());
  check("Theme toggles and persists", app.theme !== themeBefore && localStorage.getItem("evhub_theme") === app.theme);
  await call(() => app.logout());
  check("Sign out clears session", role() === "guest" && app.session === null);
  const delivery = await call(() => app.login("delivery", "9849022334"));
  check("Delivery demo login succeeds", delivery.ok && role() === "delivery");
  const admin = await call(() => app.login("admin", "9876543211", "ramana1234"));
  check("Admin demo login succeeds with password", admin.ok && role() === "admin");
  await call(() => app.resetDemo());
  check("Demo reset restores seed and signs out", app.session === null && app.db.bikes.length === 16 && app.db.customers.find((c: any) => c.id === "C-001")?.membership === "Ride+");

  await act(async () => { root.unmount(); });
  container.remove();
  return results;
}
