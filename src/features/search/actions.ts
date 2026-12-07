"use server";

import { z } from "zod";
import { adminApiCall, attempt } from "@/lib/api/client";
import { loadBookings, loadEventOptions } from "@/features/bookings/server";
import { loadGuests } from "@/features/guests/server";
import type { ActionResult } from "@/features/bookings/types";

export type SearchHit = { id: string; title: string; sub: string | null; href: string; when: string | null };
export type SearchGroups = { events: SearchHit[]; guests: SearchHit[]; bookings: SearchHit[]; songs: SearchHit[] };

const MAX = 4;
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const enc = encodeURIComponent;

type Raw = {
  events?: { id?: string; title?: string; startsAt?: string | null; status?: string }[];
  guests?: { guestId?: string; name?: string; email?: string | null; subtitle?: string | null }[];
  bookings?: { id?: string; bookingRef?: string; guestName?: string | null; eventTitle?: string | null }[];
  songs?: { trackKey?: string; title?: string; artistName?: string | null; eventId?: string | null; eventTitle?: string | null }[];
};

/**
 * Top-bar search. Route 348 when deployed; otherwise events (route 75),
 * bookings (route 90 with `q`) and guests (route 322), matched here.
 */
export async function searchWorkspace(q: string): Promise<ActionResult<SearchGroups>> {
  const p = z.string().trim().min(2).max(100).safeParse(q);
  if (!p.success) return { ok: false, code: "validation_failed", message: "" };
  const term = p.data;

  const res = await attempt(() => adminApiCall<Raw>("/v1/admin/search", { query: { q: term, limit: MAX } }));
  if (res.status === "ok") {
    const d = res.data;
    return {
      ok: true,
      data: {
        events: (d.events ?? []).filter((e) => typeof e.id === "string").slice(0, MAX).map((e) => ({ id: e.id ?? "", title: e.title ?? "—", sub: null, when: e.startsAt ?? null, href: `/workspace/events/${enc(e.id ?? "")}` })),
        guests: (d.guests ?? []).filter((g) => typeof g.guestId === "string").slice(0, MAX).map((g) => ({ id: g.guestId ?? "", title: g.name ?? "—", sub: g.email ?? g.subtitle ?? null, when: null, href: `/workspace/guests?guest=${enc(g.guestId ?? "")}` })),
        bookings: (d.bookings ?? []).filter((b) => typeof b.id === "string").slice(0, MAX).map((b) => ({ id: b.id ?? "", title: [b.bookingRef, b.guestName].filter(Boolean).join(" · ") || "—", sub: b.eventTitle ?? null, when: null, href: `/workspace/bookings/${enc(b.id ?? "")}` })),
        songs: (d.songs ?? []).filter((s) => typeof s.trackKey === "string").slice(0, MAX).map((s) => ({ id: `${s.trackKey ?? ""}-${s.eventId ?? ""}`, title: s.title ?? "—", sub: [s.artistName, s.eventTitle].filter(Boolean).join(" · ") || null, when: null, href: s.eventId ? `/workspace/music?event=${enc(s.eventId)}` : "/workspace/music" })),
      },
    };
  }
  if (res.status !== "missing") return { ok: false, code: res.status === "error" ? res.code : res.status, message: "" };

  const needle = fold(term);
  const [events, bookings, guests] = await Promise.all([loadEventOptions(), loadBookings({ q: term, limit: MAX }), loadGuests({ q: term, limit: MAX })]);
  return {
    ok: true,
    data: {
      events:
        events.status === "ok"
          ? events.data
              .filter((e) => fold(e.title).includes(needle))
              .reverse()
              .slice(0, MAX)
              .map((e) => ({ id: e.id, title: e.title, sub: e.venueName, when: e.startsAt, href: `/workspace/events/${enc(e.id)}` }))
          : [],
      bookings: bookings.status === "ok" ? bookings.data.list.rows.slice(0, MAX).map((b) => ({ id: b.id, title: [b.ref, b.buyerName].filter(Boolean).join(" · "), sub: b.eventTitle, when: null, href: `/workspace/bookings/${enc(b.id)}` })) : [],
      guests: guests.status === "ok" ? guests.data.items.slice(0, MAX).map((g) => ({ id: g.guestId, title: g.displayName, sub: g.email, when: null, href: `/workspace/guests?guest=${enc(g.guestId)}` })) : [],
      songs: [],
    },
  };
}
