import { Building2, CalendarPlus, ExternalLink, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, formatNumber, formatPercent, formatRelative } from "@/i18n/format";
import { Avatar, Badge, ButtonLink, Card, CardHeader, EmptyState, Kpi, Notice, type Tone } from "@/ui";
import { Page, PageHeader } from "@/ui/Page";
import { isPast, loadEvents } from "@/features/events/data";
import { coverStyle } from "@/features/events/ui";
import { AskVenue } from "@/features/partners/AskVenue";
import { loadPartnerVenues, loadPlacesUsed, loadSentRequests } from "@/features/partners/data";
import type { RequestStatus } from "@/features/partners/types";
import { WithdrawButton } from "@/features/partners/WithdrawButton";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NotAvailableYet } from "@/workspace/states";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsPartners");
  return { title: t("title") };
}

const STATUS: Record<RequestStatus, { tone: Tone; key: "stPending" | "stApproved" | "stDeclined" | "stWithdrawn" | "stExpired" }> = {
  pending: { tone: "warning", key: "stPending" },
  approved: { tone: "success", key: "stApproved" },
  declined: { tone: "danger", key: "stDeclined" },
  withdrawn: { tone: "neutral", key: "stWithdrawn" },
  expired: { tone: "neutral", key: "stExpired" },
};

const humanize = (slug: string | null) => (slug ? slug.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : null);

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="partners" />;
  const [t, locale] = await Promise.all([getT("wsPartners"), getLocale()]);
  const tz = ws.partner.timezone;

  if (ws.partner.partnerType === "venue") {
    return (
      <Page>
        <PageHeader title={t("title")} sub={t("subVenue")} />
        <Card>
          <EmptyState
            icon={<Building2 size={26} aria-hidden />}
            title={t("venueTitle")}
            actions={
              <ButtonLink href="/workspace/venues" variant="secondary">
                {t("openVenues")}
              </ButtonLink>
            }
          >
            {t("venueBody")}
          </EmptyState>
        </Card>
      </Page>
    );
  }

  const [sent, partners, places, events] = await Promise.all([loadSentRequests(), loadPartnerVenues(), loadPlacesUsed(), loadEvents()]);
  const now = Date.now();
  const requestable =
    events.status === "ok"
      ? events.data
          .filter((e) => !e.isGuestEvent && ["draft", "scheduled", "published"].includes(e.status) && !isPast(e, now) && e.venueApprovalStatus !== "approved" && e.venueApprovalStatus !== "pending")
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
          .map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt, endsAt: e.endsAt, status: e.status }))
      : [];
  const sentAvailable = sent.status !== "missing";

  return (
    <Page>
      <PageHeader title={t("title")} sub={t("sub")} actions={<AskVenue events={requestable} tz={tz} available={sentAvailable} />} />

      {partners.status === "ok" ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi tone="white" label={t("kpiPartners")} value={formatNumber(partners.data.kpis.partnerVenues, locale)} sub={t("kpiPartnersSub")} />
          <Kpi tone="white" label={t("kpiPending")} value={formatNumber(partners.data.kpis.pending, locale)} sub={t("kpiPendingSub")} />
          <Kpi tone="white" label={t("kpiEvents")} value={formatNumber(partners.data.kpis.eventsAtPartners, locale)} sub={t("kpiEventsSub")} />
          <Kpi tone="white" label={t("kpiRate")} value={formatPercent(partners.data.kpis.approvalRate, locale)} sub={t("kpiRateSub")} />
        </div>
      ) : null}

      <Card>
        <CardHeader title={t("sentTitle")} />
        {sent.status === "missing" ? (
          <Notice tone="info" className="mt-3">
            {t("requestsMissing")}
          </Notice>
        ) : sent.status !== "ok" ? (
          <Notice tone="danger" className="mt-3">
            {t("loadError")}
          </Notice>
        ) : sent.data.length === 0 ? (
          <p className="m-0 mt-2 text-sm text-muted">{t("sentEmpty")}</p>
        ) : (
          <ul className="m-0 mt-2 flex list-none flex-col p-0">
            {sent.data.map((r) => {
              const st = STATUS[r.status];
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 border-b border-line-soft py-3.5 last:border-b-0">
                  <Avatar name={r.venue.name} src={r.venue.logoUrl} size={44} shape="square" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[15px] font-extrabold text-ink">
                      {r.venue.name} ·{" "}
                      {r.event ? (
                        <Link href={`/workspace/events/${r.event.id}`} className="text-ink hover:text-brand-ink">
                          {r.event.title}
                        </Link>
                      ) : (
                        t("newEvent")
                      )}
                    </span>
                    <span className="text-xs font-semibold text-muted">
                      {[r.startsAt ? formatDate(r.startsAt, "dayTime", locale, tz) : null, r.createdAt ? t("sentAgo", { when: formatRelative(r.createdAt, locale, now) }) : null].filter(Boolean).join(" · ")}
                    </span>
                    {r.status === "declined" && r.declineReason ? <span className="text-xs font-semibold text-danger">{t("declineReason", { reason: r.declineReason })}</span> : null}
                  </span>
                  <Badge tone={st.tone}>{t(st.key)}</Badge>
                  {r.status === "pending" ? <WithdrawButton id={r.id} venue={r.venue.name} /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <section aria-labelledby="partners-title" className="flex flex-col gap-3">
        <h2 id="partners-title" className="m-0 text-xl font-extrabold text-ink">
          {t("partnersTitle")}
        </h2>
        {partners.status === "missing" ? (
          <NotAvailableYet compact />
        ) : partners.status !== "ok" ? (
          <Notice tone="danger">{t("loadError")}</Notice>
        ) : partners.data.items.length === 0 ? (
          <Card>
            <EmptyState compact icon={<Building2 size={26} aria-hidden />} title={t("partnersEmptyTitle")}>
              {t("partnersEmptyBody")}
            </EmptyState>
          </Card>
        ) : (
          <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {partners.data.items.map((p) => (
              <li key={p.venue.id} className="flex flex-col overflow-hidden rounded-card bg-surface">
                <span aria-hidden className="block h-[110px]" style={coverStyle(p.venue.coverImageUrl, p.venue.id, false)} />
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-base font-extrabold text-ink">{p.venue.name}</span>
                    <Badge tone="brand" size="sm">
                      {t("partner")}
                    </Badge>
                  </div>
                  <span className="text-[13px] text-muted">
                    {[humanize(p.venue.venueType), p.venue.area ?? p.venue.city, p.venue.capacity ? t("capacityN", { count: formatNumber(p.venue.capacity, locale) }) : null].filter(Boolean).join(" · ")}
                  </span>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-bold text-ink-2">
                    <span>{t("eventsN", { count: p.eventsCount })}</span>
                    <span>{t("guestsTotal", { count: p.guestsCount })}</span>
                    <span>{p.nextEventAt ? t("next", { date: formatDate(p.nextEventAt, "dayShort", locale, tz) }) : t("noDate")}</span>
                  </div>
                  {p.hasPendingRequest ? <span className="text-xs font-bold text-warning">{t("pendingHere")}</span> : null}
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    <ButtonLink href={`/workspace/events/new?${new URLSearchParams({ venueId: p.venue.id, venueName: p.venue.name }).toString()}`} size="sm" icon={<CalendarPlus size={14} aria-hidden />}>
                      {t("createHere")}
                    </ButtonLink>
                    <ButtonLink href={`/venues/${encodeURIComponent(p.venue.slug ?? p.venue.id)}`} size="sm" variant="secondary" external iconRight={<ExternalLink size={13} aria-hidden />}>
                      {t("viewVenue")}
                    </ButtonLink>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {places.status === "missing" ? null : (
        <Card>
          <CardHeader title={t("placesTitle")} sub={t("placesSub")} />
          {places.status !== "ok" ? (
            <Notice tone="danger" className="mt-3">
              {t("loadError")}
            </Notice>
          ) : places.data.length === 0 ? (
            <p className="m-0 mt-2 text-sm text-muted">{t("placesEmpty")}</p>
          ) : (
            <ul className="m-0 mt-2 flex list-none flex-col p-0">
              {places.data.map((p, i) => (
                <li key={`${p.name}-${i}`} className="flex items-center gap-3 border-b border-line-soft py-3 last:border-b-0">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-bg text-muted">
                    <MapPin size={18} aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-extrabold text-ink">{p.name}</span>
                    <span className="truncate text-xs text-muted">{[[p.address, p.area ?? p.city].filter(Boolean).join(", "), t("eventsN", { count: p.eventsCount })].filter(Boolean).join(" · ")}</span>
                  </span>
                  {p.lastUsedAt ? <span className="hidden text-xs font-semibold text-muted sm:block">{t("lastUsed", { date: formatDate(p.lastUsedAt, "dayShort", locale, tz) })}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </Page>
  );
}
