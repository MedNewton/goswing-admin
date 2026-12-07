import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { SITE_URL } from "@/features/discovery/config";
import { getCities } from "@/features/discovery/data";
import { ExploreEventsPage } from "@/features/discovery/pages/ExploreEventsPage";
import { eventsUrl, parseEventsState, type SearchParams } from "@/features/discovery/urls";

type Props = { searchParams: Promise<SearchParams> };

async function load(searchParams: Promise<SearchParams>) {
  const cities = (await getCities()).map((c) => c.city);
  return { cities, state: parseEventsState(await searchParams, cities) };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [{ state }, t] = await Promise.all([load(searchParams), getT("explore")]);
  const title = t("eventsMetaTitle", { city: state.city });
  const description = t("eventsMetaDesc", { city: state.city });
  // Canonical = the city page; filtered / paged variants are not indexed separately.
  const canonical = `${SITE_URL}${eventsUrl({ ...state, q: "", when: null, on: null, free: false, party: [], music: [], sort: "date", view: "grid" })}`;
  const filtered = state.q !== "" || state.when !== null || state.on !== null || state.free || state.party.length > 0 || state.music.length > 0 || state.n > 12 || state.view === "map" || state.sort !== "date";
  return {
    title,
    description,
    alternates: { canonical },
    robots: filtered ? { index: false, follow: true } : undefined,
    openGraph: { type: "website", title, description, url: canonical, siteName: "GooSwing" },
  };
}

export default async function Page({ searchParams }: Props) {
  const { state, cities } = await load(searchParams);
  return <ExploreEventsPage state={state} cities={cities} />;
}
