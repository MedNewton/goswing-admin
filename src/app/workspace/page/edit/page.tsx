import Link from "next/link";
import { redirect } from "next/navigation";
import { getOrganizer, getOrganizerGallery, getOrganizerTags } from "@/features/org-page/api";
import { OrgPageEditForm } from "@/features/org-page/OrgPageEditForm";
import { getTagCatalog } from "@/features/venues/api";
import { getT } from "@/i18n/server";
import { buttonClass } from "@/ui/Button";
import { Page, PageHeader } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="page" />;
  if (ws.partner.partnerType === "venue") redirect("/workspace/venues");

  const [t, tv, orgR, tags, gallery, catalog] = await Promise.all([getT("wsPage"), getT("wsVenues"), getOrganizer(), getOrganizerTags(), getOrganizerGallery(), getTagCatalog(["party_type", "music_style", "audience"])]);
  if (orgR.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (orgR.status === "missing") return <Page><NotAvailableYet /></Page>;
  if (orgR.status !== "ok")
    return (
      <Page>
        <Notice tone="danger" title={t("loadError")} />
      </Page>
    );
  const o = orgR.data;

  return (
    <Page>
      <PageHeader
        crumbs={[{ label: `← ${tv("back")}`, href: "/workspace/page" }]}
        title={t("editTitle")}
        sub={tv("editSub", { name: o.name })}
        actions={
          <Link href={`/organizers/${o.slug ?? ws.partner.slug ?? o.id}`} target="_blank" rel="noreferrer" className={buttonClass("secondary")}>
            {tv("viewAsGuest")}
          </Link>
        }
      />
      <OrgPageEditForm org={o} tags={tags} gallery={gallery} catalog={catalog} isOwner={ws.role === "owner"} />
    </Page>
  );
}
