import { ArrowUpRight, Globe, Instagram, Phone } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/define";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { ButtonLink, EmptyState, Notice, cn } from "@/ui";
import { SITE_URL, directionsUrl, venueDeepLink } from "../config";
import { getVenueEvents, getVenueMedia, getVenueReviews, type VenuePage as VenueData } from "../data";
import { amenityLabel, jsonLd, openStatus, ratingText, venueLine, venueTypeLabel, type ExploreT } from "../format";
import type { OpeningHours, VenueCard } from "../types";
import { AppActionButton } from "../components/AppHandoff";
import { Crumbs, Panel, Pill, Wrap } from "../components/Blocks";
import { EventCard } from "../components/EventCards";
import { LocationArt } from "../components/MapArt";
import { Photo } from "../components/Photo";
import { ShareButton } from "../components/ShareButton";

export type VenueTab = "events" | "about" | "reviews" | "photos";
export const VENUE_TABS: VenueTab[] = ["events", "about", "reviews", "photos"];

type T = Awaited<ReturnType<typeof getT<"venuePage">>>;

/** Display order Monday → Sunday; `day` is 0 = Sunday (Google Places convention). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const SCHEMA_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function dayName(day: number, locale: Locale) {
  // 2024-01-07 was a Sunday.
  const d = new Date(Date.UTC(2024, 0, 7 + day, 12));
  const s = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { weekday: "long", timeZone: "UTC" }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function schemaType(raw: string | null) {
  const v = (raw ?? "").toLowerCase();
  if (["club", "nightclub", "discotheque"].includes(v)) return "NightClub";
  if (["bar", "pub", "lounge", "rooftop", "taverne", "guinguette"].includes(v)) return "BarOrPub";
  if (["restaurant", "brasserie", "bistro"].includes(v)) return "Restaurant";
  if (v === "cafe") return "CafeOrCoffeeShop";
  if (v === "concert_hall") return "MusicVenue";
  return "LocalBusiness";
}

/** schema.org NightClub / BarOrPub / LocalBusiness. */
function venueJsonLd(v: VenueCard, url: string) {
  const hours = v.openingHours;
  return {
    "@context": "https://schema.org",
    "@type": schemaType(v.venueType),
    name: v.name,
    description: v.description.slice(0, 500) || undefined,
    url,
    image: v.coverImageUrl ? [v.coverImageUrl] : undefined,
    logo: v.logoUrl ?? undefined,
    telephone: v.phone ?? undefined,
    sameAs: [v.websiteUrl, v.instagramHandle ? `https://www.instagram.com/${v.instagramHandle.replace(/^@/, "")}` : null].filter(Boolean),
    priceRange: v.priceLevel ? "€".repeat(v.priceLevel) : undefined,
    address: v.addressLine1 || v.city ? { "@type": "PostalAddress", streetAddress: v.addressLine1 ?? undefined, postalCode: v.postalCode ?? undefined, addressLocality: v.city ?? undefined, addressCountry: v.countryCode ?? undefined } : undefined,
    geo: v.lat !== null && v.lng !== null ? { "@type": "GeoCoordinates", latitude: v.lat, longitude: v.lng } : undefined,
    aggregateRating: v.rating && v.rating.count > 0 ? { "@type": "AggregateRating", ratingValue: v.rating.average.toFixed(1), reviewCount: v.rating.count, bestRating: 5, worstRating: 1 } : undefined,
    openingHoursSpecification: hours.length ? hours.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: SCHEMA_DAYS[h.day], opens: h.opens, closes: h.closes })) : undefined,
  };
}

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span aria-hidden className="inline-flex gap-0.5 text-[#C98A00]" style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= Math.round(value) ? "" : "text-line"}>
          ★
        </span>
      ))}
    </span>
  );
}

export async function VenuePage({ data, tab, path }: { data: VenueData; tab: VenueTab; path: string }) {
  const { venue: v, organizer } = data;
  const [locale, t, te] = await Promise.all([getLocale(), getT("venuePage"), getT("explore")]);
  const tx = te as unknown as ExploreT;
  const status = openStatus(v, locale, tx);
  const line = venueLine(v, locale, tx);
  const tags = [...new Set([venueTypeLabel(v.venueType, tx), ...v.musicStyles, ...v.partyTypes].filter((x): x is string => !!x))].slice(0, 6);
  const directions = directionsUrl({ lat: v.lat, lng: v.lng, name: v.name, address: v.addressLine1, city: v.city });
  const key = v.slug ?? v.id;
  const tabHref = (x: VenueTab) => (x === "events" ? path : `${path}?tab=${x}`);

  return (
    <div className="flex flex-col gap-10 pb-20 pt-6 sm:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(venueJsonLd(v, `${SITE_URL}${path}`)) }} />
      <Wrap className="flex flex-col gap-6">
        <Crumbs items={[{ label: te("crumbHome"), href: "/" }, { label: t("crumbExplore"), href: "/venues" }, { label: v.name }]} />

        {/* HERO */}
        <div className="relative overflow-hidden rounded-[32px]">
          <Photo src={v.coverImageUrl} alt={v.name} seed={v.id} priority className="h-[300px] sm:h-[380px]" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 bg-[linear-gradient(180deg,rgba(14,11,22,0)_0%,rgba(14,11,22,0.85)_55%)] px-5 pb-6 pt-20 text-white sm:px-9 sm:pb-8">
            <div className="flex flex-wrap gap-2">
              {v.rating ? (
                <Pill tone="white">
                  <span aria-hidden className="text-[#C98A00]">★</span> {ratingText(v.rating.average, locale)}
                  <span className="sr-only">{te("rating", { rating: ratingText(v.rating.average, locale) })}</span>
                </Pill>
              ) : null}
              {status ? <Pill tone={status.open ? "success" : "white"}>{status.label}</Pill> : null}
            </div>
            <h1 className="m-0 text-[36px] font-extrabold leading-none tracking-[-0.04em] sm:text-[56px]">{v.name}</h1>
            {line ? <p className="m-0 text-base text-[#E4E1EE] sm:text-[17px]">{line}</p> : null}
          </div>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {tags.length ? (
            <div className="flex flex-wrap gap-2">
              {tags.map((x) => (
                <Pill key={x} tone="brand">
                  {x}
                </Pill>
              ))}
            </div>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <AppActionButton intent="follow" name={v.name} deepLink={venueDeepLink(key, "follow")} variant="primary" size="lg">
              {t("follow")}
            </AppActionButton>
            {directions ? (
              <ButtonLink href={directions} external variant="secondary" size="lg" iconRight={<ArrowUpRight size={16} aria-hidden />}>
                {t("directions")}
              </ButtonLink>
            ) : null}
            <ShareButton url={venueDeepLink(key)} title={v.name} dialogTitle={t("shareDialog")} variant="icon" />
          </div>
        </div>
        {v.followerCount ? <p className="m-0 -mt-2 text-sm text-muted">{t("followers", { count: v.followerCount })}</p> : null}
      </Wrap>

      <Wrap className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <nav aria-label={t("tabs")} className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:self-start sm:rounded-full sm:bg-surface sm:p-1.5 sm:shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
            {VENUE_TABS.map((x) => (
              <Link
                key={x}
                href={tabHref(x)}
                scroll={false}
                aria-current={tab === x ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 shrink-0 items-center rounded-full px-[22px] text-[15px] font-extrabold no-underline",
                  tab === x ? "bg-ink text-white hover:text-white" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                )}
              >
                {t(x === "events" ? "tabEvents" : x === "about" ? "tabAbout" : x === "reviews" ? "tabReviews" : "tabPhotos")}
              </Link>
            ))}
          </nav>
          {tab === "events" ? <EventsTab v={v} t={t} /> : tab === "about" ? <AboutTab v={v} t={t} tx={tx} locale={locale} organizerName={organizer?.name ?? null} /> : tab === "reviews" ? <ReviewsTab v={v} t={t} locale={locale} /> : <PhotosTab v={v} t={t} />}
        </div>

        {/* SIDEBAR */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-24">
          <Panel as="div" id="directions">
            <h2 className="m-0 mb-3.5 text-[22px] font-extrabold">{t("findIt")}</h2>
            <LocationArt label={t("mapOf", { name: v.name })} className="h-[180px] rounded-[20px]" />
            <div className="mt-3.5 flex flex-col gap-1">
              <span className="font-extrabold">{[v.addressLine1, v.postalCode, v.area ?? v.city].filter(Boolean).join(" · ") || t("addressSoon")}</span>
              {v.nearestTransit ? <span className="text-sm text-muted">{t("transit", { station: v.nearestTransit })}</span> : null}
            </div>
            {directions ? (
              <ButtonLink href={directions} external variant="secondary" className="mt-3.5 w-full" iconRight={<ArrowUpRight size={16} aria-hidden />}>
                {t("directions")}
              </ButtonLink>
            ) : null}
            {v.websiteUrl || v.instagramHandle || v.phone ? (
              <div className="mt-3.5 flex flex-wrap gap-2 border-t border-line-soft pt-3.5">
                {v.websiteUrl ? (
                  <ButtonLink href={v.websiteUrl} external variant="ghost" size="sm" icon={<Globe size={16} aria-hidden />}>
                    {t("website")}
                  </ButtonLink>
                ) : null}
                {v.instagramHandle ? (
                  <ButtonLink href={`https://www.instagram.com/${encodeURIComponent(v.instagramHandle.replace(/^@/, ""))}`} external variant="ghost" size="sm" icon={<Instagram size={16} aria-hidden />}>
                    {t("instagram")}
                  </ButtonLink>
                ) : null}
                {v.phone ? (
                  <ButtonLink href={`tel:${v.phone.replace(/[^\d+]/g, "")}`} variant="ghost" size="sm" icon={<Phone size={16} aria-hidden />}>
                    {t("call")}
                  </ButtonLink>
                ) : null}
              </div>
            ) : null}
          </Panel>
          <div className="flex flex-col gap-3 rounded-card bg-brand p-6 text-white sm:p-7">
            <h2 className="m-0 text-[22px] font-extrabold">{t("partnerTitle")}</h2>
            <p className="m-0 text-[15px] leading-relaxed text-[#E4DBFF]">{t("partnerBody")}</p>
            <ButtonLink href="/for-venues" variant="light" className="self-start">
              {t("becomePartner")}
            </ButtonLink>
          </div>
        </aside>
      </Wrap>
    </div>
  );
}

async function EventsTab({ v, t }: { v: VenueCard; t: T }) {
  const r = await getVenueEvents(v.id, 12);
  return (
    <section className="flex flex-col gap-4">
      <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.02em]">{t("upcomingAt", { name: v.name })}</h2>
      {r.status !== "ok" ? (
        <Notice tone="warning">{t("eventsError")}</Notice>
      ) : r.data.length === 0 ? (
        <p className="m-0 rounded-card bg-surface px-6 py-8 text-center text-sm text-muted">{t("noUpcoming")}</p>
      ) : (
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))]">
          {r.data.map((e) => (
            <EventCard key={e.id} event={e} compact subtitle={e.organizerName && e.organizerName !== v.name ? e.organizerName : null} />
          ))}
        </div>
      )}
    </section>
  );
}

function hoursFor(day: number, hours: OpeningHours[]) {
  return hours.filter((h) => h.day === day);
}

function AboutTab({ v, t, tx, locale, organizerName }: { v: VenueCard; t: T; tx: ExploreT; locale: Locale; organizerName: string | null }) {
  const facts = [v.minAge ? t("ageMin", { age: v.minAge }) : null, v.idRequired ? t("idRequired") : null, v.dressCode, ...v.amenities.map((a) => amenityLabel(a, tx))].filter((x): x is string => !!x);
  return (
    <div className="flex flex-col gap-5">
      <Panel>
        <h2 className="m-0 mb-3 text-[22px] font-extrabold">{t("aboutTitle", { name: v.name })}</h2>
        {v.description ? (
          <div className="flex flex-col gap-3 text-base leading-[1.7] text-ink-2">
            {v.description
              .split(/\n{2,}/)
              .filter((p) => p.trim())
              .map((p, i) => (
                <p key={i} className="m-0 whitespace-pre-line">
                  {p.trim()}
                </p>
              ))}
          </div>
        ) : (
          <p className="m-0 text-muted">{t("noDescription")}</p>
        )}
        {organizerName && organizerName !== v.name ? <p className="m-0 mt-3 text-sm text-muted">{t("runBy", { name: organizerName })}</p> : null}
        {facts.length ? (
          <>
            <h3 className="m-0 mb-2.5 mt-5 text-[17px] font-extrabold">{t("goodToKnow")}</h3>
            <div className="flex flex-wrap gap-2">
              {facts.map((f) => (
                <Pill key={f} tone="soft">
                  {f}
                </Pill>
              ))}
            </div>
          </>
        ) : null}
      </Panel>
      <Panel>
        <h2 className="m-0 mb-3 text-[22px] font-extrabold">{t("hours")}</h2>
        {v.openingHours.length ? (
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
            {WEEK.map((d) => {
              const h = hoursFor(d, v.openingHours);
              return (
                <div key={d} className="contents">
                  <dt className="font-bold">{dayName(d, locale)}</dt>
                  <dd className={cn("m-0 text-right tabular", h.length ? "text-ink" : "text-muted")}>{h.length ? h.map((x) => `${x.opens} – ${x.closes}`).join(", ") : t("closed")}</dd>
                </div>
              );
            })}
          </dl>
        ) : (
          <p className="m-0 text-muted">{t("hoursUnknown")}</p>
        )}
        {v.openingHoursNote ? <p className="m-0 mt-3 text-sm text-muted">{t("hoursNote", { note: v.openingHoursNote })}</p> : null}
      </Panel>
    </div>
  );
}

async function ReviewsTab({ v, t, locale }: { v: VenueCard; t: T; locale: Locale }) {
  const r = await getVenueReviews(v.id, 10);
  if (r.status !== "ok") return <Notice tone="warning">{t("reviewsError")}</Notice>;
  const rv = r.data;
  const average = rv.average ?? v.rating?.average ?? null;
  const count = rv.count > 0 ? rv.count : (v.rating?.count ?? 0);
  if (!count && !rv.items.length) {
    return (
      <div className="rounded-card bg-surface">
        <EmptyState compact title={t("tabReviews")}>
          {t("noReviews")}
        </EmptyState>
      </div>
    );
  }
  const max = Math.max(1, ...Object.values(rv.breakdown));
  return (
    <div className="flex flex-col gap-5">
      <Panel className="flex flex-col gap-6 sm:flex-row sm:items-center">
        {average !== null ? (
          <div className="flex shrink-0 flex-col items-start gap-1 sm:w-48">
            <span className="text-[56px] font-extrabold leading-none tracking-[-0.04em]">{ratingText(average, locale)}</span>
            <Stars value={average} size={20} />
            <span className="sr-only">{t("starsOutOf", { rating: ratingText(average, locale) })}</span>
            <span className="text-sm text-muted">{t("reviewsFrom", { count })}</span>
          </div>
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {([5, 4, 3, 2, 1] as const).map((s) => (
            <div key={s} className="flex items-center gap-3 text-sm">
              <span className="w-3 font-bold">{s}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={t("starCount", { stars: s, count: rv.breakdown[s] })}>
                <span className="block h-full rounded-full bg-[#C98A00]" style={{ width: `${(rv.breakdown[s] / max) * 100}%` }} />
              </span>
              <span className="w-8 text-right text-muted tabular">{rv.breakdown[s]}</span>
            </div>
          ))}
        </div>
      </Panel>
      {rv.items.map((x) => (
        <Panel key={x.id} as="div" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col">
              <b>{x.authorName || "—"}</b>
              <span className="text-[13px] text-muted">{[x.eventTitle, x.createdAt ? formatDate(x.createdAt, "dayShort", locale) : null].filter(Boolean).join(" · ")}</span>
            </div>
            <Stars value={x.rating} />
            <span className="sr-only">{t("starsOutOf", { rating: x.rating })}</span>
          </div>
          {x.comment ? <p className="m-0 text-[15px] leading-relaxed text-ink-2">{x.comment}</p> : null}
          {x.adminReply ? (
            <p className="m-0 rounded-[16px] bg-bg px-4 py-3 text-sm text-ink-2">
              <b>{t("replyFrom", { name: v.name })}</b> · {x.adminReply}
            </p>
          ) : null}
        </Panel>
      ))}
    </div>
  );
}

async function PhotosTab({ v, t }: { v: VenueCard; t: T }) {
  const r = await getVenueMedia(v.id, 24);
  const items = r.status === "ok" ? r.data.filter((m) => m.mediaType === "image") : [];
  if (r.status === "error") return <Notice tone="warning">{t("photosError")}</Notice>;
  if (!items.length) {
    return (
      <div className="rounded-card bg-surface">
        <EmptyState compact title={t("photosEmpty")}>
          {t("photosApp")}
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((m) => (
        <Photo key={m.id} src={m.thumbnailUrl ?? m.url} alt={m.caption ?? ""} seed={m.id} className="aspect-square rounded-[20px]" />
      ))}
    </div>
  );
}

export function venueMetaDescription(v: VenueCard, t: T, line: string) {
  return line ? t("metaDesc", { name: v.name, line }) : t("metaDescShort", { name: v.name });
}
