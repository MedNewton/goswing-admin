/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/define";
import { formatDate, formatNumber } from "@/i18n/format";
import { getT } from "@/i18n/server";
import { Avatar } from "@/ui/Avatar";
import { cn } from "@/ui/cn";
import type { EventCard, EventGroups, TeamPreview } from "./types";

/**
 * Blocks shared by the venue page (S_WsVenue) and the organizer page
 * (S_WsOrgPage): dark hero, stat tiles, white section cards, events by group,
 * team strip.
 */

export function Hero({ top, children }: { top: ReactNode; children: ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-card text-white [background:linear-gradient(180deg,rgba(20,18,31,0.35),rgba(20,18,31,0.92)),repeating-linear-gradient(135deg,#2a1c4a_0_18px,#36245e_18px_36px)]">
      <div className="flex flex-col gap-[22px] p-5 sm:px-7 sm:py-[26px]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">{top}</div>
        {children}
      </div>
    </section>
  );
}

export const heroLink = "inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm font-extrabold no-underline";

export type StatTile = { label: string; value: string; sub: string; tone: "brand" | "success" | "warning" | "live" | "neutral" };

const TAG: Record<StatTile["tone"], string> = {
  brand: "bg-brand-soft text-brand-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  live: "bg-live-soft text-live-ink",
  neutral: "bg-surface-2 text-ink-2",
};

export function StatTiles({ tiles }: { tiles: StatTile[] }) {
  return (
    <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))]">
      {tiles.map((k) => (
        <div key={k.label} className="flex min-w-0 flex-col gap-1 rounded-[20px] bg-[rgba(20,18,31,0.55)] p-4">
          <span className={cn("max-w-full self-start truncate rounded-full px-[9px] py-[3px] text-[11px] font-extrabold tracking-[0.06em]", TAG[k.tone])}>{k.label}</span>
          <span className="truncate text-[26px] font-extrabold tabular">{k.value}</span>
          <span className="text-xs text-[#B9B4CC]">{k.sub}</span>
        </div>
      ))}
    </div>
  );
}

export function SectionCard({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("flex min-w-0 flex-col gap-2.5 rounded-card bg-surface p-6", className)}>{children}</section>;
}

export function Overline({ children }: { children: ReactNode }) {
  return <h2 className="m-0 text-xs font-extrabold uppercase tracking-[0.08em] text-live-ink">{children}</h2>;
}

export function Pill({ children, tone }: { children: ReactNode; tone: "brand" | "live" | "neutral" }) {
  return <span className={cn("whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-extrabold", tone === "brand" ? "bg-brand-soft text-brand-ink" : tone === "live" ? "bg-live-soft text-live-ink" : "bg-surface-2 text-ink-2")}>{children}</span>;
}

/** Rating card: big average + per-source rows. */
export async function RatingCard({ average, total, sources, reviewsHref, locale }: { average: number | null; total: string | null; sources: { label: string; average: number; count: number }[]; reviewsHref: string; locale: Locale }) {
  const t = await getT("wsVenues");
  return (
    <SectionCard>
      <div className="flex items-center justify-between gap-3">
        <Overline>{t("ratingCaps")}</Overline>
        <Link href={reviewsHref} className="text-[13px] font-extrabold">
          {t("reviews")}
        </Link>
      </div>
      {average !== null ? (
        <>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-[44px] font-extrabold tracking-[-0.03em] tabular">{average.toFixed(1)}</span>
            {total ? <span className="text-sm text-muted">{total}</span> : null}
          </div>
          {sources.map((s) => (
            <div key={s.label} className="flex items-center justify-between gap-3 rounded-field bg-bg px-3 py-2 text-sm">
              <span className="truncate font-bold">{s.label}</span>
              <span className="shrink-0 whitespace-nowrap">
                <strong>{s.average.toFixed(1)} ★</strong> <span className="text-muted">· {formatNumber(s.count, locale)}</span>
              </span>
            </div>
          ))}
        </>
      ) : (
        <p className="m-0 text-sm text-muted">{t("noRatingYet")}</p>
      )}
    </SectionCard>
  );
}

// ---------------------------------------------------------------------------
// Events by group
// ---------------------------------------------------------------------------

type DS = "live" | "on_sale" | "sold_out" | "ended" | "draft" | "scheduled" | "paused" | "pending_venue" | "not_on_sale" | "cancelled" | "venue_to_choose";
const DS_TONE: Record<DS, string> = {
  live: "bg-live text-white",
  on_sale: "bg-success-soft text-success",
  sold_out: "bg-ink text-white",
  ended: "bg-surface-2 text-muted",
  draft: "bg-surface-2 text-ink-2",
  scheduled: "bg-brand-soft text-brand-ink",
  paused: "bg-warning-soft text-warning",
  pending_venue: "bg-warning-soft text-warning",
  not_on_sale: "bg-surface-2 text-ink-2",
  cancelled: "bg-danger-soft text-danger",
  venue_to_choose: "bg-warning-soft text-warning",
};

function displayStatus(e: EventCard, group: keyof EventGroups): DS {
  const d = e.displayStatus as DS | null;
  if (d && d in DS_TONE) return d;
  if (group === "live") return "live";
  if (group === "past") return "ended";
  if (e.status === "draft") return "draft";
  return "on_sale";
}

async function EventTile({ e, group, locale, timeZone, side }: { e: EventCard; group: keyof EventGroups; locale: Locale; timeZone: string; side: "venue" | "organizer" }) {
  const t = await getT("wsVenues");
  const ds = displayStatus(e, group);
  const n = (v: number) => formatNumber(v, locale);
  const when = group === "live" ? `${t("tonight")} · ${formatDate(e.startsAt, "time", locale, timeZone)}${e.endsAt ? ` – ${formatDate(e.endsAt, "time", locale, timeZone)}` : ""}` : group === "past" ? formatDate(e.startsAt, "day", locale, timeZone) : `${formatDate(e.startsAt, "day", locale, timeZone)} · ${formatDate(e.startsAt, "time", locale, timeZone)}`;
  const where = side === "venue" ? (e.isGuestEvent && e.organizerName ? t("byOrganizer", { name: e.organizerName }) : null) : e.venueName ? t("atVenue", { name: e.venueName }) : null;
  let extra: string | null = null;
  if (side === "venue" && e.isGuestEvent && group !== "past") extra = t("guestEvent");
  else if (ds === "pending_venue") extra = t("waitingVenue");
  else if (group === "live") extra = [e.checkedInCount !== null ? t("checkedInN", { n: n(e.checkedInCount) }) : null, e.ticketsSold !== null ? t("soldN", { n: n(e.ticketsSold) }) : null].filter(Boolean).join(" · ") || null;
  else if (group === "upcoming") extra = e.ticketsSold !== null && e.capacity ? t("soldOf", { sold: n(e.ticketsSold), cap: n(e.capacity) }) : e.attendeeCount !== null ? t("bookedN", { n: n(e.attendeeCount) }) : null;
  else extra = [e.checkedInCount !== null ? t("checkedInN", { n: n(e.checkedInCount) }) : e.attendeeCount !== null ? t("bookedN", { n: n(e.attendeeCount) }) : null, e.reviewScore !== null ? `${e.reviewScore.toFixed(1)} ★` : null].filter(Boolean).join(" · ") || null;

  return (
    <Link href={`/workspace/events/${e.id}`} className="flex min-w-0 flex-col overflow-hidden rounded-panel bg-bg text-ink no-underline hover:text-ink hover:shadow-[var(--shadow-pop)]">
      <span className={cn("relative block h-[130px]", !e.heroImageUrl && "art-stripes")}>
        {e.heroImageUrl ? <img src={e.heroImageUrl} alt="" className="absolute inset-0 size-full object-cover" /> : null}
        <span className={cn("absolute left-2.5 top-2.5 max-w-[calc(100%-20px)] truncate whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold", DS_TONE[ds])}>{t(`ds_${ds}`)}</span>
      </span>
      <span className="flex min-w-0 flex-col gap-1 px-3.5 py-3">
        <span className="truncate text-[15px] font-extrabold">{e.title}</span>
        <span className="truncate text-[13px] text-muted">{[when, where].filter(Boolean).join(" · ")}</span>
        {extra ? <span className="truncate text-xs font-bold text-brand-ink">{extra}</span> : null}
      </span>
    </Link>
  );
}

export async function EventsSection({ title, action, groups, locale, timeZone, side }: { title: string; action: ReactNode; groups: EventGroups | null; locale: Locale; timeZone: string; side: "venue" | "organizer" }) {
  const t = await getT("wsVenues");
  const G: { key: keyof EventGroups; label: string; dot: string; empty: string }[] = [
    { key: "live", label: t("groupLive"), dot: "bg-live", empty: t("emptyLive") },
    { key: "upcoming", label: t("groupUpcoming"), dot: "bg-brand", empty: t("emptyUpcoming") },
    { key: "past", label: t("groupPast"), dot: "bg-subtle", empty: t("emptyPast") },
  ];
  return (
    <SectionCard className="gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="m-0 min-w-0 text-xl font-extrabold text-ink">{title}</h2>
        {action}
      </div>
      {groups ? (
        G.map((g) => {
          const list = groups[g.key].slice(0, g.key === "past" ? 6 : 12);
          return (
            <div key={g.key} className="flex flex-col gap-2.5">
              <span className="flex items-center gap-2">
                <span aria-hidden className={cn("size-2.5 rounded-full", g.dot)} />
                <h3 className="m-0 text-xs font-extrabold uppercase tracking-[0.08em] text-muted">{g.label}</h3>
              </span>
              {list.length === 0 ? (
                <p className="m-0 rounded-[18px] bg-bg p-4 text-sm text-muted">{g.empty}</p>
              ) : (
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr))]">
                  {list.map((e) => (
                    <EventTile key={e.id} e={e} group={g.key} locale={locale} timeZone={timeZone} side={side} />
                  ))}
                </div>
              )}
            </div>
          );
        })
      ) : (
        <p className="m-0 rounded-[18px] bg-bg p-4 text-sm text-muted">{t("eventsUnavailable")}</p>
      )}
    </SectionCard>
  );
}

export async function TeamStrip({ title, team, line }: { title: string; team: TeamPreview | null; line: string | null }) {
  const t = await getT("wsVenues");
  const shown = team?.members.slice(0, 4) ?? [];
  const more = team ? team.count - shown.length : 0;
  return (
    <section className="flex flex-wrap items-center gap-3.5 rounded-card bg-surface p-6">
      <span className="flex min-w-0 flex-[1_1_200px] flex-col gap-0.5">
        <h2 className="m-0 text-lg font-extrabold text-ink">{title}</h2>
        {line ? <span className="text-[13px] text-muted">{line}</span> : null}
      </span>
      {shown.length > 0 ? (
        <span className="flex">
          {shown.map((m, i) => (
            <span key={`${m.name}-${i}`} className={cn("rounded-full border-[3px] border-white", i > 0 && "-ml-2.5")}>
              <Avatar name={m.name} src={m.avatarUrl} size={34} />
            </span>
          ))}
          {more > 0 ? <span className="-ml-2.5 flex size-10 items-center justify-center rounded-full border-[3px] border-white bg-ink-2 text-xs font-extrabold text-white">+{more}</span> : null}
        </span>
      ) : null}
      <Link href="/workspace/team" className="text-sm font-extrabold">
        {t("manageTeam")}
      </Link>
    </section>
  );
}

/** Map preview: Google embed when a public key and coordinates exist, else the design's placeholder. */
export function MapPreview({ lat, lng, label, emptyText }: { lat: number | null; lng: number | null; label: string; emptyText: string }) {
  const key = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY;
  if (key && lat !== null && lng !== null) {
    return (
      <iframe
        title={label}
        src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(key)}&q=${lat},${lng}&zoom=15`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="h-[200px] w-full rounded-[20px] border-none"
      />
    );
  }
  return (
    <div role="img" aria-label={label} className="relative flex h-[200px] items-end rounded-[20px] p-3 [background:repeating-linear-gradient(135deg,#dcd6f0_0_16px,#e7e2f7_16px_32px)]">
      {lat !== null && lng !== null ? <span aria-hidden className="absolute left-[48%] top-[42%] size-[30px] rounded-full border-[5px] border-white bg-brand shadow-[0_4px_12px_rgba(20,18,31,0.25)]" /> : <span className="rounded-full bg-surface px-3 py-1.5 text-xs font-bold text-muted">{emptyText}</span>}
    </div>
  );
}
