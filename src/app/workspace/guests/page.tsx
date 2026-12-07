import Link from "next/link";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import { Page, PageHeader } from "@/ui/Page";
import { Card } from "@/ui/Card";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { ButtonLink } from "@/ui/Button";
import { EmptyState, Notice } from "@/ui/States";
import { cn } from "@/ui/cn";
import { ExportButton } from "@/features/bookings/ExportButton";
import { KpiCard, KpiRow } from "@/features/bookings/KpiCard";
import { loadEventOptions } from "@/features/bookings/server";
import { GuestPanel } from "@/features/guests/GuestPanel";
import { GuestsFilters } from "@/features/guests/GuestsFilters";
import { loadGuest, loadGuests, loadGuestSummary } from "@/features/guests/server";
import { GUEST_SORTS, SEGMENTS, TAG_TONE, type GuestSort, type Segment } from "@/features/guests/types";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const ID = /^[\w-]{1,80}$/;
const PAGE = 25;

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<SP> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="guests" />;
  // § L: owners and admins only.
  if (ws.role === "member") return <NoAccess partnerName={ws.partner.name} />;

  const sp = await searchParams;
  const t = await getT("wsGuests");
  const locale = await getLocale();
  const tz = ws.partner.timezone;

  const q = one(sp.q).slice(0, 100);
  const segment: Segment = (SEGMENTS as string[]).includes(one(sp.seg)) ? (one(sp.seg) as Segment) : "all";
  const sort: GuestSort = (GUEST_SORTS as string[]).includes(one(sp.sort)) ? (one(sp.sort) as GuestSort) : "lastVisit";
  const eventId = ID.test(one(sp.event)) ? one(sp.event) : "";
  const cursor = one(sp.cursor) || undefined;
  const from = Math.max(0, Number.parseInt(one(sp.from), 10) || 0);
  const selected = ID.test(one(sp.guest)) ? one(sp.guest) : "";

  const [list, summary, profile, events] = await Promise.all([
    loadGuests({ q, segment, sort, eventId: eventId || undefined, cursor, limit: PAGE }),
    loadGuestSummary(),
    selected ? loadGuest(selected) : Promise.resolve(null),
    loadEventOptions(),
  ]);

  const header = (actions?: React.ReactNode) => <PageHeader title={t("title")} sub={t("sub", { name: ws.partner.name })} actions={actions} />;
  if (list.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (list.status === "missing") {
    return (
      <Page>
        {header()}
        <NotAvailableYet />
      </Page>
    );
  }
  if (list.status !== "ok") {
    return (
      <Page>
        {header()}
        <Notice tone="danger" title={t("loadErrorTitle")}>
          {t("loadErrorBody")}
        </Notice>
      </Page>
    );
  }

  const s = summary.status === "ok" ? summary.data : null;
  const n = (v: number | null | undefined) => formatNumber(v ?? null, locale);
  const keep = (extra: Record<string, string | null>) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (segment !== "all") p.set("seg", segment);
    if (sort !== "lastVisit") p.set("sort", sort);
    if (eventId) p.set("event", eventId);
    if (cursor) p.set("cursor", cursor);
    if (from) p.set("from", String(from));
    for (const [k, v] of Object.entries(extra)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    const str = p.toString();
    return `/workspace/guests${str ? `?${str}` : ""}`;
  };
  const rows = list.data.items;
  const filtering = q !== "" || segment !== "all" || eventId !== "";
  const nextHref = list.data.nextCursor ? keep({ cursor: list.data.nextCursor, from: String(from + rows.length), guest: null }) : null;
  const firstHref = from > 0 ? keep({ cursor: null, from: null, guest: null }) : null;

  const exportRows = rows.map((g) => [
    g.displayName,
    g.email ?? "",
    g.tags.map((x) => t(`tag_${x.key}`)).join(", "),
    String(g.visitsCount ?? ""),
    g.lastVisitAt ? formatDate(g.lastVisitAt, "dayShort", locale, tz) : "",
    formatMoney(g.totalSpentCents, g.currency, locale),
    g.follows ? t("yes") : t("no"),
    g.isBanned ? t("yes") : t("no"),
  ]);

  return (
    <Page>
      {header(
        <ExportButton
          kind="guests"
          filters={{ q: q || null, segment, eventId: eventId || null, sort }}
          fallback={{ filename: "guests.csv", header: [t("colGuest"), t("csvEmail"), t("tags"), t("colVisits"), t("colLast"), t("colSpent"), t("csvFollows"), t("csvBanned")], rows: exportRows }}
        />,
      )}

      {s ? (
        <KpiRow min={170}>
          <KpiCard label={t("kpiGuests")} value={n(s.total)} sub={t("kpiGuestsSub")} tone="brand" />
          <KpiCard label={t("kpiRegulars")} value={n(s.regulars)} sub={t("kpiRegularsSub")} tone="success" />
          <KpiCard label={t("kpiNew")} value={n(s.new30d)} sub={t("kpiNewSub")} tone="live" />
          <KpiCard label={t("kpiNotBack")} value={n(s.notBack)} sub={t("kpiNotBackSub")} tone="neutral" />
          <KpiCard label={t("kpiBanned")} value={n(s.banned)} sub={t("kpiBannedSub")} tone="danger" />
        </KpiRow>
      ) : null}

      <div className={cn("grid gap-5", selected && "xl:grid-cols-[minmax(0,1fr)_420px]")}>
        <Card className="gap-4">
          <GuestsFilters
            q={q}
            segment={segment}
            sort={sort}
            eventId={eventId}
            events={events.status === "ok" ? events.data.slice().reverse().slice(0, 60).map((e) => ({ id: e.id, label: `${e.title} · ${formatDate(e.startsAt, "dayShort", locale, tz)}` })) : []}
            counts={s ? { all: s.total, regular: s.regulars, vip: s.vip, new: s.new30d, notBack: s.notBack, banned: s.banned } : {}}
          />
          {rows.length === 0 ? (
            filtering ? (
              <EmptyState compact title={t("noMatch")} actions={<ButtonLink href="/workspace/guests" variant="secondary">{t("reset")}</ButtonLink>} />
            ) : (
              <EmptyState compact title={t("emptyTitle")}>
                {t("emptyBody")}
              </EmptyState>
            )
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-0 text-sm">
                <caption className="sr-only">{t("title")}</caption>
                <thead>
                  <tr className="text-left text-xs font-extrabold uppercase tracking-[0.06em] text-muted">
                    <th scope="col" className="border-b border-line-soft px-3 pb-3">{t("colGuest")}</th>
                    <th scope="col" className="border-b border-line-soft px-3 pb-3 max-md:hidden">{t("tags")}</th>
                    <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right">{t("colVisits")}</th>
                    <th scope="col" className="border-b border-line-soft px-3 pb-3 max-sm:hidden">{t("colLast")}</th>
                    <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right max-sm:hidden">{t("colSpent")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((g) => {
                    const on = g.guestId === selected;
                    return (
                      <tr key={g.guestId} className={cn("relative", on ? "bg-brand-soft/60" : "hover:bg-bg/60")}>
                        <td className="border-b border-line-soft px-3 py-3">
                          <Link href={keep({ guest: g.guestId })} scroll={false} aria-current={on ? "true" : undefined} className="flex items-center gap-3 text-ink no-underline after:absolute after:inset-0">
                            <Avatar name={g.displayName} size={36} />
                            <span className="flex min-w-0 flex-col">
                              <span className="truncate font-extrabold">{g.displayName}</span>
                              <span className="truncate text-xs text-muted">{g.email ?? (g.bookingsCount ? t("bookedTimes", { count: g.bookingsCount }) : t("emailHidden"))}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="border-b border-line-soft px-3 py-3 max-md:hidden">
                          <span className="flex flex-wrap gap-1">
                            {g.tags.map((x) => (
                              <Badge key={x.key} tone={TAG_TONE[x.key]} size="sm">
                                {t(`tag_${x.key}`)}
                              </Badge>
                            ))}
                          </span>
                        </td>
                        <td className="border-b border-line-soft px-3 py-3 text-right font-bold tabular">{n(g.visitsCount)}</td>
                        <td className="border-b border-line-soft px-3 py-3 text-muted max-sm:hidden">{formatDate(g.lastVisitAt, "dayShort", locale, tz)}</td>
                        <td className="border-b border-line-soft px-3 py-3 text-right font-bold tabular max-sm:hidden">{formatMoney(g.totalSpentCents, g.currency, locale)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
              <span>{list.data.total !== null ? t("showingOf", { from: n(from + 1), to: n(from + rows.length), total: n(list.data.total) }) : t("showing", { from: n(from + 1), to: n(from + rows.length) })}</span>
              <span className="flex gap-1.5">
                {firstHref ? (
                  <ButtonLink href={firstHref} variant="secondary" size="sm">
                    {t("first")}
                  </ButtonLink>
                ) : null}
                {nextHref ? (
                  <ButtonLink href={nextHref} variant="secondary" size="sm">
                    {t("next")}
                  </ButtonLink>
                ) : null}
              </span>
            </div>
          ) : null}
        </Card>

        {profile ? (
          profile.status === "ok" ? (
            <GuestPanel g={profile.data} timeZone={tz} partnerName={ws.partner.name} closeHref={keep({ guest: null })} />
          ) : (
            <Card>
              <Notice tone={profile.status === "notFound" ? "info" : "danger"} title={profile.status === "notFound" ? t("profileGone") : t("loadErrorTitle")}>
                {profile.status === "missing" ? t("unavailable") : null}
              </Notice>
            </Card>
          )
        ) : null}
      </div>
      <p className="m-0 text-xs text-muted">{t("privacy")}</p>
    </Page>
  );
}
