import type { Attempt } from "@/lib/api/client";
import { getEventMusicMode, getPlaylists, getSuggestions, getVoteListsFor, listMusicEvents } from "@/features/music/api";
import { MusicBoard } from "@/features/music/MusicBoard";
import type { MusicMode, SuggestionRow, VoteList } from "@/features/music/types";
import { getT } from "@/i18n/server";
import { Page, PageHeader } from "@/ui/Page";
import { Notice } from "@/ui/States";
import { hasPermission, requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";

type Load<T> = { status: "ok"; data: T } | { status: "missing" } | { status: "error" };
const load = <T,>(a: Attempt<T>): Load<T> => (a.status === "ok" ? { status: "ok", data: a.data } : a.status === "missing" ? { status: "missing" } : { status: "error" });

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ event?: string; tab?: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="music" />;
  if (!hasPermission(ws, "music")) return <NoAccess partnerName={ws.partner.name} />;
  const sp = await searchParams;

  const [t, eventsR, playlistsR] = await Promise.all([getT("wsMusic"), listMusicEvents(), getPlaylists()]);
  const header = <PageHeader title={t("title")} sub={t("sub")} />;
  if (eventsR.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (eventsR.status === "missing")
    return (
      <Page>
        {header}
        <NotAvailableYet />
      </Page>
    );
  if (eventsR.status !== "ok")
    return (
      <Page>
        {header}
        <Notice tone="danger" title={t("loadError")} />
      </Page>
    );

  const events = eventsR.data;
  const event = events.find((e) => e.id === sp.event) ?? events[0] ?? null;
  let mode: MusicMode = "both";
  let suggestions: Load<SuggestionRow[]> = { status: "ok", data: [] };
  let voteLists: Load<VoteList[]> = { status: "ok", data: [] };
  if (event) {
    const [m, s, v] = await Promise.all([event.musicMode ?? getEventMusicMode(event.id), getSuggestions(event.id), getVoteListsFor(event.id)]);
    mode = m ?? "both";
    suggestions = load(s);
    voteLists = load(v);
  }

  return (
    <Page>
      {header}
      <MusicBoard events={events} event={event} mode={mode} suggestions={suggestions} voteLists={voteLists} playlists={load(playlistsR)} initialTab={sp.tab === "playlists" ? "pl" : "event"} timeZone={ws.partner.timezone} />
    </Page>
  );
}
