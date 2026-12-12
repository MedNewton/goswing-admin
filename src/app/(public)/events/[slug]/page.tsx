import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getLocale, getT } from "@/i18n/server";
import { SITE_URL } from "@/features/discovery/config";
import { getEvent, resolveSlug } from "@/features/discovery/data";
import type { ExploreT } from "@/features/discovery/format";
import { decodeParam, isUuid } from "@/features/discovery/map";
import { EventPage, eventMetaDescription } from "@/features/discovery/pages/EventPage";
import { LoadError } from "@/features/discovery/pages/LoadError";

type Props = { params: Promise<{ slug: string }> };

async function load(param: string) {
  const ref = await resolveSlug("event", param);
  if (!ref) return { ref: null, res: null };
  return { ref, res: await getEvent(ref.id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { res } = await load(slug);
  if (res?.status !== "ok") return {};
  const e = res.data.event;
  const [locale, t, te] = await Promise.all([getLocale(), getT("eventPage"), getT("explore")]);
  const description = eventMetaDescription(e, locale, t, te as unknown as ExploreT);
  const url = `${SITE_URL}/events/${encodeURIComponent(e.slug ?? e.id)}`;
  return {
    title: e.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", title: e.title, description, url, siteName: "GooSwing", images: e.imageUrl ? [{ url: e.imageUrl }] : undefined },
    twitter: { card: e.imageUrl ? "summary_large_image" : "summary", title: e.title, description, images: e.imageUrl ? [e.imageUrl] : undefined },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const { ref, res } = await load(slug);
  // Without route 220 a slug is tried as an id: an unknown non-uuid value is a 404, not an outage.
  if (!ref || !res || res.status === "notFound" || (res.status !== "ok" && !isUuid(ref.id))) notFound();
  if (!ref.isCurrent && ref.slug) permanentRedirect(`/events/${encodeURIComponent(ref.slug)}`);
  if (res.status !== "ok") {
    const t = await getT("eventPage");
    return <LoadError backHref="/events" backLabel={t("seeEvents")} />;
  }
  const e = res.data.event;
  // A uuid or another spelling of the slug answers 308 to the current slug (§ C.2).
  if (e.slug && decodeParam(slug) !== e.slug) permanentRedirect(`/events/${encodeURIComponent(e.slug)}`);
  return <EventPage data={res.data} canonicalPath={`/events/${encodeURIComponent(e.slug ?? e.id)}`} />;
}
