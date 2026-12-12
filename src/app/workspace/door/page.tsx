import Link from "next/link";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/i18n/format";
import { Page, PageHeader, Tabs } from "@/ui/Page";
import { Card, CardHeader } from "@/ui/Card";
import { Badge } from "@/ui/Badge";
import { ButtonLink } from "@/ui/Button";
import { EmptyState, Notice } from "@/ui/States";
import { BarChart, HBars } from "@/features/analytics/charts";
import { ExportButton } from "@/features/bookings/ExportButton";
import { KpiCard, KpiRow } from "@/features/bookings/KpiCard";
import { endOf, isTonight, loadEventOptions } from "@/features/bookings/server";
import type { EventOption } from "@/features/bookings/types";
import { CashCountButton } from "@/features/door/CashCount";
import { AutoRefresh, EventPicker, ManualCheckin, type PickerEvent } from "@/features/door/DoorControls";
import { GuestList } from "@/features/door/GuestList";
import { loadCheckinsByEvent, loadDoorGuests, loadDoorPayments, loadDoorStats, loadDoorSummary, loadScanLog } from "@/features/door/server";
import { DOOR_STATUSES, DOOR_TABS, type DoorStatus, type DoorTab, type ScanLogItem } from "@/features/door/types";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

const RESULT_TONE: Record<ScanLogItem["result"], "success" | "warning" | "brand" | "danger" | "neutral"> = {
  valid: "success",
  paid_at_door: "warning",
  already_checked_in: "brand",
  wrong_event: "danger",
  invalid: "danger",
  released: "danger",
  refunded: "danger",
  banned: "danger",
  undone: "neutral",
};

function pickDefault(events: EventOption[], now: number) {
  const tonight = events.filter((e) => isTonight(e, now));
  if (tonight[0]) return tonight[0].id;
  const next = events.find((e) => new Date(e.startsAt).getTime() > now && e.status !== "cancelled");
  if (next) return next.id;
  return events.filter((e) => endOf(e) <= now).at(-1)?.id ?? null;
}

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<SP> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="door" />;
  const canManage = ws.role === "owner" || ws.role === "admin";
  if (!canManage && !ws.permissions.includes("entry")) return <NoAccess partnerName={ws.partner.name} />;

  const sp = await searchParams;
  const t = await getT("wsDoor");
  const locale = await getLocale();
  const tz = ws.partner.timezone;
  const header = (actions?: React.ReactNode) => <PageHeader title={t("title")} sub={t("sub")} actions={actions} />;

  const eventsRes = await loadEventOptions();
  if (eventsRes.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (eventsRes.status === "missing") {
    return (
      <Page>
        {header()}
        <NotAvailableYet />
      </Page>
    );
  }
  if (eventsRes.status !== "ok") {
    return (
      <Page>
        {header()}
        <Notice tone="danger" title={t("loadErrorTitle")}>
          {t("loadErrorBody")}
        </Notice>
      </Page>
    );
  }

  const now = Date.now();
  const events = eventsRes.data.filter((e) => e.status !== "cancelled");
  if (events.length === 0) {
    return (
      <Page>
        {header()}
        <Card>
          <EmptyState title={t("noEventsTitle")} actions={<ButtonLink href="/workspace/events">{t("goEvents")}</ButtonLink>}>
            {t("noEventsBody")}
          </EmptyState>
        </Card>
      </Page>
    );
  }

  const tonightList = events.filter((e) => isTonight(e, now));
  const picker: PickerEvent[] = [
    ...tonightList.map((e) => ({ id: e.id, title: e.title, when: formatDate(e.startsAt, "time", locale, tz), group: "tonight" as const })),
    ...events.filter((e) => !isTonight(e, now) && new Date(e.startsAt).getTime() > now).slice(0, 20).map((e) => ({ id: e.id, title: e.title, when: formatDate(e.startsAt, "day", locale, tz), group: "upcoming" as const })),
    ...events.filter((e) => endOf(e) <= now).slice(-15).reverse().map((e) => ({ id: e.id, title: e.title, when: formatDate(e.startsAt, "day", locale, tz), group: "past" as const })),
  ];
  const requested = one(sp.event);
  const eventId = requested === "tonight" && tonightList.length > 0 ? "tonight" : picker.some((p) => p.id === requested) ? requested : (pickDefault(events, now) ?? "");
  const all = eventId === "tonight";
  const event = all ? null : (events.find((e) => e.id === eventId) ?? null);
  const live = all || (event ? isTonight(event, now) : false);
  const tab: DoorTab = !all && (DOOR_TABS as string[]).includes(one(sp.tab)) ? (one(sp.tab) as DoorTab) : "guests";
  const q = one(sp.q).slice(0, 100);
  const status: DoorStatus = (DOOR_STATUSES as string[]).includes(one(sp.status)) ? (one(sp.status) as DoorStatus) : "all";
  const ended = event ? endOf(event) <= now : false;

  const [summary, guests, log, stats, pays, byEvent] = await Promise.all([
    event ? loadDoorSummary(event.id, event.capacity) : Promise.resolve(null),
    tab === "guests" ? loadDoorGuests({ eventId, q, status }) : Promise.resolve(null),
    tab === "log" && event ? loadScanLog(event.id) : Promise.resolve(null),
    tab === "stats" && event ? loadDoorStats(event.id) : Promise.resolve(null),
    tab === "cash" && event ? loadDoorPayments(event.id) : Promise.resolve(null),
    loadCheckinsByEvent(),
  ]);

  const n = (v: number | null | undefined) => formatNumber(v ?? null, locale);
  const base = (extra: Record<string, string>) => `/workspace/door?${new URLSearchParams({ event: eventId, ...extra }).toString()}`;

  const s = summary?.status === "ok" ? summary.data : null;
  const kpis = s ? (
    <KpiRow min={170}>
      <KpiCard
        label={t("kpiSold")}
        value={n(s.ticketsSold)}
        sub={s.capacity ? t("kpiSoldOf", { capacity: n(s.capacity), pct: formatPercent((s.ticketsSold ?? 0) / s.capacity, locale) }) : t("kpiSoldSub")}
        bar={s.capacity ? ((s.ticketsSold ?? 0) / s.capacity) * 100 : undefined}
        tone="brand"
      />
      <KpiCard
        label={t("kpiIn")}
        value={n(s.checkedIn)}
        sub={s.ticketsSold ? t("kpiInSub", { pct: formatPercent((s.checkedIn ?? 0) / s.ticketsSold, locale) }) : undefined}
        bar={s.ticketsSold ? ((s.checkedIn ?? 0) / s.ticketsSold) * 100 : undefined}
        tone="success"
      />
      {s.full ? (
        <>
          <KpiCard label={t("kpiDue")} value={n(s.unpaidTickets)} sub={t("kpiDueSub", { amount: formatMoney(s.dueCents ?? 0, s.currency, locale) })} tone="warning" />
          <KpiCard label={t("kpiCancelled")} value={n(s.cancelledTickets)} sub={ws.paymentsEnabled ? t("kpiRefunded", { amount: formatMoney(s.refundedCents ?? 0, s.currency, locale) }) : t("kpiCancelledSub")} tone="danger" />
          {s.waitlistCount !== null ? <KpiCard label={t("kpiWaitlist")} value={n(s.waitlistCount)} sub={t("kpiWaitlistSub")} tone="neutral" /> : null}
        </>
      ) : null}
    </KpiRow>
  ) : null;

  const exportRows =
    guests?.status === "ok"
      ? guests.data.items.map((g) => [g.holderName ?? "", g.holderEmail ?? "", g.buyerName ?? "", g.bookingRef ?? "", g.ticketCode ?? "", g.ticketTypeName ?? "", g.paymentStatus ?? "", g.dueCents !== null ? formatMoney(g.dueCents, g.currency ?? "EUR", locale) : "", g.checkedInAt ? formatDate(g.checkedInAt, "dayTime", locale, tz) : "", g.checkedInBy ?? ""])
      : [];

  let body: React.ReactNode = null;
  if (tab === "guests" && guests) {
    if (guests.status === "missing") body = <NotAvailableYet compact />;
    else if (guests.status === "forbidden") body = <Notice tone="warning">{t("noEntryAccess")}</Notice>;
    else if (guests.status !== "ok") body = <Notice tone="danger" title={t("loadErrorTitle")}>{t("loadErrorBody")}</Notice>;
    else
      body = (
        <>
          {event && !ended && (canManage || ws.permissions.includes("entry")) ? <ManualCheckin eventId={event.id} /> : null}
          <GuestList eventId={eventId} initial={guests.data} q={q} status={status} timeZone={tz} canCheckIn={!ended} canCollect={!ended} showEvent={all} />
        </>
      );
  } else if (tab === "log" && log) {
    if (log.status === "missing") body = <NotAvailableYet compact />;
    else if (log.status !== "ok") body = <Notice tone="danger" title={t("loadErrorTitle")}>{t("loadErrorBody")}</Notice>;
    else if (log.data.items.length === 0) body = <EmptyState compact title={t("logEmpty")}>{t("logEmptyBody")}</EmptyState>;
    else
      body = (
        <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
          {log.data.items.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="w-12 shrink-0 text-sm font-extrabold text-ink tabular">{formatDate(x.at, "time", locale, tz)}</span>
              <Badge tone={RESULT_TONE[x.result]}>{t(`res_${x.result}`)}</Badge>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-bold text-ink">
                  {x.result === "wrong_event" && x.otherEventTitle ? t("ticketFor", { title: x.otherEventTitle }) : x.result === "invalid" ? t("unknownCode") : [x.holderName, x.ticketTypeName].filter(Boolean).join(" · ") || (x.ticketCode ?? "—")}
                </span>
                <span className="truncate text-xs text-muted">{[x.staffName, x.method ? t(`m_${x.method}`) : null].filter(Boolean).join(" · ")}</span>
              </div>
            </li>
          ))}
        </ul>
      );
  } else if (tab === "stats" && stats) {
    if (stats.status === "missing") body = <NotAvailableYet compact />;
    else if (stats.status !== "ok") body = <Notice tone="danger" title={t("loadErrorTitle")}>{t("loadErrorBody")}</Notice>;
    else {
      const d = stats.data;
      const peak = d.peak?.from;
      body = (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            <CardHeader as="h3" title={t("arrivals")} sub={d.peak ? t("peak", { time: formatDate(d.peak.from, "time", locale, tz), n: d.peak.count }) : undefined} actions={live ? <Badge tone="live" dot>{t("live")}</Badge> : null} />
            {d.arrivals.length === 0 ? (
              <p className="m-0 text-sm text-muted">{t("noArrivals")}</p>
            ) : (
              <BarChart
                label={t("arrivals")}
                data={d.arrivals.map((a) => ({ label: formatDate(a.from, "time", locale, tz), value: a.count, highlight: a.from === peak }))}
                everyNthLabel={d.arrivals.length > 12 ? 2 : 1}
              />
            )}
            {d.showUpRate !== null ? <p className="m-0 text-sm text-muted">{t("showUp", { pct: formatPercent(d.showUpRate, locale) })}</p> : null}
          </div>
          <div className="flex flex-col gap-3">
            <CardHeader as="h3" title={t("byType")} />
            {d.byTicketType.length === 0 ? (
              <p className="m-0 text-sm text-muted">{t("noArrivals")}</p>
            ) : (
              <HBars label={t("byType")} rows={d.byTicketType.map((x) => ({ label: x.name, value: `${n(x.checkedIn)} / ${n(x.sold)}`, pct: x.sold ? (x.checkedIn / x.sold) * 100 : 0 }))} />
            )}
          </div>
        </div>
      );
    }
  } else if (tab === "cash" && pays && event) {
    if (pays.status === "missing") body = <NotAvailableYet compact />;
    else if (pays.status === "forbidden") body = <Notice tone="warning">{t("cashNoAccess")}</Notice>;
    else if (pays.status !== "ok") body = <Notice tone="danger" title={t("loadErrorTitle")}>{t("loadErrorBody")}</Notice>;
    else {
      const d = pays.data;
      const m = (c: number | null) => formatMoney(c, d.currency, locale);
      body = (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label={t("cashCard")} value={m(d.totals.cardCents)} />
            <Stat label={t("cashCash")} value={m(d.totals.cashCents)} />
            <Stat label={t("cashTotal")} value={m(d.totals.totalCents)} />
            <Stat label={t("cashToCollect")} value={m(d.dueCents)} sub={d.unpaidTickets !== null ? t("cashTickets", { count: d.unpaidTickets }) : undefined} />
          </div>
          {d.byStaff.length === 0 ? (
            <EmptyState compact title={t("cashEmpty")} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-0 text-sm">
                <caption className="sr-only">{t("cashByStaff")}</caption>
                <thead>
                  <tr className="text-left text-xs font-extrabold uppercase tracking-[0.06em] text-muted">
                    <th scope="col" className="border-b border-line-soft px-3 pb-3">{t("cashStaff")}</th>
                    <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right">{t("cashCard")}</th>
                    <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right">{t("cashCash")}</th>
                    <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right">{t("cashTotal")}</th>
                    <th scope="col" className="border-b border-line-soft px-3 pb-3">{t("cashCounted")}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.byStaff.map((x) => (
                    <tr key={x.userId}>
                      <td className="border-b border-line-soft px-3 py-3 font-extrabold text-ink">{x.name}</td>
                      <td className="border-b border-line-soft px-3 py-3 text-right tabular">{m(x.cardCents)}</td>
                      <td className="border-b border-line-soft px-3 py-3 text-right tabular">{m(x.cashCents)}</td>
                      <td className="border-b border-line-soft px-3 py-3 text-right font-extrabold tabular">{m(x.totalCents)}</td>
                      <td className="border-b border-line-soft px-3 py-3">
                        {x.counted ? (
                          x.counted.gapCents === 0 ? (
                            <Badge tone="success">{t("matched")}</Badge>
                          ) : (
                            <Badge tone="danger">{t("gap", { amount: m(x.counted.gapCents) })}</Badge>
                          )
                        ) : x.cashCents > 0 ? (
                          <Badge tone="warning">{t("notCounted")}</Badge>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {canManage && new Date(event.startsAt).getTime() <= now ? (
            <div>
              <CashCountButton eventId={event.id} currency={d.currency} staff={d.byStaff.map((x) => ({ userId: x.userId, name: x.name, cashCents: x.cashCents, countedCents: x.counted?.countedCents ?? null }))} />
            </div>
          ) : null}
        </div>
      );
    }
  }

  const tabs = all
    ? [{ value: "guests" as DoorTab, label: t("tab_guests"), href: base({}) }]
    : DOOR_TABS.map((v) => ({ value: v, label: t(`tab_${v}`), href: base(v === "guests" ? {} : { tab: v }) }));

  const byEventList = byEvent.status === "ok" ? byEvent.data.slice(0, 6) : [];

  return (
    <Page>
      {live ? <AutoRefresh seconds={15} /> : null}
      {header(
        tab === "guests" && !all && event ? (
          <ExportButton
            kind="door_guests"
            filters={{ eventId: event.id, status: status === "all" ? null : status }}
            fallback={{ filename: "guest-list.csv", header: [t("csvHolder"), t("csvEmail"), t("csvBuyer"), t("csvRef"), t("csvCode"), t("csvType"), t("csvPayment"), t("csvDue"), t("csvIn"), t("csvBy")], rows: exportRows }}
          />
        ) : null,
      )}

      <div className="flex flex-wrap items-end gap-3">
        <EventPicker value={eventId} events={picker} tab={tab} />
        {live ? (
          <Badge tone="live" dot>
            {t("live")}
          </Badge>
        ) : ended ? (
          <Badge tone="neutral">{t("ended")}</Badge>
        ) : null}
        {s && !s.isOpen && s.doorsOpenAt ? <Badge tone="warning">{t("doorsAt", { time: formatDate(s.doorsOpenAt, "time", locale, tz) })}</Badge> : null}
      </div>

      {summary && summary.status !== "ok" && summary.status !== "missing" ? (
        <Notice tone="danger" title={t("loadErrorTitle")}>
          {t("loadErrorBody")}
        </Notice>
      ) : (
        kpis
      )}

      <Card className="gap-4">
        <Tabs label={t("tabsAria")} value={tab} items={tabs} />
        {body}
        <p className="m-0 text-xs text-muted">{t("appNote")}</p>
      </Card>

      {byEventList.length > 0 ? (
        <Card>
          <CardHeader title={t("byEvent")} />
          <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3">
            {byEventList.map((x) => (
              <li key={x.eventId}>
                <Link href={`/workspace/door?event=${encodeURIComponent(x.eventId)}`} className="flex items-center gap-3 rounded-tile bg-bg p-3 text-ink no-underline hover:text-ink">
                  <span className="size-14 shrink-0 rounded-tile bg-cover bg-center bg-brand-deep" style={x.heroImageUrl ? { backgroundImage: `url(${JSON.stringify(x.heroImageUrl)})` } : undefined} aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-sm font-extrabold">{x.title}</span>
                    <span className="truncate text-xs text-muted">
                      {x.startsAt ? formatDate(x.startsAt, "dayTime", locale, tz) : null} · {t("inOf", { in: n(x.checkedIn), sold: n(x.sold) })}
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${x.sold ? Math.min(100, (x.checkedIn / x.sold) * 100) : 0}%` }} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </Page>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-tile bg-bg p-4">
      <span className="text-xs font-extrabold text-muted">{label}</span>
      <span className="truncate text-xl font-extrabold text-ink tabular">{value}</span>
      {sub ? <span className="text-xs text-muted">{sub}</span> : null}
    </div>
  );
}
