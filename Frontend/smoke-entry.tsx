import React from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppProvider } from "./src/context/AppContext";
import { CustomerDashboardProvider } from "./src/context/CustomerDashboard";
import PublicLayout from "./src/layouts/PublicLayout";
import DashboardLayout from "./src/layouts/DashboardLayout";

import Home from "./src/pages/public/Home";
import Bikes from "./src/pages/public/Bikes";
import BikeDetail from "./src/pages/public/BikeDetail";
import Pricing from "./src/pages/public/Pricing";
import Hubs from "./src/pages/public/Hubs";
import DeliveryPartners from "./src/pages/public/DeliveryPartners";
import { LoginPage, RegisterPage } from "./src/pages/auth/AuthPages";
import CustomerOverview from "./src/pages/customer/CustomerOverview";
import { BrowseBikesDashboard, CustomerActiveRental, CustomerBookings, CustomerHistory, CustomerHubs, CustomerTracking } from "./src/pages/customer/CustomerRentals";
import { CustomerComplaints, CustomerFeedback, CustomerKyc, CustomerMembership, CustomerNotifications, CustomerOffers, CustomerPayments, CustomerProfile, CustomerRequests, CustomerRewards, CustomerSupport } from "./src/pages/customer/CustomerAccount";
import DeliveryOverview from "./src/pages/delivery/DeliveryOverview";
import * as D from "./src/pages/delivery/DeliveryPages";
import AdminOverview from "./src/pages/admin/AdminOverview";
import * as A from "./src/pages/admin/AdminModules";

const publicPages: [string, React.ComponentType][] = [
  ["/", Home], ["/bikes", Bikes], ["/pricing", Pricing], ["/hubs", Hubs], ["/delivery-partners", DeliveryPartners], ["/bikes/EV-004", BikeDetail],
];
const customerPages: [string, React.ComponentType][] = [
  ["/customer", CustomerOverview], ["/customer/browse", BrowseBikesDashboard], ["/customer/bookings", CustomerBookings], ["/customer/active", CustomerActiveRental],
  ["/customer/history", CustomerHistory], ["/customer/tracking", CustomerTracking], ["/customer/hubs", CustomerHubs], ["/customer/payments", CustomerPayments],
  ["/customer/membership", CustomerMembership], ["/customer/offers", CustomerOffers], ["/customer/rewards", CustomerRewards], ["/customer/kyc", CustomerKyc],
  ["/customer/requests", CustomerRequests], ["/customer/complaints", CustomerComplaints], ["/customer/support", CustomerSupport], ["/customer/notifications", CustomerNotifications],
  ["/customer/feedback", CustomerFeedback], ["/customer/profile", CustomerProfile],
];
const deliveryPages: [string, React.ComponentType][] = [
  ["/delivery", DeliveryOverview], ["/delivery/tasks", D.DeliveryTasks], ["/delivery/pickups", D.DeliveryHandovers], ["/delivery/returns", D.DeliveryReturns],
  ["/delivery/customers", D.DeliveryCustomers], ["/delivery/collections", D.DeliveryCollections], ["/delivery/inspections", D.DeliveryInspections],
  ["/delivery/performance", D.DeliveryPerformance], ["/delivery/battery", D.DeliveryBattery], ["/delivery/repairs", D.DeliveryRepairs], ["/delivery/parts", D.DeliveryParts],
  ["/delivery/complaints", D.DeliveryComplaints], ["/delivery/reports", D.DeliveryReports], ["/delivery/attendance", D.DeliveryAttendance], ["/delivery/profile", D.DeliveryProfile],
];
const adminPages: [string, React.ComponentType][] = [
  ["/admin", AdminOverview], ["/admin/analytics", A.AdminAnalytics], ["/admin/fleet", A.AdminFleetMap], ["/admin/bikes", A.AdminBikes], ["/admin/battery", A.AdminBattery],
  ["/admin/hubs", A.AdminHubs], ["/admin/inspections", A.AdminInspections], ["/admin/repairs", A.AdminRepairs], ["/admin/inventory", A.AdminInventory],
  ["/admin/customers", A.AdminCustomers], ["/admin/delivery", A.AdminDelivery], ["/admin/kyc", A.AdminKyc], ["/admin/attendance", A.AdminAttendance],
  ["/admin/reports", A.AdminReports], ["/admin/bookings", A.AdminBookings], ["/admin/payments", A.AdminPayments], ["/admin/memberships", A.AdminMemberships],
  ["/admin/offers", A.AdminOffers], ["/admin/complaints", A.AdminComplaints], ["/admin/requests", A.AdminRequests], ["/admin/notifications", A.AdminNotifications],
  ["/admin/settings", A.AdminSettings],
];

export function run() {
  const results: { name: string; ok: boolean; error?: string; len?: number }[] = [];
  const render = (name: string, path: string, el: React.ReactElement) => {
    try {
      const html = renderToString(el);
      results.push({ name, ok: html.length > 500, len: html.length, error: html.length > 500 ? undefined : "Rendered output too small" });
    } catch (e: any) {
      results.push({ name, ok: false, error: e.message + " :: " + (e.stack || "").split("\n")[1] });
    }
  };
  render("Login", "/login", <AppProvider><MemoryRouter initialEntries={["/login"]}><LoginPage /></MemoryRouter></AppProvider>);
  render("Register", "/register", <AppProvider><MemoryRouter initialEntries={["/register"]}><RegisterPage /></MemoryRouter></AppProvider>);
  publicPages.forEach(([path, C]) => render("Public " + path, path, <AppProvider><MemoryRouter initialEntries={[path]}><Routes><Route element={<PublicLayout />}><Route path={path} element={<C />} /></Route></Routes></MemoryRouter></AppProvider>));
  customerPages.forEach(([path, C]) => render("Customer " + path, path, <AppProvider><CustomerDashboardProvider><MemoryRouter initialEntries={[path]}><Routes><Route element={<DashboardLayout role="customer" />}><Route path={path} element={<C />} /></Route></Routes></MemoryRouter></CustomerDashboardProvider></AppProvider>));
  deliveryPages.forEach(([path, C]) => render("Delivery " + path, path, <AppProvider><MemoryRouter initialEntries={[path]}><Routes><Route element={<DashboardLayout role="delivery" />}><Route path={path} element={<C />} /></Route></Routes></MemoryRouter></AppProvider>));
  adminPages.forEach(([path, C]) => render("Admin " + path, path, <AppProvider><MemoryRouter initialEntries={[path]}><Routes><Route element={<DashboardLayout role="admin" />}><Route path={path} element={<C />} /></Route></Routes></MemoryRouter></AppProvider>));
  return results;
}
