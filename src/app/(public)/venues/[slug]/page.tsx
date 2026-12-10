import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getLocale, getT } from "@/i18n/server";
import { SITE_URL } from "@/features/discovery/config";
import { getVenue, resolveSlug } from "@/features/discovery/data";
import { venueLine, type ExploreT } from "@/features/discovery/format";
import { decodeParam, isUuid } from "@/features/discovery/map";
import { LoadError } from "@/features/discovery/pages/LoadError";
import { VENUE_TABS, VenuePage, venueMetaDescription, type VenueTab } from "@/features/discovery/pages/VenuePage";
import type { SearchParams } from "@/features/discovery/urls";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> };

async function load(param: string) {
  const ref = await resolveSlug("venue", param);
  if (!ref) return { ref: null, res: null };
  return { ref, res: await getVenue(ref.id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { res } = await load(slug);
  if (res?.status !== "ok") return {};
  const v = res.data.venue;
  const [locale, t, te] = await Promise.all([getLocale(), getT("venuePage"), getT("explore")]);
  const description = venueMetaDescription(v, t, venueLine(v, locale, te as unknown as ExploreT));
  const url = `${SITE_URL}/venues/${encodeURIComponent(v.slug ?? v.id)}`;
  return {
    title: v.name,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", title: v.name, description, url, siteName: "GooSwing", images: v.coverImageUrl ? [{ url: v.coverImageUrl }] : undefined },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { ref, res } = await load(slug);
  if (!ref || !res || res.status === "notFound" || (res.status !== "ok" && !isUuid(ref.id))) notFound();
  const keep = typeof sp.tab === "string" ? `?tab=${encodeURIComponent(sp.tab)}` : "";
  if (!ref.isCurrent && ref.slug) permanentRedirect(`/venues/${encodeURIComponent(ref.slug)}${keep}`);
  if (res.status !== "ok") {
    const t = await getT("venuePage");
    return <LoadError backHref="/venues" backLabel={t("backToVenues")} />;
  }
  const v = res.data.venue;
  // A uuid or another spelling of the slug answers 308 to the current slug (§ C.2).
  if (v.slug && decodeParam(slug) !== v.slug) permanentRedirect(`/venues/${encodeURIComponent(v.slug)}${keep}`);
  const rawTab = typeof sp.tab === "string" ? sp.tab : "events";
  const tab: VenueTab = (VENUE_TABS as string[]).includes(rawTab) ? (rawTab as VenueTab) : "events";
  return <VenuePage data={res.data} tab={tab} path={`/venues/${encodeURIComponent(v.slug ?? v.id)}`} />;
}
