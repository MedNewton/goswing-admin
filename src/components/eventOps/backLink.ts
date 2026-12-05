import type { TranslationKey } from "@/lib/i18n";
import type { OrganizerRole } from "@/types";

/** Where the per-event screens' back link goes, per role. */
export function eventOpsBack(
  eventId: string,
  role: OrganizerRole,
): { href: string; label: TranslationKey } {
  if (role === "admin") return { href: `/events/${eventId}`, label: "eventNav.backToEvent" };
  if (role === "entrance_manager") return { href: "/door", label: "eventNav.backToDoor" };
  return { href: "/music", label: "eventNav.backToMusic" };
}
