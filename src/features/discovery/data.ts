import "server-only";
import { cache } from "react";
import { anonApiCall, attempt, publicApiCall, type Attempt } from "@/lib/api/client";
import { FALLBACK_CITIES } from "./config";
import {
  decodeParam,
  hasMore,
  isUuid,
  listOf,
  mapCity,
  mapEvent,
  mapMedia,
  mapOrganizer,
  mapPlayedVenue,
  mapRanked,
  mapReviews,
  mapTag,
  mapTier,
  mapVenue,
  mapVoteList,
  num,
  slugify,
  unwrap,
  type Raw,
} from "./map";
import { overlaps, windowFor, windowForDate, isWhen, type Window } from "./time";
import type {
  City,
  EventCard,
  MediaItem,
  Organizer,
  PlayedVenue,
  RankedVenue,
  ReviewPage,
  Tag,
  TicketTier,
  VenueCard,
  VoteList,
} from "./types";

/**
 * Public discovery data (spec § C.1–C.6, § A.7).
 *
 * Reads the Phase 2/4 app routes anonymously (`anonApiCall`, `X-Api-Key`, no
 * JWT). When a route is not deployed, answers 401 (no key on this server) or
 * fails, it falls back to the live `/v1/public/*` routes (116–127) and applies
 * the filters those routes lack on our side. Everything is cached 60 s.
 */

const REVALIDATE = 60;
const hasKey = () => !!process.env.GOOSWING_API_KEY;
const enc = encodeURIComponent;

type Q = Record<string, string | number | boolean | null | undefined | string[]>;

/** Query string with repeated `key[]=` params (the API client cannot repeat keys). */
function withQs(path: string, q: Q) {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(q)) {
    if (v === null || v === undefined || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => parts.push(`${enc(k)}=${enc(x)}`));
    else parts.push(`${enc(k)}=${enc(String(v))}`);
  }
  return parts.length ? `${path}?${parts.join("&")}` : path;
}

const anon = (path: string) => anonApiCall<unknown>(path, { revalidate: REVALIDATE, timeoutMs: 8000 });
const pub = (path: string) => publicApiCall<unknown>(path, { revalidate: REVALIDATE, timeoutMs: 8000 });

/** Every app list route refuses `limit` > 100 (`400 validation_failed`). */
const APP_MAX_LIMIT = 100;
const appLimit = (n: number) => Math.max(1, Math.min(APP_MAX_LIMIT, n));

type Sourced = { res: Attempt<unknown>; fromApp: boolean };

/**
 * App route first (when this server holds an API key), then the public route.
 * A JSON 404 from the app route is final; anything else falls through.
 * `fromApp` tells the caller whether the app route answered (its filters,
 * sort and counts are then server-side and must not be redone here).
 */
async function appThenPublic(appPath: string | null, publicPath: string | null, opts: { fallbackOnEmpty?: boolean } = {}): Promise<Sourced> {
  let first: Attempt<unknown> = { status: "missing" };
  if (appPath && hasKey()) {
    first = await attempt(() => anon(appPath));
    if (first.status === "notFound") return { res: first, fromApp: true };
    if (first.status === "ok" && !(opts.fallbackOnEmpty && publicPath && listOf(first.data).length === 0)) return { res: first, fromApp: true };
  }
  if (!publicPath) return { res: first, fromApp: true };
  const second = await attempt(() => pub(publicPath));
  if (second.status === "ok" || second.status === "notFound" || first.status === "missing") return { res: second, fromApp: false };
  return { res: first, fromApp: true };
}

const fold = (s: string | null | undefined) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

// ---------------------------------------------------------------------------
// Cities and tags (126, 127)
// ---------------------------------------------------------------------------

export const getCities = cache(async (): Promise<City[]> => {
  const r = await attempt(() => pub("/v1/public/cities"));
  const items = r.status === "ok" ? listOf(r.data).map(mapCity).filter((c): c is City => !!c) : [];
  if (items.length === 0) return FALLBACK_CITIES.map((city) => ({ city, eventCount: null, venueCount: null }));
  return items.sort((a, b) => (b.eventCount ?? 0) - (a.eventCount ?? 0) || (b.venueCount ?? 0) - (a.venueCount ?? 0));
});

export const getTags = cache(async (type: "party_type" | "music_style"): Promise<Tag[]> => {
  const r = await attempt(() => pub(withQs("/v1/public/tags", { type })));
  return r.status === "ok" ? listOf(r.data).map(mapTag).filter((t): t is Tag => !!t).map((t) => ({ ...t, type })) : [];
});

/** Route 220: slug → id. Ids pass through; an unreachable resolver passes the slug on as the id. */
export const resolveSlug = cache(async (type: "event" | "venue" | "organizer", param: string): Promise<{ id: string; slug: string | null; isCurrent: boolean } | null> => {
  const value = decodeParam(param);
  if (isUuid(value) || !hasKey()) return { id: value, slug: null, isCurrent: true };
  const r = await attempt(() => anon(`/v1/public/slugs/${type}/${enc(value)}`));
  if (r.status === "notFound") return null;
  if (r.status === "error" && r.code === "gone") return null;
  if (r.status !== "ok") return { id: value, slug: null, isCurrent: true };
  const o = r.data as Raw;
  const id = typeof o.id === "string" ? o.id : value;
  const slug = typeof o.slug === "string" ? o.slug : null;
  return { id, slug, isCurrent: o.isCurrent !== false };
});

// ---------------------------------------------------------------------------
// Events (1, 2, 3, 5, 117, 118, 120, 162)
// ---------------------------------------------------------------------------

export type EventSort = "date" | "popular" | "price";

export type EventQuery = {
  city?: string | null;
  q?: string | null;
  when?: string | null;
  /** YYYY-MM-DD */
  on?: string | null;
  free?: boolean;
  party?: string[];
  music?: string[];
  sort?: EventSort;
  limit: number;
};

export type EventList = { items: EventCard[]; total: number | null; hasMore: boolean };

function queryWindow(q: EventQuery, now: Date): Window | null {
  if (q.on) return windowForDate(q.on);
  return isWhen(q.when) ? windowFor(q.when, now) : null;
}

/**
 * Over: `completed`, or past its end. App items without `endsAt` (routes 5, 32)
 * count 4 h from the start, and a `live` event (e.g. a market running for
 * weeks) is never over.
 */
function hasEnded(e: EventCard, now: Date) {
  if (e.status === "live") return false;
  if (e.status === "completed") return true;
  const start = e.startsAt ? new Date(e.startsAt).getTime() : NaN;
  const end = e.endsAt ? new Date(e.endsAt).getTime() : start + 4 * 3_600_000;
  return Number.isFinite(end) && end < now.getTime();
}

const isShown = (e: EventCard, now: Date) => !!e.id && !!e.title && !hasEnded(e, now);

function filterEvents(items: EventCard[], q: EventQuery, now: Date): EventCard[] {
  const w = queryWindow(q, now);
  const city = fold(q.city);
  const text = fold(q.q);
  const slugs = [...(q.party ?? []), ...(q.music ?? [])];
  const out = items.filter((e) => {
    if (!isShown(e, now)) return false;
    if (city && fold(e.venueCity) !== city) return false;
    if (w && !overlaps(e.startsAt, e.endsAt, w)) return false;
    if (q.free && !e.isFree) return false;
    if (text && !fold(`${e.title} ${e.venueName ?? ""} ${e.organizerName ?? ""}`).includes(text)) return false;
    if (slugs.length && !e.tags.some((t) => slugs.includes(slugify(t)))) return false;
    return true;
  });
  const time = (e: EventCard) => (e.startsAt ? new Date(e.startsAt).getTime() : Infinity);
  if (q.sort === "popular") out.sort((a, b) => (b.attendeeCount ?? 0) - (a.attendeeCount ?? 0) || time(a) - time(b));
  else if (q.sort === "price") out.sort((a, b) => (a.fromPriceCents ?? Infinity) - (b.fromPriceCents ?? Infinity) || time(a) - time(b));
  else out.sort((a, b) => time(a) - time(b));
  return out;
}

/**
 * Route 1 with the § C.1 filters, else route 116 (+ the same filters applied here).
 * Route 1 filters, sorts and counts server-side (its `q` also matches line-up
 * artists): its page is kept as sent.
 */
export async function listEvents(q: EventQuery, now = new Date()): Promise<Attempt<EventList>> {
  const w = queryWindow(q, now);
  const appPath = withQs("/v1/events", {
    q: q.q,
    city: q.city,
    from: w?.from.toISOString(),
    to: w?.to.toISOString(),
    isFree: q.free ? true : undefined,
    "partyTypes[]": q.party,
    "musicGenres[]": q.music,
    sort: q.sort === "popular" ? "popular" : q.sort === "price" ? "price" : "startsAt",
    limit: appLimit(q.limit),
  });
  const publicPath = withQs("/v1/public/events", { city: q.city, isFree: q.free ? true : undefined, search: q.q, limit: 100 });
  const { res: r, fromApp } = await appThenPublic(appPath, publicPath);
  if (r.status !== "ok") return r;
  const mapped = listOf(r.data).map(mapEvent);
  if (fromApp) {
    const items = mapped.filter((e) => isShown(e, now));
    const total = num((r.data as Raw | null)?.totalCount);
    return { status: "ok", data: { items: items.slice(0, q.limit), total: total ?? items.length, hasMore: items.length > q.limit || hasMore(r.data) } };
  }
  const all = filterEvents(mapped, q, now);
  return { status: "ok", data: { items: all.slice(0, q.limit), total: all.length, hasMore: all.length > q.limit } };
}

/** Route 117 ("featured" = events with a hero image; `limit` max 20), kept to the city and upcoming. */
export async function getFeaturedEvents(city: string | null, limit = 2): Promise<EventCard[]> {
  const r = await attempt(() => pub(withQs("/v1/public/events/featured", { limit: 20 })));
  if (r.status !== "ok") return [];
  return filterEvents(listOf(r.data).map(mapEvent), { city, limit }, new Date())
    .filter((e) => e.imageUrl)
    .slice(0, limit);
}

export type EventPage = {
  event: EventCard;
  tiers: TicketTier[] | null;
  organizer: Organizer | null;
};

/** Route 2 + 3 (anonymous), else route 118. */
export const getEvent = cache(async (id: string): Promise<Attempt<EventPage>> => {
  if (hasKey()) {
    const r = await attempt(() => anon(`/v1/events/${enc(id)}`));
    if (r.status === "notFound") return r;
    if (r.status === "ok") {
      const event = mapEvent(unwrap(r.data, "event"));
      const t = await attempt(() => anon(`/v1/events/${enc(event.id || id)}/ticket-types`));
      let tiers = t.status === "ok" ? listOf(t.data).map((x) => mapTier(x, event.currency)) : null;
      if (tiers === null) {
        const p = await attempt(() => pub(`/v1/public/events/${enc(event.id || id)}`));
        if (p.status === "ok") tiers = listOf((p.data as Raw).ticketTypes).map((x) => mapTier(x, event.currency));
      }
      return { status: "ok", data: { event, tiers, organizer: null } };
    }
  }
  const p = await attempt(() => pub(`/v1/public/events/${enc(id)}`));
  if (p.status !== "ok") return p;
  const data = p.data as Raw;
  const event = mapEvent(unwrap(data, "event"));
  const org = data.organizer && typeof data.organizer === "object" ? mapOrganizer(data.organizer as Raw) : null;
  const venue = data.venue && typeof data.venue === "object" ? mapVenue(data.venue as Raw) : null;
  if (org?.id) {
    event.organizerId ??= org.id;
    event.organizerName ??= org.name;
  }
  if (venue?.id) {
    event.venueId ??= venue.id;
    event.venueAddress ??= venue.addressLine1;
    event.venueCountry ??= venue.countryCode;
    event.lat ??= venue.lat;
    event.lng ??= venue.lng;
  }
  return { status: "ok", data: { event, tiers: listOf(data.ticketTypes).map((x) => mapTier(x, event.currency)), organizer: org } };
});

/** Route 29: logo, followers, refund policy for the organizer card. */
export const getOrganizerSummary = cache(async (organizerId: string): Promise<Partial<Organizer> | null> => {
  if (!hasKey()) return null;
  const r = await attempt(() => anon(`/v1/organizers/${enc(organizerId)}/summary`));
  if (r.status !== "ok") return null;
  const o = mapOrganizer(r.data as Raw);
  return { logoUrl: o.logoUrl, followerCount: o.followerCount, avgRating: o.avgRating, refundPolicy: o.refundPolicy, cancellationPolicy: o.cancellationPolicy, slug: o.slug };
});

/** Route 162 (already anonymous): `null` when no list is open or the route fails. */
export async function getVoteList(eventId: string): Promise<VoteList | null> {
  const r = await attempt(() => anon(`/v1/events/${enc(eventId)}/vote-list`));
  if (r.status !== "ok") return null;
  const v = mapVoteList(r.data);
  return v.open && v.items.length ? v : null;
}

/** Route 5, else 120 (also when route 5 has nothing: it is often empty where 120 is not). */
export async function getSimilarEvents(eventId: string, limit = 3): Promise<EventCard[]> {
  const { res: r } = await appThenPublic(withQs(`/v1/events/${enc(eventId)}/similar`, { limit }), withQs(`/v1/public/events/${enc(eventId)}/similar`, { limit }), { fallbackOnEmpty: true });
  if (r.status !== "ok") return [];
  return filterEvents(listOf(r.data).map(mapEvent), { limit }, new Date())
    .filter((e) => e.id !== eventId)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Venues (128, 129, 130, 132, 136, 157 / 121–124)
// ---------------------------------------------------------------------------

export type VenueTypeFilter = "club" | "bar" | "rooftop" | "jazz" | "concert_hall" | "brunch" | "live";
export const VENUE_TYPE_FILTERS: readonly VenueTypeFilter[] = ["club", "bar", "rooftop", "jazz", "concert_hall", "brunch", "live"];
export type VenueSort = "rating" | "events";

/**
 * How each chip maps onto route 128 (§ C.5: "Jazz bar", "Brunch", "Live music" are not venue types).
 * No venue carries a "brunch" party type yet, so "Brunch" is still filtered here only.
 */
const TYPE_QUERY: Record<VenueTypeFilter, Q | null> = {
  club: { "venueTypes[]": ["club"] },
  bar: { "venueTypes[]": ["bar", "pub", "lounge"] },
  rooftop: { "venueTypes[]": ["rooftop"] },
  concert_hall: { "venueTypes[]": ["concert_hall"] },
  jazz: { "musicGenres[]": ["jazz"] },
  brunch: null,
  live: { "musicGenres[]": ["live"] },
};

const TYPE_WORDS: Record<VenueTypeFilter, string[]> = {
  club: ["club", "nightclub", "night club", "discotheque"],
  bar: ["bar", "pub", "lounge", "taverne", "guinguette"],
  rooftop: ["rooftop", "rooftop bar"],
  concert_hall: ["concert hall", "concert_hall", "salle de concert", "cabaret"],
  jazz: ["jazz", "jazz bar"],
  brunch: ["brunch"],
  live: ["live"],
};

/** Local filter for the fallback route: exact venue type, or a music / party tag containing the word. */
function matchesType(v: VenueCard, type: VenueTypeFilter) {
  const words = TYPE_WORDS[type];
  const venueType = fold(v.venueType).replace(/_/g, " ");
  if (words.includes(venueType)) return true;
  const tags = [...v.musicStyles, ...v.partyTypes].map(fold);
  return (type === "jazz" || type === "live" || type === "brunch") && tags.some((x) => words.some((w) => x.includes(w)));
}

export type VenueQuery = { city?: string | null; q?: string | null; type?: VenueTypeFilter | null; openNow?: boolean; sort?: VenueSort; limit: number };
export type VenueList = { items: VenueCard[]; hasMore: boolean; openNowUnknown: boolean };

/**
 * Route 128 (filters, `openAt` and sort server-side), else route 121 with the
 * filters applied here. The type chip is re-checked here in both cases.
 */
export async function listVenues(q: VenueQuery): Promise<Attempt<VenueList>> {
  const typeQuery = q.type ? TYPE_QUERY[q.type] : null;
  const localType = !!q.type && !typeQuery;
  const appPath = withQs("/v1/venues", {
    city: q.city,
    q: q.q,
    ...(typeQuery ?? {}),
    openAt: q.openNow ? new Date().toISOString() : undefined,
    sort: q.sort === "events" ? "events_this_week" : "rating",
    // A chip filtered only here needs a wider page to fill one.
    limit: appLimit(localType ? APP_MAX_LIMIT : q.limit),
  });
  const publicPath = withQs("/v1/public/venues", { city: q.city, search: q.q, limit: 100 });
  const { res: r, fromApp } = await appThenPublic(appPath, publicPath);
  if (r.status !== "ok") return r;
  const all = listOf(r.data)
    .map(mapVenue)
    .filter((v) => v.id && v.name);
  if (fromApp) {
    const items = q.type ? all.filter((v) => matchesType(v, q.type!)) : all;
    return { status: "ok", data: { items: items.slice(0, q.limit), hasMore: items.length > q.limit || (!localType && hasMore(r.data)), openNowUnknown: false } };
  }
  const city = fold(q.city);
  const text = fold(q.q);
  let items = all
    .filter((v) => !city || fold(v.city) === city)
    .filter((v) => !text || fold(`${v.name} ${v.area ?? ""} ${v.city ?? ""} ${v.musicStyles.join(" ")}`).includes(text))
    .filter((v) => !q.type || matchesType(v, q.type));
  const openNowUnknown = !!q.openNow && items.every((v) => v.openNow === null);
  if (q.openNow && !openNowUnknown) items = items.filter((v) => v.openNow === true);
  if (q.sort === "events") items.sort((a, b) => (b.eventsThisWeek ?? b.eventsThisMonth ?? 0) - (a.eventsThisWeek ?? a.eventsThisMonth ?? 0));
  else items.sort((a, b) => (b.rating?.average ?? 0) - (a.rating?.average ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0));
  return { status: "ok", data: { items: items.slice(0, q.limit), hasMore: items.length > q.limit, openNowUnknown } };
}

/** Route 136 "Best places this week" (already anonymous). */
export async function getBestPlaces(city: string, limit = 3): Promise<Attempt<RankedVenue[]>> {
  const r = await attempt(() => anon(withQs("/v1/discover/places", { city, period: "week", limit })));
  if (r.status !== "ok") return r;
  return { status: "ok", data: listOf(r.data).map(mapRanked).filter((x) => x.venue.id && x.venue.name).slice(0, limit) };
}

export type VenuePage = { venue: VenueCard; organizer: Organizer | null };

/** Route 129 (+ 28 for the "run by" name: 129 only sends `organizerId`), else 122 (`{ venue, organizer }`). */
export const getVenue = cache(async (id: string): Promise<Attempt<VenuePage>> => {
  const { res: r, fromApp } = await appThenPublic(`/v1/venues/${enc(id)}`, `/v1/public/venues/${enc(id)}`);
  if (r.status !== "ok") return r;
  const data = r.data as Raw;
  let org = data.organizer && typeof data.organizer === "object" && "venue" in data ? mapOrganizer(data.organizer as Raw) : null;
  const venue = mapVenue(unwrap(data, "venue"));
  if (!venue.id) return { status: "notFound" };
  if (fromApp && !org && venue.organizerId) {
    const o = await attempt(() => anon(`/v1/organizers/${enc(venue.organizerId!)}`));
    if (o.status === "ok") {
      const mapped = mapOrganizer(o.data as Raw);
      org = mapped.id && mapped.name ? mapped : null;
    }
  }
  return { status: "ok", data: { venue, organizer: org } };
});

/** Route 130 (upcoming), else 123. */
export async function getVenueEvents(venueId: string, limit = 12): Promise<Attempt<EventCard[]>> {
  const { res: r } = await appThenPublic(withQs(`/v1/venues/${enc(venueId)}/events`, { when: "upcoming", limit: appLimit(limit) }), `/v1/public/venues/${enc(venueId)}/events`);
  if (r.status !== "ok") return r;
  return { status: "ok", data: filterEvents(listOf(r.data).map(mapEvent), { limit }, new Date()).slice(0, limit) };
}

/** Route 157 (already anonymous). */
export async function getVenueReviews(venueId: string, limit = 10): Promise<Attempt<ReviewPage>> {
  const r = await attempt(() => anon(withQs(`/v1/venues/${enc(venueId)}/reviews`, { limit })));
  if (r.status !== "ok") return r;
  return { status: "ok", data: mapReviews(r.data) };
}

/** Route 132 (needs the anonymous mode of § C.1). */
export async function getVenueMedia(venueId: string, limit = 24): Promise<Attempt<MediaItem[]>> {
  if (!hasKey()) return { status: "missing" };
  const r = await attempt(() => anon(withQs(`/v1/venues/${enc(venueId)}/media`, { limit })));
  if (r.status !== "ok") return r;
  return { status: "ok", data: listOf(r.data).map(mapMedia).filter((m): m is MediaItem => !!m) };
}

// ---------------------------------------------------------------------------
// Organizers (28, 32, 223 / 118, 125)
// ---------------------------------------------------------------------------

export type OrganizerPage = { organizer: Organizer; fromFallback: boolean };

/**
 * Route 28. Without it there is no public organizer route: the profile is read
 * from one of its events (125 → 118).
 */
export const getOrganizer = cache(async (id: string): Promise<Attempt<OrganizerPage>> => {
  if (hasKey()) {
    const r = await attempt(() => anon(`/v1/organizers/${enc(id)}`));
    if (r.status === "notFound") return r;
    if (r.status === "ok") {
      const organizer = mapOrganizer(r.data as Raw);
      if (organizer.id) return { status: "ok", data: { organizer, fromFallback: false } };
    }
  }
  const evs = await attempt(() => pub(withQs(`/v1/public/organizers/${enc(id)}/events`, { limit: 1 })));
  if (evs.status !== "ok") return evs;
  const first = listOf(evs.data)[0];
  const eventId = typeof first?.id === "string" ? first.id : null;
  if (!eventId) return { status: "notFound" };
  const ev = await getEvent(eventId);
  if (ev.status !== "ok" || !ev.data.organizer?.id) return { status: "notFound" };
  return { status: "ok", data: { organizer: ev.data.organizer, fromFallback: true } };
});

/** Route 32 (`when`, `expand=details`), else 125 (upcoming only: `null` for past). */
export async function getOrganizerEvents(organizerId: string, when: "upcoming" | "past", limit = 12): Promise<EventCard[] | null> {
  const appPath = withQs(`/v1/organizers/${enc(organizerId)}/events`, { when, expand: "details", limit: appLimit(limit) });
  const { res: r } = await appThenPublic(appPath, when === "upcoming" ? withQs(`/v1/public/organizers/${enc(organizerId)}/events`, { limit }) : null);
  if (r.status !== "ok") return when === "past" ? null : [];
  const items = listOf(r.data).map(mapEvent).filter((e) => e.id && e.title);
  if (when === "past") return items.sort((a, b) => (b.startsAt ?? "").localeCompare(a.startsAt ?? "")).slice(0, limit);
  return filterEvents(items, { limit }, new Date()).slice(0, limit);
}

/** Route 223 "Where they play"; `null` when the route is not deployed. */
export async function getOrganizerVenues(organizerId: string): Promise<PlayedVenue[] | null> {
  if (!hasKey()) return null;
  const r = await attempt(() => anon(`/v1/organizers/${enc(organizerId)}/venues`));
  if (r.status !== "ok") return null;
  return listOf(r.data).map(mapPlayedVenue).filter((v): v is PlayedVenue => !!v);
}
