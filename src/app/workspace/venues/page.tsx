import { Building2 } from "lucide-react";
import { redirect } from "next/navigation";
import { AddVenue } from "@/features/venues/AddVenue";
import { listHostingRequests, listVenues } from "@/features/venues/api";
import { HostingRequestList } from "@/features/venues/HostingRequests";
import { VenueCard } from "@/features/venues/VenueCard";
import { getLocale, getT } from "@/i18n/server";
import { Badge } from "@/ui/Badge";
import { Card } from "@/ui/Card";
import { Page, PageHeader } from "@/ui/Page";
import { EmptyState, Notice } from "@/ui/States";
import { requireWorkspace } from "@/workspace/guards";
import { NewVenue } from "@/workspace/pending/NewVenue";
import { NoAccess, NotAvailableYet } from "@/workspace/states";

export default async function WorkspacePage() {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewVenue ws={ws} />;
  if (ws.partner.partnerType === "organizer") redirect("/workspace/page");

  const [t, locale, venues, requests] = await Promise.all([getT("wsVenues"), getLocale(), listVenues(), listHostingRequests()]);
  if (venues.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  const tz = ws.partner.timezone;

  return (
    <Page>
      <PageHeader title={t("title")} sub={t("sub")} actions={<AddVenue />} />

      {venues.status === "ok" ? (
        venues.data.length > 0 ? (
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))]">
            {venues.data.map((v) => (
              <VenueCard key={v.id} venue={v} locale={locale} timeZone={tz} />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState icon={<Building2 size={26} />} title={t("emptyTitle")} actions={<AddVenue />}>
              {t("emptyBody")}
            </EmptyState>
          </Card>
        )
      ) : venues.status === "missing" ? (
        <NotAvailableYet />
      ) : (
        <Notice tone="danger" title={t("loadError")} />
      )}

      <Card>
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="m-0 text-lg font-extrabold text-ink">{t("hostingTitle")}</h2>
          {requests.status === "ok" && requests.data.pending > 0 ? <Badge tone="live">{t("toReview", { count: requests.data.pending })}</Badge> : null}
        </div>
        <p className="m-0 text-[13px] text-muted">{t("hostingSub")}</p>
        {requests.status === "ok" ? (
          requests.data.items.length > 0 ? (
            <HostingRequestList requests={requests.data.items} timeZone={tz} />
          ) : (
            <p className="m-0 rounded-[18px] bg-bg p-4 text-sm text-muted">{t("hostingEmpty")}</p>
          )
        ) : requests.status === "missing" ? (
          <p className="m-0 rounded-[18px] bg-bg p-4 text-sm text-muted">{t("hostingMissing")}</p>
        ) : requests.status === "forbidden" ? null : (
          <p className="m-0 rounded-[18px] bg-danger-soft p-4 text-sm text-danger">{t("loadError")}</p>
        )}
      </Card>
    </Page>
  );
}
