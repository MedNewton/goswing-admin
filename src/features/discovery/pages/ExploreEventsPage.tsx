import { ArrowRight, LayoutGrid, Map as MapIcon } from "lucide-react";
import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { formatMoney } from "@/i18n/format";
import { ButtonLink, ChipRow, EmptyState, Notice, buttonClass, cn } from "@/ui";
import { getFeaturedEvents, getTags, listEvents } from "../data";
import { eventHref, isLive, type ExploreT } from "../format";
import { WHEN_KEYS } from "../time";
import { eventsUrl, PAGE_SIZE, toggle, type EventsState } from "../urls";
import { ChipLink, CtaBand, Crumbs, Wrap } from "../components/Blocks";
import { EventCard, EventRow, FeaturedEventCard } from "../components/EventCards";
import { EventSearchForm, SortSelect } from "../components/Filters";
import { MapArt, type MapPin } from "../components/MapArt";
import type { EventCard as Ev } from "../types";

function hasFilters(s: EventsState) {
  return s.q !== "" || s.when !== null || s.on !== null || s.free || s.party.length > 0 || s.music.length > 0;
}

export async function ExploreEventsPage({ state, cities }: { state: EventsState; cities: string[] }) {
  const [locale, raw] = await Promise.all([getLocale(), getT("explore")]);
  const t = raw as unknown as ExploreT;
  const filtered = hasFilters(state);
  const [list, featured, party, music] = await Promise.all([
    listEvents({ city: state.city, q: state.q, when: state.when, on: state.on, free: state.free, party: state.party, music: state.music, sort: state.sort, limit: state.n }),
    state.view === "grid" && !filtered ? getFeaturedEvents(state.city, 2) : Promise.resolve([] as Ev[]),
    getTags("party_type"),
    getTags("music_style"),
  ]);
  const items = list.status === "ok" ? list.data.items : [];
  const total = list.status === "ok" ? list.data.total : null;
  const categories = [...party.map((x) => ({ ...x, param: "party" as const })), ...music.map((x) => ({ ...x, param: "music" as const }))];
  const pins: MapPin[] = items
    .filter((e): e is Ev & { lat: number; lng: number } => e.lat !== null && e.lng !== null)
    .map((e) => ({
      id: e.id,
      lat: e.lat,
      lng: e.lng,
      live: isLive(e),
      href: eventHref(e),
      title: e.title,
      label: isLive(e) ? t("liveNow") : e.isFree ? t("free") : e.fromPriceCents !== null ? formatMoney(e.fromPriceCents, e.currency, locale) : "•",
    }));

  const whenChips: { key: string; label: string; on: boolean; href: string }[] = [
    { key: "any", label: t("anyTime"), on: !state.when && !state.on, href: eventsUrl(state, { when: null, on: null }) },
    ...WHEN_KEYS.map((w) => ({ key: w, label: t(w), on: state.when === w, href: eventsUrl(state, { when: state.when === w ? null : w, on: null }) })),
  ];

  return (
    <div className="flex flex-col gap-12 pb-20 pt-6 sm:gap-14 sm:pt-10">
      {/* HEAD + SEARCH */}
      <Wrap className="flex flex-col gap-5">
        <Crumbs items={[{ label: t("crumbHome"), href: "/" }, { label: t("eventsTitle") }]} />
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <h1 className="m-0 text-[36px] font-extrabold leading-none tracking-[-0.04em] sm:text-[52px]">{t("eventsTitle")}</h1>
          <Link href={`/venues?city=${encodeURIComponent(state.city)}`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-extrabold">
            {t("lookingVenue")} <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <EventSearchForm key={eventsUrl(state)} state={state} cities={cities} />
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <ChipRow label={t("when")}>
            {whenChips.map((c) => (
              <ChipLink key={c.key} href={c.href} on={c.on}>
                {c.label}
              </ChipLink>
            ))}
            <ChipLink href={eventsUrl(state, { free: !state.free })} on={state.free}>
              {t("freeEntry")}
            </ChipLink>
          </ChipRow>
          <nav aria-label={t("view")} className="flex shrink-0 self-start rounded-full bg-surface-2 p-1">
            {(["grid", "map"] as const).map((v) => (
              <Link
                key={v}
                href={eventsUrl(state, { view: v, n: state.n })}
                scroll={false}
                aria-current={state.view === v ? "page" : undefined}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-full px-[18px] text-sm font-extrabold text-ink no-underline hover:text-ink",
                  state.view === v ? "bg-surface shadow-[0_2px_8px_rgba(20,18,31,0.08)]" : "",
                )}
              >
                {v === "grid" ? <LayoutGrid size={16} aria-hidden /> : <MapIcon size={16} aria-hidden />}
                {t(v)}
              </Link>
            ))}
          </nav>
        </div>
        {categories.length ? (
          <ChipRow label={t("categories")}>
            {categories.map((c) => {
              const on = (c.param === "party" ? state.party : state.music).includes(c.slug);
              const href = c.param === "party" ? eventsUrl(state, { party: toggle(state.party, c.slug) }) : eventsUrl(state, { music: toggle(state.music, c.slug) });
              return (
                <ChipLink key={`${c.param}-${c.slug}`} href={href} on={on} tone="soft" className="h-10 px-4">
                  {c.label}
                </ChipLink>
              );
            })}
          </ChipRow>
        ) : null}
        {filtered ? (
          <Link href={eventsUrl({ ...state, q: "", when: null, on: null, free: false, party: [], music: [] })} scroll={false} className="self-start text-sm font-extrabold">
            {t("clearFilters")}
          </Link>
        ) : null}
      </Wrap>

      {list.status !== "ok" ? (
        <Wrap>
          <Notice tone="warning">{t("eventsError")}</Notice>
        </Wrap>
      ) : state.view === "map" ? (
        /* MAP VIEW */
        <Wrap className="grid gap-5 lg:grid-cols-[400px_1fr]">
          <h2 className="sr-only">{t("mapOf", { city: state.city })}</h2>
          <div className="flex max-h-none flex-col gap-3 lg:max-h-[640px] lg:overflow-y-auto lg:pr-1">
            {items.length ? items.map((e) => <EventRow key={e.id} event={e} />) : <NoEvents t={t} state={state} />}
          </div>
          <div className="flex flex-col gap-2">
            <MapArt pins={pins} label={t("mapOf", { city: state.city })} className="h-[360px] rounded-[32px] lg:h-[640px]">
              {pins.length === 0 ? <span className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm font-bold text-muted">{t("mapNoPins")}</span> : null}
            </MapArt>
            <p className="m-0 text-[13px] text-muted">{t("mapNote")}</p>
          </div>
        </Wrap>
      ) : (
        /* GRID VIEW */
        <Wrap className="flex flex-col gap-8">
          {featured.length ? (
            <div className="flex flex-col gap-5">
              <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">{t("featured")}</h2>
              <div className="grid gap-5 md:grid-cols-2">
                {featured.map((e) => (
                  <FeaturedEventCard key={e.id} event={e} />
                ))}
              </div>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <h2 className="m-0 text-[26px] font-extrabold tracking-[-0.03em] sm:text-[32px]">{t("allEventsIn", { city: state.city })}</h2>
              {total !== null ? <span className="text-sm text-muted">{t("eventCount", { count: total })}</span> : null}
            </div>
            <SortSelect
              label={t("sortBy")}
              value={state.sort}
              options={(["date", "popular", "price"] as const).map((s) => ({
                value: s,
                label: t(s === "date" ? "sortDate" : s === "popular" ? "sortPopular" : "sortPrice"),
                href: eventsUrl(state, { sort: s }),
              }))}
            />
          </div>
          {items.length === 0 ? (
            <NoEvents t={t} state={state} />
          ) : (
            <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr))]">
              {items.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          )}
          {list.data.hasMore ? (
            <Link href={eventsUrl(state, { n: state.n + PAGE_SIZE })} scroll={false} className={buttonClass("secondary", "lg", "self-center")}>
              {t("loadMoreEvents")}
            </Link>
          ) : null}
        </Wrap>
      )}

      {/* APP NUDGE */}
      <Wrap>
        <CtaBand
          tone="dark"
          title={t("nudgeTitle")}
          body={t("nudgeBody")}
          actions={
            <ButtonLink href="/app" variant="light" size="lg">
              {t("getApp")}
            </ButtonLink>
          }
        />
      </Wrap>
    </div>
  );
}

function NoEvents({ t, state }: { t: ExploreT; state: EventsState }) {
  return (
    <div className="rounded-card bg-surface">
      <EmptyState
        compact
        title={t("noEventsTitle")}
        actions={
          hasFilters(state) ? (
            <ButtonLink href={eventsUrl({ ...state, q: "", when: null, on: null, free: false, party: [], music: [] })} variant="secondary">
              {t("clearFilters")}
            </ButtonLink>
          ) : undefined
        }
      >
        {t("noEventsBody")}
      </EmptyState>
    </div>
  );
}
