import { NavLink } from "react-router-dom";
import { Bike, LayoutDashboard, MapPin, Timer } from "lucide-react";

const mobileTabs = [
  { to: "/customer", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/customer/browse", label: "Browse", icon: Bike, end: false },
  { to: "/customer/active", label: "Active", icon: Timer, end: false },
  { to: "/customer/hubs", label: "Hubs", icon: MapPin, end: false },
];

export function MobileBottomNavigation() {
  return (
    <nav className="cw-bottom-nav" aria-label="Customer quick navigation">
      {mobileTabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `cw-bottom-link ${isActive ? "is-active" : ""}`
            }
          >
            <Icon size={19} aria-hidden="true" />
            <span>{tab.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
