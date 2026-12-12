import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/i18n/format";
import { Page, PageHeader } from "@/ui/Page";
import { Card } from "@/ui/Card";
import { ButtonLink } from "@/ui/Button";
import { EmptyState, Notice } from "@/ui/States";
import { AddBookingButton } from "@/features/bookings/AddBookingModal";
import { BookingsFilters } from "@/features/bookings/BookingsFilters";
import { BookingsTable } from "@/features/bookings/BookingsTable";
import { ExportButton } from "@/features/bookings/ExportButton";
import { KpiCard, KpiRow } from "@/features/bookings/KpiCard";
import { endOf, loadBookingSummary, loadBookings, loadEventOptions, loadTicketTypes } from "@/features/bookings/server";
import { guestLabel, paymentLabel, statusLabel, ticketsLabel } from "@/features/bookings/status";
import type { BookingSort, BookingTab, BookingSummary } from "@/features/bookings/types";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const TABS: BookingTab[] = ["all", "confirmed", "checkedIn", "payAtVenue", "refunds", "cancelled"];
const SORTS: BookingSort[] = ["newest", "oldest", "amount_desc"];
const PAGE = 25;

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<SP> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="bookings" />;
  const sp = await searchParams;
  const t = await getT("wsBookings");
  const locale = await getLocale();
  const tz = ws.partner.timezone;

  const q = one(sp.q).slice(0, 100);
  const event = /^[\w-]{1,80}$/.test(one(sp.event)) ? one(sp.event) : "";
  const tt = /^[\w-]{1,80}$/.test(one(sp.tt)) ? one(sp.tt) : "";
  const sort = (SORTS as string[]).includes(one(sp.sort)) ? (one(sp.sort) as BookingSort) : "newest";
  const pending = one(sp.pending) === "1";
  const tab: BookingTab = pending ? "pendingApproval" : (TABS as string[]).includes(one(sp.tab)) ? (one(sp.tab) as BookingTab) : "all";
  const cursor = one(sp.cursor) || undefined;
  const from = Math.max(0, Number.parseInt(one(sp.from), 10) || 0);

  const [eventsRes, tiersRes] = await Promise.all([loadEventOptions(), event ? loadTicketTypes(event) : Promise.resolve(null)]);
  const tiers = tiersRes?.status === "ok" ? tiersRes.data.tiers : [];
  const ticketTypeName = tiers.find((x) => x.id === tt)?.name;

  const [res, summaryRes] = await Promise.all([
    loadBookings({ q, tab, eventId: event || undefined, ticketType: tt || undefined, ticketTypeName, sort, cursor, from, limit: PAGE }),
    loadBookingSummary({ eventId: event || undefined, ticketType: tt || undefined }),
  ]);

  if (res.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  const header = (actions?: React.ReactNode) => <PageHeader title={t("title")} sub={t("sub", { name: ws.partner.name })} actions={actions} />;
  if (res.status === "missing") {
    return (
      <Page>
        {header()}
        <NotAvailableYet />
      </Page>
    );
  }
  if (res.status !== "ok") {
    return (
      <Page>
        {header()}
        <Notice tone="danger" title={t("loadErrorTitle")}>
          {t("loadErrorBody")}
        </Notice>
      </Page>
    );
  }

  const { list } = res.data;
  const summary: BookingSummary | null = summaryRes.status === "ok" ? summaryRes.data : res.data.summary;
  const events = eventsRes.status === "ok" ? eventsRes.data : [];
  const now = Date.now();
  const bookable = events.filter((e) => endOf(e) > now && e.status !== "cancelled" && !e.isGuestEvent);
  const filtering = q !== "" || event !== "" || tt !== "" || tab !== "all";

  const n = (v: number | null | undefined) => (v === null || v === undefined ? "—" : formatNumber(v, locale));
  const kpis = summary ? (
    <KpiRow>
      <KpiCard label={t("kpiBookings")} value={n(summary.bookings)} sub={t("kpiBookingsSub")} tone="brand" />
      <KpiCard label={t("kpiGuests")} value={n(summary.ticketsIssued)} sub={t("kpiGuestsSub")} tone="success" />
      <KpiCard label={t("kpiCheckedIn")} value={n(summary.ticketsCheckedIn)} sub={summary.showUpRate !== null ? t("kpiShowUp", { rate: formatPercent(summary.showUpRate, locale) }) : t("kpiCheckedInSub")} tone="brand" />
      <KpiCard label={t("kpiPayAtVenue")} value={n(summary.payAtVenueUnpaidTickets)} sub={t("kpiPayAtVenueSub")} tone="warning" />
      <KpiCard label={t("kpiGroups")} value={n(summary.groupBookings)} sub={summary.avgGroupSize !== null ? t("kpiGroupsSub", { n: summary.avgGroupSize.toLocaleString(locale === "fr" ? "fr-FR" : "en-GB") }) : t("kpiGroupsSubNone")} tone="live" />
    </KpiRow>
  ) : null;

  const exportRows = (res.data.exportRows ?? list.rows).map((r) => {
    const g = guestLabel(r, t);
    return [r.ref, g.name, r.buyerEmail ?? "", r.eventTitle, ticketsLabel(r, t), formatMoney(r.totalCents, r.currency, locale), paymentLabel(r, t), statusLabel(r, t), formatDate(r.orderedAt, "dayTime", locale, tz)];
  });

  const base = new URLSearchParams();
  if (q) base.set("q", q);
  if (event) base.set("event", event);
  if (tt) base.set("tt", tt);
  if (sort !== "newest") base.set("sort", sort);
  if (pending) base.set("pending", "1");
  else if (tab !== "all") base.set("tab", tab);
  const nextHref = list.nextCursor ? `/workspace/bookings?${new URLSearchParams([...base, ["cursor", list.nextCursor], ["from", String(from + list.rows.length)]]).toString()}` : null;
  const prevHref = from > 0 ? (res.data.local ? `/workspace/bookings?${new URLSearchParams([...base, ["cursor", String(Math.max(0, from - PAGE))], ["from", String(Math.max(0, from - PAGE))]]).toString()}` : `/workspace/bookings${base.size ? `?${base.toString()}` : ""}`) : null;

  return (
    <Page>
      {header(
        <>
          <ExportButton
            kind="bookings"
            filters={{ eventId: event || null, tab, ticketTypeIds: tt || null, q: q || null }}
            fallback={{ filename: "bookings.csv", header: [t("colBooking"), t("colGuest"), t("csvEmail"), t("colEvent"), t("colTickets"), t("colAmount"), t("colPayment"), t("colStatus"), t("colBooked")], rows: exportRows }}
          />
          <AddBookingButton events={bookable.map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt }))} timeZone={tz} defaultEventId={event || undefined} />
        </>,
      )}
      {kpis}
      <Card padding="none" className="gap-4 px-4 py-5 sm:px-6">
        <BookingsFilters
          params={{ q, event, tt, sort, tab: pending ? "all" : tab, pending }}
          events={events.map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt })).reverse()}
          tiers={tiers.map((x) => ({ id: x.id, name: x.name }))}
          tabCounts={summary?.tabCounts ?? {}}
          timeZone={tz}
        />
        {list.rows.length === 0 ? (
          filtering ? (
            <EmptyState compact title={t("noResults")} actions={<ButtonLink href="/workspace/bookings" variant="secondary">{t("resetFilters")}</ButtonLink>} />
          ) : (
            <EmptyState compact title={t("emptyTitle")}>
              {t("emptyBody")}
            </EmptyState>
          )
        ) : (
          <BookingsTable rows={list.rows} />
        )}
        {list.rows.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
            <span>
              {list.total !== null
                ? t("showingOf", { from: formatNumber(from + 1, locale), to: formatNumber(from + list.rows.length, locale), total: formatNumber(list.total, locale) })
                : t("showing", { from: formatNumber(from + 1, locale), to: formatNumber(from + list.rows.length, locale) })}
            </span>
            <span className="flex gap-1.5">
              {prevHref ? (
                <ButtonLink href={prevHref} variant="secondary" size="sm">
                  {t("previous")}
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
    </Page>
  );
}
