import Link from "next/link";
import { ArrowRight, Plus, ScanLine } from "lucide-react";
import { requireWorkspace } from "@/workspace/guards";
import { NewHome } from "@/workspace/pending/NewHome";
import { NoAccess, NotAvailableYet } from "@/workspace/states";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, formatMoney, formatNumber, formatPercent, formatRelative } from "@/i18n/format";
import { Page } from "@/ui/Page";
import { Card, CardHeader } from "@/ui/Card";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { ButtonLink } from "@/ui/Button";
import { EmptyState, Notice } from "@/ui/States";
import { LineChart } from "@/features/analytics/charts";
import { KpiCard } from "@/features/bookings/KpiCard";
import { guestLabel, ticketsLabel } from "@/features/bookings/status";
import { loadAttention, loadDashboard } from "@/features/dashboard/server";

function hourIn(tz: string) {
  const h = new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: tz }).format(new Date());
  return Number.parseInt(h, 10) % 24;
}

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewHome ws={ws} />;
  const t = await getT("wsHome");
  const tb = await getT("wsBookings");
  const locale = await getLocale();
  const tz = ws.partner.timezone;
  const canManage = ws.role === "owner" || ws.role === "admin";
  const canDoor = canManage || ws.permissions.includes("entry");

  const [res, attention] = await Promise.all([canManage ? loadDashboard(ws.partner.currency) : Promise.resolve(null), loadAttention()]);

  const h = hourIn(tz);
  const greet = h < 5 || h >= 18 ? t("greetEvening", { name: ws.partner.name }) : h < 12 ? t("greetMorning", { name: ws.partner.name }) : t("greetAfternoon", { name: ws.partner.name });

  const hero = (
    <section className="flex flex-col gap-4 rounded-card bg-night p-6 text-white sm:p-8">
      <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-brand-tint">{ws.partner.name}</span>
      <h1 className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[36px]">
        {greet}
        <br />
        <span className="text-brand-tint">{t("heroLine")}</span>
      </h1>
      <p className="m-0 max-w-[620px] text-sm text-[#B9B4CC]">{ws.partner.partnerType === "organizer" ? t("heroSubOrganizer") : t("heroSubVenue", { name: ws.partner.name })}</p>
      <div className="flex flex-wrap gap-2">
        {canManage ? (
          <ButtonLink href="/workspace/events/new" icon={<Plus size={16} aria-hidden />}>
            {t("createEvent")}
          </ButtonLink>
        ) : null}
        {canDoor ? (
          <ButtonLink href="/workspace/door" variant="light" icon={<ScanLine size={16} aria-hidden />}>
            {t("openDoor")}
          </ButtonLink>
        ) : null}
      </div>
    </section>
  );

  const attentionCard =
    attention.status === "ok" && attention.data.length > 0 ? (
      <Card>
        <CardHeader title={t("attentionTitle")} />
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {attention.data.map((a) => (
            <li key={a.key}>
              <Link href={a.href} className="flex items-center gap-3 rounded-tile bg-bg p-3 text-ink no-underline hover:bg-surface-2 hover:text-ink">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-brand-soft text-[15px] font-extrabold text-brand-ink tabular">{a.count}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-extrabold">{t(`att_${a.key}`, { count: a.count })}</span>
                  <span className="truncate text-xs text-muted">
                    {a.key === "reviews" && a.detail
                      ? t("att_reviewsSub", { when: formatRelative(a.detail, locale) })
                      : a.key === "doorCash" && a.detail
                        ? t("att_doorCashSub", { name: a.detail })
                        : a.key === "venueApprovals" && a.detail
                          ? t("att_venueApprovalsSub", { name: a.detail })
                          : a.key === "agreement" && a.detail
                            ? t("att_agreementSub", { date: formatDate(a.detail, "dayShort", locale, tz) })
                            : t(`att_${a.key}Hint`)}
                  </span>
                </span>
                <ArrowRight size={16} className="text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    ) : null;

  // Members: no money or KPIs (§ O.1), just shortcuts and what they can act on.
  if (!res) {
    return (
      <Page>
        {hero}
        {attentionCard}
        <Card>
          <EmptyState compact title={t("memberTitle")}>
            {t("memberBody")}
          </EmptyState>
        </Card>
      </Page>
    );
  }
  if (res.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (res.status !== "ok") {
    return (
      <Page>
        {hero}
        {attentionCard}
        {res.status === "missing" ? (
          <NotAvailableYet />
        ) : (
          <Notice tone="danger" title={t("loadErrorTitle")}>
            {t("loadErrorBody")}
          </Notice>
        )}
      </Page>
    );
  }

  const d = res.data;
  const n = (v: number | null) => formatNumber(v, locale);
  const tonight = d.tonight[0] ?? null;
  const ticketsDelta = d.ticketsSold.value !== null && d.ticketsSold.previous ? (d.ticketsSold.value - d.ticketsSold.previous) / d.ticketsSold.previous : null;
  const revDelta = d.revenue?.valueCents !== null && d.revenue?.valueCents !== undefined && d.revenue.previousCents ? (d.revenue.valueCents - d.revenue.previousCents) / d.revenue.previousCents : null;
  const signed = (r: number) => `${r >= 0 ? "+" : "−"}${formatPercent(Math.abs(r), locale)}`;

  return (
    <Page>
      {hero}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label={t("kpiTickets")} value={n(d.ticketsSold.value)} sub={ticketsDelta !== null ? t("vsLastMonth", { delta: signed(ticketsDelta) }) : t("last30")} tone="brand" href="/workspace/bookings" />
        <KpiCard label={t("kpiCheckins")} value={n(d.checkedIn.value)} sub={d.checkedIn.showUpRate !== null ? t("showUp", { pct: formatPercent(d.checkedIn.showUpRate, locale) }) : t("last30")} tone="success" href="/workspace/door" />
        <KpiCard label={t("kpiUpcoming")} value={n(d.upcoming.value)} sub={d.upcoming.nextStartsAt ? t("nextOn", { date: formatDate(d.upcoming.nextStartsAt, "day", locale, tz) }) : t("noneScheduled")} tone="warning" href="/workspace/events" />
        <KpiCard
          label={t("kpiRating")}
          value={d.rating.average !== null ? d.rating.average.toFixed(1) : "—"}
          sub={d.rating.count !== null ? t("reviewsCount", { count: d.rating.count }) : t("noReviews")}
          tone="live"
          href="/workspace/reviews"
        />
      </div>

      {tonight ? (
        <section className="flex flex-col gap-4 rounded-card bg-surface p-6" aria-labelledby="tonight-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <Badge tone="live" dot className="self-start">
                {t("tonight")}
              </Badge>
              <h2 id="tonight-title" className="m-0 text-2xl font-extrabold tracking-[-0.02em] text-ink">
                {tonight.title}
              </h2>
              <span className="text-sm text-muted">
                {[tonight.startsAt ? formatDate(tonight.startsAt, "time", locale, tz) : null, tonight.venueName ? (tonight.isPartnerVenue ? t("partnerVenue", { name: tonight.venueName }) : tonight.venueName) : null].filter(Boolean).join(" · ")}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={`/workspace/door?event=${encodeURIComponent(tonight.eventId)}`} icon={<ScanLine size={16} aria-hidden />}>
                {t("openDoor")}
              </ButtonLink>
              <ButtonLink href={`/workspace/bookings?event=${encodeURIComponent(tonight.eventId)}`} variant="secondary">
                {t("seeBookings")}
              </ButtonLink>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label={t("sold")} value={tonight.capacity ? `${n(tonight.ticketsSold)} / ${n(tonight.capacity)}` : n(tonight.ticketsSold)} />
            <Stat label={t("checkedIn")} value={n(tonight.checkedIn)} bar={tonight.ticketsSold ? ((tonight.checkedIn ?? 0) / tonight.ticketsSold) * 100 : null} />
            {tonight.onlineRevenueCents !== null ? <Stat label={t("sales")} value={formatMoney(tonight.onlineRevenueCents, tonight.currency, locale)} /> : null}
            {tonight.doorRevenueCents !== null ? <Stat label={t("atDoor")} value={formatMoney(tonight.doorRevenueCents, tonight.currency, locale)} /> : null}
            {tonight.guestList ? <Stat label={t("guestList")} value={`${n(tonight.guestList.used)}/${n(tonight.guestList.capacity)}`} /> : null}
          </div>
          {d.tonight.length > 1 ? (
            <Link href="/workspace/door?event=tonight" className="text-sm font-extrabold text-brand-ink no-underline hover:underline">
              {t("moreTonight", { count: d.tonight.length - 1 })}
            </Link>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader title={t("upcomingTitle")} actions={<ButtonLink href="/workspace/events" variant="ghost" size="sm">{t("seeAll")}</ButtonLink>} />
            {d.upcomingEvents.length === 0 ? (
              <EmptyState compact title={t("noUpcoming")} actions={<ButtonLink href="/workspace/events/new" size="sm">{t("createEvent")}</ButtonLink>} />
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {d.upcomingEvents.map((e) => {
                  const pct = e.capacity && e.ticketsSold !== null ? Math.min(100, Math.round((e.ticketsSold / e.capacity) * 100)) : null;
                  return (
                    <li key={e.id}>
                      <Link href={`/workspace/events/${e.id}`} className="flex items-center gap-3 rounded-tile bg-bg p-3 text-ink no-underline hover:bg-surface-2 hover:text-ink">
                        <span className="size-16 shrink-0 rounded-tile bg-brand-deep bg-cover bg-center" style={e.heroImageUrl ? { backgroundImage: `url(${JSON.stringify(e.heroImageUrl)})` } : undefined} aria-hidden />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="truncate text-sm font-extrabold">{e.title}</span>
                          <span className="truncate text-xs text-muted">{[formatDate(e.startsAt, "dayTime", locale, tz), e.venueName].filter(Boolean).join(" · ")}</span>
                          {pct !== null ? (
                            <span className="flex items-center gap-2">
                              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                                <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                              </span>
                              <span className="text-xs font-bold text-muted tabular">{t("pctSold", { pct })}</span>
                            </span>
                          ) : e.ticketsSold !== null ? (
                            <span className="text-xs font-bold text-muted">{t("ticketsSoldN", { count: e.ticketsSold })}</span>
                          ) : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title={t("latestTitle")} actions={<ButtonLink href="/workspace/bookings" variant="ghost" size="sm">{t("seeAll")}</ButtonLink>} />
            {d.latest.length === 0 ? (
              <p className="m-0 text-sm text-muted">{t("noBookings")}</p>
            ) : (
              <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
                {d.latest.map((b) => {
                  const g = guestLabel(b, tb);
                  return (
                    <li key={b.id}>
                      <Link href={`/workspace/bookings/${b.id}`} className="flex items-center gap-3 py-3 text-ink no-underline hover:text-ink">
                        <Avatar name={b.buyerName} size={36} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-extrabold">{g.name}</span>
                          <span className="truncate text-xs text-muted">{[ticketsLabel(b, tb), formatRelative(b.orderedAt, locale)].join(" · ")}</span>
                        </span>
                        <span className="shrink-0 text-sm font-extrabold tabular">{b.status === "payAtVenue" ? t("atDoorShort") : formatMoney(b.totalCents, b.currency, locale)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {attentionCard}
          {d.revenue ? (
            <Card>
              <CardHeader title={t("revenueTitle")} sub={t("last30")} />
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-[30px] font-extrabold tracking-[-0.02em] text-ink tabular">{formatMoney(d.revenue.valueCents, d.revenue.currency, locale)}</span>
                {revDelta !== null ? <span className={revDelta >= 0 ? "text-sm font-extrabold text-success" : "text-sm font-extrabold text-danger"}>{signed(revDelta)}</span> : null}
              </div>
              {d.revenue.daily.length > 1 ? (
                <LineChart
                  label={t("revenueTitle")}
                  height={90}
                  data={d.revenue.daily.map((p) => ({ label: formatDate(`${p.date}T12:00:00Z`, "dayShort", locale, "UTC"), value: p.cents, display: formatMoney(p.cents, d.revenue?.currency ?? ws.partner.currency, locale) }))}
                  everyNthLabel={10}
                />
              ) : null}
              {!ws.paymentsEnabled ? <p className="m-0 text-xs text-muted">{t("testMode")}</p> : null}
            </Card>
          ) : null}
          {d.rating.average !== null ? (
            <Card>
              <CardHeader title={t("ratingTitle")} actions={<ButtonLink href="/workspace/reviews" variant="ghost" size="sm">{t("seeReviews")}</ButtonLink>} />
              <span className="text-[30px] font-extrabold text-ink tabular">{d.rating.average.toFixed(1)} ★</span>
              {d.ratingBySource.length > 0 ? (
                <span className="text-sm text-muted">
                  {d.ratingBySource.map((s) => `${s.source === "gooswing" ? "GooSwing" : s.source === "google" ? "Google" : s.source === "tripadvisor" ? "Tripadvisor" : s.source} ${s.average !== null ? s.average.toFixed(1) : "—"}`).join(" · ")}
                </span>
              ) : null}
            </Card>
          ) : null}
        </div>
      </div>
    </Page>
  );
}

function Stat({ label, value, bar }: { label: string; value: string; bar?: number | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-tile bg-bg p-3.5">
      <span className="text-xs font-extrabold text-muted">{label}</span>
      <span className="truncate text-xl font-extrabold text-ink tabular">{value}</span>
      {bar !== undefined && bar !== null ? (
        <span className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, bar)}%` }} />
        </span>
      ) : null}
    </div>
  );
}
