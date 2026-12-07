import { MapPin, Repeat } from "lucide-react";
import Link from "next/link";
import type { Locale } from "@/i18n/define";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import type { T } from "@/i18n/server";
import { Badge, ButtonLink, DataList, type Column } from "@/ui";
import { EventActionsMenu, type MenuEvent } from "../menu/EventActionsMenu";
import { FREQ_KEY, STATUS_PILL, eventCapabilities } from "../status";
import { isoToZonedDate, isoToZonedTime } from "../time";
import type { EventListItem } from "../types";
import { Bar, coverStyle } from "../ui";

type Ctx = { t: T<"wsEvents">; locale: Locale; tz: string; partnerType: "venue" | "organizer"; now: number };

export function whenText(e: EventListItem, c: Ctx) {
  const today = isoToZonedDate(new Date(c.now).toISOString(), c.tz);
  if (isoToZonedDate(e.startsAt, c.tz) === today && e.status !== "cancelled") return c.t("tonightAt", { time: isoToZonedTime(e.startsAt, c.tz) });
  return formatDate(e.startsAt, "dayTime", c.locale, c.tz);
}

export function whereText(e: EventListItem, c: Ctx) {
  if (e.isGuestEvent) return c.t("whereHostedBy", { name: e.organizerName ?? "—" });
  if (!e.venue) return c.t("whereNone");
  const name = [e.venue.name, e.venue.city].filter(Boolean).join(", ");
  if (e.venueApprovalStatus === "pending") return c.t("whereWaiting", { name: e.venue.name });
  if (c.partnerType === "organizer") {
    if (!e.venue.registered) return c.t("whereGoogle", { name });
    return c.t("wherePartner", { name });
  }
  return name;
}

function menuEvent(e: EventListItem): MenuEvent {
  return {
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
    hostingVenueName: e.venue?.registered && e.venueApprovalStatus !== "not_needed" ? e.venue.name : null,
  };
}

function StatusBadge({ e, t }: { e: EventListItem; t: T<"wsEvents"> }) {
  const pill = STATUS_PILL[e.displayStatus];
  return (
    <Badge tone={pill.tone} dot={e.displayStatus === "live"}>
      {t(pill.label)}
    </Badge>
  );
}

function Sales({ e, c }: { e: EventListItem; c: Ctx }) {
  if (e.capacity && e.ticketsSold !== null) {
    return (
      <span className="flex min-w-[140px] flex-col gap-1.5">
        <span className="text-[13px] font-bold text-ink tabular">{c.t("soldOf", { sold: formatNumber(e.ticketsSold, c.locale), cap: formatNumber(e.capacity, c.locale) })}</span>
        <Bar value={e.ticketsSold} max={e.capacity} />
      </span>
    );
  }
  if (e.reservationCount > 0 || e.status !== "draft") return <span className="text-[13px] font-bold text-ink-2">{c.t("bookingsN", { count: e.reservationCount })}</span>;
  return <span className="text-[13px] font-semibold text-muted">{c.t("ticketsNotSet")}</span>;
}

function revenueText(e: EventListItem, c: Ctx) {
  if (e.isGuestEvent) return c.t("organizerEvent");
  return formatMoney(e.revenueCents, e.currency, c.locale);
}

/** Desktop table (≥ md) and phone cards (< md). */
export function EventsList({ rows, ctx }: { rows: EventListItem[]; ctx: Ctx }) {
  const { t } = ctx;
  const columns: Column<EventListItem>[] = [
    {
      key: "event",
      header: t("colEvent"),
      cell: (e) => (
        <Link href={`/workspace/events/${e.id}`} className="group/ev flex min-w-[260px] items-center gap-3 no-underline">
          <span aria-hidden className="size-14 shrink-0 rounded-tile" style={coverStyle(e.heroImageUrl, e.id, false)} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-[15px] font-extrabold text-ink group-hover/ev:text-brand-ink">{e.title}</span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-muted">
              {whenText(e, ctx)}
              {e.series ? (
                <span className="inline-flex items-center gap-1 text-brand-ink">
                  <Repeat size={12} aria-hidden />
                  {t(FREQ_KEY[e.series.freq])}
                </span>
              ) : null}
            </span>
          </span>
        </Link>
      ),
    },
    { key: "status", header: t("colStatus"), cell: (e) => <StatusBadge e={e} t={t} /> },
    {
      key: "place",
      header: t("colPlace"),
      cell: (e) => <span className="line-clamp-2 max-w-[220px] text-[13px] font-semibold text-ink-2">{whereText(e, ctx)}</span>,
    },
    { key: "sales", header: t("colSales"), cell: (e) => <Sales e={e} c={ctx} /> },
    {
      key: "revenue",
      header: t("colRevenue"),
      align: "right",
      cell: (e) => <span className={e.isGuestEvent ? "text-xs font-bold text-muted" : "whitespace-nowrap font-extrabold text-ink tabular"}>{revenueText(e, ctx)}</span>,
    },
    {
      key: "actions",
      header: <span className="sr-only">{t("colActions")}</span>,
      align: "right",
      cell: (e) => {
        const can = eventCapabilities(e);
        return (
          <span className="flex items-center justify-end gap-1.5">
            {can.edit ? (
              <ButtonLink href={`/workspace/events/${e.id}/edit`} variant="soft" size="sm">
                {t("edit")}
              </ButtonLink>
            ) : null}
            <EventActionsMenu event={menuEvent(e)} tz={ctx.tz} />
          </span>
        );
      },
    },
  ];

  return (
    <>
      <div className="hidden rounded-card bg-surface p-4 md:block md:p-5">
        <DataList rows={rows} columns={columns} rowKey={(e) => e.id} caption={t("listCaption")} />
      </div>
      <ul className="m-0 grid list-none gap-4 p-0 md:hidden">
        {rows.map((e) => (
          <li key={e.id}>
            <EventCard e={e} ctx={ctx} />
          </li>
        ))}
      </ul>
    </>
  );
}

function EventCard({ e, ctx }: { e: EventListItem; ctx: Ctx }) {
  const { t, locale } = ctx;
  const can = eventCapabilities(e);
  const pill = STATUS_PILL[e.displayStatus];
  const stats = [
    { v: formatNumber(e.reservationCount, locale), l: t("statBookings") },
    { v: formatNumber(e.songSuggestionsCount, locale), l: t("statSongs") },
    { v: formatNumber(e.checkedInCount, locale), l: t("statCheckedIn") },
    { v: e.reviewScore !== null ? e.reviewScore.toFixed(1) : "—", l: t("statRating") },
  ];
  return (
    <article className="flex flex-col overflow-hidden rounded-card bg-surface">
      <Link href={`/workspace/events/${e.id}`} aria-label={e.title} className="block no-underline">
        <div className="relative h-40" style={coverStyle(e.heroImageUrl, e.id)}>
          <span className="absolute left-3.5 top-3.5">
            <Badge tone={pill.tone} dot={e.displayStatus === "live"}>
              {t(pill.label)}
            </Badge>
          </span>
          {e.series ? (
            <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-extrabold text-ink">
              <Repeat size={12} aria-hidden />
              {t(FREQ_KEY[e.series.freq])}
            </span>
          ) : null}
          <span className="absolute inset-x-4 bottom-3.5 flex flex-col text-white">
            <span className="text-xs font-extrabold tracking-[0.06em] opacity-85">{whenText(e, ctx)}</span>
            <span className="text-[22px] font-extrabold leading-tight tracking-[-0.02em]">{e.title}</span>
          </span>
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-ink-2">
          <MapPin size={16} aria-hidden className="shrink-0" />
          <span className="min-w-0 truncate">{whereText(e, ctx)}</span>
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {stats.map((s) => (
            <span key={s.l} className="flex min-w-0 flex-col items-center rounded-tile bg-bg px-1 py-2 text-center">
              <span className="text-[17px] font-extrabold text-ink tabular">{s.v}</span>
              <span className="w-full truncate text-[11px] font-extrabold tracking-[0.04em] text-muted">{s.l}</span>
            </span>
          ))}
        </div>
        <span className="flex flex-col gap-1">
          <span className="flex justify-between gap-2 text-[13px] font-bold">
            <span className="text-ink-2">
              {e.capacity && e.ticketsSold !== null
                ? t("soldOf", { sold: formatNumber(e.ticketsSold, locale), cap: formatNumber(e.capacity, locale) })
                : t("bookingsN", { count: e.reservationCount })}
            </span>
            <span className="text-ink tabular">{revenueText(e, ctx)}</span>
          </span>
          {e.capacity && e.ticketsSold !== null ? <Bar value={e.ticketsSold} max={e.capacity} /> : null}
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line-soft pt-3">
          <ButtonLink href={`/workspace/events/${e.id}`} size="sm">
            {t("overview")}
          </ButtonLink>
          {can.edit ? (
            <ButtonLink href={`/workspace/events/${e.id}/edit`} variant="soft" size="sm">
              {t("edit")}
            </ButtonLink>
          ) : null}
          {!e.isGuestEvent ? (
            <>
              <ButtonLink href={`/workspace/door?event=${e.id}`} variant="ghost" size="sm">
                {t("door")}
              </ButtonLink>
              <ButtonLink href={`/workspace/bookings?event=${e.id}`} variant="ghost" size="sm">
                {t("bookings")}
              </ButtonLink>
            </>
          ) : null}
          <span className="ml-auto">
            <EventActionsMenu event={menuEvent(e)} tz={ctx.tz} showLinks={false} />
          </span>
        </span>
      </div>
    </article>
  );
}

export type EventsCtx = Ctx;
