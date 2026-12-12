import { ArrowUpRight, Heart } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/define";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { Avatar, ButtonLink, Notice } from "@/ui";
import { LEGAL, SITE_URL, directionsUrl, eventDeepLink, organizerDeepLink } from "../config";
import { getOrganizerSummary, getSimilarEvents, getVenue, getVoteList, type EventPage as EventData } from "../data";
import { isLive, isPast, jsonLd, organizerHref, priceLabel, ratingText, venueHref, venueLine, whenLabel, type ExploreT } from "../format";
import type { EventCard as Ev, Organizer, TicketTier, VenueCard } from "../types";
import { AppActionButton } from "../components/AppHandoff";
import { Crumbs, Panel, Pill, Wrap } from "../components/Blocks";
import { EventCard } from "../components/EventCards";
import { LocationArt } from "../components/MapArt";
import { Photo } from "../components/Photo";
import { rich } from "../components/Rich";
import { ShareButton } from "../components/ShareButton";
import { AppQrCard, StickyBookBar, TicketPanel } from "../components/TicketPanel";

type T = Awaited<ReturnType<typeof getT<"eventPage">>>;
const label = "text-[13px] font-extrabold uppercase tracking-[0.06em] text-muted";

function timeRange(e: Ev, locale: Locale) {
  if (!e.startsAt) return "";
  const start = formatDate(e.startsAt, "time", locale);
  return e.endsAt ? `${start} – ${formatDate(e.endsAt, "time", locale)}` : start;
}

function dressLabel(code: string | null, t: T) {
  if (!code) return null;
  const key = `dress_${code.toLowerCase().replace(/[\s-]+/g, "_")}`;
  const v = t(key as Parameters<T>[0]);
  return v === key ? code : v;
}

/** schema.org Event (spec: structured data for SEO). */
function eventJsonLd(e: Ev, tiers: TicketTier[] | null, organizer: { name: string | null; url: string | null }, url: string) {
  const address = [e.venueAddress, e.venuePostalCode, e.venueCity].filter(Boolean).join(", ");
  const onSale = (tiers ?? []).filter((x) => x.isOnSale);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    description: e.description.slice(0, 500) || undefined,
    startDate: e.startsAt ?? undefined,
    endDate: e.endsAt ?? undefined,
    doorTime: e.doorsOpenAt ?? undefined,
    eventStatus: e.status === "cancelled" ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: e.imageUrl ? [e.imageUrl] : undefined,
    url,
    typicalAgeRange: e.minAge ? `${e.minAge}-` : undefined,
    location: e.venueName
      ? {
          "@type": "Place",
          name: e.venueName,
          address: address ? { "@type": "PostalAddress", streetAddress: e.venueAddress ?? undefined, postalCode: e.venuePostalCode ?? undefined, addressLocality: e.venueCity ?? undefined, addressCountry: e.venueCountry ?? undefined } : undefined,
          geo: e.lat !== null && e.lng !== null ? { "@type": "GeoCoordinates", latitude: e.lat, longitude: e.lng } : undefined,
        }
      : undefined,
    organizer: organizer.name ? { "@type": "Organization", name: organizer.name, url: organizer.url ?? undefined } : undefined,
    offers: onSale.length
      ? onSale.map((x) => ({
          "@type": "Offer",
          name: x.name,
          price: (x.priceCents / 100).toFixed(2),
          priceCurrency: x.currency,
          availability: x.seatsAvailable === 0 ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
          url,
        }))
      : undefined,
  };
}

export async function EventPage({ data, canonicalPath }: { data: EventData; canonicalPath: string }) {
  const { event: e, tiers } = data;
  const [locale, t, te] = await Promise.all([getLocale(), getT("eventPage"), getT("explore")]);
  const tx = te as unknown as ExploreT;
  const music = e.musicMode === "suggest" || e.musicMode === "vote" || e.musicMode === "both" || e.voteListOpen;
  const [summary, venueRes, votes, similar] = await Promise.all([
    e.organizerId ? getOrganizerSummary(e.organizerId) : Promise.resolve(null),
    e.venueId && e.venueRegistered ? getVenue(e.venueId) : Promise.resolve(null),
    music ? getVoteList(e.id) : Promise.resolve(null),
    getSimilarEvents(e.id, 3),
  ]);
  const organizer: Partial<Organizer> | null = data.organizer || summary ? { ...(data.organizer ?? {}), ...(summary ?? {}) } : null;
  const venue: VenueCard | null = venueRes?.status === "ok" ? venueRes.data.venue : null;
  const orgName = e.organizerName ?? organizer?.name ?? null;
  const orgHref = e.organizerId ? organizerHref({ id: e.organizerId, slug: e.organizerSlug ?? organizer?.slug ?? null }) : null;
  const vHref = e.venueId && e.venueRegistered ? venueHref({ id: e.venueId, slug: e.venueSlug ?? venue?.slug ?? null }) : null;
  const key = e.slug ?? e.id;
  const shareUrl = eventDeepLink(key);
  const url = `${SITE_URL}${canonicalPath}`;
  const past = isPast(e);
  const cancelled = e.status === "cancelled";
  const live = isLive(e);
  const bookable = !past && !cancelled && !!tiers?.some((x) => x.isOnSale && x.seatsAvailable !== 0);
  const whenText = whenLabel(e.startsAt, locale, tx);
  const fromPrice = priceLabel(e, locale, tx);
  const dress = dressLabel(e.dressCode ?? venue?.dressCode ?? null, t);
  const idRequired = e.idRequired ?? venue?.idRequired ?? null;
  const minAge = e.minAge ?? venue?.minAge ?? null;
  const directions = directionsUrl({ lat: e.lat, lng: e.lng, name: e.venueName, address: e.venueAddress, city: e.venueCity });
  const tags = [...new Set([...e.partyTypes, ...e.musicStyles, ...e.tags])].slice(0, 4);

  const by = orgName ? (orgHref ? <Link href={orgHref} className="font-extrabold">{orgName}</Link> : <b>{orgName}</b>) : null;
  const at = e.venueName ? (vHref ? <Link href={vHref} className="font-extrabold">{e.venueName}</Link> : <b>{e.venueName}</b>) : null;
  const byline = by && at && orgName !== e.venueName ? rich(t, "byAt", { organizer: by, venue: at }) : by ? rich(t, "by", { organizer: by }) : at ? rich(t, "at", { venue: at }) : null;

  return (
    <div className="flex flex-col gap-14 pb-28 pt-6 sm:pt-8 lg:pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(eventJsonLd(e, tiers, { name: orgName, url: orgHref ? `${SITE_URL}${orgHref}` : null }, url)) }} />
      <Wrap className="flex flex-col gap-6 sm:gap-8">
        <Crumbs items={[{ label: te("crumbHome"), href: "/" }, { label: t("crumbExplore"), href: "/events" }, { label: e.title }]} />
        {cancelled ? (
          <Notice tone="danger" title={t("cancelledTitle")}>
            {t("cancelledBody")}
          </Notice>
        ) : past ? (
          <Notice tone="info" title={t("pastTitle")} actions={<ButtonLink href="/events" variant="secondary" size="sm">{t("seeEvents")}</ButtonLink>}>
            {t("pastBody")}
          </Notice>
        ) : null}

        <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
          {/* MAIN COLUMN */}
          <div className="flex min-w-0 flex-col gap-6">
            <Photo src={e.imageUrl} alt={e.title} seed={e.id} priority className="h-[260px] rounded-[28px] sm:h-[420px]">
              <span className="absolute left-[18px] top-[18px] flex max-w-[calc(100%-140px)] flex-wrap gap-2">
                {whenText ? <Pill tone="white">{whenText}</Pill> : null}
                {live ? <Pill tone="live">{te("liveNow")}</Pill> : e.voteListOpen && !past ? <Pill tone="live">{t("liveVoteOpen")}</Pill> : null}
              </span>
              <span className="absolute right-[18px] top-[18px] flex gap-2">
                <AppActionButton
                  intent="save"
                  name={e.title}
                  deepLink={eventDeepLink(key, { action: "save" })}
                  unstyled
                  ariaLabel={t("saveEvent")}
                  className="flex size-11 items-center justify-center rounded-full border-none bg-white text-ink shadow-[0_2px_8px_rgba(20,18,31,0.15)] hover:bg-bg"
                >
                  <Heart size={18} aria-hidden />
                </AppActionButton>
                <ShareButton url={shareUrl} title={e.title} dialogTitle={t("shareDialog")} variant="icon" className="size-11 bg-white text-ink shadow-[0_2px_8px_rgba(20,18,31,0.15)]" />
              </span>
            </Photo>

            <div className="flex flex-col gap-2.5">
              {tags.length || minAge ? (
                <div className="flex flex-wrap gap-2">
                  {tags.map((x) => (
                    <Pill key={x} tone="brand">
                      {x}
                    </Pill>
                  ))}
                  {minAge ? <Pill tone="outline">{t("ageMin", { age: minAge })}</Pill> : null}
                </div>
              ) : null}
              <h1 className="m-0 text-[36px] font-extrabold leading-none tracking-[-0.04em] sm:text-[56px]">{e.title}</h1>
              {byline ? <p className="m-0 text-[17px] text-muted">{byline}</p> : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Fact title={t("when")} main={e.startsAt ? formatDate(e.startsAt, "day", locale) : "—"} sub={[timeRange(e, locale), e.doorsOpenAt ? t("doorsOpen", { time: formatDate(e.doorsOpenAt, "time", locale) }) : null].filter(Boolean).join(" · ")} />
              <Fact title={t("where")} main={e.venueName ?? "—"} sub={[e.venueArea, e.venueCity].filter(Boolean).join(" · ")} />
              <Fact title={t("doorPolicy")} main={dress ?? t("noDressCode")} sub={[idRequired ? t("idRequired") : null, minAge ? t("ageMin", { age: minAge }) : t("allAges")].filter(Boolean).join(" · ")} />
            </div>

            {!past && !cancelled ? (
              <Panel as="div" className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-extrabold">{e.attendeeCount ? t("goingTotal", { count: e.attendeeCount }) : t("beFirst")}</span>
                  <span className="text-sm text-muted">{t("goingBody")}</span>
                </div>
                <AppActionButton intent="friends" name={e.title} deepLink={eventDeepLink(key)} variant="secondary" size="lg" className="shrink-0">
                  {t("openInApp")}
                </AppActionButton>
              </Panel>
            ) : null}

            <Panel>
              <h2 className="m-0 mb-2.5 text-[22px] font-extrabold">{t("about")}</h2>
              {e.description ? (
                <div className="flex flex-col gap-3 text-base leading-[1.7] text-ink-2">
                  {e.description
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
            </Panel>

            {music && !past && !cancelled ? (
              <div className="grid items-center gap-6 rounded-[28px] bg-ink p-6 text-white sm:p-7 md:grid-cols-2">
                <div className="flex flex-col gap-3">
                  <span className="self-start rounded-full bg-live-soft px-3 py-1.5 text-[13px] font-extrabold text-live-ink">{t("musicBadge")}</span>
                  <h2 className="m-0 text-[26px] font-extrabold leading-tight">{t("musicTitle")}</h2>
                  <p className="m-0 leading-relaxed text-[#CFCBDD]">{e.musicMode === "vote" ? t("musicBodyVote") : t("musicBodySuggest")}</p>
                  <AppActionButton
                    intent={e.musicMode === "vote" || e.voteListOpen ? "vote" : "suggest"}
                    name={e.title}
                    deepLink={eventDeepLink(key, { action: e.musicMode === "vote" || e.voteListOpen ? "vote" : "suggest" })}
                    unstyled
                    className="inline-flex h-12 items-center self-start rounded-full border-none bg-live px-[22px] font-[inherit] text-[15px] font-extrabold text-white hover:bg-live-ink"
                  >
                    {e.musicMode === "vote" || e.voteListOpen ? t("voteCta") : t("suggestCta")}
                  </AppActionButton>
                </div>
                {votes ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-[13px] font-extrabold text-[#CFCBDD]">{votes.title ?? t("voteTop")}</span>
                    {votes.items.slice(0, 3).map((v, i) => (
                      <div key={v.id} className="flex items-center gap-3 rounded-2xl bg-ink-2 px-3 py-2.5">
                        <span className="w-[18px] font-extrabold text-[#CFCBDD]">{i + 1}</span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-extrabold">{v.title}</span>
                          <span className="truncate text-xs text-[#CFCBDD]">{v.artistName}</span>
                        </span>
                        <span className="shrink-0 font-extrabold text-[#C9BCFF]" aria-label={t("votes", { count: v.voteCount })}>
                          ▲ {v.voteCount}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <Panel>
              <h2 className="m-0 mb-3.5 text-[22px] font-extrabold">{t("location")}</h2>
              <LocationArt label={t("mapOf", { venue: e.venueName ?? e.title })} className="h-[200px] rounded-[20px]" />
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-extrabold">{e.venueName ?? "—"}</div>
                  <div className="text-sm text-muted">{[e.venueAddress, e.venuePostalCode, e.venueArea ?? e.venueCity].filter(Boolean).join(" · ") || t("addressSoon")}</div>
                </div>
                {directions ? (
                  <ButtonLink href={directions} external variant="secondary" size="lg" iconRight={<ArrowUpRight size={16} aria-hidden />}>
                    {t("directions")}
                  </ButtonLink>
                ) : null}
              </div>
            </Panel>

            <div className="grid gap-4 md:grid-cols-2">
              {orgName ? (
                <Panel as="div" className="flex flex-col gap-3.5 p-5 sm:p-5">
                  <div className="flex items-center gap-3.5">
                    <Avatar name={orgName} src={organizer?.logoUrl ?? undefined} size={56} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold uppercase text-muted">{t("organizer")}</div>
                      <div className="truncate font-extrabold">{orgName}</div>
                      {organizer?.followerCount ? <div className="text-[13px] text-muted">{t("followers", { count: organizer.followerCount })}</div> : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {e.organizerId ? (
                      <AppActionButton intent="follow" name={orgName} deepLink={organizerDeepLink(e.organizerSlug ?? e.organizerId, "follow")} variant="primary">
                        {t("follow")}
                      </AppActionButton>
                    ) : null}
                    {orgHref ? (
                      <ButtonLink href={orgHref} variant="secondary">
                        {t("viewPage")}
                      </ButtonLink>
                    ) : null}
                  </div>
                </Panel>
              ) : null}
              {e.venueName ? (
                <Panel as="div" className="flex flex-col gap-3.5 p-5 sm:p-5">
                  <div className="flex items-center gap-3.5">
                    <Photo src={venue?.logoUrl ?? venue?.coverImageUrl} seed={e.venueId ?? e.venueName} className="size-14 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold uppercase text-muted">{t("venue")}</div>
                      <div className="truncate font-extrabold">{e.venueName}</div>
                      <div className="truncate text-[13px] text-muted">
                        {venue ? [venue.rating ? `★ ${ratingText(venue.rating.average, locale)}` : null, venueLine(venue, locale, tx)].filter(Boolean).join(" · ") : vHref ? [e.venueArea, e.venueCity].filter(Boolean).join(" · ") : t("notOnGooSwing")}
                      </div>
                    </div>
                  </div>
                  {vHref ? (
                    <ButtonLink href={vHref} variant="secondary" className="self-start">
                      {t("viewVenue")}
                    </ButtonLink>
                  ) : null}
                </Panel>
              ) : null}
            </div>

            <Panel>
              <h2 className="m-0 mb-3 text-[22px] font-extrabold">{t("goodToKnow")}</h2>
              <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed text-ink-2 marker:text-brand">
                <li>{t("gtkQr")}</li>
                <li>
                  {organizer?.refundPolicy
                    ? t("gtkRefunds", { policy: organizer.refundPolicy })
                    : rich(t, "gtkRefundsDefault", { link: <Link href={LEGAL.refunds}>{t("refundsLink")}</Link> })}
                </li>
                <li>{t("gtkDoor")}</li>
                <li>{rich(t, "gtkQuestions", { link: <Link href="/help">{t("helpCenter")}</Link> })}</li>
              </ul>
            </Panel>
          </div>

          {/* TICKETS */}
          <aside id="tickets" aria-label={t("tickets")} className="flex scroll-mt-24 flex-col gap-4 rounded-card bg-surface p-5 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-6 lg:sticky lg:top-24">
            {bookable && tiers ? (
              <TicketPanel tiers={tiers} eventKey={key} eventTitle={e.title} whenText={whenText} maxTicketsPerOrder={e.maxTicketsPerOrder} />
            ) : (
              <>
                <h2 className="m-0 text-2xl font-extrabold tracking-[-0.02em]">{t("tickets")}</h2>
                <p className="m-0 text-sm text-muted">{cancelled ? t("cancelledTitle") : past ? t("pastTitle") : tiers === null ? t("ticketsError") : t("noTickets")}</p>
              </>
            )}
            <AppQrCard deepLink={eventDeepLink(key)} />
          </aside>
        </div>
      </Wrap>

      {similar.length ? (
        <Wrap className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-extrabold tracking-[0.08em] text-live-ink">{t("similarEyebrow")}</span>
            <h2 className="m-0 text-[28px] font-extrabold tracking-[-0.03em] sm:text-[36px]">{t("similarTitle")}</h2>
          </div>
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr))]">
            {similar.map((s) => (
              <EventCard key={s.id} event={s} compact />
            ))}
          </div>
        </Wrap>
      ) : null}

      {bookable ? <StickyBookBar targetId="tickets" label={t("chooseTickets")} priceText={fromPrice} /> : null}
    </div>
  );
}

function Fact({ title, main, sub }: { title: string; main: ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 rounded-[28px] bg-surface p-[18px] shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
      <div className={label}>{title}</div>
      <div className="mt-1.5 truncate text-[17px] font-extrabold">{main}</div>
      {sub ? <div className="mt-0.5 text-sm text-muted">{sub}</div> : null}
    </div>
  );
}

export function eventMetaDescription(e: Ev, locale: Locale, t: T, tx: ExploreT) {
  const when = e.startsAt ? `${formatDate(e.startsAt, "day", locale)} · ${formatDate(e.startsAt, "time", locale)}` : "";
  const base = t("metaDesc", { title: e.title, when, venue: e.venueName ?? e.venueCity ?? "GooSwing" });
  const price = priceLabel(e, locale, tx);
  return price ? `${base} ${price}.` : base;
}
