/**
 * Help center structure: topics per audience and how many questions each
 * has. The text is in the `help` namespace (`g_tickets_q1`, `g_tickets_a1`…).
 */
export type Audience = "guests" | "partners";

export const FAQ: Record<Audience, { prefix: "g" | "p"; topics: { id: string; count: number }[] }> = {
  guests: {
    prefix: "g",
    topics: [
      { id: "tickets", count: 5 },
      { id: "groups", count: 3 },
      { id: "music", count: 4 },
      { id: "account", count: 5 },
      { id: "safety", count: 4 },
    ],
  },
  partners: {
    prefix: "p",
    topics: [
      { id: "start", count: 2 },
      { id: "door", count: 2 },
      { id: "data", count: 2 },
      { id: "reviews", count: 1 },
      { id: "contact", count: 1 },
    ],
  },
};

/** Support request topics (route 226 `topic`). */
export const SUPPORT_TOPICS = [
  "tickets_bookings",
  "payments_refunds",
  "refund",
  "my_account",
  "personal_data",
  "safety",
  "report_content",
  "contest_door_ban",
  "partner_question",
  "other",
] as const;

export type SupportTopic = (typeof SUPPORT_TOPICS)[number];
