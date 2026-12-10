import Link from "next/link";
import { X } from "lucide-react";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/i18n/format";
import { Page, PageHeader } from "@/ui/Page";
import { Card, CardHeader } from "@/ui/Card";
import { Badge } from "@/ui/Badge";
import { Notice } from "@/ui/States";
import { cn } from "@/ui/cn";
import { AnalyticsControls, type Period } from "@/features/analytics/AnalyticsControls";
import { BarChart, HBars, LineChart } from "@/features/analytics/charts";
import { loadAnalytics, loadDeepDive, type Analytics } from "@/features/analytics/server";
import { ExportButton } from "@/features/bookings/ExportButton";
import { loadEventOptions } from "@/features/bookings/server";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const DAY = 86400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[\w-]{1,80}$/;
const iso = (d: Date) => d.toISOString().slice(0, 10);

function range(per: Period, fromS: string, toS: string, now: number) {
  if (per === "custom" && DATE.test(fromS) && DATE.test(toS) && fromS <= toS) {
    return { from: new Date(`${fromS}T00:00:00Z`).toISOString(), to: new Date(new Date(`${toS}T00:00:00Z`).getTime() + DAY).toISOString(), fromS, toS };
  }
  const to = new Date(now);
  const from = per === "7d" ? new Date(now - 7 * DAY) : per === "year" ? new Date(Date.UTC(to.getUTCFullYear(), 0, 1)) : new Date(now - 30 * DAY);
  return { from: from.toISOString(), to: to.toISOString(), fromS: iso(from), toS: iso(to) };
}

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<SP> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="analytics" />;
  if (ws.role === "member") return <NoAccess partnerName={ws.partner.name} />;

  const sp = await searchParams;
  const t = await getT("wsAnalytics");
  const locale = await getLocale();
  const tz = ws.partner.timezone;
  const now = Date.now();

  const perRaw = one(sp.per);
  const per: Period = perRaw === "7d" || perRaw === "year" || perRaw === "custom" ? perRaw : "30d";
  const r = range(per, one(sp.from), one(sp.to), now);
  const eventId = ID.test(one(sp.event)) ? one(sp.event) : "";
  const dd = ID.test(one(sp.dd)) ? one(sp.dd) : "";

  const [res, eventsRes, deep] = await Promise.all([
    loadAnalytics({ from: r.from, to: r.to, eventId: eventId || undefined, currency: ws.partner.currency }),
    loadEventOptions(),
    dd ? loadDeepDive(dd, ws.partner.currency) : Promise.resolve(null),
  ]);
  const events = eventsRes.status === "ok" ? eventsRes.data : [];
  const eventOpts = events.slice().reverse().slice(0, 60).map((e) => ({ id: e.id, label: `${e.title} · ${formatDate(e.startsAt, "dayShort", locale, tz)}` }));
  const controls = <AnalyticsControls period={per} from={r.fromS} to={r.toS} eventId={eventId} events={eventOpts} />;
  const header = (actions?: React.ReactNode) => <PageHeader title={t("title")} sub={t("sub", { name: ws.partner.name })} actions={actions} />;

  if (res.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (res.status !== "ok") {
    return (
      <Page>
        {header()}
        {controls}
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

  const a: Analytics = res.data;
  const money = (c: number | null) => formatMoney(c, a.currency, locale, { compact: true });
  const n = (v: number | null) => formatNumber(v, locale);
  const pct = (v: number | null) => formatPercent(v, locale);
  const days = Math.round((new Date(r.to).getTime() - new Date(r.from).getTime()) / DAY);

  const delta = (p: { value: number | null; previous: number | null }, kind: "ratio" | "points" | "abs") => {
    if (p.value === null || p.previous === null) return null;
    if (kind === "points") {
      const d = Math.round((p.value - p.previous) * 100);
      return { text: t("deltaPts", { n: `${d >= 0 ? "+" : "−"}${Math.abs(d)}` }), up: d >= 0 };
    }
    if (kind === "abs") {
      const d = Math.round((p.value - p.previous) * 10) / 10;
      return { text: `${d >= 0 ? "+" : "−"}${Math.abs(d).toLocaleString(locale === "fr" ? "fr-FR" : "en-GB")}`, up: d >= 0 };
    }
    if (p.previous === 0) return null;
    const d = (p.value - p.previous) / p.previous;
    return { text: `${d >= 0 ? "+" : "−"}${formatPercent(Math.abs(d), locale)}`, up: d >= 0 };
  };
  const kpis = [
    { label: t("kpiRevenue"), value: money(a.kpis.revenueCents.value), d: delta(a.kpis.revenueCents, "ratio") },
    { label: t("kpiTickets"), value: n(a.kpis.ticketsSold.value), d: delta(a.kpis.ticketsSold, "ratio") },
    { label: t("kpiShowUp"), value: pct(a.kpis.showUpRate.value), d: delta(a.kpis.showUpRate, "points") },
    { label: t("kpiRating"), value: a.kpis.avgRating.value !== null ? a.kpis.avgRating.value.toFixed(1) : "—", d: delta(a.kpis.avgRating, "abs") },
    { label: t("kpiFollowers"), value: n(a.kpis.newFollowers.value), d: delta(a.kpis.newFollowers, "ratio") },
    { label: t("kpiSongs"), value: n(a.kpis.songRequests.value), d: delta(a.kpis.songRequests, "ratio") },
  ];

  const exportFallback = {
    filename: "analytics.csv",
    header: [t("csvBlock"), t("csvLabel"), t("csvValue"), t("csvPrevious")],
    rows: [
      ...kpis.map((k, i) => {
        const raw = Object.values(a.kpis)[i];
        return [t("csvKpis"), k.label, String(raw?.value ?? ""), String(raw?.previous ?? "")];
      }),
      ...a.weekly.map((w) => [t("csvWeekly"), w.weekStart, String(w.revenueCents / 100), String(w.tickets)]),
      ...a.sources.map((s) => [t("csvSources"), t(`src_${s.bucket}`), String(s.bookings), formatPercent(s.share, locale)]),
      ...a.events.map((e) => [t("csvEvents"), e.title, String(e.sold ?? ""), String(e.revenueCents !== null ? e.revenueCents / 100 : "")]),
    ],
  };

  const ddHref = (id: string | null) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "dd") p.set(k, v);
    if (id) p.set("dd", id);
    return `/workspace/analytics${p.size ? `?${p.toString()}` : ""}`;
  };
  const ddEvent = dd ? (a.events.find((e) => e.eventId === dd) ?? null) : null;
  const ddTitle = ddEvent?.title ?? events.find((e) => e.id === dd)?.title ?? "";

  const maxSource = Math.max(0.01, ...a.sources.map((s) => s.share));
  const dist = a.ratings?.distribution;
  const distMax = dist ? Math.max(1, ...Object.values(dist)) : 1;
  const WEEKDAYS = ["wd_0", "wd_1", "wd_2", "wd_3", "wd_4", "wd_5", "wd_6"] as const;

  return (
    <Page>
      {header(<ExportButton kind="analytics_report" filters={{ from: r.from, to: r.to, eventId: eventId || null }} fallback={exportFallback} />)}
      {controls}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map((k) => (
          <div key={k.label} className="flex min-w-0 flex-col gap-1.5 rounded-panel bg-surface p-[18px]">
            <span className="text-xs font-extrabold text-muted">{k.label}</span>
            <span className="truncate text-[26px] font-extrabold tracking-[-0.02em] text-ink tabular">{k.value}</span>
            {k.d ? (
              <span className={cn("text-[13px] font-extrabold", k.d.up ? "text-success" : "text-danger")}>{t("vsPrevious", { delta: k.d.text, days })}</span>
            ) : (
              <span className="text-[13px] text-muted">—</span>
            )}
          </div>
        ))}
      </div>
      {!ws.paymentsEnabled ? <p className="-mt-2 mb-0 text-xs text-muted">{t("testMode")}</p> : null}

      {dd && deep ? (
        <Card>
          <CardHeader
            eyebrow={t("ddEyebrow")}
            title={ddTitle || t("ddTitle")}
            actions={
              <Link href={ddHref(null)} aria-label={t("ddClose")} className="flex size-9 items-center justify-center rounded-full bg-bg text-ink">
                <X size={18} aria-hidden />
              </Link>
            }
          />
          {deep.status === "missing" ? (
            <NotAvailableYet compact />
          ) : deep.status !== "ok" ? (
            <Notice tone="danger" title={t("loadErrorTitle")} />
          ) : (
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <Mini label={t("ddSold")} value={deep.data.capacity ? `${n(deep.data.sold)} / ${n(deep.data.capacity)}` : n(deep.data.sold)} />
                <Mini label={t("ddShowUp")} value={pct(deep.data.showUpRate)} />
                <Mini label={t("ddGross")} value={formatMoney(deep.data.grossCents, deep.data.currency, locale, { compact: true })} />
                <Mini label={t("ddDoor")} value={formatMoney(deep.data.doorRevenueCents, deep.data.currency, locale, { compact: true })} />
                <Mini label={t("ddRefunds")} value={n(deep.data.refundsCount)} />
                <Mini label={t("ddRating")} value={deep.data.avgRating !== null ? `${deep.data.avgRating.toFixed(1)} ★` : "—"} />
              </div>
              <div className="grid gap-5 lg:grid-cols-3">
                <div className="flex flex-col gap-3">
                  <h3 className="m-0 text-sm font-extrabold text-ink">{t("ddTypes")}</h3>
                  {deep.data.ticketTypes.length ? (
                    <HBars label={t("ddTypes")} rows={deep.data.ticketTypes.map((x) => ({ label: x.name, value: x.soldOut ? t("soldOutN", { n: n(x.sold) }) : x.capacity ? `${n(x.sold)} / ${n(x.capacity)}` : n(x.sold), pct: x.capacity ? (x.sold / x.capacity) * 100 : x.soldOut ? 100 : 0 }))} />
                  ) : (
                    <p className="m-0 text-sm text-muted">—</p>
                  )}
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className="m-0 text-sm font-extrabold text-ink">{t("ddArrivals")}</h3>
                  {deep.data.arrivals.length ? (
                    <BarChart label={t("ddArrivals")} height={140} data={deep.data.arrivals.map((x, i, all) => ({ label: formatDate(x.from, "time", locale, tz), value: x.count, highlight: x.count === Math.max(...all.map((y) => y.count)) && i === all.findIndex((y) => y.count === x.count) }))} />
                  ) : (
                    <p className="m-0 text-sm text-muted">{t("noData")}</p>
                  )}
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className="m-0 text-sm font-extrabold text-ink">{t("ddSongs")}</h3>
                  {deep.data.topSongs.length ? (
                    <ol className="m-0 flex list-none flex-col gap-2 p-0">
                      {deep.data.topSongs.map((s, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm">
                          <span className="w-5 font-extrabold text-muted tabular">{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate font-bold text-ink">{s.title}</span>
                          <span className="text-xs text-muted tabular">{t("votes", { count: s.votes })}</span>
                          <Badge size="sm" tone={s.played ? "success" : "neutral"}>
                            {s.played ? t("played") : t("notPlayed")}
                          </Badge>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="m-0 text-sm text-muted">{t("noData")}</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title={t("weeklyTitle")} sub={t("weeklySub")} />
          {a.weekly.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t("noData")}</p>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-extrabold text-muted">{t("kpiRevenue")}</span>
                <BarChart label={t("kpiRevenue")} data={a.weekly.map((w) => ({ label: formatDate(w.weekStart, "dayShort", locale, "UTC"), value: w.revenueCents, display: money(w.revenueCents) }))} everyNthLabel={a.weekly.length > 8 ? 2 : 1} />
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-xs font-extrabold text-muted">{t("kpiTickets")}</span>
                <LineChart label={t("kpiTickets")} data={a.weekly.map((w) => ({ label: formatDate(w.weekStart, "dayShort", locale, "UTC"), value: w.tickets, display: n(w.tickets) }))} everyNthLabel={a.weekly.length > 8 ? 2 : 1} />
              </div>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title={t("sourcesTitle")} sub={t("sourcesSub")} />
          {a.sources.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t("noData")}</p>
          ) : (
            <HBars label={t("sourcesTitle")} rows={a.sources.map((s) => ({ label: t(`src_${s.bucket}`), value: pct(s.share), pct: (s.share / maxSource) * 100 }))} />
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title={t("eventsTitle")} sub={t("eventsSub")} />
        {a.events.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t("noEvents")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-sm">
              <caption className="sr-only">{t("eventsTitle")}</caption>
              <thead>
                <tr className="text-left text-xs font-extrabold uppercase tracking-[0.06em] text-muted">
                  <th scope="col" className="border-b border-line-soft px-3 pb-3">{t("colEvent")}</th>
                  <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right">{t("colSold")}</th>
                  <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right max-md:hidden">{t("colIn")}</th>
                  <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right max-md:hidden">{t("colShowUp")}</th>
                  <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right">{t("colRevenue")}</th>
                  <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right max-lg:hidden">{t("colSongs")}</th>
                  <th scope="col" className="border-b border-line-soft px-3 pb-3 text-right max-lg:hidden">{t("colRating")}</th>
                </tr>
              </thead>
              <tbody>
                {a.events.map((e) => (
                  <tr key={e.eventId} className={cn(e.eventId === dd && "bg-brand-soft/60")}>
                    <td className="border-b border-line-soft px-3 py-3">
                      <Link href={ddHref(e.eventId)} scroll={false} className="flex flex-col no-underline">
                        <span className="font-extrabold text-ink hover:text-brand-ink">{e.title}</span>
                        <span className="text-xs text-muted">{formatDate(e.startsAt, "day", locale, tz)}</span>
                      </Link>
                    </td>
                    <td className="border-b border-line-soft px-3 py-3 text-right tabular">{e.capacity ? `${n(e.sold)} / ${n(e.capacity)}` : n(e.sold)}</td>
                    <td className="border-b border-line-soft px-3 py-3 text-right tabular max-md:hidden">{n(e.checkedIn)}</td>
                    <td className="border-b border-line-soft px-3 py-3 text-right tabular max-md:hidden">{pct(e.showUpRate)}</td>
                    <td className="border-b border-line-soft px-3 py-3 text-right font-bold tabular">{money(e.revenueCents)}</td>
                    <td className="border-b border-line-soft px-3 py-3 text-right tabular max-lg:hidden">{n(e.songRequests)}</td>
                    <td className="border-b border-line-soft px-3 py-3 text-right tabular max-lg:hidden">{e.avgRating !== null ? e.avgRating.toFixed(1) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("musicTitle")} sub={a.music?.participationRate !== null && a.music?.participationRate !== undefined ? t("musicSub", { pct: pct(a.music.participationRate) }) : undefined} />
          {a.music && a.music.topSongs.length > 0 ? (
            <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
              {a.music.topSongs.map((s, i) => (
                <li key={i} className="flex items-center gap-3 text-sm">
                  <span className="w-5 font-extrabold text-muted tabular">{i + 1}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-extrabold text-ink">{s.title}</span>
                    {s.artistName ? <span className="truncate text-xs text-muted">{s.artistName}</span> : null}
                  </span>
                  <span className="text-xs text-muted tabular">{t("votes", { count: s.votes })}</span>
                  <Badge size="sm" tone={s.played ? "success" : "neutral"}>
                    {s.played ? t("played") : t("notPlayed")}
                  </Badge>
                </li>
              ))}
            </ol>
          ) : (
            <p className="m-0 text-sm text-muted">{t("noData")}</p>
          )}
        </Card>
        <Card>
          <CardHeader title={t("pageTitle")} />
          {a.page ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Mini label={t("followers")} value={n(a.page.followers)} sub={a.page.followersDelta !== null ? `${a.page.followersDelta >= 0 ? "+" : "−"}${n(Math.abs(a.page.followersDelta))}` : undefined} />
                <Mini
                  label={t("profileVisits")}
                  value={n(a.page.profileVisits)}
                  sub={a.page.profileVisits !== null && a.page.profileVisitsPrevious ? delta({ value: a.page.profileVisits, previous: a.page.profileVisitsPrevious }, "ratio")?.text : undefined}
                />
              </div>
              {a.page.followersWeekly.length > 0 ? (
                <BarChart label={t("newFollowers")} height={120} data={a.page.followersWeekly.map((w) => ({ label: formatDate(w.weekStart, "dayShort", locale, "UTC"), value: w.newFollowers }))} everyNthLabel={a.page.followersWeekly.length > 8 ? 2 : 1} />
              ) : null}
            </>
          ) : (
            <p className="m-0 text-sm text-muted">{t("noData")}</p>
          )}
        </Card>
        <Card>
          <CardHeader title={t("ratingsTitle")} sub={a.ratings?.average !== null && a.ratings?.average !== undefined ? t("ratingsSub", { avg: a.ratings.average.toFixed(1), count: n(a.ratings.count) }) : undefined} actions={a.ratings?.toAnswer ? <Link href="/workspace/reviews" className="text-sm font-extrabold text-brand-ink no-underline">{t("toAnswer", { count: a.ratings.toAnswer })}</Link> : null} />
          {dist ? (
            <>
              <HBars label={t("ratingsTitle")} rows={([5, 4, 3, 2, 1] as const).map((s) => ({ label: `${s} ★`, value: n(dist[s]), pct: (dist[s] / distMax) * 100 }))} />
              {a.ratings && a.ratings.bySource.length > 1 ? (
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                  {a.ratings.bySource.map((s) => (
                    <li key={s.source}>
                      <Badge tone="outline">
                        {s.source === "gooswing" ? "GooSwing" : s.source === "google" ? "Google" : s.source === "tripadvisor" ? "Tripadvisor" : s.source} · {s.average !== null ? s.average.toFixed(1) : "—"} · {t("reviewsN", { count: s.count ?? 0 })}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p className="m-0 text-sm text-muted">{t("noData")}</p>
          )}
        </Card>
        <Card>
          <CardHeader title={t("audienceTitle")} />
          {a.audience ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Mini label={t("returning")} value={pct(a.audience.returningShare)} />
                <Mini label={t("groups")} value={pct(a.audience.groupShare)} />
              </div>
              {a.audience.byWeekday.length > 0 ? (
                <>
                  <h3 className="m-0 text-sm font-extrabold text-ink">{t("bestNights")}</h3>
                  <HBars
                    label={t("bestNights")}
                    rows={a.audience.byWeekday
                      .slice()
                      .sort((x, y) => y.share - x.share)
                      .slice(0, 4)
                      .map((w) => ({ label: t(WEEKDAYS[w.weekday % 7] ?? "wd_0"), value: pct(w.share), pct: w.share * 100 * 2.5 }))}
                  />
                </>
              ) : null}
            </>
          ) : (
            <p className="m-0 text-sm text-muted">{t("noData")}</p>
          )}
          <p className="m-0 text-xs text-muted">{t("privacy")}</p>
        </Card>
      </div>
    </Page>
  );
}

function Mini({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-tile bg-bg p-3.5">
      <span className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-muted">{label}</span>
      <span className="truncate text-lg font-extrabold text-ink tabular">{value}</span>
      {sub ? <span className="text-xs font-bold text-success">{sub}</span> : null}
    </div>
  );
}
