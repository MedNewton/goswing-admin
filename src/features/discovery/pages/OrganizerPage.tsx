import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { Avatar } from "@/ui";
import { SITE_URL, organizerDeepLink } from "../config";
import { getOrganizerEvents, getOrganizerVenues, type OrganizerPage as OrganizerData } from "../data";
import { eventHref, jsonLd, ratingText, venueHref } from "../format";
import type { EventCard as Ev, PlayedVenue } from "../types";
import { AppActionButton } from "../components/AppHandoff";
import { Crumbs, Panel, Pill, Wrap } from "../components/Blocks";
import { EventCard } from "../components/EventCards";
import { Photo } from "../components/Photo";
import { ShareButton } from "../components/ShareButton";

/** "Where they play" from the events when route 223 is not available. */
function venuesFromEvents(events: Ev[]): PlayedVenue[] {
  const seen = new Map<string, PlayedVenue>();
  for (const e of events) {
    if (!e.venueName) continue;
    const k = e.venueId ?? e.venueName;
    if (!seen.has(k)) seen.set(k, { id: e.venueId, slug: e.venueSlug, name: e.venueName, area: e.venueArea, city: e.venueCity, registered: e.venueRegistered && !!e.venueId });
  }
  return [...seen.values()].slice(0, 6);
}

export async function OrganizerPage({ data, path }: { data: OrganizerData; path: string }) {
  const o = data.organizer;
  const [locale, t, te] = await Promise.all([getLocale(), getT("organizerPage"), getT("explore")]);
  const [next, past, played] = await Promise.all([getOrganizerEvents(o.id, "upcoming", 12), getOrganizerEvents(o.id, "past", 6), getOrganizerVenues(o.id)]);
  const upcoming = next ?? [];
  const venues = played ?? venuesFromEvents([...upcoming, ...(past ?? [])]);
  const key = o.slug ?? o.id;
  const meta = [
    o.tagline ?? (o.specialties.length ? o.specialties.slice(0, 2).join(", ") : null),
    o.city,
    o.followerCount ? t("followers", { count: o.followerCount }) : null,
    o.eventCount ? t("eventsHosted", { count: o.eventCount }) : null,
    o.establishedYear ? t("since", { year: o.establishedYear }) : null,
  ].filter(Boolean);
  const ld = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: o.name,
    url: `${SITE_URL}${path}`,
    logo: o.logoUrl ?? undefined,
    description: o.about.slice(0, 500) || undefined,
    aggregateRating: o.avgRating && o.reviewCount ? { "@type": "AggregateRating", ratingValue: o.avgRating.toFixed(1), reviewCount: o.reviewCount, bestRating: 5, worstRating: 1 } : undefined,
  };

  return (
    <div className="flex flex-col gap-10 pb-20 pt-6 sm:pt-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Wrap className="flex flex-col gap-6">
        <Crumbs items={[{ label: te("crumbHome"), href: "/" }, { label: t("crumbExplore"), href: "/events" }, { label: o.name }]} />
        <div className="flex flex-col gap-5 rounded-[32px] bg-surface p-6 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:flex-row sm:items-center sm:p-9">
          <Avatar name={o.name} src={o.logoUrl} size={96} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Pill tone="brand">{t("badge")}</Pill>
              {o.isVerified ? (
                <Pill tone="success">
                  <BadgeCheck size={14} aria-hidden className="inline" /> {t("verified")}
                </Pill>
              ) : null}
            </div>
            <h1 className="m-0 text-[32px] font-extrabold leading-none tracking-[-0.04em] sm:text-[48px]">{o.name}</h1>
            {meta.length ? <p className="m-0 text-[15px] text-muted sm:text-base">{meta.join(" · ")}</p> : null}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <AppActionButton intent="follow" name={o.name} deepLink={organizerDeepLink(key, "follow")} variant="primary" size="lg">
              {t("follow")}
            </AppActionButton>
            <ShareButton url={organizerDeepLink(key)} title={o.name} dialogTitle={t("shareDialog")} />
          </div>
        </div>
      </Wrap>

      <Wrap className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-10">
          <section className="flex flex-col gap-4">
            <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.02em]">{t("upcoming")}</h2>
            {upcoming.length === 0 ? (
              <p className="m-0 rounded-card bg-surface px-6 py-8 text-center text-sm text-muted">{t("noUpcoming")}</p>
            ) : (
              <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))]">
                {upcoming.map((e) => (
                  <EventCard key={e.id} event={e} compact subtitle={e.venueName ? t("at", { venue: e.venueName }) : null} />
                ))}
              </div>
            )}
          </section>
          {past !== null ? (
            <section className="flex flex-col gap-4">
              <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.02em]">{t("past")}</h2>
              {past.length === 0 ? (
                <p className="m-0 text-sm text-muted">{t("noPast")}</p>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {past.map((e) => (
                    <li key={e.id}>
                      <Link href={eventHref(e)} className="flex items-center gap-4 rounded-[22px] bg-surface p-3 text-ink no-underline shadow-[0_4px_16px_rgba(20,18,31,0.05)] hover:text-ink hover:shadow-[var(--shadow-pop)]">
                        <Photo src={e.imageUrl} seed={e.id} className="size-16 shrink-0 rounded-tile" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <b className="truncate">{e.title}</b>
                          <span className="truncate text-[13px] text-muted">{[e.startsAt ? formatDate(e.startsAt, "dayShort", locale) : null, e.venueName].filter(Boolean).join(" · ")}</span>
                        </span>
                        {e.rating ? (
                          <span className="shrink-0 text-sm font-extrabold" aria-label={t("ratingAria", { rating: ratingText(e.rating.average, locale) })}>
                            <span aria-hidden className="text-[#C98A00]">★</span> {ratingText(e.rating.average, locale)}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>

        <aside className="flex flex-col gap-5">
          <Panel as="div">
            <h2 className="m-0 mb-3 text-[22px] font-extrabold">{t("about")}</h2>
            {o.about ? <p className="m-0 whitespace-pre-line text-[15px] leading-[1.7] text-ink-2">{o.about}</p> : <p className="m-0 text-muted">{t("noAbout")}</p>}
            {o.specialties.length ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {o.specialties.map((s) => (
                  <Pill key={s} tone="brand">
                    {s}
                  </Pill>
                ))}
              </div>
            ) : null}
          </Panel>
          {venues.length ? (
            <Panel as="div">
              <h2 className="m-0 mb-3 text-[22px] font-extrabold">{t("wherePlay")}</h2>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {venues.map((v) => {
                  const href = v.registered && v.id ? venueHref({ id: v.id, slug: v.slug }) : null;
                  const body = (
                    <>
                      <b className="truncate">{v.name}</b>
                      <span className="truncate text-[13px] text-muted">{href ? [v.area, v.city].filter(Boolean).join(" · ") : t("notOnGooSwing")}</span>
                    </>
                  );
                  return (
                    <li key={v.id ?? v.name}>
                      {href ? (
                        <Link href={href} className="flex min-h-11 flex-col justify-center rounded-[14px] px-3 py-2 text-ink no-underline hover:bg-bg hover:text-ink">
                          {body}
                        </Link>
                      ) : (
                        <span className="flex min-h-11 flex-col justify-center px-3 py-2">{body}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}
          {o.avgRating && o.reviewCount ? (
            <div className="flex items-center gap-4 rounded-card bg-ink p-6 text-white">
              <span className="text-[40px] font-extrabold leading-none" aria-label={t("ratingAria", { rating: ratingText(o.avgRating, locale) })}>
                {ratingText(o.avgRating, locale)} <span aria-hidden className="text-[#F5B700]">★</span>
              </span>
              <span className="text-sm text-[#CFCBDD]">{t("ratingFrom", { count: o.reviewCount })}</span>
            </div>
          ) : null}
        </aside>
      </Wrap>
    </div>
  );
}
