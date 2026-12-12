import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { Page } from "@/ui/Page";
import { loadEvent, loadEvents } from "@/features/events/data";
import { EventForm } from "@/features/events/form/EventForm";
import { loadFormOptions } from "@/features/events/formData";
import { detailToForm, emptyForm, type FormState } from "@/features/events/formModel";
import { isoToZonedInput, zonedInputToIso } from "@/features/events/time";
import { requireWorkspace } from "@/workspace/guards";
import { NewCreateBlocked } from "@/workspace/pending/NewCreateBlocked";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT("wsEventForm");
  return { title: t("createTitle") };
}

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const ID = /^[0-9a-f-]{36}$/i;

/** Moves start/end (and the publish date) to `date`, keeping times and duration. */
function moveTo(f: FormState, date: string, tz: string): FormState {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !f.start) return f;
  const oldStart = zonedInputToIso(f.start, tz);
  const oldEnd = zonedInputToIso(f.end, tz);
  const start = `${date}T${f.start.slice(11, 16)}`;
  const startIso = zonedInputToIso(start, tz);
  if (!startIso) return f;
  const end = oldStart && oldEnd ? isoToZonedInput(new Date(new Date(startIso).getTime() + (new Date(oldEnd).getTime() - new Date(oldStart).getTime())).toISOString(), tz) : "";
  return { ...f, start, end, publishAt: "" };
}

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<SP> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewCreateBlocked ws={ws} />;
  const sp = await searchParams;
  const tz = ws.partner.timezone;
  const partnerType = ws.partner.partnerType;
  const dupId = one(sp.duplicate);
  const [options, events, source] = await Promise.all([
    loadFormOptions({ partnerType, eventId: null }),
    loadEvents(),
    ID.test(dupId) ? loadEvent(dupId) : Promise.resolve(null),
  ]);

  let initial = emptyForm({ partnerType, ownVenueId: options.ownVenues?.length === 1 ? options.ownVenues[0]!.id : null });
  let notice: "duplicate" | null = null;
  if (source?.status === "ok" && !source.data.isGuestEvent) {
    const copy = new Set(one(sp.copy).split(",").filter(Boolean));
    const base = detailToForm(source.data, tz, { partnerType, keepIds: false });
    initial = moveTo(
      {
        ...base,
        tiers: copy.has("tickets") ? base.tiers : [],
        heroImageUrl: copy.has("media") ? base.heroImageUrl : null,
        gallery: copy.has("media") ? base.gallery : [],
        staff: copy.has("team") ? base.staff : [],
        ...(copy.has("music")
          ? {}
          : {
              musicMode: initial.musicMode,
              suggestionsCloseAt: "",
              suggestionsPerUser: initial.suggestionsPerUser,
              votingOpens: initial.votingOpens,
              votingOpensAt: "",
              managedBy: initial.managedBy,
              venueQr: initial.venueQr,
            }),
        // A copy starts as a draft; a partner venue gets a new hosting request when it is saved.
        publishMode: "draft",
      },
      one(sp.date),
      tz,
    );
    notice = "duplicate";
  } else if (partnerType === "organizer") {
    const venueId = one(sp.venueId);
    const venueName = one(sp.venueName).slice(0, 120);
    if (venueId && /^[\w-]{1,64}$/.test(venueId) && venueName) initial = { ...initial, placeMode: "partner", partnerVenue: { id: venueId, name: venueName, sub: null } };
  }

  const duplicateChoices =
    events.status === "ok"
      ? events.data
          .filter((e) => !e.isGuestEvent && e.status !== "draft")
          .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
          .slice(0, 60)
          .map((e) => ({ id: e.id, title: e.title, startsAt: e.startsAt }))
      : null;

  return (
    <Page>
      <EventForm
        mode="create"
        eventId={null}
        initial={initial}
        partner={{ name: ws.partner.name, partnerType, currency: ws.partner.currency, timezone: tz }}
        options={options}
        status={null}
        slug={null}
        approved={false}
        duplicateChoices={duplicateChoices}
        notice={notice}
      />
    </Page>
  );
}
