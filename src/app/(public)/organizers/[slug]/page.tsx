import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getT } from "@/i18n/server";
import { SITE_URL } from "@/features/discovery/config";
import { getOrganizer, resolveSlug } from "@/features/discovery/data";
import { venueHref } from "@/features/discovery/format";
import { decodeParam, isUuid } from "@/features/discovery/map";
import { LoadError } from "@/features/discovery/pages/LoadError";
import { OrganizerPage } from "@/features/discovery/pages/OrganizerPage";

type Props = { params: Promise<{ slug: string }> };

async function load(param: string) {
  const ref = await resolveSlug("organizer", param);
  if (!ref) return { ref: null, res: null };
  return { ref, res: await getOrganizer(ref.id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { res } = await load(slug);
  if (res?.status !== "ok") return {};
  const o = res.data.organizer;
  const t = await getT("organizerPage");
  const description = o.tagline ?? t("metaDesc", { name: o.name });
  const url = `${SITE_URL}/organizers/${encodeURIComponent(o.slug ?? o.id)}`;
  const image = o.coverImageUrl ?? o.logoUrl;
  return {
    title: o.name,
    description,
    alternates: { canonical: url },
    openGraph: { type: "profile", title: o.name, description, url, siteName: "GooSwing", images: image ? [{ url: image }] : undefined },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const { ref, res } = await load(slug);
  if (!ref || !res || res.status === "notFound" || (res.status !== "ok" && !isUuid(ref.id))) notFound();
  if (!ref.isCurrent && ref.slug) permanentRedirect(`/organizers/${encodeURIComponent(ref.slug)}`);
  if (res.status !== "ok") {
    const t = await getT("organizerPage");
    return <LoadError backHref="/events" backLabel={t("backToEvents")} />;
  }
  const o = res.data.organizer;
  // A venue's own organizer account is shown as the venue page (§ R.3).
  const venuePath = o.primaryVenue ? venueHref({ id: o.primaryVenue.id, slug: o.primaryVenue.slug }) : null;
  if (venuePath) permanentRedirect(venuePath);
  // A uuid or another spelling of the slug answers 308 to the current slug (§ C.2).
  if (o.slug && decodeParam(slug) !== o.slug) permanentRedirect(`/organizers/${encodeURIComponent(o.slug)}`);
  return <OrganizerPage data={res.data} path={`/organizers/${encodeURIComponent(o.slug ?? o.id)}`} />;
}
