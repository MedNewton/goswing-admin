import { ArrowLeft, ExternalLink, MapPin, Music2, Pencil, Repeat, ScanLine } from "lucide-react";
import Link from "next/link";
import type { Attempt } from "@/lib/api/client";
import type { Locale } from "@/i18n/define";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/i18n/format";
import type { T } from "@/i18n/server";
import { Avatar, Badge, ButtonLink, Card, CardHeader, Kpi, Notice } from "@/ui";
import type { LatestBooking, TopSong } from "../data";
import { BOOKING_TONE, KIND_KEY, bookingStatusKey } from "../labels";
import { EventActionsMenu } from "../menu/EventActionsMenu";
import { ViewAsGuestButton } from "../menu/ViewAsGuestButton";
import { FREQ_KEY, STATUS_PILL, eventCapabilities } from "../status";
import { isoToZonedTime } from "../time";
import type { EventDetail, EventOverview, EventSeries, Tier } from "../types";
import { Bar, KV, coverStyle } from "../ui";
import { SeriesCard } from "./SeriesCard";

type Props = {
  e: EventDetail;
  overview: Attempt<EventOverview>;
  bookings: Attempt<LatestBooking[]> | null;
  songs: Attempt<TopSong[]> | null;
  t: T<"wsEvents">;
  tf: T<"wsEventForm">;
  locale: Locale;
  tz: string;
  partner: { id: string; name: string; partnerType: "venue" | "organizer" };
  now: number;
  /** Route 271 answer, `null` for one-off events or when it can't be read. */
  series: EventSeries | null;
  /** Owner or admin of the host (routes 272 / 273). */
  canManageSeries: boolean;
};

const REFUND_KEY = { goswing_standard: "refundStandard", none: "refundNone", until_48h: "refund48", custom: "refundCustom" } as const;
const MUSIC_KEY = { none: "musicNone", suggest: "musicSuggest", vote: "musicVote", both: "musicBoth" } as const;
const MM_KEY = { none: "mmNone", suggest: "mmSuggest", vote: "mmVote", both: "mmBoth" } as const;

function tierPrice(tier: Tier, locale: Locale, t: T<"wsEvents">) {
  if (tier.kind === "waves" && tier.waves.length) {
    const live = tier.waves.find((w) => w.status === "on_sale") ?? tier.waves[0]!;
    return t("fromPrice", { price: formatMoney(live.priceCents, tier.currency, locale) });
  }
  if (tier.isFree || tier.priceCents === 0) return t("free");
  return formatMoney(tier.salePriceCents ?? tier.priceCents, tier.currency, locale);
}

export function EventView({ e, overview, bookings, songs, t, tf, locale, tz, partner, now, series, canManageSeries }: Props) {
  const ov = overview.status === "ok" ? overview.data : null;
  const pill = STATUS_PILL[e.displayStatus];
  const can = eventCapabilities(e);
  const guest = e.isGuestEvent;
  const venueName = e.venueDetail?.name ?? e.venue?.name ?? null;
  const date = formatDate(e.startsAt, "full", locale, tz);
  const when = t("heroWhen", { date, start: isoToZonedTime(e.startsAt, tz), end: e.endsAt ? isoToZonedTime(e.endsAt, tz) : "—" });
  const started = new Date(e.startsAt).getTime() <= now;
  const ended = e.displayStatus === "ended" || e.status === "completed";
  const sold = ov?.ticketsSold ?? e.ticketsSold;
  const cap = ov?.capacity ?? e.capacity;
  const reservations = ov?.reservationsCount ?? e.reservationCount;
  const checkedIn = ov?.checkedInCount ?? e.checkedInCount;
  const currency = ov?.currency ?? e.currency;
  const breakdown = new Map((ov?.breakdown ?? []).filter((b) => b.ticketTypeId).map((b) => [b.ticketTypeId!, b]));
  const entryCrew = (e.staff ?? []).filter((s) => s.role === "entry");
  const musicCrew = (e.staff ?? []).filter((s) => s.role === "music");
  const mm = e.musicSettings?.musicMode ?? "none";
  const refund = e.refundPolicy ? t(REFUND_KEY[e.refundPolicy.kind]) : t("refundInherit");
  const lat = e.venueDetail?.lat;
  const lng = e.venueDetail?.lng;
  const address = [e.venueDetail?.addressLine1, [e.venueDetail?.postalCode, e.venueDetail?.city ?? e.venue?.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const mapsHref =
    typeof lat === "number" && typeof lng === "number"
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      : venueName
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venueName, address].filter(Boolean).join(", "))}`
        : null;
  const policies = e.policies.filter((p) => p.description.trim());

  const kpis: { label: string; value: string; sub?: string; dark?: boolean }[] = [];
  kpis.push({
    label: t("kpiTicketsSold"),
    value: cap ? `${formatNumber(sold ?? reservations, locale)} / ${formatNumber(cap, locale)}` : formatNumber(sold ?? reservations, locale),
    sub: cap && sold !== null ? t("kpiOfCapacity", { pct: formatPercent(sold / cap, locale) }) : t("kpiBookingsSub", { count: reservations }),
    dark: true,
  });
  if (!guest && ov?.revenueCents !== null && ov?.revenueCents !== undefined) {
    kpis.push({ label: t("kpiRevenue"), value: formatMoney(ov.revenueCents, currency, locale), sub: ov.paidTierCount !== null ? t("kpiPaidTiers", { count: ov.paidTierCount }) : undefined });
  }
  if (ov?.guestList) kpis.push({ label: t("kpiGuestList"), value: `${formatNumber(ov.guestList.sold, locale)} / ${formatNumber(ov.guestList.capacity, locale)}`, sub: t("kpiGuestListSub") });
  if (mm !== "none" || (ov?.songSuggestionsCount ?? e.songSuggestionsCount) > 0) {
    kpis.push({ label: t("kpiSongs"), value: formatNumber(ov?.songSuggestionsCount ?? e.songSuggestionsCount, locale), sub: ov?.votesCount !== null && ov?.votesCount !== undefined ? t("kpiVotes", { count: ov.votesCount }) : undefined });
  }
  kpis.push({
    label: t("kpiCheckedIn"),
    value: started ? formatNumber(checkedIn, locale) : "—",
    sub: started ? t("kpiOfBookings", { count: reservations }) : t("kpiDoorsNotOpen"),
  });
  if (ended) {
    kpis.push({
      label: t("kpiRating"),
      value: (ov?.reviewScore ?? e.reviewScore) !== null ? (ov?.reviewScore ?? e.reviewScore)!.toFixed(1) : "—",
      sub: t("kpiReviews", { count: ov?.reviewCount ?? 0 }),
    });
  }

  const menuEvent = {
    id: e.id,
    title: e.title,
    slug: e.slug,
    startsAt: e.startsAt,
    status: e.status,
    displayStatus: e.displayStatus,
    isGuestEvent: e.isGuestEvent,
    canEdit: e.canEdit,
    salesPaused: e.salesPaused,
    venueApprovalStatus: e.venueApprovalStatus,
    sharingEnabled: e.sharingEnabled,
    hostingVenueName: e.venueDetail?.registered && e.venueApprovalStatus !== "not_needed" ? venueName : null,
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/workspace/events" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink-2 no-underline hover:text-ink">
          <ArrowLeft size={16} aria-hidden />
          {t("back")}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {e.status !== "cancelled" ? <ViewAsGuestButton eventId={e.id} slug={e.slug} status={e.status} /> : null}
          <EventActionsMenu event={menuEvent} tz={tz} variant="button" showGuestView={false} />
          {can.edit ? (
            <ButtonLink href={`/workspace/events/${e.id}/edit`} size="lg" icon={<Pencil size={16} aria-hidden />}>
              {t("editEvent")}
            </ButtonLink>
          ) : null}
        </div>
      </div>

      {guest ? <Notice tone="info">{t("guestEventNote", { name: e.organizer?.name ?? e.organizerName ?? "—" })}</Notice> : null}
      {e.displayStatus === "pending_venue" ? <Notice tone="warning">{t("pendingVenueNote", { venue: venueName ?? "—" })}</Notice> : null}
      {e.displayStatus === "venue_to_choose" ? (
        <Notice tone="warning" actions={can.edit ? <ButtonLink href={`/workspace/events/${e.id}/edit#hosting`} size="sm" variant="dark">{t("choosePlace")}</ButtonLink> : null}>
          {t("venueToChooseNote")}
        </Notice>
      ) : null}
      {e.status === "scheduled" && e.publishAt ? <Notice tone="info">{t("scheduledNote", { date: formatDate(e.publishAt, "dayTime", locale, tz) })}</Notice> : null}

      <section className="overflow-hidden rounded-card bg-surface">
        <div className="relative flex min-h-[220px] flex-col justify-end gap-2 p-5 text-white sm:min-h-[260px] sm:p-7" style={coverStyle(e.heroImageUrl, e.id)}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={pill.tone === "neutral" ? "dark" : pill.tone} dot={e.displayStatus === "live"}>
              {t(pill.label)}
            </Badge>
            {e.series ? (
              <span className="inline-flex h-7 items-center gap-1 rounded-full bg-white/90 px-2.5 text-xs font-extrabold text-ink">
                <Repeat size={12} aria-hidden />
                {t(FREQ_KEY[e.series.freq])}
              </span>
            ) : null}
          </div>
          <h1 className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[36px]">{e.title}</h1>
          <p className="m-0 text-sm font-bold opacity-90">{[when, venueName].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 sm:p-5 lg:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
          {kpis.map((k) => (
            <Kpi key={k.label} label={k.label} value={k.value} sub={k.sub} tone={k.dark ? "dark" : "light"} />
          ))}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader title={t("details")} />
            <div className="mt-2 flex flex-col">
              <KV k={t("dStarts")} v={formatDate(e.startsAt, "dayTime", locale, tz)} />
              <KV k={t("dEnds")} v={formatDate(e.endsAt, "dayTime", locale, tz)} />
              {e.doorsOpenAt ? <KV k={t("dDoors")} v={isoToZonedTime(e.doorsOpenAt, tz)} /> : null}
              {e.lastEntryAt ? <KV k={t("dLastEntry")} v={isoToZonedTime(e.lastEntryAt, tz)} /> : null}
              {e.series ? (
                <KV
                  k={t("dRepeats")}
                  v={e.series.nextOccurrenceStartsAt ? t("dRepeatsNext", { freq: t(FREQ_KEY[e.series.freq]), date: formatDate(e.series.nextOccurrenceStartsAt, "dayShort", locale, tz) }) : t(FREQ_KEY[e.series.freq])}
                />
              ) : null}
              <KV k={t("dAge")} v={e.minAge ? `${e.minAge}+` : t("dAllAges")} />
              {e.dressCode ? <KV k={t("dDress")} v={e.dressCode} /> : null}
              {cap ? <KV k={t("dCapacity")} v={formatNumber(cap, locale)} /> : null}
            </div>
            <h3 className="mb-1.5 mt-5 text-base font-extrabold text-ink">{t("about")}</h3>
            <p className="m-0 whitespace-pre-line text-sm leading-relaxed text-ink-2">{[e.description, e.shortDescription].map((x) => x?.trim() ?? "").find((x) => x !== "") ?? t("noDescription")}</p>
            {e.tags.length ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {e.tags.map((g) => (
                  <Badge key={g} tone="brand">
                    {g}
                  </Badge>
                ))}
              </div>
            ) : null}
            {policies.length ? (
              <div className="mt-5 flex flex-col gap-3">
                {policies.map((p, i) => (
                  <div key={i}>
                    <h3 className="mb-1 mt-0 text-base font-extrabold text-ink">{p.title === "House rules" ? t("houseRules") : p.title}</h3>
                    <p className="m-0 whitespace-pre-line text-sm leading-relaxed text-ink-2">{p.description}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </Card>

          {series ? <SeriesCard series={series} currentId={e.id} canManage={canManageSeries && !guest && e.canEdit} tz={tz} /> : null}

          {!guest && bookings ? (
            <Card>
              <CardHeader
                title={t("latestBookings")}
                actions={
                  <Link href={`/workspace/bookings?event=${e.id}`} className="text-sm font-extrabold text-brand-ink">
                    {t("viewAll")}
                  </Link>
                }
              />
              {bookings.status === "ok" && bookings.data.length ? (
                <ul className="m-0 mt-2 flex list-none flex-col p-0">
                  {bookings.data.map((b) => {
                    const k = bookingStatusKey(b.status);
                    return (
                      <li key={b.id} className="flex items-center gap-3 border-b border-line-soft py-3 last:border-b-0">
                        <Avatar name={b.name} size={40} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-extrabold text-ink">{b.name}</span>
                          <span className="truncate text-xs font-semibold text-muted">
                            {[b.summary, formatDate(b.orderedAt, "dayTime", locale, tz)].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <Badge tone={BOOKING_TONE[k]} size="sm">
                          {t(k)}
                        </Badge>
                        <span className="hidden w-20 text-right text-sm font-extrabold text-ink tabular sm:block">{formatMoney(b.totalCents, b.currency, locale)}</span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="m-0 mt-2 text-sm text-muted">{bookings.status === "ok" ? t("noBookings") : t("loadError")}</p>
              )}
            </Card>
          ) : null}

          {!guest ? (
            <Card>
              <CardHeader
                title={t("songs")}
                actions={
                  <Link href={`/workspace/music?event=${e.id}`} className="inline-flex items-center gap-1 text-sm font-extrabold text-brand-ink">
                    <Music2 size={14} aria-hidden />
                    {t("music")}
                  </Link>
                }
              />
              {songs?.status === "ok" && songs.data.length ? (
                <ol className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
                  {songs.data.map((s, i) => (
                    <li key={`${s.title}-${i}`} className="flex items-center gap-3 rounded-tile bg-bg px-3.5 py-2.5">
                      <span className="w-5 text-sm font-extrabold text-muted tabular">{i + 1}</span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-extrabold text-ink">{s.title}</span>
                        <span className="truncate text-xs font-semibold text-muted">{s.artist}</span>
                      </span>
                      <span className="text-xs font-extrabold text-brand-ink">{t("songRequests", { count: s.count })}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="m-0 mt-2 text-sm text-muted">{t("noSongs")}</p>
              )}
              <p className="m-0 mt-3 text-xs font-bold text-muted">{t(MM_KEY[mm])}</p>
            </Card>
          ) : null}

          {!guest ? (
            <Card>
              <CardHeader
                title={t("doorTitle")}
                actions={
                  <ButtonLink href={`/workspace/door?event=${e.id}`} size="sm" variant="dark" icon={<ScanLine size={14} aria-hidden />}>
                    {t("openDoor")}
                  </ButtonLink>
                }
              />
              <p className="m-0 mt-2 text-sm text-ink-2">
                {started
                  ? t("doorCheckedIn", { count: checkedIn })
                  : t("doorBefore", { date: formatDate(e.doorsOpenAt ?? e.startsAt, "dayShort", locale, tz), time: isoToZonedTime(e.doorsOpenAt ?? e.startsAt, tz) })}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {entryCrew.map((s) => (
                  <Crew key={`e-${s.memberId}`} name={s.displayName} src={s.avatarUrl} role={t("crewEntry")} />
                ))}
                {musicCrew.map((s) => (
                  <Crew key={`m-${s.memberId}`} name={s.displayName} src={s.avatarUrl} role={t("crewMusic")} />
                ))}
                {entryCrew.length + musicCrew.length === 0 ? <span className="text-sm text-muted">{t("noCrew")}</span> : null}
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader
              title={e.gallery.length ? t("galleryCount", { count: e.gallery.length }) : t("gallery")}
              actions={
                can.edit ? (
                  <Link href={`/workspace/events/${e.id}/edit#media`} className="text-sm font-extrabold text-brand-ink">
                    {t("manage")}
                  </Link>
                ) : null
              }
            />
            {e.gallery.length ? (
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {e.gallery.slice(0, 8).map((g, i) =>
                  g.mediaType === "video" ? (
                    <video key={i} src={g.url} muted playsInline preload="metadata" className="aspect-square w-full rounded-tile bg-ink object-cover" />
                  ) : (
                    <span key={i} className="aspect-square w-full rounded-tile bg-surface-2" style={{ backgroundImage: `url("${g.url.replace(/"/g, "%22")}")`, backgroundSize: "cover", backgroundPosition: "center" }} />
                  ),
                )}
              </div>
            ) : (
              <p className="m-0 mt-2 text-sm text-muted">{t("noGallery")}</p>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {!guest ? (
            <Card>
              <CardHeader
                title={t("tickets")}
                actions={
                  can.edit ? (
                    <Link href={`/workspace/events/${e.id}/edit#tickets`} className="text-sm font-extrabold text-brand-ink">
                      {t("edit")}
                    </Link>
                  ) : null
                }
              />
              {ov && ov.revenueCents !== null ? (
                <div className="mt-2 rounded-panel bg-ink-2 p-4 text-white">
                  <div className="text-xs font-extrabold tracking-[0.06em] text-brand-tint">{t("totalRevenue")}</div>
                  <div className="text-[26px] font-extrabold tabular">{formatMoney(ov.revenueCents, currency, locale)}</div>
                  {ov.onlineCents !== null || ov.doorCents !== null ? (
                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs font-bold text-[#B9B4CC]">
                      <span>
                        {t("online")} · <span className="text-white tabular">{formatMoney(ov.onlineCents ?? 0, currency, locale)}</span>
                      </span>
                      <span>
                        {t("atDoor")} · <span className="text-white tabular">{formatMoney(ov.doorCents ?? 0, currency, locale)}</span>
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}
              {e.tiers.length ? (
                <ul className="m-0 mt-3 flex list-none flex-col gap-2.5 p-0">
                  {e.tiers.map((tier) => {
                    const b = breakdown.get(tier.id);
                    const tSold = tier.soldCount ?? b?.ticketsSold ?? 0;
                    const tCap = tier.capacity ?? b?.capacity ?? null;
                    const rev = tier.revenueCents ?? b?.revenueCents ?? null;
                    return (
                      <li key={tier.id} className="flex flex-col gap-2 rounded-tile border border-line-soft p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate text-sm font-extrabold text-ink">{tier.name}</span>
                            <span className="text-xs font-bold text-muted">{tf(KIND_KEY[tier.kind])}</span>
                          </span>
                          <span className="flex shrink-0 flex-col items-end">
                            <span className="text-sm font-extrabold text-ink tabular">{tierPrice(tier, locale, t)}</span>
                            {tier.doorPriceCents !== null ? <span className="text-xs font-bold text-muted line-through">{t("tierDoor", { price: formatMoney(tier.doorPriceCents, tier.currency, locale) })}</span> : null}
                          </span>
                        </div>
                        {tCap ? <Bar value={tSold} max={tCap} /> : null}
                        <div className="flex justify-between gap-2 text-xs font-bold text-ink-2">
                          <span className="tabular">{tCap ? t("tierSold", { sold: formatNumber(tSold, locale), cap: formatNumber(tCap, locale) }) : t("tierSoldNoCap", { sold: formatNumber(tSold, locale) })}</span>
                          {rev !== null && !tier.isFree ? <span className="tabular">{formatMoney(rev, tier.currency, locale)}</span> : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-2 flex flex-col items-start gap-3">
                  <p className="m-0 text-sm text-muted">{t("noTickets")}</p>
                  {can.edit ? (
                    <ButtonLink href={`/workspace/events/${e.id}/edit#tickets`} size="sm" variant="soft">
                      {t("addTickets")}
                    </ButtonLink>
                  ) : null}
                </div>
              )}
            </Card>
          ) : null}

          {!guest ? (
            <Card>
              <CardHeader title={t("performance")} />
              <p className="m-0 mt-2 text-sm text-muted">{t("perfSoon")}</p>
              <Link href={`/workspace/analytics?event=${e.id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-extrabold text-brand-ink">
                {t("deepDive")}
              </Link>
            </Card>
          ) : null}

          <Card>
            <CardHeader title={t("venue")} />
            {venueName ? (
              <div className="mt-2 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={venueName} size={44} shape="square" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-extrabold text-ink">{venueName}</span>
                    <span className="text-xs font-bold text-muted">
                      {e.venueApprovalStatus === "pending"
                        ? t("waitingApproval")
                        : !e.venueDetail?.registered && !e.venue?.registered
                          ? t("googlePlace")
                          : partner.partnerType === "venue" && !guest
                            ? t("yourVenue")
                            : [
                                t("partnerVenue"),
                                e.hostingRequest?.answeredAt ? t("approvedOn", { date: formatDate(e.hostingRequest.answeredAt, "dayShort", locale, tz) }) : null,
                                e.venueDetail?.capacity ? t("capacityN", { count: formatNumber(e.venueDetail.capacity, locale) }) : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                    </span>
                  </span>
                </div>
                {address ? (
                  <p className="m-0 flex items-start gap-1.5 text-sm text-ink-2">
                    <MapPin size={16} aria-hidden className="mt-0.5 shrink-0" />
                    {address}
                  </p>
                ) : null}
                {mapsHref ? (
                  <a href={mapsHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-extrabold text-brand-ink">
                    {t("directions")}
                    <ExternalLink size={14} aria-hidden />
                  </a>
                ) : null}
              </div>
            ) : (
              <p className="m-0 mt-2 text-sm text-muted">{t("noVenue")}</p>
            )}
          </Card>

          <Card>
            <CardHeader title={guest ? t("hostedBy") : t("hostOrganizer")} />
            <div className="mt-2 flex items-center gap-3">
              <Avatar name={guest ? (e.organizer?.name ?? e.organizerName) : partner.name} src={guest ? e.organizer?.logoUrl : null} size={44} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-extrabold text-ink">{guest ? (e.organizer?.name ?? e.organizerName ?? "—") : t("you", { name: partner.name })}</span>
                <span className="text-xs font-bold text-muted">
                  {[
                    (guest ? e.organizer?.partnerType : partner.partnerType) === "venue" ? t("typeVenue") : t("typeOrganizer"),
                    guest ? e.organizer?.city : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </div>
            {guest && e.organizer?.email ? <p className="m-0 mt-3 text-xs font-semibold text-muted">{t("publicContact", { email: e.organizer.email })}</p> : null}
          </Card>

          {!guest ? (
            <Card>
              <CardHeader
                title={t("settings")}
                actions={
                  can.edit ? (
                    <Link href={`/workspace/events/${e.id}/edit#publishing`} className="text-sm font-extrabold text-brand-ink">
                      {t("edit")}
                    </Link>
                  ) : null
                }
              />
              <div className="mt-2 flex flex-col">
                <KV k={t("sVisibility")} v={e.visibility === "members" ? t("visMembers") : t("visPublic")} />
                <KV k={t("sApproval")} v={e.approvalMode === "manual" ? t("apprManual") : t("apprAuto")} />
                <KV k={t("sPayAtVenue")} v={e.payAtVenueEnabled ? (e.lastEntryAt ? t("payOnUntil", { time: isoToZonedTime(e.lastEntryAt, tz) }) : t("on")) : t("off")} />
                <KV k={t("sWaitlist")} v={e.waitlistEnabled ? t("on") : t("off")} />
                <KV k={t("sMusic")} v={t(MUSIC_KEY[mm])} />
                <KV k={t("sSharing")} v={e.sharingEnabled ? t("sharingOn") : t("off")} />
                <KV k={t("sRefund")} v={refund} />
                {e.maxTicketsPerOrder ? <KV k={t("sMaxPerOrder")} v={formatNumber(e.maxTicketsPerOrder, locale)} /> : null}
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Crew({ name, src, role }: { name: string; src: string | null; role: string }) {
  return (
    <span className="inline-flex h-9 items-center gap-2 rounded-full bg-bg py-1 pl-1 pr-3 text-[13px] font-bold text-ink">
      <Avatar name={name} src={src} size={28} />
      {name}
      <span className="text-xs font-semibold text-muted">· {role}</span>
    </span>
  );
}
