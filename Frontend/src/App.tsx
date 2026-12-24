import RentalAgreement from "./pages/customer/RentalAgreement";
import {RentalForm} from "./pages/customer/RentalForm";
import {RentalList} from "./pages/customer/RentalList";
import { AdminNotificationsProvider } from "./context/AdminNotificationsContext";
import { AdminSettingsProvider } from "./context/AdminSettingsContext";
import { CustomerDriversProvider } from "./context/CustomerDrivers";
import { CustomerDashboardProvider } from "./context/CustomerDashboard";
import { PaymentCheckout } from "./pages/customer/PaymentCheckout";
import { CustomerBillingProvider } from "./context/CustomerPaymentsContext";
import React from "react";
import { HashRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Bike, Home, RefreshCcw, ShieldCheck } from "lucide-react";
import { AppProvider } from "./context/AppContext";
import { Logo, ToastStack } from "./components/ui";
import PublicLayout from "./layouts/PublicLayout";
import DashboardLayout, { ProtectedRoute } from "./layouts/DashboardLayout";

import HomePage from "./pages/public/Home";
import BikesPage from "./pages/public/Bikes";
import BikeDetailPage from "./pages/public/BikeDetail";
import PricingPage from "./pages/public/Pricing";
import HubsPage from "./pages/public/Hubs";
import DeliveryPartnersPage from "./pages/public/DeliveryPartners";
import { DeliveryRegisterPage, LoginPage, RegisterPage } from "./pages/auth/AuthPages";

import CustomerOverview from "./pages/customer/CustomerOverview";
import Loyalty from "./pages/Loyalty";
import SupportHub from "./pages/SupportHub";
import BikeService from "./pages/BikeService";
import { BrowseBikesDashboard, CustomerActiveRental, CustomerBookings, CustomerHistory, CustomerHubs, CustomerTracking } from "./pages/customer/CustomerRentals";
import { CustomerComplaints, CustomerFeedback, CustomerMembership, CustomerNotifications, CustomerOffers, CustomerPayments, CustomerProfile, CustomerRequests, CustomerRewards, CustomerSupport } from "./pages/customer/CustomerAccount";

import DeliveryOverview from "./pages/delivery/DeliveryOverview";
import { DeliveryAttendance, DeliveryBattery, DeliveryCollections, DeliveryComplaints, DeliveryCustomers, DeliveryHandovers, DeliveryInspections, DeliveryParts, DeliveryPerformance, DeliveryProfile, DeliveryRepairs, DeliveryReports, DeliveryReturns, DeliveryTasks } from "./pages/delivery/DeliveryPages";

import AdminOverview from "./pages/admin/AdminOverview";
import {
  AdminAnalytics, AdminAttendance, AdminBattery, AdminBikes, AdminBookings, AdminComplaints, AdminCustomers, AdminDelivery,
  AdminFleetMap, AdminHubs, AdminInspections, AdminInventory, AdminKyc, AdminMemberships, AdminNotifications, AdminOffers,
  AdminPayments, AdminRepairs, AdminReports, AdminRequests, AdminSettings,
} from "./pages/admin/AdminModules";

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--bg)" }}>
          <div style={{ maxWidth: 430, textAlign: "center" }}>
            <span className="success-badge warning" style={{ margin: "0 auto 14px" }}><AlertTriangle size={27} /></span>
            <h1 style={{ fontSize: 24, marginBottom: 8 }}>Something went wrong</h1>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.6, marginBottom: 16 }}>The demonstration hit an unexpected error. Your locally stored data is safe. Reload to continue.</p>
            <div className="row" style={{ justifyContent: "center" }}><button className="btn btn-primary" onClick={() => window.location.reload()}><RefreshCcw size={15} /> Reload app</button><a href="#/" className="btn btn-ghost"><Home size={15} /> Go home</a></div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ScrollManager() {
  const { pathname } = useLocation();
  React.useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }); }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <div className="container" style={{ padding: "70px 0 90px", textAlign: "center" }}>
      <div className="brand" style={{ justifyContent: "center", marginBottom: 24 }}><Logo /></div>
      <span className="success-badge warning" style={{ margin: "0 auto 14px" }}><Bike size={27} /></span>
      <h1 style={{ fontSize: "clamp(2rem,5vw,3rem)", marginBottom: 8 }}>This route took a wrong turn</h1>
      <p className="muted" style={{ maxWidth: 470, margin: "0 auto 20px", fontSize: 13.5, lineHeight: 1.65 }}>The page you're looking for doesn't exist in the EV Rental Hub prototype. Head back to the fleet or your dashboard.</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <Link to="/" className="btn btn-primary"><ArrowLeft size={15} /> Back to home</Link>
        <Link to="/bikes" className="btn btn-ghost"><Bike size={15} /> Explore bikes</Link>
        <Link to="/login" className="btn btn-ghost"><ShieldCheck size={15} /> Demo login</Link>
      </div>
      <div className="info-strip" style={{ maxWidth: 500, margin: "22px auto 0", textAlign: "left" }}><ShieldCheck size={15} /><span>Try the customer, delivery or admin demo accounts on the login page.</span></div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <AppProvider>
          <ScrollManager />
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/bikes" element={<BikesPage />} />
              <Route path="/bikes/:id" element={<BikeDetailPage />} />
              <Route path="/agreement/:bikeId" element={<RentalAgreement />} />
              <Route path="/pricing" element={<PricingPage />} />
              <Route path="/hubs" element={<HubsPage />} />
              <Route path="/delivery-partners" element={<DeliveryPartnersPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register/delivery" element={<DeliveryRegisterPage />} />
            <Route path="/register/common" element={<RegisterPage common />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route path="/customer" element={<ProtectedRoute role="customer"><CustomerBillingProvider>
              <CustomerDriversProvider><CustomerDashboardProvider><DashboardLayout role="customer" /><PaymentCheckout /></CustomerDashboardProvider></CustomerDriversProvider>
            </CustomerBillingProvider></ProtectedRoute>}>
              <Route index element={<CustomerOverview />} />
              <Route path="browse" element={<BrowseBikesDashboard />} />
              <Route path="bookings" element={<CustomerBookings />} />
              <Route path="active" element={<CustomerActiveRental />} />
              <Route path="history" element={<CustomerHistory />} />
              <Route path="safety" element={<SupportHub initial="incident"/>}/>
              <Route path="tracking" element={<BikeService />} />
              <Route path="drivers" element={<CustomerTracking />} />
              <Route path="hubs" element={<CustomerHubs />} />
              <Route path="payments" element={<CustomerPayments />} />
              <Route path="membership" element={<CustomerMembership />} />
              <Route path="offers" element={<CustomerOffers />} />
              <Route path="rewards" element={<CustomerRewards />} />
              <Route path="kyc" element={<RentalList />} />
              <Route path="book/:bikeId" element={<RentalForm />} />
              <Route path="application/:id" element={<RentalForm />} />
              <Route path="requests" element={<CustomerRequests />} />
              <Route path="complaints" element={<CustomerComplaints />} />
              <Route path="support" element={<CustomerSupport />} />
              <Route path="notifications" element={<CustomerNotifications />} />
              <Route path="feedback" element={<CustomerFeedback />} />
              <Route path="profile" element={<CustomerProfile />} />
            </Route>

            <Route path="/delivery" element={<ProtectedRoute role="delivery"><DashboardLayout role="delivery" /></ProtectedRoute>}>
              <Route index element={<DeliveryOverview />} />
              <Route path="tasks" element={<DeliveryTasks />} />
              <Route path="pickups" element={<DeliveryHandovers />} />
              <Route path="returns" element={<DeliveryReturns />} />
              <Route path="customers" element={<DeliveryCustomers />} />
              <Route path="collections" element={<DeliveryCollections />} />
              <Route path="inspections" element={<DeliveryInspections />} />
              <Route path="performance" element={<DeliveryPerformance />} />
              <Route path="battery" element={<DeliveryBattery />} />
              <Route path="repairs" element={<DeliveryRepairs />} />
              <Route path="parts" element={<DeliveryParts />} />
              <Route path="complaints" element={<DeliveryComplaints />} />
              <Route path="reports" element={<DeliveryReports />} />
              <Route path="attendance" element={<DeliveryAttendance />} />
              <Route path="profile" element={<DeliveryProfile />} />
            </Route>

            <Route path="/admin" element={<ProtectedRoute role="admin">
              <AdminSettingsProvider>
                <AdminNotificationsProvider><DashboardLayout role="admin" /></AdminNotificationsProvider>
              </AdminSettingsProvider>
            </ProtectedRoute>}>
              <Route index element={<AdminOverview />} />
              <Route path="analytics" element={<AdminAnalytics />} />
              <Route path="fleet" element={<AdminFleetMap />} />
              <Route path="bikes" element={<AdminBikes />} />
              <Route path="battery" element={<AdminBattery />} />
              <Route path="hubs" element={<AdminHubs />} />
              <Route path="inspections" element={<AdminInspections />} />
              <Route path="repairs" element={<AdminRepairs />} />
              <Route path="service" element={<BikeService admin />} />
              <Route path="inventory" element={<AdminInventory />} />
              <Route path="customers" element={<><Link className="btn btn-ghost" to="/admin/kyc">View rental verification details</Link><AdminCustomers /></>} />
              <Route path="delivery" element={<AdminDelivery />} />
              <Route path="kyc" element={<><RentalList admin/><AdminKyc /></>} />
              <Route path="attendance" element={<AdminAttendance />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="bookings" element={<><Link className="btn btn-ghost" to="/admin/kyc">Review rental applications</Link><AdminBookings /></>} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="memberships" element={<AdminMemberships />} />
              <Route path="loyalty" element={<Loyalty page="admin"/>}/>
              <Route path="offers" element={<AdminOffers />} />
              <Route path="complaints" element={<AdminComplaints />} />
              <Route path="requests" element={<AdminRequests />} />
              <Route path="support" element={<SupportHub admin />} />
              <Route path="notifications" element={<AdminNotifications />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Routes>
          <ToastStack />
        </AppProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}
