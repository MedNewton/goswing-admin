import type { Tone } from "@/ui";
import type { DisplayStatus, EventListItem } from "./types";

/** Status pill: tone + key of the `wsEvents` namespace. */
export const STATUS_PILL: Record<DisplayStatus, { tone: Tone; label: StatusKey }> = {
  live: { tone: "live", label: "stLive" },
  on_sale: { tone: "success", label: "stOnSale" },
  scheduled: { tone: "brand", label: "stScheduled" },
  draft: { tone: "neutral", label: "stDraft" },
  pending_venue: { tone: "warning", label: "stPendingVenue" },
  venue_to_choose: { tone: "warning", label: "stVenueToChoose" },
  sold_out: { tone: "dark", label: "stSoldOut" },
  paused: { tone: "warning", label: "stPaused" },
  not_on_sale: { tone: "neutral", label: "stNotOnSale" },
  ended: { tone: "neutral", label: "stEnded" },
  cancelled: { tone: "danger", label: "stCancelled" },
};

export type StatusKey =
  | "stLive" | "stOnSale" | "stScheduled" | "stDraft" | "stPendingVenue" | "stVenueToChoose"
  | "stSoldOut" | "stPaused" | "stNotOnSale" | "stEnded" | "stCancelled";

export const FREQ_KEY = { weekly: "repWeekly", biweekly: "repBiweekly", monthly: "repMonthly" } as const;

/** What the More menu may offer for an event. */
export function eventCapabilities(e: Pick<EventListItem, "status" | "displayStatus" | "isGuestEvent" | "canEdit" | "salesPaused">) {
  const open = e.status !== "cancelled" && e.status !== "completed" && e.displayStatus !== "ended";
  return {
    edit: e.canEdit && open,
    duplicate: !e.isGuestEvent,
    pause: !e.isGuestEvent && open && ["scheduled", "published", "live"].includes(e.status),
    /** The server reports `salesPaused` only once route 268 is live. */
    pauseSupported: e.salesPaused !== null,
    cancel: !e.isGuestEvent && open && e.status !== "live",
    share: e.status !== "draft",
  };
}
