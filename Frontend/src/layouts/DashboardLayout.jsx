import { useEffect, useState } from "react";
import { NavLink, Outlet, Navigate, Link } from "react-router-dom";
import {
  LayoutDashboard,
  Bike,
  UserCheck,
  IndianRupee,
  BatteryCharging,
  MapPin,
  ClipboardList,
  Sun,
  Moon,
  LogOut,
  Menu,
  Zap,
  UserRound,
  Map,
  Users,
  ClipboardCheck,
  Wrench,
  Package,
  MessageSquare,
  FileText,
  Navigation,
  CalendarDays,
  History,
  Bell,
  Gift,
  Star,
  LifeBuoy,
  RefreshCw,
  Crown,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import PhotoCredits from "../components/PhotoCredits";

const NAV = {
  admin: [
    ["/admin", "Overview", LayoutDashboard],
    ["/admin/fleet", "Fleet map", Map],
    ["/admin/bikes", "Bike management", Bike],
    ["/admin/kyc", "Customers & KYC", UserCheck],
    ["/admin/payments", "Payments", IndianRupee],
    ["/admin/battery", "Battery monitoring", BatteryCharging],
    ["/admin/hubs", "Swap hubs", MapPin],
    ["/admin/delivery-people", "Delivery people", Users],
    ["/admin/inspections", "Bike inspections", ClipboardCheck],
    ["/admin/repairs", "Repairs & maintenance", Wrench],
    ["/admin/parts", "Spare parts", Package],
    ["/admin/complaints", "Customer complaints", MessageSquare],
    ["/admin/customer-requests", "Customer requests", ClipboardList],
    ["/admin/reports", "Work reports", FileText],
  ],
  delivery: [
    ["/delivery", "My tasks", ClipboardList],
    ["/delivery/inspections", "Bike inspections", ClipboardCheck],
    ["/delivery/customers", "Customer details", UserCheck],
    ["/delivery/payments", "Pending rent", IndianRupee],
    ["/delivery/tracking", "Bike tracking", Navigation],
    ["/delivery/repairs", "Repairs", Wrench],
    ["/delivery/parts", "Spare parts", Package],
    ["/delivery/complaints", "Customer complaints", MessageSquare],
    ["/delivery/reports", "Daily reports", FileText],
    ["/delivery/hubs", "Swap hubs", MapPin],
    ["/profile", "My profile", UserRound],
  ],
  customer: [
    ["/customer", "Dashboard overview", LayoutDashboard],
    ["/customer/profile", "My profile", UserRound],
    ["/customer/browse", "Browse bikes", Bike],
    ["/customer/bookings", "My bookings", CalendarDays],
    ["/customer/active", "My active rental", Bike],
    ["/customer/performance", "Bike performance", BatteryCharging],
    ["/customer/payments", "Rental payments", IndianRupee],
    ["/customer/payment-history", "Payment history", History],
    ["/customer/service", "Service & repair", Wrench],
    ["/customer/replacement", "Bike replacement", RefreshCw],
    ["/customer/pickup-return", "Pickup & return", Navigation],
    ["/customer/complaints", "Customer complaints", MessageSquare],
    ["/customer/notifications", "Notifications", Bell],
    ["/customer/documents", "My documents", FileText],
    ["/customer/rewards", "Offers & rewards", Gift],
    ["/customer/membership", "Membership", Crown],
    ["/customer/feedback", "Feedback & ratings", Star],
    ["/customer/support", "Help & support", LifeBuoy],
    ["/customer/hubs", "Swap hubs", MapPin],
  ],
};

export default function DashboardLayout({ role }) {
  const { user, logout, theme, toggleTheme } = useApp();
  const [open, setOpen] = useState(() => window.innerWidth > 800);
  useEffect(() => {
    const updateSidebar = () => setOpen(window.innerWidth > 800);
    window.addEventListener("resize", updateSidebar);
    return () => window.removeEventListener("resize", updateSidebar);
  }, []);
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />;
  return (
    <div className="shell">
      <aside className={`side ${open ? "" : "closed"}`}>
        <Link to="/" className="brand">
          <Zap size={20} /> EV RENTAL HUB
        </Link>
        {NAV[role].map(([to, label, Icon]) => (
          <NavLink
            key={to}
            to={to}
            end={to.split("/").length === 2}
            className={({ isActive }) => (isActive ? "active" : "")}
          >
            <Icon size={18} /> {label}
          </NavLink>
        ))}
      </aside>
      <div className="main">
        <header className="top">
          <button className="btn sm" onClick={() => setOpen(!open)}>
            <Menu size={16} />
          </button>
          <div className="row">
            <Link
              className="dashboard-profile-link"
              to={role === "customer" ? "/customer/profile" : "/profile"}
            >
              <UserRound size={15} />
              {user.name} · {role}
            </Link>
            <button className="btn sm" onClick={toggleTheme}>
              {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
            </button>
            <button className="btn sm" onClick={logout}>
              <LogOut size={14} /> Logout
            </button>
          </div>
        </header>
        <main className="page">
          <Outlet />
          <PhotoCredits />
        </main>
      </div>
    </div>
  );
}
