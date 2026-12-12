import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTagCatalog, getVenue, getVenueGallery } from "@/features/venues/api";
import { VenueEditForm } from "@/features/venues/edit/VenueEditForm";
import { getT } from "@/i18n/server";
import { buttonClass } from "@/ui/Button";
import { Page, PageHeader } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { requireWorkspace } from "@/workspace/guards";
import { NewVenue } from "@/workspace/pending/NewVenue";
import { NoAccess, NotAvailableYet } from "@/workspace/states";

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewVenue ws={ws} />;
  const { id } = await params;
  if (ws.partner.partnerType === "organizer") redirect("/workspace/page/edit");

  const [t, venueR, gallery, catalog] = await Promise.all([getT("wsVenues"), getVenue(id), getVenueGallery(id), getTagCatalog(["category", "party_type", "music_style", "extra_service"])]);
  if (venueR.status === "notFound") notFound();
  if (venueR.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (venueR.status === "missing") return <Page><NotAvailableYet /></Page>;
  if (venueR.status !== "ok")
    return (
      <Page>
        <Notice tone="danger" title={t("loadError")} />
      </Page>
    );
  const v = venueR.data;

  return (
    <Page>
      <PageHeader
        crumbs={[{ label: `← ${t("back")}`, href: `/workspace/venues/${v.id}` }]}
        title={t("editVenue")}
        sub={t("editSub", { name: v.name })}
        actions={
          <Link href={`/venues/${v.id}`} target="_blank" rel="noreferrer" className={buttonClass("secondary")}>
            {t("viewAsGuest")}
          </Link>
        }
      />
      <VenueEditForm venue={v} gallery={gallery} catalog={catalog} isOwner={ws.role === "owner"} canManageGoogle={ws.role === "owner" || ws.role === "admin"} timeZone={v.timezone ?? ws.partner.timezone} />
    </Page>
  );
}
