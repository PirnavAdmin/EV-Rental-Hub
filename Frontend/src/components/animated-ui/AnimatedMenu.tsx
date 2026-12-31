/**
 * AnimatedMenu — adapted from Animata Menu List
 * Source reference: https://animata.design/docs/list/menu-animation
 * Author attribution: Sumin Gurung (Animata, MIT)
 * Enhancements: uses real React Router NavLink/Link & native <button>, unique LayoutGroup
 * per instance to prevent layoutId collisions, restrained 4px shift for dashboards,
 * expressive public-mobile variant, collapsed icon-only variant, and reduced-motion support.
 */
import { type ReactNode, useId } from "react";
import { NavLink } from "react-router-dom";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import clsx from "clsx";
import { ArrowRight } from "lucide-react";
import "./animated-ui.css";

export interface AnimatedMenuItem {
  /** Stable unique identifier (allows duplicate labels safely). */
  id: string;
  /** Visible menu label. */
  label: string;
  /** Optional React Router path (renders NavLink when supplied). */
  to?: string;
  /** Match route path exactly (useful for index routes like "/customer"). */
  end?: boolean;
  /** Optional icon rendered in fixed aligned box. */
  icon?: ReactNode;
  /** Optional numeric or short badge count. */
  badge?: string | number;
  /** Disables navigation or action. */
  disabled?: boolean;
  /** Optional controlled active flag when item is not route-driven. */
  active?: boolean;
  /** Optional action callback for button items or side-effects on link click. */
  onSelect?: () => void;
}

export type AnimatedMenuVariant =
  | "sidebar"
  | "compact"
  | "collapsed"
  | "mobile-public";

export interface AnimatedMenuProps {
  items: readonly AnimatedMenuItem[];
  variant?: AnimatedMenuVariant;
  /** Optional controlled active item id for non-router menus. */
  activeId?: string;
  /** Show subtle arrow slide-in on hover/active. Default true except collapsed. */
  showArrow?: boolean;
  /** Accessible navigation landmark label. */
  ariaLabel?: string;
  className?: string;
}

const MENU_SPRING = {
  type: "spring" as const,
  stiffness: 350,
  damping: 30,
};

export function AnimatedMenu({
  items,
  variant = "sidebar",
  activeId,
  showArrow,
  ariaLabel = "Navigation menu",
  className,
}: AnimatedMenuProps) {
  const scopeId = useId();
  const prefersReduced = useReducedMotion() ?? false;
  const isCollapsed = variant === "collapsed";
  const renderArrow = showArrow ?? !isCollapsed;

  return (
    <LayoutGroup id={`evui-menu-${scopeId}`}>
      <nav aria-label={ariaLabel} className={clsx("evui-root", className)}>
        <ul
          className={clsx(
            "evui-menu",
            variant === "compact" && "is-compact",
            isCollapsed && "is-collapsed",
            variant === "mobile-public" && "is-mobile-public",
          )}
        >
          {items.map((item) => {
            const inner = (isActive: boolean) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId={`evui-menu-pill-${scopeId}`}
                    className="evui-menu-pill"
                    transition={prefersReduced ? { duration: 0 } : MENU_SPRING}
                    aria-hidden="true"
                  />
                )}
                <span className="evui-menu-main">
                  {item.icon && (
                    <span className="evui-menu-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                  )}
                  {!isCollapsed && (
                    <span className="evui-menu-label">{item.label}</span>
                  )}
                </span>

                {!isCollapsed && (item.badge != null || renderArrow) && (
                  <span className="evui-menu-right">
                    {item.badge != null && (
                      <span className="evui-menu-badge">{item.badge}</span>
                    )}
                    {renderArrow && (
                      <ArrowRight
                        size={variant === "mobile-public" ? 16 : 14}
                        strokeWidth={1.6}
                        className="evui-menu-arrow"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                )}
              </>
            );

            if (item.to && !item.disabled) {
              return (
                <li key={item.id}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    title={isCollapsed ? item.label : undefined}
                    aria-label={isCollapsed ? item.label : undefined}
                    onClick={item.onSelect}
                    className={({ isActive }) =>
                      clsx(
                        "evui-menu-entry",
                        (isActive || item.active || activeId === item.id) &&
                          "is-active",
                      )
                    }
                  >
                    {({ isActive }) =>
                      inner(isActive || Boolean(item.active) || activeId === item.id)
                    }
                  </NavLink>
                </li>
              );
            }

            const isActive = Boolean(item.active) || activeId === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={item.disabled}
                  title={isCollapsed ? item.label : undefined}
                  aria-label={isCollapsed ? item.label : undefined}
                  aria-current={isActive ? "page" : undefined}
                  onClick={item.disabled ? undefined : item.onSelect}
                  className={clsx(
                    "evui-menu-entry",
                    isActive && "is-active",
                    item.disabled && "is-disabled",
                  )}
                >
                  {inner(isActive)}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </LayoutGroup>
  );
}
