import Link from "next/link";
import { CalendarIcon, ChevronRightIcon } from "@/components/icons";
import { Badge } from "@/components/ui/Badge";
import { t, type Locale, type TranslationKey } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils/format";
import type { EventHeader } from "@/types";

function phase(event: EventHeader, now: number): "live" | "upcoming" | "ended" | "unknown" {
  if (!event.startsAt) return "unknown";
  const start = new Date(event.startsAt).getTime();
  const end = event.endsAt ? new Date(event.endsAt).getTime() : start + 6 * 3_600_000;
  if (now < start) return "upcoming";
  if (now < end) return "live";
  return "ended";
}

/**
 * Event list for the roles that cannot open /events (dj, entrance_manager):
 * each row links to the per-event screens given in `links`.
 */
export function EventPickerList({
  locale,
  events,
  links,
  emptyKey,
}: {
  locale: Locale;
  events: EventHeader[];
  links: Array<{ label: TranslationKey; href: (eventId: string) => string }>;
  emptyKey: TranslationKey;
}) {
  if (events.length === 0) {
    return <p className="px-6 py-10 text-center text-sm text-gray-500">{t(locale, emptyKey)}</p>;
  }
  const now = Date.now();
  return (
    <ul className="divide-y divide-gray-100">
      {events.map((event) => {
        const p = phase(event, now);
        return (
          <li key={event.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-600">
                <CalendarIcon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-medium text-gray-900">{event.title}</p>
                <p className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
                  {event.startsAt ? formatDateTime(event.startsAt) : t(locale, "common.toBeAnnounced")}
                  {event.venueName && <span>• {event.venueName}</span>}
                  {p === "live" && <Badge variant="live">{t(locale, "eventPicker.live")}</Badge>}
                  {p === "ended" && <Badge variant="secondary">{t(locale, "eventPicker.ended")}</Badge>}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {links.map((link) => (
                <Link
                  key={link.label}
                  href={link.href(event.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  {t(locale, link.label)}
                  <ChevronRightIcon className="h-4 w-4" />
                </Link>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
