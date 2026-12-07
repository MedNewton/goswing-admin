export type ReviewTarget = "event" | "venue" | "organizer";
export type ReviewSource = "gooswing" | "google" | "tripadvisor";
export type ReportReason = "fake_or_spam" | "offensive" | "off_topic" | "conflict_of_interest" | "other";
export const REPORT_REASONS: ReportReason[] = ["fake_or_spam", "offensive", "off_topic", "conflict_of_interest", "other"];

/** Phase 5 § M AdminReview (the Phase 3 shape is mapped into it). */
export type Review = {
  id: string;
  targetType: ReviewTarget;
  source: ReviewSource;
  eventId: string | null;
  eventTitle: string | null;
  venueId: string | null;
  venueName: string | null;
  author: { displayName: string; initials: string | null; avatarUrl: string | null };
  rating: number;
  comment: string;
  createdAt: string;
  reply: { text: string; repliedAt: string | null; repliedBy: string | null } | null;
  canReply: boolean;
  externalUrl: string | null;
  report: { status: string; decision: string | null; decisionReason: string | null } | null;
};

export type ReviewSummary = {
  average: number | null;
  count: number;
  averageDelta30d: number | null;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  bySource: { source: ReviewSource; average: number; count: number }[];
  toAnswer: number;
  replyRate: number | null;
  fiveStarShare: number | null;
  lowStarShare: number | null;
  byEvent: { eventId: string; title: string; count: number; average: number }[];
};

export type Theme = { key: string; label: string; count: number; sentiment: "positive" | "negative" | "mixed" };
