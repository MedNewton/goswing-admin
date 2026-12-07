/**
 * Explore filters live in the URL (server-rendered pages). These helpers parse
 * the search params and build links — shared by server pages and the client
 * filter components, so no `useSearchParams` is needed.
 */
import { DEFAULT_CITY } from "./config";
import { isWhen, type WhenKey } from "./time";

export type SearchParams = Record<string, string | string[] | undefined>;

export const PAGE_SIZE = 12;
const MAX_N = 96;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? v.split(",") : [])
    .map((s) => s.trim())
    .filter((s) => /^[a-z0-9_-]{1,40}$/i.test(s))
    .slice(0, 12);
const count = (v: string | string[] | undefined) => {
  const n = Number.parseInt(one(v), 10);
  return Number.isFinite(n) && n > PAGE_SIZE ? Math.min(MAX_N, Math.ceil(n / PAGE_SIZE) * PAGE_SIZE) : PAGE_SIZE;
};
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));

/** Pick the city the visitor asked for (case-insensitive), else the default. */
export function pickCity(raw: string, known: string[]) {
  const asked = raw.trim().slice(0, 60);
  if (!asked) return known.find((c) => c === DEFAULT_CITY) ?? known[0] ?? DEFAULT_CITY;
  return known.find((c) => c.toLowerCase() === asked.toLowerCase()) ?? asked;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export type EventsSort = "date" | "popular" | "price";
export type EventsState = {
  city: string;
  q: string;
  when: WhenKey | null;
  on: string | null;
  free: boolean;
  party: string[];
  music: string[];
  sort: EventsSort;
  view: "grid" | "map";
  n: number;
};

export function parseEventsState(sp: SearchParams, cities: string[]): EventsState {
  const when = one(sp.when);
  const on = one(sp.on);
  const sort = one(sp.sort);
  return {
    city: pickCity(one(sp.city), cities),
    q: one(sp.q).trim().slice(0, 80),
    when: isDay(on) ? null : isWhen(when) ? when : null,
    on: isDay(on) ? on : null,
    free: one(sp.free) === "1",
    party: many(sp.party),
    music: many(sp.music),
    sort: sort === "popular" || sort === "price" ? sort : "date",
    view: one(sp.view) === "map" ? "map" : "grid",
    n: count(sp.n),
  };
}

export function eventsUrl(s: EventsState, patch: Partial<EventsState> = {}) {
  const v = { ...s, n: PAGE_SIZE, ...patch };
  const q = new URLSearchParams();
  if (v.city && v.city !== DEFAULT_CITY) q.set("city", v.city);
  if (v.q) q.set("q", v.q);
  if (v.on) q.set("on", v.on);
  else if (v.when) q.set("when", v.when);
  if (v.free) q.set("free", "1");
  if (v.party.length) q.set("party", v.party.join(","));
  if (v.music.length) q.set("music", v.music.join(","));
  if (v.sort !== "date") q.set("sort", v.sort);
  if (v.view === "map") q.set("view", "map");
  if (v.n > PAGE_SIZE) q.set("n", String(v.n));
  const str = q.toString();
  return str ? `/events?${str}` : "/events";
}

export const toggle = (list: string[], slug: string) => (list.includes(slug) ? list.filter((x) => x !== slug) : [...list, slug]);

// ---------------------------------------------------------------------------
// Venues
// ---------------------------------------------------------------------------

export type VenuesSort = "rating" | "events";
export type VenueType = "club" | "bar" | "rooftop" | "jazz" | "concert_hall" | "brunch" | "live";
export const VENUE_TYPES: readonly VenueType[] = ["club", "bar", "rooftop", "jazz", "concert_hall", "brunch", "live"];

export type VenuesState = { city: string; q: string; type: VenueType | null; open: boolean; sort: VenuesSort; n: number };

export function parseVenuesState(sp: SearchParams, cities: string[]): VenuesState {
  const type = one(sp.type);
  return {
    city: pickCity(one(sp.city), cities),
    q: one(sp.q).trim().slice(0, 80),
    type: (VENUE_TYPES as readonly string[]).includes(type) ? (type as VenueType) : null,
    open: one(sp.open) === "1",
    sort: one(sp.sort) === "events" ? "events" : "rating",
    n: count(sp.n),
  };
}

export function venuesUrl(s: VenuesState, patch: Partial<VenuesState> = {}) {
  const v = { ...s, n: PAGE_SIZE, ...patch };
  const q = new URLSearchParams();
  if (v.city && v.city !== DEFAULT_CITY) q.set("city", v.city);
  if (v.q) q.set("q", v.q);
  if (v.type) q.set("type", v.type);
  if (v.open) q.set("open", "1");
  if (v.sort !== "rating") q.set("sort", v.sort);
  if (v.n > PAGE_SIZE) q.set("n", String(v.n));
  const str = q.toString();
  return str ? `/venues?${str}` : "/venues";
}
