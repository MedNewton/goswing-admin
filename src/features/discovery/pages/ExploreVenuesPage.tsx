import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { getT } from "@/i18n/server";
import { ButtonLink, ChipRow, EmptyState, Notice, buttonClass } from "@/ui";
import { getBestPlaces, listVenues } from "../data";
import type { ExploreT } from "../format";
import { PAGE_SIZE, VENUE_TYPES, venuesUrl, type VenuesState } from "../urls";
import { ChipLink, CtaBand, Crumbs, Wrap } from "../components/Blocks";
import { VenueSearchForm, SortSelect } from "../components/Filters";
import { Photo } from "../components/Photo";
import { VenueCard, VenueRow } from "../components/VenueCards";
import type { City } from "../types";

function hasFilters(s: VenuesState) {
  return s.q !== "" || s.type !== null || s.open;
}
const cleared = (s: VenuesState): VenuesState => ({ ...s, q: "", type: null, open: false });

export async function ExploreVenuesPage({ state, cities }: { state: VenuesState; cities: City[] }) {
  const t = (await getT("explore")) as unknown as ExploreT;
  const filtered = hasFilters(state);
  const [list, best] = await Promise.all([
    listVenues({ city: state.city, q: state.q, type: state.type, openNow: state.open, sort: state.sort, limit: state.n }),
    filtered ? Promise.resolve(null) : getBestPlaces(state.city, 3),
  ]);
  const top = best?.status === "ok" ? best.data : [];
  const items = list.status === "ok" ? list.data.items : [];

  return (
    <div className="flex flex-col gap-12 pb-20 pt-6 sm:gap-14 sm:pt-10">
      {/* HEAD + SEARCH */}
      <Wrap className="flex flex-col gap-5">
        <Crumbs items={[{ label: t("crumbHome"), href: "/" }, { label: t("venuesTitle") }]} />
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h1 className="m-0 text-[36px] font-extrabold leading-none tracking-[-0.04em] sm:text-[52px]">{t("venuesTitle")}</h1>
          <Link href={`/events?city=${encodeURIComponent(state.city)}`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-extrabold">
            {t("lookingEvents")} <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <VenueSearchForm key={venuesUrl(state)} state={state} cities={cities.map((c) => c.city)} />
        <ChipRow label={t("venueType")}>
          <ChipLink href={venuesUrl(state, { type: null })} on={!state.type}>
            {t("typeAll")}
          </ChipLink>
          {VENUE_TYPES.map((v) => (
            <ChipLink key={v} href={venuesUrl(state, { type: state.type === v ? null : v })} on={state.type === v}>
              {t(`type_${v}`)}
            </ChipLink>
          ))}
        </ChipRow>
        {filtered ? (
          <Link href={venuesUrl(cleared(state))} scroll={false} className="self-start text-sm font-extrabold">
            {t("clearFilters")}
          </Link>
        ) : null}
      </Wrap>

      {/* BEST PLACES THIS WEEK (route 136) */}
      {top.length ? (
        <Wrap className="flex flex-col gap-5">
          <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">{t("bestPlaces")}</h2>
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))]">
            {top.map((p) => (
              <VenueCard key={p.venue.id} venue={p.venue} rank={p.rank} showNext />
            ))}
          </div>
        </Wrap>
      ) : null}

      {/* ALL VENUES */}
      <Wrap className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">{t("allVenuesIn", { city: state.city })}</h2>
          <SortSelect
            label={t("sortBy")}
            value={state.sort}
            options={(["rating", "events"] as const).map((s) => ({ value: s, label: t(s === "rating" ? "sortRating" : "sortEvents"), href: venuesUrl(state, { sort: s }) }))}
          />
        </div>
        {list.status === "ok" && list.data.openNowUnknown ? <Notice tone="info">{t("openNowUnknown")}</Notice> : null}
        {list.status !== "ok" ? (
          <Notice tone="warning">{t("venuesError")}</Notice>
        ) : items.length === 0 ? (
          <div className="rounded-card bg-surface">
            <EmptyState
              compact
              title={t("noVenuesTitle")}
              actions={
                filtered ? (
                  <ButtonLink href={venuesUrl(cleared(state))} variant="secondary">
                    {t("clearFilters")}
                  </ButtonLink>
                ) : undefined
              }
            >
              {t("noVenuesBody")}
            </EmptyState>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {items.map((v) => (
              <VenueRow key={v.id} venue={v} />
            ))}
          </div>
        )}
        {list.status === "ok" && list.data.hasMore ? (
          <Link href={venuesUrl(state, { n: state.n + PAGE_SIZE })} scroll={false} className={buttonClass("secondary", "lg", "self-center")}>
            {t("loadMoreVenues")}
          </Link>
        ) : null}
      </Wrap>

      {/* VENUES BY CITY */}
      {cities.length > 1 ? (
        <Wrap className="flex flex-col gap-5">
          <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">{t("venuesByCity")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-6">
            {cities.map((c) => (
              <Link
                key={c.city}
                href={`/events?city=${encodeURIComponent(c.city)}`}
                className="flex min-w-0 flex-col overflow-hidden rounded-[22px] bg-surface text-ink no-underline shadow-[0_4px_16px_rgba(20,18,31,0.05)] hover:text-ink hover:shadow-[var(--shadow-pop)]"
              >
                <Photo src={null} seed={c.city} className="h-24" />
                <span className="flex flex-col gap-0.5 px-4 py-3">
                  <span className="truncate text-base font-extrabold">{c.city}</span>
                  <span className="truncate text-[13px] font-bold text-brand-ink">{t("seeWhatsOn")} →</span>
                </span>
              </Link>
            ))}
          </div>
        </Wrap>
      ) : null}

      {/* VENUE OWNER CTA */}
      <Wrap>
        <CtaBand
          tone="brand"
          title={t("ownVenueTitle")}
          body={t("ownVenueBody")}
          actions={
            <>
              <ButtonLink href="/for-venues" variant="light" size="lg">
                {t("becomePartner")}
              </ButtonLink>
              <Link
                href="/app"
                className="inline-flex h-[46px] items-center rounded-full border-[1.5px] border-[#B8A8FF] px-5 text-sm font-extrabold text-white no-underline hover:bg-brand-ink hover:text-white"
              >
                {t("getApp")}
              </Link>
            </>
          }
        />
      </Wrap>
    </div>
  );
}
