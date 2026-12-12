import { CalendarX } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getT } from "@/i18n/server";
import { ButtonLink, Card, EmptyState } from "@/ui";
import { Page, PageHeader } from "@/ui/Page";
import { loadEvent, loadLatestBookings, loadOverview, loadSeries, loadTopSongs } from "@/features/events/data";
import { EventView } from "@/features/events/view/EventView";
import { requireWorkspace } from "@/workspace/guards";
import { NewEvents } from "@/workspace/pending/NewEvents";
import { ApiDown, NoAccess, NotAvailableYet } from "@/workspace/states";

const ID = /^[0-9a-f-]{36}$/i;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = await getT("wsEvents");
  if (!ID.test(id)) return { title: t("notFoundTitle") };
  const r = await loadEvent(id);
  return { title: r.status === "ok" ? r.data.title : t("title") };
}

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewEvents ws={ws} />;
  const { id } = await params;
  const [t, tf, locale] = await Promise.all([getT("wsEvents"), getT("wsEventForm"), getLocale()]);

  const notFound = (
    <Page>
      <Card>
        <EmptyState
          icon={<CalendarX size={26} aria-hidden />}
          title={t("notFoundTitle")}
          actions={
            <ButtonLink href="/workspace/events" variant="secondary">
              {t("back")}
            </ButtonLink>
          }
        >
          {t("notFoundBody")}
        </EmptyState>
      </Card>
    </Page>
  );
  if (!ID.test(id)) return notFound;

  const [event, overview, bookings, songs] = await Promise.all([loadEvent(id), loadOverview(id), loadLatestBookings(id), loadTopSongs(id)]);
  if (event.status === "notFound") return notFound;
  if (event.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (event.status === "missing") {
    return (
      <Page>
        <PageHeader title={t("title")} crumbs={[{ label: t("title"), href: "/workspace/events" }]} />
        <NotAvailableYet />
      </Page>
    );
  }
  if (event.status !== "ok") return <ApiDown />;

  // Route 271: the series card shows only when it answers; otherwise "Repeats" in the details is enough.
  const seriesId = event.data.isGuestEvent ? null : (event.data.recurrence?.seriesId ?? event.data.series?.seriesId ?? null);
  const series = seriesId ? await loadSeries(seriesId) : null;

  return (
    <Page>
      <EventView
        e={event.data}
        overview={overview}
        bookings={event.data.isGuestEvent ? null : bookings}
        songs={event.data.isGuestEvent ? null : songs}
        t={t}
        tf={tf}
        locale={locale}
        tz={ws.partner.timezone}
        partner={{ id: ws.partner.id, name: ws.partner.name, partnerType: ws.partner.partnerType }}
        now={Date.now()}
        series={series?.status === "ok" ? series.data : null}
        canManageSeries={ws.role === "owner" || ws.role === "admin"}
      />
    </Page>
  );
}
