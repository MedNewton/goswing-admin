import { CalendarX, Lock } from "lucide-react";
import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { ButtonLink, Card, EmptyState } from "@/ui";
import { Page, PageHeader } from "@/ui/Page";
import { loadEvent } from "@/features/events/data";
import { EventForm } from "@/features/events/form/EventForm";
import { loadFormOptions } from "@/features/events/formData";
import { detailToForm } from "@/features/events/formModel";
import { requireWorkspace } from "@/workspace/guards";
import { NewCreateBlocked } from "@/workspace/pending/NewCreateBlocked";
import { ApiDown, NoAccess, NotAvailableYet } from "@/workspace/states";

const ID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsEventForm");
  return { title: t("editTitle") };
}

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewCreateBlocked ws={ws} />;
  const { id } = await params;
  const [t, tf] = await Promise.all([getT("wsEvents"), getT("wsEventForm")]);

  const blocked = (title: string, body: string, icon = <CalendarX size={26} aria-hidden />, href = "/workspace/events") => (
    <Page>
      <Card>
        <EmptyState
          icon={icon}
          title={title}
          actions={
            <ButtonLink href={href} variant="secondary">
              {href === "/workspace/events" ? t("back") : tf("backToEvent")}
            </ButtonLink>
          }
        >
          {body}
        </EmptyState>
      </Card>
    </Page>
  );
  if (!ID.test(id)) return blocked(t("notFoundTitle"), t("notFoundBody"));

  const event = await loadEvent(id);
  if (event.status === "notFound") return blocked(t("notFoundTitle"), t("notFoundBody"));
  if (event.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (event.status === "missing") {
    return (
      <Page>
        <PageHeader title={tf("editTitle")} crumbs={[{ label: t("title"), href: "/workspace/events" }]} />
        <NotAvailableYet />
      </Page>
    );
  }
  if (event.status !== "ok") return <ApiDown />;
  const e = event.data;
  if (e.isGuestEvent || !e.canEdit) return blocked(tf("readOnlyTitle"), tf("readOnlyBody", { name: e.organizer?.name ?? e.organizerName ?? "—" }), <Lock size={26} aria-hidden />, `/workspace/events/${id}`);
  if (e.status === "cancelled" || e.status === "completed" || e.displayStatus === "ended") {
    return blocked(tf("closedTitle"), tf("closedBody"), <Lock size={26} aria-hidden />, `/workspace/events/${id}`);
  }

  const partnerType = ws.partner.partnerType;
  const options = await loadFormOptions({ partnerType, eventId: id });
  const initial = detailToForm(e, ws.partner.timezone, { partnerType, keepIds: true });
  const seriesId = e.recurrence?.seriesId ?? e.series?.seriesId ?? null;
  const canEditSeries = seriesId !== null && (ws.role === "owner" || ws.role === "admin");

  return (
    <Page>
      <EventForm
        mode="edit"
        eventId={id}
        initial={initial}
        partner={{ name: ws.partner.name, partnerType, currency: e.currency || ws.partner.currency, timezone: ws.partner.timezone }}
        options={options}
        status={e.status}
        slug={e.slug}
        approved={e.venueApprovalStatus === "approved"}
        duplicateChoices={null}
        notice={null}
        series={canEditSeries ? { seriesId } : null}
      />
    </Page>
  );
}
