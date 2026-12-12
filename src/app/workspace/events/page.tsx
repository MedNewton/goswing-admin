import { CalendarPlus, Plus, SearchX } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getT } from "@/i18n/server";
import { ButtonLink, Card, EmptyState, Notice } from "@/ui";
import { Page, PageHeader } from "@/ui/Page";
import { filterEvents, isPast, loadEvents, type EventsQuery, type EventsSort, type EventsTab } from "@/features/events/data";
import { EventsCalendar, parseMonth } from "@/features/events/list/EventsCalendar";
import { EventsList } from "@/features/events/list/EventsList";
import { EventsToolbar } from "@/features/events/list/EventsToolbar";
import { DuplicatePastButton } from "@/features/events/menu/DuplicatePastButton";
import { requireWorkspace } from "@/workspace/guards";
import { NewEvents } from "@/workspace/pending/NewEvents";
import { ApiDown, NotAvailableYet } from "@/workspace/states";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsEvents");
  return { title: t("title") };
}

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const TABS: EventsTab[] = ["upcoming", "drafts", "past", "all"];
const SORTS: EventsSort[] = ["date_asc", "date_desc", "best_selling", "recently_edited"];
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<SP> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewEvents ws={ws} />;
  const sp = await searchParams;
  const [t, locale, res] = await Promise.all([getT("wsEvents"), getLocale(), loadEvents()]);
  const tz = ws.partner.timezone;
  const partnerType = ws.partner.partnerType;
  const query: EventsQuery = {
    tab: (TABS as string[]).includes(one(sp.tab)) ? (one(sp.tab) as EventsTab) : "upcoming",
    q: one(sp.q).slice(0, 100),
    sort: (SORTS as string[]).includes(one(sp.sort)) ? (one(sp.sort) as EventsSort) : null,
    from: isDate(one(sp.from)) ? one(sp.from) : null,
    to: isDate(one(sp.to)) ? one(sp.to) : null,
  };
  const view = one(sp.view) === "calendar" ? "calendar" : "list";
  const header = (choices: { id: string; title: string; startsAt: string }[] | null) => (
    <PageHeader
      title={t("title")}
      sub={t(partnerType === "venue" ? "subVenue" : "subOrganizer", { name: ws.partner.name })}
      actions={
        <>
          {choices ? <DuplicatePastButton choices={choices} tz={tz} /> : null}
          <ButtonLink href="/workspace/events/new" size="lg" icon={<Plus size={18} aria-hidden />}>
            {t("create")}
          </ButtonLink>
        </>
      }
    />
  );

  if (res.status === "missing") {
    return (
      <Page>
        {header(null)}
        <NotAvailableYet />
      </Page>
    );
  }
  if (res.status === "error") return <ApiDown />;
  if (res.status !== "ok") {
    return (
      <Page>
        {header(null)}
        <Notice tone="danger">{t("loadError")}</Notice>
      </Page>
    );
  }

  const now = Date.now();
  const items = res.data;
  const { rows, counts, sort } = filterEvents(items, query, now);
  // Events you can copy (not drafts, not guest events), newest first.
  const choices = items
    .filter((e) => !e.isGuestEvent && e.status !== "draft" && (isPast(e, now) || e.status !== "cancelled"))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .slice(0, 60)
    .map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt }));
  const filtered = query.q !== "" || query.from !== null || query.to !== null;
  const ctx = { t, locale, tz, partnerType, now };

  const month = parseMonth(one(sp.month), tz, now);
  const hrefFor = (m: string | null) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (k !== "month" && typeof v === "string" && v) next.set(k, v);
    if (m) next.set("month", m);
    return `/workspace/events?${next.toString()}`;
  };

  const emptyKey = filtered ? "Search" : query.tab === "upcoming" ? "Upcoming" : query.tab === "drafts" ? "Drafts" : query.tab === "past" ? "Past" : "All";

  return (
    <Page>
      {header(choices)}
      <EventsToolbar tab={query.tab} counts={counts} q={query.q} sort={sort} from={query.from} to={query.to} view={view} />
      {view === "calendar" ? (
        <EventsCalendar rows={filterEvents(items, { ...query, tab: "all", from: null, to: null }, now).rows} month={month} tz={tz} locale={locale} t={t} hrefFor={hrefFor} now={now} />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={filtered ? <SearchX size={26} aria-hidden /> : <CalendarPlus size={26} aria-hidden />}
            title={t(`empty${emptyKey}Title`)}
            actions={
              filtered ? (
                <ButtonLink href={query.tab === "upcoming" ? "/workspace/events" : `/workspace/events?tab=${query.tab}`} variant="secondary">
                  {t("clearFilters")}
                </ButtonLink>
              ) : query.tab !== "past" ? (
                <ButtonLink href="/workspace/events/new" icon={<Plus size={18} aria-hidden />}>
                  {t("create")}
                </ButtonLink>
              ) : null
            }
          >
            {t(`empty${emptyKey}Body`)}
          </EmptyState>
        </Card>
      ) : (
        <EventsList rows={rows} ctx={ctx} />
      )}
    </Page>
  );
}
