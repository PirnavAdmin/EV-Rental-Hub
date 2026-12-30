import type { ElementType } from "react";
import {
  AlertOctagon, BarChart3, BatteryCharging, Bell, Bike, CalendarCheck, ClipboardCheck, ClipboardList,
  CreditCard, FileCheck2, FileText, Gauge, Gift, Headphones, LayoutDashboard, Map, MapPin, MessageSquare,
  Package, ReceiptText, Route, Settings, ShieldCheck, Sparkles, Star, Tag, Truck, User, UserCog, Users, Wallet, Wrench,
} from "lucide-react";

export interface NavItem { to: string; label: string; icon: ElementType }
export interface NavGroup { label: string; items: NavItem[] }

export const customerNav: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { to: "/customer", label: "Overview", icon: LayoutDashboard },
      { to: "/customer/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    label: "Rental management",
    items: [
      { to: "/customer/browse", label: "Browse bikes", icon: Bike },
      { to: "/customer/bookings", label: "My bookings", icon: CalendarCheck },
      { to: "/customer/active", label: "Active rental", icon: Gauge },
      { to: "/customer/history", label: "Booking history", icon: ClipboardList },
      { to: "/customer/hubs", label: "Battery hubs", icon: BatteryCharging },
      { to: "/customer/tracking", label: "Bike Service", icon: Wrench },
      { to: "/customer/safety", label: "Safety & SOS", icon: ShieldCheck },
    ],
  },
  {
    label: "Payments & benefits",
    items: [
      { to: "/customer/payments", label: "Payments", icon: CreditCard },
      { to: "/customer/membership", label: "Membership", icon: Sparkles },
      { to: "/customer/offers", label: "Offers & coupons", icon: Tag },
      { to: "/customer/rewards", label: "Rewards", icon: Gift },
    ],
  },
  {
    label: "Account & support",
    items: [
      { to: "/customer/kyc", label: "Documents & KYC", icon: FileCheck2 },
      { to: "/customer/delivery-partners", label: "Delivery partners", icon: Truck },
      { to: "/customer/support", label: "Help & support", icon: Headphones },
      { to: "/customer/feedback", label: "Feedback", icon: Star },
      { to: "/customer/profile", label: "Profile & settings", icon: User },
    ],
  },
];

export const deliveryNav: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { to: "/delivery", label: "Overview", icon: LayoutDashboard },
      { to: "/delivery/tasks", label: "Assigned tasks", icon: ClipboardCheck },
      { to: "/delivery/pickups", label: "Pickups & delivery", icon: Truck },
      { to: "/delivery/returns", label: "Bike returns", icon: Route },
      { to: "/delivery/customers", label: "Customer details", icon: Users },
      { to: "/delivery/collections", label: "Rent collection", icon: Wallet },
    ],
  },
  {
    label: "Fleet care",
    items: [
      { to: "/delivery/inspections", label: "Bike inspection", icon: ClipboardList },
      { to: "/delivery/performance", label: "Bike performance", icon: Gauge },
      { to: "/delivery/battery", label: "Battery & swaps", icon: BatteryCharging },
      { to: "/delivery/repairs", label: "Repair reports", icon: Wrench },
      { to: "/delivery/parts", label: "Spare parts", icon: Package },
      { to: "/delivery/complaints", label: "Complaints", icon: MessageSquare },
    ],
  },
  {
    label: "My work",
    items: [
      { to: "/delivery/reports", label: "Daily reports", icon: BarChart3 },
      { to: "/delivery/attendance", label: "Attendance", icon: CalendarCheck },
      { to: "/delivery/profile", label: "Profile", icon: UserCog },
    ],
  },
];

export const adminNav: NavGroup[] = [
  {
    label: "Command centre",
    items: [
      { to: "/admin", label: "Overview", icon: LayoutDashboard },
      { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/admin/fleet", label: "Fleet map", icon: Map },
    ],
  },
  {
    label: "Fleet operations",
    items: [
      { to: "/admin/bikes", label: "Bike management", icon: Bike },
      { to: "/admin/battery", label: "Battery management", icon: BatteryCharging },
      { to: "/admin/hubs", label: "Hub management", icon: MapPin },
      { to: "/admin/inspections", label: "Inspections", icon: ClipboardList },
      { to: "/admin/service", label: "Service Management", icon: Wrench },
      { to: "/admin/repairs", label: "Repairs", icon: Wrench },
      { to: "/admin/inventory", label: "Spare parts", icon: Package },
    ],
  },
  {
    label: "People",
    items: [
      { to: "/admin/customers", label: "Customers", icon: Users },
      { to: "/admin/delivery", label: "Delivery team", icon: Truck },
      { to: "/admin/kyc", label: "KYC review", icon: FileCheck2 },
      { to: "/admin/attendance", label: "Attendance", icon: CalendarCheck },
      { to: "/admin/reports", label: "Work reports", icon: FileText },
    ],
  },
  {
    label: "Revenue & support",
    items: [
      { to: "/admin/bookings", label: "Bookings", icon: CalendarCheck },
      { to: "/admin/payments", label: "Payments", icon: ReceiptText },
      { to: "/admin/loyalty", label: "Rewards desk", icon: Gift },
      { to: "/admin/memberships", label: "Memberships", icon: Sparkles },
      { to: "/admin/offers", label: "Offers", icon: Tag },
      { to: "/admin/complaints", label: "Complaints", icon: AlertOctagon },
      { to: "/admin/support",label:"Support inbox",icon:Headphones },
      { to: "/admin/requests", label: "Customer requests", icon: MessageSquare },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/admin/notifications", label: "Notifications", icon: Bell },
      { to: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

export const navForRole = { customer: customerNav, delivery: deliveryNav, admin: adminNav };

export const roleMeta = {
  customer: { label: "Customer", icon: User, accent: "Rider workspace" },
  delivery: { label: "Delivery partner", icon: Truck, accent: "Field workspace" },
  admin: { label: "Administrator", icon: ShieldCheck, accent: "Operations centre" },
};

export const findNavLabel = (groups: NavGroup[], pathname: string) => {
  for (const group of groups) {
    const item = group.items.find((i) => i.to === pathname);
    if (item) return item.label;
  }
  return pathname.includes("bikes/") ? "Bike details" : "Workspace";
};
