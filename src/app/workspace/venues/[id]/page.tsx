import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { reactivateVenue } from "@/features/venues/actions";
import { getTeamPreview, getVenue, getVenueEvents, getVenueGallery, getVenueStats } from "@/features/venues/api";
import { todayIn, weekdayNames, weekRows } from "@/features/venues/hours";
import { EventsSection, Hero, heroLink, MapPreview, Overline, Pill, RatingCard, SectionCard, StatTiles, TeamStrip, type StatTile } from "@/features/venues/PageSections";
import { PhotoCarousel } from "@/features/venues/PhotoCarousel";
import { ReactivateButton } from "@/features/venues/Reactivate";
import { ShareButton } from "@/features/venues/ShareButton";
import { humanizeType, socialUrl, toCategory, websiteLabel } from "@/features/venues/types";
import { addressLine, hasOpenState, OpenState, VenueLogo, VenueStatusBadge } from "@/features/venues/VenueCard";
import { formatNumber, formatRelative } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/ui/cn";
import { Page } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { requireWorkspace } from "@/workspace/guards";
import { NewVenue } from "@/workspace/pending/NewVenue";
import { NoAccess, NotAvailableYet } from "@/workspace/states";

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewVenue ws={ws} />;
  const { id } = await params;
  if (ws.partner.partnerType === "organizer") redirect("/workspace/page");

  const [t, locale, venueR, statsR, eventsR, gallery, team] = await Promise.all([
    getT("wsVenues"),
    getLocale(),
    getVenue(id),
    getVenueStats(id),
    getVenueEvents(id),
    getVenueGallery(id),
    getTeamPreview(),
  ]);
  if (venueR.status === "notFound") notFound();
  if (venueR.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (venueR.status === "missing") return <Page><NotAvailableYet /></Page>;
  if (venueR.status !== "ok")
    return (
      <Page>
        <Notice tone="danger" title={t("loadError")} />
      </Page>
    );

  const v = venueR.data;
  const s = statsR.status === "ok" ? statsR.data : null;
  const tz = v.timezone ?? ws.partner.timezone;
  const n = (x: number | null | undefined) => (x === null || x === undefined ? "—" : formatNumber(x, locale));
  const cat = toCategory(v.venueType);
  const catLabel = cat ? t(`cat_${cat}`) : humanizeType(v.venueType);

  // Rating: all sources (§ I.7 ratingAll), else GooSwing venue reviews.
  const goswing = s?.rating ?? v.rating;
  const head = s?.ratingAll ?? goswing;
  const sources = (s?.ratingSources.length ? s.ratingSources : [...(goswing ? [{ source: "goswing", ...goswing }] : []), ...(v.externalRatings ?? [])]).map((x) => ({
    label: x.source === "goswing" ? "GooSwing" : x.source === "google" ? "Google" : x.source === "tripadvisor" ? "Tripadvisor" : x.source,
    average: x.average,
    count: x.count,
  }));

  const growth = s?.followerGrowthPct30d;
  const tiles: StatTile[] = [
    { label: t("statEvents"), value: n(s?.eventCount), sub: s?.upcomingEventsCount != null ? t("upcomingN", { n: n(s.upcomingEventsCount) }) : "—", tone: "brand" },
    { label: t("statGuests"), value: n(s?.totalAttendees), sub: t("checkedInAllTime"), tone: "success" },
    { label: t("statRating"), value: head ? `${head.average.toFixed(1)} ★` : "—", sub: head ? t("reviewsN", { count: head.count, n: n(head.count) }) : t("noReviews"), tone: "warning" },
    { label: t("statFollowers"), value: n(s?.followerCount ?? v.followerCount), sub: growth != null ? t("growth", { pct: `${growth > 0 ? "+" : ""}${growth.toLocaleString(locale === "fr" ? "fr-FR" : "en-GB")}` }) : "—", tone: "live" },
    { label: t("statVisits"), value: n(s?.pageViews30d), sub: s?.pageViews30d != null ? t("last30") : t("notTracked"), tone: "neutral" },
  ];

  const tags = v.tags ?? [];
  const pillTone = (type: string): "brand" | "live" | "neutral" => (type === "music_style" ? "live" : type === "category" || type === "party_type" ? "brand" : "neutral");
  const today = todayIn(tz);
  const names = weekdayNames(locale);
  // An empty list means "not set yet" (route 231 lists it under `page.missing`), not "closed every day".
  const rows = v.openingHours?.length ? weekRows(v.openingHours) : null;
  const fullAddress = [v.addressLine1, [v.postalCode, v.city].filter(Boolean).join(" "), v.countryCode === "FR" ? t("countryFR") : v.countryCode === "MA" ? t("countryMA") : null].filter(Boolean).join(", ");
  const directions = v.lat !== null && v.lng !== null ? `https://www.google.com/maps/dir/?api=1&destination=${v.lat},${v.lng}` : fullAddress ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.name}, ${fullAddress}`)}` : null;

  const links = [
    v.instagramHandle && { n: "Instagram", h: `@${v.instagramHandle.replace(/^@/, "")}`, url: socialUrl("instagram", v.instagramHandle) },
    v.tiktokHandle && { n: "TikTok", h: `@${v.tiktokHandle.replace(/^@/, "")}`, url: socialUrl("tiktok", v.tiktokHandle) },
    v.facebookHandle && { n: "Facebook", h: v.facebookHandle, url: socialUrl("facebook", v.facebookHandle) },
    v.snapchatHandle && { n: "Snapchat", h: v.snapchatHandle, url: socialUrl("snapchat", v.snapchatHandle) },
    v.youtubeHandle && { n: "YouTube", h: v.youtubeHandle, url: socialUrl("youtube", v.youtubeHandle) },
    v.twitterHandle && { n: "X", h: `@${v.twitterHandle.replace(/^@/, "")}`, url: socialUrl("twitter", v.twitterHandle) },
    v.websiteUrl && { n: t("website"), h: websiteLabel(v.websiteUrl), url: v.websiteUrl },
  ].filter((x): x is { n: string; h: string; url: string } => !!x);

  const teamLine = [
    s?.teamMemberCount != null ? t("membersN", { count: s.teamMemberCount, n: s.teamMemberCount }) : team ? t("membersN", { count: team.count, n: team.count }) : null,
    s?.staffOnTonightCount ? t("staffTonight", { count: s.staffOnTonightCount, n: s.staffOnTonightCount }) : null,
  ].filter(Boolean).join(" · ") || null;

  return (
    <Page>
      {!v.isActive ? (
        <Notice tone="warning" title={t("inactiveTitle")} actions={ws.role === "owner" ? <ReactivateButton action={reactivateVenue.bind(null, v.id)} /> : undefined}>
          {t("inactiveBody")}
        </Notice>
      ) : null}

      <Hero
        top={
          <>
            <Link href="/workspace/venues" className={cn(heroLink, "h-10 bg-white/15 px-3.5 text-[13px] text-white hover:text-white")}>
              ← {t("allVenues")}
            </Link>
            <span className="flex flex-wrap gap-2">
              <ShareButton path={`/venues/${v.id}`} title={v.name} />
              <a href={`/venues/${v.id}`} target="_blank" rel="noreferrer" className={cn(heroLink, "border-[1.5px] border-white/35 text-white hover:text-white")}>
                {t("viewAsGuest")}
              </a>
              <Link href={`/workspace/venues/${v.id}/edit`} className={cn(heroLink, "bg-white px-[18px] text-ink hover:text-ink")}>
                {t("editVenue")}
              </Link>
            </span>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-[18px] pt-4 sm:pt-[30px]">
          <VenueLogo venue={v} size={84} />
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-2.5">
              <h1 className="m-0 min-w-0 break-words text-[30px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[40px]">{v.name}</h1>
              {catLabel ? <span className="whitespace-nowrap rounded-full bg-white/15 px-3 py-[5px] text-[13px] font-extrabold">{catLabel}</span> : null}
              <VenueStatusBadge venue={v} />
            </span>
            <span className="text-[15px] text-[#D8D3E8]">
              {[addressLine(v) || null, v.capacity ? t("capacityN", { n: n(v.capacity) }) : null].filter(Boolean).join(" · ")}
              {hasOpenState(v) ? " · " : ""}
              <OpenState venue={v} locale={locale} timeZone={tz} className="text-[15px] text-[#D8D3E8]" />
            </span>
          </span>
        </div>
        {s ? <StatTiles tiles={tiles} /> : null}
      </Hero>

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        <SectionCard>
          <Overline>{t("aboutCaps")}</Overline>
          {v.description ? <p className="m-0 whitespace-pre-line text-[15px] leading-relaxed">{v.description}</p> : <p className="m-0 text-sm text-muted">{t("noDescription")}</p>}
          <Link href={`/workspace/venues/${v.id}/edit#info`} className="text-[13px] font-extrabold">
            {t("editDescription")}
          </Link>
        </SectionCard>
        <SectionCard>
          <Overline>{t("tagsCaps")}</Overline>
          {tags.length > 0 || catLabel || v.minAge ? (
            <span className="flex flex-wrap gap-1.5">
              {catLabel ? <Pill tone="brand">{catLabel}</Pill> : null}
              {tags.map((g) => (
                <Pill key={g.id} tone={pillTone(g.type)}>
                  {g.label}
                </Pill>
              ))}
              {v.minAge ? <Pill tone="neutral">{`${v.minAge}+`}</Pill> : null}
            </span>
          ) : (
            <p className="m-0 text-sm text-muted">{t("noTags")}</p>
          )}
        </SectionCard>
        <RatingCard average={head?.average ?? null} total={head ? t("reviewsN", { count: head.count, n: n(head.count) }) : null} sources={sources} reviewsHref="/workspace/reviews" locale={locale} />
      </div>

      <div className="flex flex-wrap items-stretch gap-5">
        {gallery ? (
          <PhotoCarousel items={gallery.items} manageHref={`/workspace/venues/${v.id}/edit#media`} note={gallery.source === "partner" ? t("galleryShared") : undefined} />
        ) : (
          <div className="min-w-0 flex-[1_1_420px]">
            <NotAvailableYet compact />
          </div>
        )}
        <section className="flex min-w-0 flex-[1_1_420px] flex-col gap-3 rounded-card bg-surface p-6">
          <h2 className="m-0 text-xl font-extrabold text-ink">{t("addressHours")}</h2>
          <p className="m-0 text-sm text-ink-2">{[fullAddress || t("noAddress"), v.entranceNote].filter(Boolean).join(" · ")}</p>
          <MapPreview lat={v.lat} lng={v.lng} label={t("mapOf", { name: v.name })} emptyText={t("mapEmpty")} />
          {rows ? (
            <div className="grid gap-1.5 [grid-template-columns:repeat(auto-fit,minmax(120px,1fr))]">
              {rows.map((r) => (
                <span key={r.day} className={cn("rounded-field px-2.5 py-2 text-xs", r.day === today ? "bg-brand-soft" : "bg-bg", r.ranges.length ? "text-ink" : "text-muted")}>
                  <strong className="capitalize">{names[r.day]}</strong> {r.ranges.length ? r.ranges.join(" · ") : t("closed")}
                </span>
              ))}
            </div>
          ) : (
            <p className="m-0 text-sm text-muted">{t("noHours")}</p>
          )}
          {directions ? (
            <a href={directions} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center self-start rounded-full bg-ink px-[18px] text-sm font-extrabold text-white no-underline hover:text-white">
              {t("directions")} ↗
            </a>
          ) : null}
        </section>
      </div>

      <section className="flex flex-wrap items-center gap-2.5 rounded-card bg-surface px-6 py-5">
        <h2 className="m-0 pr-1.5 text-base font-extrabold text-ink">{t("links")}</h2>
        {links.length > 0 ? (
          links.map((l) => (
            <a key={l.n} href={l.url} target="_blank" rel="noreferrer" className="inline-flex h-[42px] min-w-0 max-w-full items-center gap-1.5 rounded-full border-[1.5px] border-line px-4 text-sm font-extrabold text-ink no-underline hover:border-line-strong hover:text-ink">
              <span className="shrink-0">{l.n}</span> <span className="truncate font-semibold text-muted">{l.h}</span> ↗
            </a>
          ))
        ) : (
          <Link href={`/workspace/venues/${v.id}/edit#contact`} className="text-sm font-extrabold">
            {t("addLinks")}
          </Link>
        )}
        <span className="flex-1" />
        {v.google?.connected ? <span className="whitespace-nowrap rounded-full bg-success-soft px-3 py-1.5 text-xs font-extrabold text-success">{v.google.syncedAt ? t("googleSynced", { when: formatRelative(v.google.syncedAt, locale) }) : t("googleConnected")}</span> : null}
      </section>

      <EventsSection
        title={t("eventsAt", { name: v.name })}
        action={
          v.isActive ? (
            <Link href={`/workspace/events/new?venueId=${encodeURIComponent(v.id)}`} className="inline-flex h-[42px] items-center whitespace-nowrap rounded-full bg-brand px-4 text-sm font-extrabold text-white no-underline hover:text-white">
              {t("createHere")}
            </Link>
          ) : null
        }
        groups={eventsR.status === "ok" ? eventsR.data : null}
        locale={locale}
        timeZone={tz}
        side="venue"
      />

      <TeamStrip title={t("teamAtVenue")} team={team} line={teamLine} />
    </Page>
  );
}
