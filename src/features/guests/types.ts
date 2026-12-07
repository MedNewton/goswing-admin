import type { Tone } from "@/ui/Badge";

export type Segment ="all" | "regular" | "vip" | "new" | "notBack" | "banned";
export const SEGMENTS: Segment[] = ["all", "regular", "vip", "new", "notBack", "banned"];

export type GuestSort = "lastVisit" | "visits" | "spent" | "name";
export const GUEST_SORTS: GuestSort[] = ["lastVisit", "visits", "spent", "name"];

export type TagKey = "regular" | "new" | "notBack" | "banned" | "vip" | "groupLeader";
export const MANUAL_TAGS: TagKey[] = ["vip", "groupLeader"];
export const TAG_TONE: Record<TagKey, Tone> = { regular: "success", vip: "dark", new: "brand", groupLeader: "live", banned: "danger", notBack: "neutral" };
export type GuestTag ={ key: TagKey; kind: "computed" | "manual" };

export type GuestListItem = {
  guestId: string;
  displayName: string;
  email: string | null;
  follows: boolean;
  groupMember: boolean;
  bookingsCount: number | null;
  tags: GuestTag[];
  visitsCount: number | null;
  lastVisitAt: string | null;
  totalSpentCents: number | null;
  currency: string;
  isBanned: boolean;
};

export type GuestSummary = { total: number | null; regulars: number | null; vip: number | null; new30d: number | null; notBack: number | null; banned: number | null };

export type BanReason = "aggressive" | "harassment" | "fake_id" | "ticket_fraud" | "other";
export const BAN_REASONS: BanReason[] = ["aggressive", "harassment", "fake_id", "ticket_fraud", "other"];

export type GuestProfile = GuestListItem & {
  avgRatingGiven: number | null;
  visits: { reservationId: string | null; bookingRef: string | null; eventTitle: string; startsAt: string | null; ticketSummary: string | null; amountCents: number | null; currency: string }[];
  review: { rating: number; comment: string | null; eventTitle: string | null; createdAt: string | null } | null;
  notes: { id: string; text: string; author: string | null; createdAt: string | null }[];
  ban: { reason: BanReason; until: string | null; note: string | null; bannedBy: string | null } | null;
};
