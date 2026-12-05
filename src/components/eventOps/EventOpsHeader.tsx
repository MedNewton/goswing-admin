import Link from "next/link";
import {
  CalendarIcon,
  ChevronLeftIcon,
  EyeIcon,
  MusicIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/icons";
import { EVENT_SCREEN_ROLES } from "@/lib/auth/requireAdmin";
import { t, type Locale, type TranslationKey } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils/format";
import type { EventHeader, OrganizerRole } from "@/types";

export type EventOpsTab = "overview" | "lineup" | "music" | "door";

const TABS: Array<{
  key: EventOpsTab;
  label: TranslationKey;
  href: (id: string) => string;
  icon: typeof CalendarIcon;
  roles: readonly OrganizerRole[];
}> = [
  { key: "overview", label: "eventNav.overview", href: (id) => `/events/${id}`, icon: EyeIcon, roles: EVENT_SCREEN_ROLES.overview },
  { key: "lineup", label: "eventNav.lineup", href: (id) => `/events/${id}/lineup`, icon: UsersIcon, roles: EVENT_SCREEN_ROLES.lineup },
  { key: "music", label: "eventNav.music", href: (id) => `/events/${id}/music`, icon: MusicIcon, roles: EVENT_SCREEN_ROLES.music },
  { key: "door", label: "eventNav.door", href: (id) => `/events/${id}/door`, icon: ShieldIcon, roles: EVENT_SCREEN_ROLES.door },
];

/** Links to the per-event screens the role can open (used on the event page too). */
export function eventOpsLinks(eventId: string, role: OrganizerRole) {
  return TABS.filter((tab) => tab.roles.includes(role)).map((tab) => ({
    ...tab,
    url: tab.href(eventId),
  }));
}

/** Header + tab bar shared by the line-up, music & voting and door screens. */
export function EventOpsHeader({
  locale,
  role,
  event,
  active,
  backHref,
  backLabel,
}: {
  locale: Locale;
  role: OrganizerRole;
  event: EventHeader;
  active: EventOpsTab;
  backHref: string;
  backLabel: TranslationKey;
}) {
  const tabs = eventOpsLinks(event.id, role);
  return (
    <div className="mb-6 space-y-4">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm font-medium text-gray-500 hover:text-gray-900"
      >
        <ChevronLeftIcon className="h-4 w-4" />
        {t(locale, backLabel)}
      </Link>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold text-gray-900">
            {event.title || t(locale, "eventNav.untitledEvent")}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
            <CalendarIcon className="h-4 w-4" />
            {event.startsAt ? formatDateTime(event.startsAt) : t(locale, "common.toBeAnnounced")}
            {event.venueName && <span>• {event.venueName}</span>}
          </p>
        </div>
        {tabs.length > 1 && (
          <nav className="flex flex-wrap gap-1 rounded-xl border border-gray-200 bg-white p-1 shadow-sm">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.key === active;
              return (
                <Link
                  key={tab.key}
                  href={tab.url}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {t(locale, tab.label)}
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
