import type { MemberRole, Permission } from "@/workspace/context";

/** App permissions a member can hold (§ A.3). */
export const PERMISSIONS: readonly Permission[] = ["entry", "music", "social"];

export type EventAccess = "all" | string[];

/** Team member, normalized from route 109 (new shape or legacy `admin | dj | …` role). */
export type TeamMember = {
  memberId: string;
  userId: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  role: MemberRole;
  permissions: Permission[];
  eventAccess: EventAccess;
  isYou: boolean;
  status: "active" | "suspended";
  lastActiveAt: string | null;
  joinedAt: string | null;
};

export type TeamCounts = { entry: number; music: number; social: number; admin: number };

export type TeamData = {
  members: TeamMember[];
  counts: TeamCounts;
  /** Route 109 answered with the old shape: write with the legacy role body. */
  legacy: boolean;
};

/**
 * Pending invitation. `source: "api"` comes from routes 242–245;
 * `source: "clerk"` is the current Clerk-invitation flow (no resend).
 */
export type TeamInvitation = {
  id: string;
  source: "api" | "clerk";
  recipient: string;
  role: MemberRole;
  permissions: Permission[];
  sentAt: string | null;
  expiresAt: string | null;
  status: "pending" | "expired";
};

export type TeamArtist = {
  artistId: string;
  name: string;
  avatarUrl: string | null;
  musicAccess: boolean;
  events: { id: string; title: string; startsAt: string | null }[];
};

export type ActivityItem = {
  id: string;
  occurredAt: string;
  category: string;
  action: string;
  actorName: string | null;
  count: number;
  targetLabel: string | null;
  subjectLabel: string | null;
  details: Record<string, unknown>;
};

export type ActivityPage = { items: ActivityItem[]; nextCursor: string | null };

export type PickableEvent = { id: string; title: string; startsAt: string | null };

/** Server-action result (FRONTEND.md rule 4). */
export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; code: string; message: string };
