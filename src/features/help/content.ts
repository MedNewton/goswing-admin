import type { KeyOf } from "@/i18n/define";
import type wsHelp from "@/i18n/messages/wsHelp";
import type { PartnerType } from "@/workspace/context";

type Key = KeyOf<typeof wsHelp>;

export type HelpIcon = "start" | "events" | "tickets" | "orgpage" | "venues" | "bookings" | "door" | "guests" | "reviews" | "music" | "finance" | "analytics" | "marketing" | "team" | "account";

export type HelpQA = { q: Key; a: Key; href?: string; link?: Key; only?: PartnerType };

export type HelpTopic = { id: HelpIcon; title: Key; sub: Key; only?: PartnerType; qa: HelpQA[] };

/**
 * Help center content (design S_WsHelp), static as per § S.8.
 * Community, Inbox and Line-up are left out; money answers follow test mode (§ A.9).
 */
export const HELP_TOPICS: HelpTopic[] = [
  {
    id: "start", title: "start_title", sub: "start_sub",
    qa: [
      { q: "start_q1", a: "start_a1" },
      { q: "start_q2", a: "start_a2", href: "/workspace", link: "start_l2" },
      { q: "start_q3", a: "start_a3" },
    ],
  },
  {
    id: "events", title: "events_title", sub: "events_sub",
    qa: [
      { q: "events_q1", a: "events_a1", href: "/workspace/events/new", link: "events_l1" },
      { q: "events_q2", a: "events_a2" },
      { q: "events_q3", a: "events_a3", href: "/workspace/events", link: "events_l3" },
      { q: "events_q4", a: "events_a4" },
      { q: "events_q5o", a: "events_a5o", only: "organizer", href: "/workspace/partners", link: "events_l5o" },
      { q: "events_q5v", a: "events_a5v", only: "venue", href: "/workspace/venues", link: "events_l5v" },
    ],
  },
  {
    id: "tickets", title: "tickets_title", sub: "tickets_sub",
    qa: [
      { q: "tickets_q1", a: "tickets_a1" },
      { q: "tickets_q2", a: "tickets_a2" },
      { q: "tickets_q3", a: "tickets_a3" },
      { q: "tickets_q4", a: "tickets_a4" },
    ],
  },
  {
    id: "orgpage", title: "orgpage_title", sub: "orgpage_sub", only: "organizer",
    qa: [
      { q: "orgpage_q1", a: "orgpage_a1", href: "/workspace/page/edit", link: "orgpage_l1" },
      { q: "orgpage_q2", a: "orgpage_a2", href: "/workspace/partners", link: "orgpage_l2" },
    ],
  },
  {
    id: "venues", title: "venues_title", sub: "venues_sub", only: "venue",
    qa: [
      { q: "venues_q1", a: "venues_a1", href: "/workspace/venues", link: "venues_l1" },
      { q: "venues_q2", a: "venues_a2" },
    ],
  },
  {
    id: "bookings", title: "bookings_title", sub: "bookings_sub",
    qa: [
      { q: "bookings_q1", a: "bookings_a1", href: "/workspace/bookings", link: "bookings_l1" },
      { q: "bookings_q2", a: "bookings_a2" },
    ],
  },
  {
    id: "door", title: "door_title", sub: "door_sub",
    qa: [
      { q: "door_q1", a: "door_a1", href: "/workspace/door", link: "door_l1" },
      { q: "door_q2", a: "door_a2" },
    ],
  },
  {
    id: "guests", title: "guests_title", sub: "guests_sub",
    qa: [
      { q: "guests_q1", a: "guests_a1", href: "/workspace/guests", link: "guests_l1" },
      { q: "guests_q2", a: "guests_a2" },
      { q: "guests_q3", a: "guests_a3" },
    ],
  },
  {
    id: "reviews", title: "reviews_title", sub: "reviews_sub",
    qa: [
      { q: "reviews_q1", a: "reviews_a1", only: "organizer", href: "/workspace/reviews", link: "reviews_l1" },
      { q: "reviews_q1", a: "reviews_a1v", only: "venue", href: "/workspace/reviews", link: "reviews_l1" },
      { q: "reviews_q2", a: "reviews_a2" },
    ],
  },
  {
    id: "music", title: "music_title", sub: "music_sub",
    qa: [
      { q: "music_q1", a: "music_a1", href: "/workspace/music", link: "music_l1" },
      { q: "music_q2", a: "music_a2" },
    ],
  },
  {
    id: "finance", title: "finance_title", sub: "finance_sub",
    qa: [
      { q: "finance_q1", a: "finance_a1", href: "/workspace/finance", link: "finance_l1" },
      { q: "finance_q2", a: "finance_a2" },
    ],
  },
  {
    id: "analytics", title: "analytics_title", sub: "analytics_sub",
    qa: [{ q: "analytics_q1", a: "analytics_a1", href: "/workspace/analytics", link: "analytics_l1" }],
  },
  {
    id: "marketing", title: "marketing_title", sub: "marketing_sub",
    qa: [{ q: "marketing_q1", a: "marketing_a1", href: "/workspace/marketing", link: "marketing_l1" }],
  },
  {
    id: "team", title: "team_title", sub: "team_sub",
    qa: [
      { q: "team_q1", a: "team_a1", href: "/workspace/team/invite", link: "team_l1" },
      { q: "team_q2", a: "team_a2", href: "/workspace/team", link: "team_l2" },
    ],
  },
  {
    id: "account", title: "account_title", sub: "account_sub",
    qa: [
      { q: "account_q1", a: "account_a1", href: "/workspace/settings?tab=account", link: "account_l1" },
      { q: "account_q2", a: "account_a2" },
      { q: "account_q3", a: "account_a3", href: "/workspace/settings", link: "account_l3" },
    ],
  },
];

/** Topics and answers for a partner type. */
export function topicsFor(partnerType: PartnerType): HelpTopic[] {
  return HELP_TOPICS.filter((x) => !x.only || x.only === partnerType).map((x) => ({ ...x, qa: x.qa.filter((q) => !q.only || q.only === partnerType) }));
}

/** Chips under the search box (design "popular"), without refunds and payouts (test mode). */
export const POPULAR: { label: Key; topic: HelpIcon }[] = [
  { label: "pop_group", topic: "tickets" },
  { label: "pop_voting", topic: "music" },
  { label: "pop_invite", topic: "team" },
  { label: "pop_payAtVenue", topic: "door" },
];

/** Icon tile colours, cycling like the design. */
export const TONES = ["bg-brand-soft text-brand-ink", "bg-live-soft text-live-ink", "bg-success-soft text-success", "bg-warning-soft text-warning"] as const;

/** Topics of the contact form (route 255). */
export const SUPPORT_TOPICS = ["tickets_bookings", "payments_payouts", "door_checkin", "my_account", "other"] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];
