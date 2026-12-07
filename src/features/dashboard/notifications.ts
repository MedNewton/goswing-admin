"use server";

import { z } from "zod";
import { adminApiCall, attempt } from "@/lib/api/client";
import type { ActionResult } from "@/features/bookings/types";

export type NotifCategory = "bookings" | "reviews" | "finance" | "team" | "verification" | "general";
const CATEGORIES: NotifCategory[] = ["bookings", "reviews", "finance", "team", "verification", "general"];

export type Notif = {
  id: string;
  category: NotifCategory;
  type: string;
  title: string;
  body: string | null;
  createdAt: string;
  read: boolean;
  href: string | null;
  /** Set for `export.ready`: the export to resolve to a download link. */
  exportId: string | null;
};

export type NotifPage = { items: Notif[]; unreadCount: number; nextCursor: string | null };

type Raw = {
  items?: { id?: string; category?: string; type?: string; title?: string; body?: string | null; createdAt?: string; readAt?: string | null; target?: { screen?: string; entityId?: string | null; eventId?: string | null } | null }[];
  unreadCount?: number;
  nextCursor?: string | null;
  hasMore?: boolean;
};

const ID = /^[\w-]{1,80}$/;
const enc = (v: string | null | undefined) => (v && ID.test(v) ? encodeURIComponent(v) : null);

function hrefFor(screen: string | undefined, entityId: string | null | undefined, eventId: string | null | undefined): string | null {
  const id = enc(entityId);
  const ev = enc(eventId);
  switch (screen) {
    case "order":
      return id ? `/workspace/bookings/${id}` : "/workspace/bookings";
    case "orders":
      return ev ? `/workspace/bookings?event=${ev}` : "/workspace/bookings";
    case "reviews":
      return "/workspace/reviews";
    case "finance":
    case "refund_requests":
    case "payouts":
      return "/workspace/finance";
    case "payout_setup":
      return "/workspace/finance/payout-setup";
    case "team":
      return "/workspace/team";
    case "verification":
      return "/workspace/verification";
    case "event":
      return id ?? ev ? `/workspace/events/${id ?? ev}` : "/workspace/events";
    case "checkin":
      return ev ?? id ? `/workspace/door?event=${ev ?? id}` : "/workspace/door";
    case "music":
      return ev ? `/workspace/music?event=${ev}` : "/workspace/music";
    case "dash":
      return "/workspace";
    default:
      return null;
  }
}

function map(d: Raw): NotifPage {
  return {
    items: (d.items ?? [])
      .filter((n) => typeof n.id === "string" && typeof n.createdAt === "string")
      .map((n) => ({
        id: n.id ?? "",
        category: (CATEGORIES as string[]).includes(n.category ?? "") ? (n.category as NotifCategory) : "general",
        type: n.type ?? "",
        title: n.title ?? "",
        body: n.body ?? null,
        createdAt: n.createdAt ?? "",
        read: !!n.readAt,
        href: hrefFor(n.target?.screen, n.target?.entityId, n.target?.eventId),
        exportId: n.type === "export.ready" ? (enc(n.target?.entityId) ?? null) : null,
      })),
    unreadCount: typeof d.unreadCount === "number" ? d.unreadCount : 0,
    nextCursor: d.hasMore === false ? null : (d.nextCursor ?? null),
  };
}

const feedSchema = z.object({
  category: z.enum(["all", ...CATEGORIES] as [string, ...string[]]),
  cursor: z.string().max(500).nullable(),
  limit: z.number().int().min(1).max(50),
});

/**
 * Route 346. `missing` (route not deployed) is returned as an error code so
 * the bell shows "No notifications yet" and no dot.
 */
export async function loadNotifications(input: z.input<typeof feedSchema>): Promise<ActionResult<NotifPage>> {
  const p = feedSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "validation_failed", message: "" };
  const res = await attempt(() =>
    adminApiCall<Raw>("/v1/admin/notifications", { query: { category: p.data.category === "all" ? undefined : p.data.category, cursor: p.data.cursor ?? undefined, limit: p.data.limit } }),
  );
  if (res.status === "ok") return { ok: true, data: map(res.data) };
  return { ok: false, code: res.status === "error" ? res.code : res.status, message: "" };
}

const readSchema = z.union([z.object({ ids: z.array(z.string().regex(ID)).min(1).max(100) }), z.object({ all: z.literal(true), category: z.enum(CATEGORIES as [NotifCategory, ...NotifCategory[]]).nullable() })]);

/** Route 347. */
export async function markNotificationsRead(input: z.input<typeof readSchema>): Promise<ActionResult<{ unreadCount: number }>> {
  const p = readSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "validation_failed", message: "" };
  const res = await attempt(() => adminApiCall<{ unreadCount?: number }>("/v1/admin/notifications/read", { method: "POST", body: p.data }));
  if (res.status === "ok") return { ok: true, data: { unreadCount: res.data.unreadCount ?? 0 } };
  return { ok: false, code: res.status === "error" ? res.code : res.status, message: "" };
}
