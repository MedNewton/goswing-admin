import { notFound } from "next/navigation";
import { MainLayout } from "@/components/layout/MainLayout";
import { EventOpsHeader } from "@/components/eventOps/EventOpsHeader";
import { eventOpsBack } from "@/components/eventOps/backLink";
import { EventMusicPageClient } from "@/components/music/EventMusicPageClient";
import { isApiError } from "@/lib/api/client";
import { EVENT_SCREEN_ROLES, resolveRoleAccess } from "@/lib/auth/requireAdmin";
import { getEventContext } from "@/lib/data/eventContext";
import { getMusicSettings, getVenueCode, getVoteLists } from "@/lib/data/eventMusic";
import { getSongSuggestions } from "@/lib/data/music";
import { getLocale } from "@/lib/i18n";
import type { Song, VenueCode, VoteList } from "@/types";

export const dynamic = "force-dynamic";

type LoadFailure = { code: string; status: number; error: string } | null;

function toFailure(error: unknown): LoadFailure {
  if (isApiError(error)) return { code: error.code, status: error.status, error: error.message };
  return { code: "unknown", status: 0, error: error instanceof Error ? error.message : "" };
}

/** Music settings, vote lists (176–179) and venue code (180–181) — roles admin and dj. */
export default async function EventMusicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role, denied } = await resolveRoleAccess(EVENT_SCREEN_ROLES.music);
  if (denied) return denied;
  const locale = await getLocale();

  const context = await getEventContext(id);
  if (!context) notFound();

  let voteLists: VoteList[] = [];
  let voteListsError: LoadFailure = null;
  let venueCode: VenueCode | null = null;
  let venueCodeError: LoadFailure = null;

  const [settingsRead, songs] = await Promise.all([
    getMusicSettings(id, context.adminDetail),
    getSongSuggestions({ eventId: id }).catch((): Song[] => []),
    getVoteLists(id).then(
      (lists) => { voteLists = lists; },
      (error: unknown) => { voteListsError = toFailure(error); },
    ),
    getVenueCode(id).then(
      (code) => { venueCode = code; },
      (error: unknown) => { venueCodeError = toFailure(error); },
    ),
  ]);

  const back = eventOpsBack(id, role);
  return (
    <MainLayout>
      <EventOpsHeader
        locale={locale}
        role={role}
        event={context.header}
        active="music"
        backHref={back.href}
        backLabel={back.label}
      />
      <EventMusicPageClient
        eventId={id}
        settings={settingsRead.settings}
        settingsSource={settingsRead.source}
        voteLists={voteLists}
        voteListsError={voteListsError}
        venueCode={venueCode}
        venueCodeError={venueCodeError}
        songs={songs}
      />
    </MainLayout>
  );
}
