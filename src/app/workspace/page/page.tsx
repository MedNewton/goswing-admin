import Link from "next/link";
import { redirect } from "next/navigation";
import { getOrganizer, getOrganizerEvents, getOrganizerGallery, getOrganizerStats, getOrganizerTags, getPartnerVenues } from "@/features/org-page/api";
import { reactivateOrganizer } from "@/features/org-page/actions";
import { getTeamPreview } from "@/features/venues/api";
import { EventsSection, Hero, heroLink, Overline, Pill, RatingCard, SectionCard, StatTiles, TeamStrip, type StatTile } from "@/features/venues/PageSections";
import { PhotoCarousel } from "@/features/venues/PhotoCarousel";
import { ReactivateButton } from "@/features/venues/Reactivate";
import { ShareButton } from "@/features/venues/ShareButton";
import { socialUrl, toCategory, websiteLabel } from "@/features/venues/types";
import { VenueLogo } from "@/features/venues/VenueCard";
import { formatDate, formatNumber } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/ui/cn";
import { Page } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="page" />;
  if (ws.partner.partnerType === "venue") redirect("/workspace/venues");

  const [t, tv, locale, orgR, statsR, eventsR, gallery, tags, venuesR, team] = await Promise.all([
    getT("wsPage"),
    getT("wsVenues"),
    getLocale(),
    getOrganizer(),
    getOrganizerStats(),
    getOrganizerEvents(),
    getOrganizerGallery(),
    getOrganizerTags(),
    getPartnerVenues(),
    getTeamPreview(),
  ]);
  if (orgR.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (orgR.status === "missing") return <Page><NotAvailableYet /></Page>;
  if (orgR.status !== "ok")
    return (
      <Page>
        <Notice tone="danger" title={t("loadError")} />
      </Page>
    );

  const o = orgR.data;
  const tz = ws.partner.timezone;
  const s = statsR.status === "ok" ? statsR.data : null;
  const n = (x: number | null | undefined) => (x === null || x === undefined ? "—" : formatNumber(x, locale));
  const groups = eventsR.status === "ok" ? eventsR.data.groups : null;
  // Without route 292, count from the event list (route 75) instead of showing nothing.
  const eventCount = s?.eventCount ?? (groups ? groups.live.length + groups.upcoming.length + groups.past.length : null);
  const upcoming = s?.upcomingEventsCount ?? (groups ? groups.upcoming.length : null);
  const guests = s?.totalAttendees ?? (groups ? groups.past.reduce((sum, e) => sum + (e.checkedInCount ?? 0), 0) : null);
  const since = s?.eventsSinceYear ?? o.establishedYear;
  const growth = s?.followerGrowthPct30d;
  const partnerCount = s?.partnerVenueCount ?? (venuesR.status === "ok" ? venuesR.data.length : null);

  const tiles: StatTile[] = [
    { label: tv("statEvents"), value: n(eventCount), sub: since ? t("sinceYear", { year: since }) : upcoming !== null ? tv("upcomingN", { n: n(upcoming) }) : "—", tone: "brand" },
    { label: tv("statGuests"), value: n(guests), sub: tv("checkedInAllTime"), tone: "success" },
    { label: tv("statRating"), value: s?.rating ? `${s.rating.average.toFixed(1)} ★` : "—", sub: s?.rating ? tv("reviewsN", { count: s.rating.count, n: n(s.rating.count) }) : tv("noReviews"), tone: "warning" },
    { label: tv("statFollowers"), value: n(s?.followerCount), sub: growth != null ? tv("growth", { pct: `${growth > 0 ? "+" : ""}${growth.toLocaleString(locale === "fr" ? "fr-FR" : "en-GB")}` }) : "—", tone: "live" },
    { label: t("statPartners"), value: n(partnerCount), sub: t("venuesHosting"), tone: "neutral" },
  ];

  const pillTone = (type: string): "brand" | "live" | "neutral" => (type === "music_style" ? "live" : type === "party_type" ? "brand" : "neutral");
  const publicPath = `/organizers/${o.slug ?? ws.partner.slug ?? o.id}`;
  const links = [
    o.instagramHandle && { n: "Instagram", h: `@${o.instagramHandle.replace(/^@/, "")}`, url: socialUrl("instagram", o.instagramHandle) },
    o.soundcloudHandle && { n: "SoundCloud", h: o.soundcloudHandle, url: socialUrl("soundcloud", o.soundcloudHandle) },
    o.tiktokHandle && { n: "TikTok", h: `@${o.tiktokHandle.replace(/^@/, "")}`, url: socialUrl("tiktok", o.tiktokHandle) },
    o.facebookHandle && { n: "Facebook", h: o.facebookHandle, url: socialUrl("facebook", o.facebookHandle) },
    o.snapchatHandle && { n: "Snapchat", h: o.snapchatHandle, url: socialUrl("snapchat", o.snapchatHandle) },
    o.youtubeHandle && { n: "YouTube", h: o.youtubeHandle, url: socialUrl("youtube", o.youtubeHandle) },
    o.twitterHandle && { n: "X", h: `@${o.twitterHandle.replace(/^@/, "")}`, url: socialUrl("twitter", o.twitterHandle) },
    o.websiteUrl && { n: tv("website"), h: websiteLabel(o.websiteUrl), url: o.websiteUrl },
  ].filter((x): x is { n: string; h: string; url: string } => !!x);
  const cities = [o.city, ...o.otherCities].filter(Boolean).join(" · ");
  const teamCount = s?.teamMemberCount ?? team?.count ?? null;

  return (
    <Page>
      {!o.isActive ? (
        <Notice tone="warning" title={t("inactiveTitle")} actions={ws.role === "owner" ? <ReactivateButton action={reactivateOrganizer} /> : undefined}>
          {t("inactiveBody")}
        </Notice>
      ) : null}

      <Hero
        top={
          <>
            <span className="rounded-full bg-white/15 px-3.5 py-2 text-[13px] font-extrabold">{t("yourPublicPage")}</span>
            <span className="flex flex-wrap gap-2">
              <ShareButton path={publicPath} title={o.name} />
              <a href={publicPath} target="_blank" rel="noreferrer" className={cn(heroLink, "border-[1.5px] border-white/35 text-white hover:text-white")}>
                {tv("viewAsGuest")}
              </a>
              <Link href="/workspace/page/edit" className={cn(heroLink, "bg-white px-[18px] text-ink hover:text-ink")}>
                {t("editPage")}
              </Link>
            </span>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-[18px] pt-4 sm:pt-[30px]">
          <VenueLogo venue={o} size={84} />
          <span className="flex min-w-0 flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-2.5">
              <h1 className="m-0 min-w-0 break-words text-[30px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[40px]">{o.name}</h1>
              <span className="whitespace-nowrap rounded-full bg-white/15 px-3 py-[5px] text-[13px] font-extrabold">
                {o.organizerType ? t("organizerTyped", { type: o.organizerType === "other" ? t("typeOther") : t(`type_${o.organizerType}`) }) : t("organizer")}
              </span>
              {o.verificationStatus === "verified" ? <span className="whitespace-nowrap rounded-full bg-success px-3 py-[5px] text-[13px] font-extrabold text-white">{tv("statusVerified")}</span> : null}
            </span>
            {o.tagline || cities ? <span className="text-[15px] text-[#D8D3E8]">{[o.tagline, cities].filter(Boolean).join(" · ")}</span> : null}
          </span>
        </div>
        <StatTiles tiles={tiles} />
      </Hero>

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))]">
        <SectionCard>
          <Overline>{tv("aboutCaps")}</Overline>
          {o.about ? <p className="m-0 whitespace-pre-line text-[15px] leading-relaxed">{o.about}</p> : <p className="m-0 text-sm text-muted">{tv("noDescription")}</p>}
          <Link href="/workspace/page/edit#info" className="text-[13px] font-extrabold">
            {tv("editDescription")}
          </Link>
        </SectionCard>
        <SectionCard>
          <Overline>{tv("tagsCaps")}</Overline>
          {tags && (tags.length > 0 || o.audienceMinAge) ? (
            <span className="flex flex-wrap gap-1.5">
              {tags.map((g) => (
                <Pill key={g.id} tone={pillTone(g.type)}>
                  {g.label}
                </Pill>
              ))}
              {o.audienceMinAge ? <Pill tone="neutral">{`${o.audienceMinAge}+`}</Pill> : null}
            </span>
          ) : (
            <p className="m-0 text-sm text-muted">{tv("noTags")}</p>
          )}
        </SectionCard>
        <RatingCard average={s?.rating?.average ?? null} total={s?.rating ? tv("reviewsN", { count: s.rating.count, n: n(s.rating.count) }) : null} sources={[]} reviewsHref="/workspace/reviews" locale={locale} />
      </div>

      <div className="flex flex-wrap items-stretch gap-5">
        {gallery ? (
          <PhotoCarousel items={gallery} manageHref="/workspace/page/edit#media" />
        ) : (
          <div className="min-w-0 flex-[1_1_420px]">
            <NotAvailableYet compact />
          </div>
        )}
        <section className="flex min-w-0 flex-[1_1_420px] flex-col gap-3 rounded-card bg-surface p-6">
          <span className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-xl font-extrabold text-ink">{t("whereWePlay")}</h2>
            <Link href="/workspace/partners" className="text-[13px] font-extrabold">
              {t("seePartners")}
            </Link>
          </span>
          {venuesR.status === "missing" ? (
            <NotAvailableYet compact />
          ) : venuesR.status !== "ok" ? (
            <p className="m-0 text-sm text-muted">{t("venuesError")}</p>
          ) : venuesR.data.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t("noPartnerVenues")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {venuesR.data.slice(0, 6).map((pv) => {
                const cat = toCategory(pv.venueType);
                return (
                  <li key={pv.id} className="flex items-center gap-3 rounded-tile bg-bg px-3.5 py-3">
                    <VenueLogo venue={pv} size={44} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <strong className="truncate text-sm text-ink">{pv.name}</strong>
                      <span className="truncate text-xs text-muted">{[cat ? tv(`cat_${cat}`) : null, pv.area ?? pv.city].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end text-xs">
                      <strong className="text-ink tabular">{pv.eventsCount !== null ? t("eventsN", { count: pv.eventsCount, n: pv.eventsCount }) : ""}</strong>
                      <span className="text-muted">{pv.nextEventAt ? t("nextOn", { date: formatDate(pv.nextEventAt, "dayShort", locale, tz) }) : t("noDateYet")}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="flex flex-wrap items-center gap-2.5 rounded-card bg-surface px-6 py-5">
        <h2 className="m-0 pr-1.5 text-base font-extrabold text-ink">{tv("links")}</h2>
        {links.length > 0 ? (
          links.map((l) => (
            <a key={l.n} href={l.url} target="_blank" rel="noreferrer" className="inline-flex h-[42px] min-w-0 max-w-full items-center gap-1.5 rounded-full border-[1.5px] border-line px-4 text-sm font-extrabold text-ink no-underline hover:border-line-strong hover:text-ink">
              <span className="shrink-0">{l.n}</span> <span className="truncate font-semibold text-muted">{l.h}</span> ↗
            </a>
          ))
        ) : (
          <Link href="/workspace/page/edit#contact" className="text-sm font-extrabold">
            {tv("addLinks")}
          </Link>
        )}
      </section>

      <EventsSection
        title={t("ourEvents")}
        action={
          o.isActive ? (
            <Link href="/workspace/events/new" className="inline-flex h-[42px] items-center whitespace-nowrap rounded-full bg-brand px-4 text-sm font-extrabold text-white no-underline hover:text-white">
              {t("createEvent")}
            </Link>
          ) : null
        }
        groups={groups}
        locale={locale}
        timeZone={tz}
        side="organizer"
      />

      <TeamStrip title={t("team")} team={team} line={teamCount !== null ? tv("membersN", { count: teamCount, n: teamCount }) : null} />
    </Page>
  );
}
