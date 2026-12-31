import {
  BatteryCharging,
  Bell,
  Bike,
  CalendarCheck,
  ClipboardCheck,
  ClipboardList,
  Crown,
  FileCheck2,
  Gauge,
  Gift,
  Headphones,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  ReceiptText,
  Route,
  Settings,
  ShieldCheck,
  Tag,
  Truck,
  User,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "../../../data/seed";

export type DockTabId =
  | "actions"
  | "search"
  | "notifications"
  | "profile"
  | "theme";

export interface DockLinkItem {
  id: string;
  label: string;
  sublabel?: string;
  to: string;
  icon: LucideIcon;
  badge?: string;
}

export interface RoleDockConfig {
  label: string;
  desktopOnly: boolean;
  quickActions: DockLinkItem[];
  searchSuggestions: DockLinkItem[];
  searchPlaceholder: string;
  searchBaseRoute: string;
  notificationsRoute: string;
  notificationsHint: string;
  profileLinks: DockLinkItem[];
}

export const DOCK_CONFIG_BY_ROLE: Record<Role, RoleDockConfig> = {
  customer: {
    label: "Customer",
    desktopOnly: true, // Mobile keeps existing MobileBottomNavigation (no duplicate bottom bar)
    quickActions: [
      { id: "c-browse", label: "Browse EV Bikes", sublabel: "Catalogue & availability", to: "/customer/browse", icon: Bike },
      { id: "c-bookings", label: "My Bookings", sublabel: "Upcoming & past rides", to: "/customer/bookings", icon: CalendarCheck },
      { id: "c-active", label: "Active Rental", sublabel: "Current ride & extend info", to: "/customer/active", icon: Gauge },
      { id: "c-hubs", label: "Battery Swap Hubs", sublabel: "Find nearby stations", to: "/customer/hubs", icon: BatteryCharging },
      { id: "c-kyc", label: "Documents & KYC", sublabel: "Verification status", to: "/customer/kyc", icon: FileCheck2 },
      { id: "c-safety", label: "Safety & SOS", sublabel: "Contacts & incidents", to: "/customer/safety", icon: ShieldCheck },
    ],
    searchSuggestions: [
      { id: "cs-browse", label: "Available EV Bikes", sublabel: "Filter fleet", to: "/customer/browse", icon: Bike },
      { id: "cs-hubs", label: "Hyderabad Hubs", sublabel: "Map & stock", to: "/customer/hubs", icon: MapPin },
      { id: "cs-offers", label: "Offers & Coupons", sublabel: "Active promos", to: "/customer/offers", icon: Tag },
      { id: "cs-delivery", label: "Delivery Partners", sublabel: "29 platforms", to: "/customer/delivery-partners", icon: Truck },
    ],
    searchPlaceholder: "Search bikes, hubs, or pages…",
    searchBaseRoute: "/customer/browse",
    notificationsRoute: "/customer/notifications",
    notificationsHint: "Booking updates, reminders, payments and support notices.",
    profileLinks: [
      { id: "cp-profile", label: "My Profile & Settings", to: "/customer/profile", icon: User },
      { id: "cp-bookings", label: "My Bookings", to: "/customer/bookings", icon: CalendarCheck },
      { id: "cp-membership", label: "Membership", to: "/customer/membership", icon: Crown },
      { id: "cp-rewards", label: "Rewards & Referrals", to: "/customer/rewards", icon: Gift },
      { id: "cp-support", label: "Help & Support", to: "/customer/support", icon: Headphones },
    ],
  },
  delivery: {
    label: "Delivery partner",
    desktopOnly: false, // Enabled on both desktop and mobile (no conflicting bottom bar)
    quickActions: [
      { id: "d-tasks", label: "Assigned Tasks", sublabel: "Active queue", to: "/delivery/tasks", icon: ClipboardCheck },
      { id: "d-pickups", label: "Pickups & Delivery", sublabel: "Handover tasks", to: "/delivery/pickups", icon: Truck },
      { id: "d-returns", label: "Bike Returns", sublabel: "Return checks", to: "/delivery/returns", icon: Route },
      { id: "d-attendance", label: "Attendance", sublabel: "Shift check-in", to: "/delivery/attendance", icon: CalendarCheck },
      { id: "d-battery", label: "Battery & Swaps", sublabel: "Pack status", to: "/delivery/battery", icon: BatteryCharging },
      { id: "d-complaints", label: "Support & Complaints", sublabel: "Raise an issue", to: "/delivery/complaints", icon: MessageSquare },
    ],
    searchSuggestions: [
      { id: "ds-tasks", label: "Active Tasks", sublabel: "Search Task ID", to: "/delivery/tasks", icon: ClipboardCheck },
      { id: "ds-collections", label: "Rent Collections", sublabel: "Collected payments", to: "/delivery/collections", icon: Wallet },
      { id: "ds-reports", label: "Daily Reports", sublabel: "Shift summaries", to: "/delivery/reports", icon: ClipboardList },
      { id: "ds-inspections", label: "Bike Inspections", sublabel: "Checklist records", to: "/delivery/inspections", icon: ShieldCheck },
    ],
    searchPlaceholder: "Jump to tasks, reports, hubs…",
    searchBaseRoute: "/delivery/tasks",
    notificationsRoute: "/delivery/tasks",
    notificationsHint: "Review newly assigned pickup, return and handover tasks.",
    profileLinks: [
      { id: "dp-profile", label: "My Profile", to: "/delivery/profile", icon: User },
      { id: "dp-collections", label: "Rent Collection", to: "/delivery/collections", icon: Wallet },
      { id: "dp-reports", label: "Daily Reports", to: "/delivery/reports", icon: ClipboardList },
      { id: "dp-attendance", label: "Attendance", to: "/delivery/attendance", icon: CalendarCheck },
      { id: "dp-complaints", label: "Complaints & Support", to: "/delivery/complaints", icon: Headphones },
    ],
  },
  admin: {
    label: "Admin",
    desktopOnly: true, // Preserves full Admin sidebar/topbar and avoids crowding mobile
    quickActions: [
      { id: "a-overview", label: "Command Overview", sublabel: "KPIs & health", to: "/admin", icon: LayoutDashboard },
      { id: "a-bikes", label: "Manage Fleet", sublabel: "Add or edit bikes", to: "/admin/bikes", icon: Bike },
      { id: "a-bookings", label: "Manage Bookings", sublabel: "Approvals & status", to: "/admin/bookings", icon: CalendarCheck },
      { id: "a-delivery", label: "Delivery Team", sublabel: "Assign tasks", to: "/admin/delivery", icon: Truck },
      { id: "a-battery", label: "Battery Management", sublabel: "Swap readiness", to: "/admin/battery", icon: BatteryCharging },
      { id: "a-hubs", label: "Manage Rental Hubs", sublabel: "Station controls", to: "/admin/hubs", icon: MapPin },
    ],
    searchSuggestions: [
      { id: "as-kyc", label: "KYC Review Queue", sublabel: "Pending verifications", to: "/admin/kyc", icon: FileCheck2 },
      { id: "as-payments", label: "Payments", sublabel: "Search Payment ID", to: "/admin/payments", icon: ReceiptText },
      { id: "as-bikes", label: "Fleet Bikes", sublabel: "Search Reg No.", to: "/admin/bikes", icon: Bike },
      { id: "as-hubs", label: "Rental Hubs", sublabel: "Search Hub ID", to: "/admin/hubs", icon: MapPin },
    ],
    searchPlaceholder: "Jump to bikes, KYC, payments…",
    searchBaseRoute: "/admin/bikes",
    notificationsRoute: "/admin/notifications",
    notificationsHint: "KYC approvals, maintenance, low battery and payment alerts.",
    profileLinks: [
      { id: "ap-settings", label: "System Settings", to: "/admin/settings", icon: Settings },
      { id: "ap-notifs", label: "Notifications", to: "/admin/notifications", icon: Bell },
      { id: "ap-complaints", label: "Complaints", to: "/admin/complaints", icon: MessageSquare },
    ],
  },
};
