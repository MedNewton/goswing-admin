import { ArrowRight, MapPin, Ticket, Users } from "lucide-react";
import Link from "next/link";
import { getT } from "@/i18n/server";
import { ButtonLink, ChipRow, EmptyState, Notice } from "@/ui";
import { DEFAULT_CITY, appDeepLink } from "../config";
import { getBestPlaces, getCities, getTags, listEvents, listVenues } from "../data";
import { CityPicker } from "../components/CityPicker";
import { ChipLink, MoreLink, SectionTitle, Wrap } from "../components/Blocks";
import { EventCard } from "../components/EventCards";
import { QrCode } from "../components/QrCode";
import { StoreBadges } from "../components/StoreBadges";
import { VenueCard } from "../components/VenueCards";
import type { VenueCard as Venue } from "../types";

type HomeWhen = "tonight" | "weekend" | "week" | "free";
const HOME_WHENS: HomeWhen[] = ["tonight", "weekend", "week", "free"];

function homeHref(city: string, when: HomeWhen) {
  const q = new URLSearchParams();
  if (city !== DEFAULT_CITY) q.set("city", city);
  if (when !== "tonight") q.set("when", when);
  const s = q.toString();
  return s ? `/?${s}#whats-on` : "/#whats-on";
}

/** Static illustration of the live vote (marketing, § C.4 recommends static). */
const DEMO_VOTES = [
  { title: "Calm Down", artist: "Rema", n: 128 },
  { title: "Water", artist: "Tyla", n: 96 },
  { title: "Gecko", artist: "Oliver Heldens", n: 71 },
  { title: "Finally", artist: "Kings of Tomorrow", n: 54 },
];

export async function HomePage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const [t, te] = await Promise.all([getT("home"), getT("explore")]);
  const cities = await getCities();
  const requested = typeof searchParams.city === "string" ? searchParams.city : null;
  const city = cities.find((c) => c.city.toLowerCase() === requested?.toLowerCase())?.city ?? requested ?? cities.find((c) => c.city === DEFAULT_CITY)?.city ?? cities[0]?.city ?? DEFAULT_CITY;
  const rawWhen = typeof searchParams.when === "string" ? searchParams.when : "tonight";
  const when: HomeWhen = (HOME_WHENS as string[]).includes(rawWhen) ? (rawWhen as HomeWhen) : "tonight";

  const [events, places, party, music] = await Promise.all([
    listEvents({ city, when: when === "free" ? "week" : when, free: when === "free", limit: 8 }),
    getBestPlaces(city, 4),
    getTags("party_type"),
    getTags("music_style"),
  ]);
  let venues: Venue[] = places.status === "ok" ? places.data.map((p) => p.venue) : [];
  if (venues.length === 0) {
    const list = await listVenues({ city, sort: "rating", limit: 4 });
    venues = list.status === "ok" ? list.data.items : [];
  }
  const vibes = [...party.map((x) => ({ ...x, param: "party" })), ...music.map((x) => ({ ...x, param: "music" }))].slice(0, 12);
  const whenLabel: Record<HomeWhen, string> = { tonight: te("tonight"), weekend: te("weekend"), week: te("week"), free: te("freeEntry") };
  const eventsHref = `/events?city=${encodeURIComponent(city)}${when === "free" ? "&free=1" : `&when=${when}`}`;

  return (
    <div className="flex flex-col gap-24 pb-24 sm:gap-28 sm:pb-28">
      {/* HERO */}
      <section className="px-3 pt-3 sm:px-6 sm:pt-6">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-end gap-12 overflow-hidden rounded-[32px] bg-ink px-6 pt-12 sm:rounded-[40px] sm:px-12 sm:pt-16 lg:px-16 lg:pt-[72px]">
          <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-7 pb-12 sm:pb-[72px]">
            <span className="self-start rounded-full bg-ink-2 px-3.5 py-2 text-xs font-extrabold tracking-[0.04em] text-[#FFB8CC] sm:text-[13px]">{t("heroEyebrow")}</span>
            <h1 className="m-0 text-[46px] font-extrabold leading-[0.98] tracking-[-0.045em] text-white sm:text-[64px] lg:text-[76px]">
              {t("heroA")}
              <br />
              {t("heroB")} <span className="text-[#FF7BA6]">{t("heroC")}</span>
            </h1>
            <p className="m-0 max-w-[520px] text-[17px] leading-relaxed text-[#C9C6D9] sm:text-[19px]">{t("heroBody")}</p>
            <StoreBadges tone="light" size="lg" />
            <Link href="/for-venues" className="flex min-h-11 flex-wrap items-center gap-x-2 self-start text-[15px] font-bold text-white no-underline hover:text-white">
              {t("partnerPrompt")} <span className="text-[#FF7BA6]">{t("becomePartner")}</span>
              <ArrowRight size={16} aria-hidden className="text-[#FF7BA6]" strokeWidth={2.6} />
            </Link>
          </div>
          <HeroPhones label={t("appScreens")} discover={t("mockDiscover")} vote={t("mockVote")} live={te("liveNow")} tonight={te("tonight")} week={te("week")} />
        </div>
      </section>

      {/* WHAT'S ON */}
      <Wrap id="whats-on" className="flex scroll-mt-24 flex-col gap-7">
        <SectionTitle
          eyebrow={t("whatsOn")}
          title={
            <>
              {t("happeningIn")}{" "}
              <CityPicker
                city={city}
                label={t("changeCity")}
                cities={cities.map((c) => ({ city: c.city, count: c.eventCount }))}
                hrefFor={Object.fromEntries(cities.map((c) => [c.city, homeHref(c.city, when)]))}
              />
            </>
          }
          action={<MoreLink href={eventsHref}>{t("exploreAll")}</MoreLink>}
        />
        <ChipRow label={t("whenFilter")}>
          {HOME_WHENS.map((w) => (
            <ChipLink key={w} href={homeHref(city, w)} on={w === when}>
              {whenLabel[w]}
            </ChipLink>
          ))}
        </ChipRow>
        {events.status !== "ok" ? (
          <Notice tone="warning">{t("eventsError")}</Notice>
        ) : events.data.items.length === 0 ? (
          <div className="rounded-card bg-surface">
            <EmptyState compact title={t("noEventsTitle", { city })} actions={<ButtonLink href={`/events?city=${encodeURIComponent(city)}`} variant="primary">{t("seeAllUpcoming")}</ButtonLink>}>
              {t("noEventsBody")}
            </EmptyState>
          </div>
        ) : (
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 pt-1 sm:-mx-2 sm:gap-5 sm:px-2">
            {events.data.items.map((e) => (
              <EventCard key={e.id} event={e} className="w-[78vw] max-w-[300px] shrink-0 snap-start sm:w-[290px]" />
            ))}
          </div>
        )}
      </Wrap>

      {/* WHY GOOSWING */}
      <Wrap className="flex flex-col gap-10">
        <SectionTitle eyebrow={t("whyEyebrow")} title={t("whyTitle")} />
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: <MapPin size={24} aria-hidden />, title: t("f1Title"), text: t("f1Text"), cls: "bg-brand-soft text-brand-ink" },
            { icon: <Ticket size={24} aria-hidden />, title: t("f2Title"), text: t("f2Text"), cls: "bg-live-soft text-live-ink" },
            { icon: <Users size={24} aria-hidden />, title: t("f3Title"), text: t("f3Text"), cls: "bg-warning-soft text-warning" },
          ].map((f) => (
            <div key={f.title} className="flex flex-col gap-3.5 rounded-card bg-surface p-7 shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
              <span className={`flex size-[52px] items-center justify-center rounded-tile ${f.cls}`}>{f.icon}</span>
              <h3 className="m-0 text-xl font-extrabold">{f.title}</h3>
              <p className="m-0 text-[15px] leading-relaxed text-muted">{f.text}</p>
            </div>
          ))}
        </div>
      </Wrap>

      {/* MUSIC SHOWCASE */}
      <Wrap>
        <div className="flex flex-wrap items-center gap-10 rounded-[32px] bg-surface p-6 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:rounded-[40px] sm:p-14">
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-[18px]">
            <span className="self-start rounded-full bg-live-soft px-3.5 py-2 text-[13px] font-extrabold text-live-ink">{t("musicBadge")}</span>
            <h2 className="m-0 text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">{t("musicTitle")}</h2>
            <p className="m-0 text-[17px] leading-relaxed text-muted">{t("musicBody")}</p>
            <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
              {[t("step1"), t("step2"), t("step3")].map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-[15px] font-bold">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-extrabold text-brand-ink">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
          <div aria-hidden className="flex min-w-0 flex-[1_1_380px] flex-col gap-3 rounded-[32px] bg-bg p-5 sm:p-7">
            <span className="flex items-center justify-between gap-3">
              <span className="truncate text-lg font-extrabold">{t("voteDemo")}</span>
              <span className="flex shrink-0 gap-1.5">
                <span className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-extrabold text-muted">{t("voteExample")}</span>
                <span className="rounded-full bg-live px-3 py-1.5 text-xs font-extrabold text-white">{te("liveNow")}</span>
              </span>
            </span>
            {DEMO_VOTES.map((v, i) => (
              <div key={v.title} className="flex items-center gap-3 rounded-[18px] bg-surface px-3.5 py-3">
                <span className="w-5 shrink-0 text-[15px] font-extrabold text-subtle">{i + 1}</span>
                <span className={`size-12 shrink-0 rounded-field ${["art-stripes-wine", "art-stripes", "bg-[repeating-linear-gradient(135deg,#5A2A12_0_6px,#6E3618_6px_12px)]", "bg-[repeating-linear-gradient(135deg,#1F3A33_0_6px,#284A41_6px_12px)]"][i]}`} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-extrabold">{v.title}</span>
                  <span className="truncate text-[13px] text-muted">{v.artist}</span>
                  <span className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round((v.n / 128) * 100)}%` }} />
                  </span>
                </span>
                <span className="flex h-11 min-w-16 shrink-0 items-center justify-center rounded-full bg-brand-soft px-3 text-sm font-extrabold text-brand-ink">▲ {v.n}</span>
              </div>
            ))}
          </div>
        </div>
      </Wrap>

      {/* VENUES */}
      <Wrap className="flex flex-col gap-7">
        <SectionTitle eyebrow={t("venuesEyebrow")} title={t("venuesTitle")} action={<MoreLink href={`/venues?city=${encodeURIComponent(city)}`}>{t("exploreVenues")}</MoreLink>} />
        {venues.length ? (
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr))]">
            {venues.map((v) => (
              <VenueCard key={v.id} venue={v} />
            ))}
          </div>
        ) : (
          <p className="m-0 rounded-card bg-surface px-6 py-8 text-center text-sm text-muted">{t("noVenues", { city })}</p>
        )}
        {vibes.length ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <span className="shrink-0 text-[15px] font-extrabold">{t("browseVibe")}</span>
            <ChipRow label={t("browseVibe")} className="sm:flex-wrap">
              {vibes.map((v) => (
                <ChipLink key={`${v.param}-${v.slug}`} href={`/events?${v.param}=${encodeURIComponent(v.slug)}`} on={false} tone="soft">
                  {v.label}
                </ChipLink>
              ))}
            </ChipRow>
          </div>
        ) : null}
      </Wrap>

      {/* PARTNERS */}
      <Wrap>
        <div className="flex flex-col gap-8 rounded-[32px] bg-brand p-6 text-white sm:rounded-[40px] sm:p-14">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex max-w-[640px] flex-col gap-3">
              <span className="text-[13px] font-extrabold tracking-[0.08em] text-[#E4DBFF]">{t("partnersEyebrow")}</span>
              <h2 className="m-0 text-[32px] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-[48px]">{t("partnersTitle")}</h2>
              <p className="m-0 text-[17px] leading-relaxed text-[#E4DBFF]">{t("partnersBody")}</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/for-venues" className="inline-flex h-[46px] items-center rounded-full bg-white px-5 text-sm font-extrabold text-brand-ink no-underline hover:bg-bg hover:text-brand-ink">
                {t("becomePartner")}
              </Link>
              <Link href="/talk-to-sales" className="inline-flex h-[46px] items-center rounded-full border-[1.5px] border-[#B8A8FF] px-5 text-sm font-extrabold text-white no-underline hover:bg-brand-ink hover:text-white">
                {t("talkSales")}
              </Link>
            </div>
          </div>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr))]">
            {[
              { href: "/for-venues", title: t("forVenues"), body: t("forVenuesBody") },
              { href: "/for-organizers", title: t("forOrganizers"), body: t("forOrganizersBody") },
              { href: "/create-event", title: t("createEvent"), body: t("createEventBody") },
            ].map((c) => (
              <Link key={c.href} href={c.href} className="flex flex-col gap-2.5 rounded-card bg-brand-ink p-7 text-white no-underline hover:bg-brand-deep hover:text-white">
                <span className="flex items-center gap-2 text-[22px] font-extrabold">
                  {c.title} <ArrowRight size={20} aria-hidden />
                </span>
                <span className="text-[15px] leading-relaxed text-[#E4DBFF]">{c.body}</span>
              </Link>
            ))}
          </div>
        </div>
      </Wrap>

      {/* GET THE APP */}
      <Wrap id="get-the-app">
        <div className="flex flex-wrap items-center gap-12 rounded-[32px] bg-surface p-6 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:rounded-[40px] sm:p-14">
          <div className="flex min-w-0 flex-[2_1_420px] flex-col gap-[18px]">
            <h2 className="m-0 text-[40px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[52px]">
              {t("appTitleA")}
              <br />
              <span className="text-brand">{t("appTitleB")}</span>
            </h2>
            <p className="m-0 max-w-[560px] text-[17px] leading-relaxed text-muted">{t("appBody")}</p>
            <StoreBadges size="lg" />
          </div>
          <div className="hidden flex-[1_1_220px] flex-col items-center gap-3 sm:flex">
            <QrCode value={appDeepLink()} label={t("qrAlt")} size={176} className="bg-bg" />
            <span className="text-sm font-bold text-muted">{t("scanDownload")}</span>
          </div>
        </div>
      </Wrap>
    </div>
  );
}

/** The two tilted phones of the hero (illustration). Hidden on small screens. */
function HeroPhones({ label, discover, vote, live, tonight, week }: { label: string; discover: string; vote: string; live: string; tonight: string; week: string }) {
  return (
    <div role="img" aria-label={label} className="relative hidden h-[560px] min-w-0 flex-[1_1_520px] lg:block">
      <div className="absolute bottom-[-40px] left-[4%] h-[580px] w-[280px] -rotate-6 rounded-[44px] bg-ink-2 p-2.5">
        <div className="flex size-full flex-col overflow-hidden rounded-[36px] bg-bg">
          <div className="relative h-[300px] bg-[repeating-linear-gradient(135deg,#D9D3F2_0_14px,#E6E1F8_14px_28px)]">
            <span className="absolute left-[46%] top-[40%] size-[34px] rounded-full border-4 border-white bg-brand" />
            <span className="absolute left-[22%] top-[62%] size-6 rounded-full border-[3px] border-white bg-live" />
            <span className="absolute left-[70%] top-[24%] size-6 rounded-full border-[3px] border-white bg-live" />
          </div>
          <div className="relative mx-3 -mt-10 flex gap-2.5 rounded-[20px] bg-white p-2.5 shadow-[0_8px_20px_rgba(20,18,31,0.12)]">
            <span className="art-stripes-wine size-16 shrink-0 rounded-[14px]" />
            <span className="flex flex-col gap-1">
              <span className="text-[11px] font-extrabold text-live">{live}</span>
              <span className="h-3 w-28 rounded-full bg-ink/80" />
              <span className="h-2.5 w-20 rounded-full bg-line" />
            </span>
          </div>
        </div>
      </div>
      <div className="absolute bottom-[-20px] right-[2%] h-[600px] w-[290px] rotate-[5deg] rounded-[44px] bg-[#3A3650] p-2.5">
        <div className="flex size-full flex-col gap-2.5 overflow-hidden rounded-[36px] bg-bg px-3.5 py-[18px]">
          <span className="text-xl font-extrabold">{discover}</span>
          <span className="flex gap-1.5">
            <span className="rounded-full bg-brand px-2.5 py-1 text-[11px] font-extrabold text-white">{tonight}</span>
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold">{week}</span>
          </span>
          <span className="art-stripes h-[150px] rounded-[18px]" />
          <span className="h-3.5 w-44 rounded-full bg-ink/80" />
          <span className="h-2.5 w-28 rounded-full bg-line" />
          <span className="mt-1 flex flex-col gap-2 rounded-tile bg-white p-2.5">
            <span className="text-[11px] font-extrabold text-live-ink">{vote}</span>
            {[128, 96].map((n) => (
              <span key={n} className="flex items-center justify-between gap-2">
                <span className="h-2.5 w-28 rounded-full bg-line" />
                <span className="text-xs font-bold text-brand-ink">▲ {n}</span>
              </span>
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
