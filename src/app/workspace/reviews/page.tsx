import { getReviewSummary, getReviewThemes, listReviews, summarize } from "@/features/reviews/api";
import { ExportReviews, ReviewsBoard } from "@/features/reviews/ReviewsBoard";
import { listVenues } from "@/features/venues/api";
import { formatNumber, formatPercent } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { Stars } from "@/ui/List";
import { Kpi, Page, PageHeader } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { cn } from "@/ui/cn";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";

const SOURCE_LABEL = { gooswing: "GooSwing", google: "Google", tripadvisor: "Tripadvisor" } as const;

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="reviews" />;
  const isVenue = ws.partner.partnerType === "venue";

  const [t, locale, venuesR] = await Promise.all([getT("wsReviews"), getLocale(), isVenue ? listVenues() : null]);
  const venues = venuesR?.status === "ok" ? venuesR.data.map((v) => ({ id: v.id, name: v.name })) : [];
  const [listR, summaryR, themesR] = await Promise.all([listReviews(venues), getReviewSummary(), getReviewThemes()]);

  const header = <PageHeader title={t("title")} sub={isVenue ? t("introVenue") : t("introOrganizer")} actions={listR.status === "ok" && listR.data.reviews.length > 0 ? <ExportReviews showSources={isVenue} /> : undefined} />;
  if (listR.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (listR.status === "missing")
    return (
      <Page>
        {header}
        <NotAvailableYet />
      </Page>
    );
  if (listR.status !== "ok")
    return (
      <Page>
        {header}
        <Notice tone="danger" title={t("loadError")} />
      </Page>
    );

  const reviews = listR.data.reviews;
  const s = summaryR.status === "ok" ? summaryR.data : summarize(reviews);
  const total = Object.values(s.distribution).reduce((a, b) => a + b, 0);
  const pct = (x: number | null) => (x === null ? "—" : formatPercent(x, locale));
  const sources = s.bySource.length;
  const showSources = isVenue && (s.bySource.some((b) => b.source !== "gooswing") || reviews.some((r) => r.source !== "gooswing"));

  return (
    <Page>
      {header}

      <div className="flex flex-wrap gap-5">
        <section className="flex min-w-0 flex-[1_1_280px] flex-col justify-between gap-4 rounded-card bg-night p-6 text-white">
          <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#B9B4CC]">{t("overall")}</span>
          {s.average !== null && s.count > 0 ? (
            <>
              <span className="flex items-end gap-3">
                <span className="text-[56px] font-extrabold leading-none tracking-[-0.03em] tabular">{s.average.toFixed(1)}</span>
                <span className="flex flex-col gap-1 pb-1.5">
                  <Stars value={s.average} size={18} label={t("starsLabel", { n: s.average.toFixed(1) })} />
                  {s.averageDelta30d !== null && s.averageDelta30d !== 0 ? (
                    <span className={cn("text-xs font-extrabold", s.averageDelta30d > 0 ? "text-[#7BE0A4]" : "text-[#FFB4B4]")}>{t("delta30", { d: `${s.averageDelta30d > 0 ? "+" : ""}${s.averageDelta30d.toFixed(1)}` })}</span>
                  ) : null}
                </span>
              </span>
              <span className="text-sm text-[#D8D3E8]">{sources > 1 ? t("basedOnSources", { count: s.count, n: formatNumber(s.count, locale), sources }) : t("basedOn", { count: s.count, n: formatNumber(s.count, locale) })}</span>
            </>
          ) : (
            <span className="text-sm text-[#D8D3E8]">{t("noRating")}</span>
          )}
        </section>

        <section className="flex min-w-0 flex-[1_1_280px] flex-col gap-2.5 rounded-card bg-surface p-6">
          <h2 className="m-0 text-base font-extrabold text-ink">{t("distribution")}</h2>
          {([5, 4, 3, 2, 1] as const).map((star) => {
            const n = s.distribution[star];
            const w = total ? Math.round((n * 100) / total) : 0;
            return (
              <span key={star} className="flex items-center gap-3 text-[13px]">
                <span className="w-8 shrink-0 font-extrabold text-ink tabular">{star} ★</span>
                <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={t("distLabel", { star, n })}>
                  <span className={cn("block h-full rounded-full", star >= 4 ? "bg-success" : star === 3 ? "bg-warning" : "bg-danger")} style={{ width: `${w}%` }} />
                </span>
                <span className="w-12 shrink-0 text-right text-muted tabular">{formatNumber(n, locale)}</span>
              </span>
            );
          })}
        </section>

        {isVenue ? (
          <section className="flex min-w-0 flex-[1_1_240px] flex-col gap-2.5 rounded-card bg-surface p-6">
            <h2 className="m-0 text-base font-extrabold text-ink">{t("bySource")}</h2>
            {s.bySource.length ? (
              s.bySource.map((b) => (
                <span key={b.source} className="flex items-center justify-between gap-3 rounded-field bg-bg px-3.5 py-2.5 text-sm">
                  <strong className="text-ink">{SOURCE_LABEL[b.source]}</strong>
                  <span className="text-muted tabular">
                    <strong className="text-ink">{b.average.toFixed(1)} ★</strong> · {formatNumber(b.count, locale)}
                  </span>
                </span>
              ))
            ) : (
              <p className="m-0 text-sm text-muted">{t("noRating")}</p>
            )}
            <p className="m-0 text-xs text-muted">{t("externalNote")}</p>
          </section>
        ) : null}
      </div>

      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))]">
        <Kpi label={t("kpiToAnswer")} value={formatNumber(s.toAnswer, locale)} sub={t("kpiToAnswerSub")} />
        <Kpi label={t("kpiReplyRate")} value={pct(s.replyRate)} sub={t("kpiReplyRateSub")} />
        <Kpi label={t("kpiFive")} value={pct(s.fiveStarShare)} sub={t("kpiShareSub")} />
        <Kpi label={t("kpiLow")} value={pct(s.lowStarShare)} sub={t("kpiShareSub")} />
      </div>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          <ReviewsBoard initial={reviews} showSources={showSources} timeZone={ws.partner.timezone} />
        </div>
        <aside className="flex flex-col gap-5 lg:w-[320px] lg:shrink-0">
          <section className="flex flex-col gap-2.5 rounded-card bg-surface p-6">
            <h2 className="m-0 text-base font-extrabold text-ink">{t("byEvent")}</h2>
            {s.byEvent.length ? (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {s.byEvent.slice(0, 6).map((e) => (
                  <li key={e.eventId} className="flex items-center gap-3">
                    <span className="flex min-w-0 flex-1 flex-col">
                      <strong className="truncate text-sm text-ink">{e.title}</strong>
                      <span className="text-xs text-muted">{t("reviewsN", { count: e.count, n: formatNumber(e.count, locale) })}</span>
                    </span>
                    <strong className="text-sm text-ink tabular">{e.average.toFixed(1)} ★</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-sm text-muted">{t("byEventEmpty")}</p>
            )}
          </section>
          <section className="flex flex-col gap-2.5 rounded-card bg-surface p-6">
            <h2 className="m-0 text-base font-extrabold text-ink">{t("themes")}</h2>
            {themesR.status === "ok" ? (
              themesR.data.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {themesR.data.map((th) => (
                    <span key={th.key} className={cn("rounded-full px-3 py-1.5 text-xs font-extrabold", th.sentiment === "positive" ? "bg-success-soft text-success" : th.sentiment === "negative" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning")}>
                      {th.label} · {formatNumber(th.count, locale)}
                    </span>
                  ))}
                </span>
              ) : (
                <p className="m-0 text-sm text-muted">{t("themesEmpty")}</p>
              )
            ) : themesR.status === "missing" ? (
              <NotAvailableYet compact />
            ) : (
              <p className="m-0 text-sm text-muted">{t("themesError")}</p>
            )}
          </section>
          <section className="flex flex-col gap-2 rounded-card bg-brand-soft p-6">
            <h2 className="m-0 text-base font-extrabold text-brand-ink">{t("rulesTitle")}</h2>
            <p className="m-0 text-sm text-ink-2">{t("rulesBody")}</p>
          </section>
        </aside>
      </div>
    </Page>
  );
}
