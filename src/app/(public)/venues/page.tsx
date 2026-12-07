import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { SITE_URL } from "@/features/discovery/config";
import { getCities } from "@/features/discovery/data";
import { ExploreVenuesPage } from "@/features/discovery/pages/ExploreVenuesPage";
import { parseVenuesState, venuesUrl, type SearchParams } from "@/features/discovery/urls";

type Props = { searchParams: Promise<SearchParams> };

async function load(searchParams: Promise<SearchParams>) {
  const cities = await getCities();
  return { cities, state: parseVenuesState(await searchParams, cities.map((c) => c.city)) };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [{ state }, t] = await Promise.all([load(searchParams), getT("explore")]);
  const title = t("venuesMetaTitle", { city: state.city });
  const description = t("venuesMetaDesc", { city: state.city });
  const canonical = `${SITE_URL}${venuesUrl({ ...state, q: "", type: null, open: false, sort: "rating" })}`;
  const filtered = state.q !== "" || state.type !== null || state.open || state.sort !== "rating" || state.n > 12;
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
  return <ExploreVenuesPage state={state} cities={cities} />;
}
