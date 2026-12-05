"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HomeIcon,
  CalendarIcon,
  ShoppingBagIcon,
  UsersIcon,
  StarIcon,
  MusicIcon,
  ChartIcon,
  EyeIcon,
  DollarIcon,
  MapPinIcon,
  BuildingIcon,
  HelpIcon,
  ShieldIcon,
} from "@/components/icons";
import { getClientLocale, translate } from "@/lib/i18n/client";
import type { Locale, TranslationKey } from "@/lib/i18n";
import type { OrganizerRole } from "@/types/database";

interface NavItem {
  name: TranslationKey;
  href: string;
  icon: typeof HomeIcon;
  /** Which roles can see this link. Omit = all roles. */
  roles?: OrganizerRole[];
}

const navigation: NavItem[] = [
  { name: "sidebar.overview", href: "/overview", icon: HomeIcon, roles: ["admin"] },
  { name: "sidebar.events", href: "/events", icon: CalendarIcon, roles: ["admin"] },
  { name: "sidebar.venue", href: "/venues", icon: MapPinIcon, roles: ["admin"] },
  { name: "sidebar.orders", href: "/orders", icon: ShoppingBagIcon, roles: ["admin", "entrance_manager"] },
  { name: "sidebar.attendees", href: "/attendees", icon: UsersIcon, roles: ["admin", "entrance_manager"] },
  { name: "sidebar.door", href: "/door", icon: ShieldIcon, roles: ["admin", "entrance_manager"] },
  { name: "sidebar.reviews", href: "/reviews", icon: StarIcon, roles: ["admin"] },
  { name: "sidebar.music", href: "/music", icon: MusicIcon },
  { name: "sidebar.artists", href: "/artists", icon: StarIcon, roles: ["admin", "dj"] },
  { name: "sidebar.finance", href: "/finance", icon: DollarIcon, roles: ["admin", "finance_manager"] },
  { name: "sidebar.analytics", href: "/analytics", icon: ChartIcon, roles: ["admin", "finance_manager"] },
  { name: "sidebar.marketing", href: "/marketing", icon: EyeIcon, roles: ["admin"] },
];

const bottomNavigation: NavItem[] = [
  { name: "sidebar.team", href: "/team", icon: UsersIcon, roles: ["admin"] },
  { name: "sidebar.helpCenter", href: "/help", icon: HelpIcon },
  { name: "sidebar.profile", href: "/settings", icon: BuildingIcon },
];

export function Sidebar() {
  const pathname = usePathname();
  const [locale, setLocale] = useState<Locale>("fr");
  const [role, setRole] = useState<OrganizerRole>("admin");

  useEffect(() => { setLocale(getClientLocale()); }, []);

  useEffect(() => {
    fetch("/api/me/role")
      .then((r) => r.json())
      .then((data: { role: string }) => {
        const validRoles: OrganizerRole[] = ["admin", "dj", "entrance_manager", "finance_manager"];
        if (validRoles.includes(data.role as OrganizerRole)) {
          setRole(data.role as OrganizerRole);
        }
      })
      .catch(() => {
        // Keep default admin
      });
  }, []);

  const isLinkActive = (href: string) => {
    if (href === "/overview") return pathname === "/overview";
    return pathname === href || pathname.startsWith(href + "/");
  };

  const visibleNav = navigation.filter(
    (item) => !item.roles || item.roles.includes(role),
  );
  const visibleBottomNav = bottomNavigation.filter(
    (item) => !item.roles || item.roles.includes(role),
  );

  return (
    <aside
      className="group fixed left-0 top-0 z-40 h-screen w-16 bg-white shadow-sm transition-all duration-300 hover:w-60"
    >
      {/* Logo */}
      <div className="flex h-16 items-center border-b border-gray-100 px-4">
        <span className="whitespace-nowrap text-xl font-bold text-gray-900 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          GoSwing
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex h-[calc(100vh-4rem)] flex-col p-2">
        <div className="flex-1 space-y-1">
          {visibleNav.map((item) => {
            const isActive = isLinkActive(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-gray-900 text-white"
                    : "text-gray-900 hover:bg-gray-50"
                }`}
                title={translate(locale, item.name)}
              >
                <Icon className={`h-5 w-5 flex-shrink-0 ${isActive ? "text-white" : "text-gray-600"}`} />
                <span className="whitespace-nowrap opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                  {translate(locale, item.name)}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Bottom section */}
        <div className="space-y-1 border-t border-gray-100 pt-2 pb-2">
          {visibleBottomNav.map((item) => {
            const isActive = isLinkActive(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-gray-900 text-white"
                    : "text-gray-900 hover:bg-gray-50"
                }`}
                title={translate(locale, item.name)}
              >
                <Icon className={`h-5 w-5 flex-shrink-0 ${isActive ? "text-white" : "text-gray-600"}`} />
                <span className="whitespace-nowrap opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                  {translate(locale, item.name)}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </aside>
  );
}
