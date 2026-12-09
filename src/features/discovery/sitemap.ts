import "server-only";
import type { MetadataRoute } from "next";
import { anonApiCall, attempt } from "@/lib/api/client";
import { allLegalDocs } from "@/features/site/legal/docs";
import { SITE_URL } from "./config";
import { listEvents, listVenues } from "./data";
import { eventHref, organizerHref, venueHref } from "./format";

type Entry = MetadataRoute.Sitemap[number];
type PageType = "event" | "venue" | "organizer";
type Page = { id: string; slug: string | null; updatedAt: string | null };

const REVALIDATE = 3600;
const LIMIT = 5000;
/** A sitemap file holds at most 50 000 URLs. */
const MAX_PAGES = 9;

const STATIC_PATHS: { path: string; priority: number; changeFrequency: Entry["changeFrequency"] }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/events", priority: 0.9, changeFrequency: "hourly" },
  { path: "/venues", priority: 0.9, changeFrequency: "daily" },
  { path: "/app", priority: 0.6, changeFrequency: "monthly" },
  { path: "/for-venues", priority: 0.6, changeFrequency: "monthly" },
  { path: "/for-organizers", priority: 0.6, changeFrequency: "monthly" },
  { path: "/create-event", priority: 0.5, changeFrequency: "monthly" },
  { path: "/talk-to-sales", priority: 0.4, changeFrequency: "yearly" },
  { path: "/about", priority: 0.4, changeFrequency: "yearly" },
  { path: "/help", priority: 0.4, changeFrequency: "monthly" },
];

const o = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const s = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);

function validDate(v: string | null): Date | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/**
 * Route 222 (`/v1/public/sitemap?type=`), all pages. Null when the route is
 * not deployed, refuses the key (401) or fails on the first page; a later
 * failing page keeps what was read.
 */
async function fromRoute222(type: PageType): Promise<Page[] | null> {
  const out: Page[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < MAX_PAGES; i++) {
    const query: Record<string, string | number> = { type, limit: LIMIT };
    if (cursor) query.cursor = cursor;
    const r = await attempt(() => anonApiCall<unknown>("/v1/public/sitemap", { query, revalidate: REVALIDATE, timeoutMs: 10_000 }));
    if (r.status !== "ok") return i === 0 ? null : out;
    const body = o(r.data);
    const items = Array.isArray(body.items) ? body.items : null;
    if (!items) return i === 0 ? null : out;
    for (const x of items) {
      const it = o(x);
      const id = s(it.id);
      if (id) out.push({ id, slug: s(it.slug), updatedAt: s(it.updatedAt) });
    }
    cursor = s(body.nextCursor);
    if (body.hasMore !== true || !cursor) break;
  }
  return out;
}

/** Without route 222: the public list routes the discovery pages already read (upcoming events, venues). */
async function fallback(): Promise<Record<PageType, Page[]>> {
  const [events, venues] = await Promise.all([listEvents({ limit: 1000 }), listVenues({ limit: 1000 })]);
  const ev = events.status === "ok" ? events.data.items : [];
  const organizers = new Map<string, Page>();
  for (const e of ev) if (e.organizerId && !organizers.has(e.organizerId)) organizers.set(e.organizerId, { id: e.organizerId, slug: e.organizerSlug, updatedAt: null });
  return {
    event: ev.map((e) => ({ id: e.id, slug: e.slug, updatedAt: null })),
    venue: venues.status === "ok" ? venues.data.items.map((v) => ({ id: v.id, slug: v.slug, updatedAt: null })) : [],
    organizer: [...organizers.values()],
  };
}

const HREF: Record<PageType, (p: Page) => string | null> = {
  event: (p) => eventHref(p),
  venue: (p) => venueHref(p),
  organizer: (p) => organizerHref(p),
};

export async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const types: PageType[] = ["event", "venue", "organizer"];
  const fresh = await Promise.all(types.map(fromRoute222));
  const fb = fresh.some((x) => x === null) ? await fallback() : null;

  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((p) => ({ url: `${SITE_URL}${p.path}`, changeFrequency: p.changeFrequency, priority: p.priority }));
  for (const doc of allLegalDocs()) entries.push({ url: `${SITE_URL}/legal/${encodeURIComponent(doc.slug)}`, changeFrequency: "yearly", priority: 0.2 });

  const seen = new Set(entries.map((e) => e.url));
  types.forEach((type, i) => {
    const pages = fresh[i] ?? fb?.[type] ?? [];
    for (const p of pages) {
      const href = HREF[type](p);
      if (!href) continue;
      const url = `${SITE_URL}${href}`;
      if (seen.has(url)) continue;
      seen.add(url);
      entries.push({ url, lastModified: validDate(p.updatedAt), changeFrequency: type === "event" ? "daily" : "weekly", priority: type === "event" ? 0.8 : 0.7 });
    }
  });
  return entries;
}
