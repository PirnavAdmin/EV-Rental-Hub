import { Routes, Route, Navigate } from "react-router-dom";
import DashboardLayout from "./layouts/DashboardLayout";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import AdminOverview from "./dashboards/AdminOverview";
import BikeManagement from "./dashboards/BikeManagement";
import KycManagement from "./dashboards/KycManagement";
import Payments from "./dashboards/Payments";
import BatteryMonitoring from "./dashboards/BatteryMonitoring";
import Hubs from "./dashboards/Hubs";
import DeliveryTasks from "./dashboards/DeliveryTasks";
import CustomerBooking from "./dashboards/CustomerBooking";
import Tariff from "./pages/Tariff";
import Offers from "./pages/Offers";
import Profile from "./pages/Profile";
import FleetTracking from "./dashboards/FleetTracking";
import DeliveryPeople from "./dashboards/DeliveryPeople";
import DeliveryOperations from "./dashboards/DeliveryOperations";
import CustomerPortal from "./dashboards/CustomerPortal";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/tariff" element={<Tariff />} />
      <Route path="/offers" element={<Offers />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/admin" element={<DashboardLayout role="admin" />}>
        <Route index element={<AdminOverview />} />
        <Route path="bikes" element={<BikeManagement />} />
        <Route path="fleet" element={<FleetTracking />} />
        <Route path="kyc" element={<KycManagement />} />
        <Route path="payments" element={<Payments />} />
        <Route path="battery" element={<BatteryMonitoring />} />
        <Route path="hubs" element={<Hubs admin />} />
        <Route path="delivery-people" element={<DeliveryPeople />} />
        <Route
          path="inspections"
          element={<DeliveryOperations mode="inspections" />}
        />
        <Route
          path="customers"
          element={<DeliveryOperations mode="customers" />}
        />
        <Route
          path="customer-requests"
          element={<CustomerPortal mode="requests" />}
        />
        <Route path="repairs" element={<DeliveryOperations mode="repairs" />} />
        <Route path="parts" element={<DeliveryOperations mode="parts" />} />
        <Route
          path="complaints"
          element={<DeliveryOperations mode="complaints" />}
        />
        <Route path="reports" element={<DeliveryOperations mode="reports" />} />
      </Route>
      <Route path="/delivery" element={<DashboardLayout role="delivery" />}>
        <Route index element={<DeliveryTasks />} />
        <Route path="hubs" element={<Hubs />} />
        <Route
          path="inspections"
          element={<DeliveryOperations mode="inspections" />}
        />
        <Route
          path="customers"
          element={<DeliveryOperations mode="customers" />}
        />
        <Route
          path="payments"
          element={<DeliveryOperations mode="payments" />}
        />
        <Route
          path="tracking"
          element={<DeliveryOperations mode="tracking" />}
        />
        <Route path="repairs" element={<DeliveryOperations mode="repairs" />} />
        <Route path="parts" element={<DeliveryOperations mode="parts" />} />
        <Route
          path="complaints"
          element={<DeliveryOperations mode="complaints" />}
        />
        <Route path="reports" element={<DeliveryOperations mode="reports" />} />
      </Route>
      <Route path="/customer" element={<DashboardLayout role="customer" />}>
        <Route index element={<CustomerPortal mode="dashboard" />} />
        <Route path="profile" element={<CustomerPortal mode="profile" />} />
        <Route path="browse" element={<CustomerBooking view="browse" />} />
        <Route path="bookings" element={<CustomerBooking view="bookings" />} />
        <Route path="active" element={<CustomerPortal mode="active" />} />
        <Route
          path="performance"
          element={<CustomerPortal mode="performance" />}
        />
        <Route path="payments" element={<Payments mine />} />
        <Route
          path="payment-history"
          element={<CustomerPortal mode="payment-history" />}
        />
        <Route path="service" element={<CustomerPortal mode="service" />} />
        <Route
          path="replacement"
          element={<CustomerPortal mode="replacement" />}
        />
        <Route
          path="pickup-return"
          element={<CustomerPortal mode="pickup-return" />}
        />
        <Route
          path="complaints"
          element={<CustomerPortal mode="complaints" />}
        />
        <Route
          path="notifications"
          element={<CustomerPortal mode="notifications" />}
        />
        <Route path="documents" element={<CustomerPortal mode="documents" />} />
        <Route path="rewards" element={<CustomerPortal mode="rewards" />} />
        <Route
          path="membership"
          element={<CustomerPortal mode="membership" />}
        />
        <Route path="feedback" element={<CustomerPortal mode="feedback" />} />
        <Route path="support" element={<CustomerPortal mode="support" />} />
        <Route path="requests" element={<CustomerPortal mode="requests" />} />
        <Route path="hubs" element={<Hubs />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
