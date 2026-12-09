"use client";

/* eslint-disable @next/next/no-img-element */
import { Check, Heart, ListMusic, MoreHorizontal, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatRelative } from "@/i18n/format";
import { Button, IconButton } from "@/ui/Button";
import { Input, SearchInput, Select } from "@/ui/Field";
import { Menu } from "@/ui/Menu";
import { Modal } from "@/ui/Modal";
import { Segmented } from "@/ui/Chip";
import { EmptyState, Notice } from "@/ui/States";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import { useErrorText } from "@/features/venues/feedback";
import type { Result } from "@/features/venues/result";
import { addPlaylistTrack, changeVoteListTracks, createPlaylist, createVoteList, deletePlaylist, deleteVoteList, reloadVoteLists, removePlaylistTrack, renamePlaylist, searchTracks, setTrackPlayed, setVoteListStatus } from "./actions";
import { sameTrack, type DeezerTrack, type MusicEvent, type MusicMode, type Playlist, type SuggestionRow, type VoteList } from "./types";

type Load<T> = { status: "ok"; data: T } | { status: "missing" } | { status: "error" };

const MODE_STYLE: Record<MusicMode, string> = {
  both: "bg-brand-soft text-brand-ink",
  suggest: "bg-success-soft text-success",
  vote: "bg-live-soft text-live-ink",
  none: "bg-surface-2 text-ink-2",
};

function useMusicError() {
  const t = useT("wsMusic");
  const base = useErrorText();
  return (r: { code: string }) =>
    r.code === "too_many" ? t("errTooMany") : r.code === "conflict" ? t("errConflict") : r.code === "invalid_transition" || r.code === "invalid_state" ? t("errState") : r.code === "search_failed" ? t("errSearch") : base(r);
}

function Art({ src, title, size = 44 }: { src: string | null; title: string; size?: number }) {
  return src ? (
    <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-[12px] object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="art-stripes shrink-0 rounded-[12px]" style={{ width: size, height: size }} title={title} />
  );
}

/**
 * A server that doesn't send `playedAt` yet (EXT 176) leaves it `undefined`:
 * keep the value we set locally (route 342) so a poll or refresh doesn't wipe it.
 */
function keepPlayed(prev: VoteList[], next: VoteList[]): VoteList[] {
  return next.map((l) => {
    const old = prev.find((p) => p.id === l.id);
    if (!old || l.tracks.every((x) => x.playedAt !== undefined)) return l;
    return { ...l, tracks: l.tracks.map((x) => (x.playedAt !== undefined ? x : { ...x, playedAt: old.tracks.find((o) => o.trackId === x.trackId)?.playedAt })) };
  });
}

function ModeChip({ mode }: { mode: MusicMode }) {
  const t = useT("wsMusic");
  return <span className={cn("inline-flex h-[26px] shrink-0 items-center whitespace-nowrap rounded-full px-2.5 text-[11px] font-extrabold", MODE_STYLE[mode])}>{t(`mode_${mode}`)}</span>;
}

export function MusicBoard({
  events,
  event,
  mode,
  suggestions,
  voteLists,
  playlists,
  initialTab,
  timeZone,
}: {
  events: MusicEvent[];
  event: MusicEvent | null;
  mode: MusicMode;
  suggestions: Load<SuggestionRow[]>;
  voteLists: Load<VoteList[]>;
  playlists: Load<Playlist[]>;
  initialTab: "event" | "pl";
  timeZone: string;
}) {
  const t = useT("wsMusic");
  const [tab, setTab] = useState(initialTab);
  const [pls, setPls] = useState(playlists.status === "ok" ? playlists.data : []);
  useEffect(() => {
    if (playlists.status === "ok") setPls(playlists.data);
  }, [playlists]);
  const plOn = playlists.status === "ok";

  return (
    <div className="flex flex-col gap-5">
      <Segmented
        label={t("tabsLabel")}
        value={tab}
        onChange={setTab}
        options={[
          { value: "event", label: t("tabEvents") },
          { value: "pl", label: plOn ? t("tabPlaylistsN", { n: pls.length }) : t("tabPlaylists") },
        ]}
        className="self-start"
      />
      {tab === "event" ? (
        <EventsTab events={events} event={event} mode={mode} suggestions={suggestions} initialLists={voteLists} playlists={plOn ? pls : null} setPlaylists={setPls} timeZone={timeZone} />
      ) : playlists.status === "missing" ? (
        <Notice tone="info" title={t("playlistsSoonTitle")}>
          {t("playlistsSoonBody")}
        </Notice>
      ) : playlists.status === "error" ? (
        <Notice tone="danger" title={t("loadError")} />
      ) : (
        <PlaylistsTab playlists={pls} setPlaylists={setPls} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Events tab
// ---------------------------------------------------------------------------

function EventsTab({ events, event, mode, suggestions, initialLists, playlists, setPlaylists, timeZone }: { events: MusicEvent[]; event: MusicEvent | null; mode: MusicMode; suggestions: Load<SuggestionRow[]>; initialLists: Load<VoteList[]>; playlists: Playlist[] | null; setPlaylists: (p: Playlist[] | ((p: Playlist[]) => Playlist[])) => void; timeZone: string }) {
  const t = useT("wsMusic");
  const locale = useLocale();
  const router = useRouter();

  if (!event)
    return (
      <EmptyState
        title={t("noEventsTitle")}
        actions={
          <Link href="/workspace/events/new" className="inline-flex h-11 items-center rounded-full bg-brand px-5 text-sm font-extrabold text-white no-underline hover:text-white">
            {t("createEvent")}
          </Link>
        }
      >
        {t("noEventsBody")}
      </EmptyState>
    );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-wrap items-center gap-3 rounded-card bg-surface p-4 sm:p-5">
        <span className="flex min-w-0 flex-[1_1_260px] flex-col gap-1">
          <Select
            aria-label={t("pickEvent")}
            value={event.id}
            onChange={(e) => router.push(`/workspace/music?event=${encodeURIComponent(e.target.value)}`)}
            className="h-12 font-extrabold"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {`${ev.isLive ? "● " : ""}${ev.title} · ${formatDate(ev.startsAt, "dayShort", locale, timeZone)}`}
              </option>
            ))}
          </Select>
          <span className="px-1 text-[13px] text-muted">{[event.isLive ? t("liveNow") : formatDate(event.startsAt, "dayTime", locale, timeZone), event.venueName].filter(Boolean).join(" · ")}</span>
        </span>
        <ModeChip mode={mode} />
        <Link href={`/workspace/events/${encodeURIComponent(event.id)}/edit#music`} className="text-[13px] font-extrabold">
          {t("changeSettings")}
        </Link>
      </section>

      {mode === "none" ? (
        <EmptyState
          title={t("offTitle")}
          actions={
            <Link href={`/workspace/events/${encodeURIComponent(event.id)}/edit#music`} className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-extrabold text-white no-underline hover:text-white">
              {t("turnOn")}
            </Link>
          }
        >
          {t("offBody")}
        </EmptyState>
      ) : (
        <EventMusic key={event.id} event={event} mode={mode} suggestions={suggestions} initialLists={initialLists} playlists={playlists} setPlaylists={setPlaylists} />
      )}
    </div>
  );
}

function EventMusic({ event, mode, suggestions, initialLists, playlists, setPlaylists }: { event: MusicEvent; mode: MusicMode; suggestions: Load<SuggestionRow[]>; initialLists: Load<VoteList[]>; playlists: Playlist[] | null; setPlaylists: (p: Playlist[] | ((p: Playlist[]) => Playlist[])) => void }) {
  const t = useT("wsMusic");
  const [lists, setLists] = useState(initialLists.status === "ok" ? initialLists.data : []);
  useEffect(() => {
    if (initialLists.status === "ok") setLists((prev) => keepPlayed(prev, initialLists.data));
  }, [initialLists]);
  const [pickedList, setPickedList] = useState<string | null>(null);
  const current = useMemo(() => {
    const byPick = pickedList ? lists.find((l) => l.id === pickedList) : undefined;
    return byPick ?? lists.find((l) => l.status === "open") ?? lists.find((l) => l.status === "draft") ?? lists[lists.length - 1] ?? null;
  }, [lists, pickedList]);

  // Live votes: re-read route 176 every 5 s while the list is open and the tab is visible.
  const live = current?.status === "open";
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void reloadVoteLists(event.id).then((r) => {
        if (r.ok) setLists((prev) => keepPlayed(prev, r.data));
      });
    }, 5000);
    return () => clearInterval(id);
  }, [live, event.id]);

  const upsert = (l: VoteList | null) => {
    if (!l) {
      void reloadVoteLists(event.id).then((r) => r.ok && setLists((prev) => keepPlayed(prev, r.data)));
      return;
    }
    setLists((x) => (x.some((y) => y.id === l.id) ? x.map((y) => (y.id === l.id ? keepPlayed([y], [l])[0]! : y)) : [...x, l]));
    setPickedList(l.id);
  };

  const showSugg = mode === "suggest" || mode === "both";
  const showVote = mode === "vote" || mode === "both";
  const rows = suggestions.status === "ok" ? suggestions.data : [];

  return (
    <div className={cn("grid gap-5", showSugg && showVote && "xl:grid-cols-2")}>
      {showSugg ? <SuggestionsCard eventId={event.id} load={suggestions} canVote={mode === "both"} current={current} onListChange={upsert} playlists={playlists} setPlaylists={setPlaylists} /> : null}
      {showVote ? (
        initialLists.status === "missing" ? (
          <Notice tone="info" title={t("voteSoon")} />
        ) : (
          <VotingCard eventId={event.id} lists={lists} current={current} onPick={setPickedList} onListChange={upsert} onDeleted={(id) => setLists((x) => x.filter((l) => l.id !== id))} topSuggestions={mode === "both" ? rows : []} playlists={playlists} loadError={initialLists.status === "error"} />
        )
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Suggestions
// ---------------------------------------------------------------------------

function SuggestionsCard({ eventId, load, canVote, current, onListChange, playlists, setPlaylists }: { eventId: string; load: Load<SuggestionRow[]>; canVote: boolean; current: VoteList | null; onListChange: (l: VoteList | null) => void; playlists: Playlist[] | null; setPlaylists: (p: Playlist[] | ((p: Playlist[]) => Playlist[])) => void }) {
  const t = useT("wsMusic");
  const locale = useLocale();
  const toast = useToast();
  const errorText = useMusicError();
  const router = useRouter();
  const [sort, setSort] = useState<"most" | "newest">("most");
  const [saveOpen, setSaveOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const rows = load.status === "ok" ? [...load.data].sort((a, b) => (sort === "most" ? b.count - a.count || b.latestAt.localeCompare(a.latestAt) : b.latestAt.localeCompare(a.latestAt))) : [];
  const inList = (r: SuggestionRow) => (current ? current.tracks.some((x) => (!!x.fromSuggestionId && r.suggestionIds.includes(x.fromSuggestionId)) || sameTrack({ title: x.title, artistName: x.artistName }, r)) : r.inVoteList === true);
  const savedIn = (r: SuggestionRow) => (playlists ?? []).filter((p) => p.tracks.some((x) => sameTrack(x, r))).map((p) => p.id);

  async function act(key: string, fn: () => Promise<Result<unknown>>, done: string, after?: () => void) {
    setBusy(key);
    const res = await fn();
    setBusy(null);
    if (!res.ok) return toast(errorText(res), "danger");
    after?.();
    toast(done, "success");
    router.refresh();
  }

  async function addToVote(r: SuggestionRow) {
    const sid = r.suggestionIds[0];
    if (!sid) return;
    setBusy(`v:${r.key}`);
    const res = current
      ? await changeVoteListTracks({ id: current.id, status: current.status, trackIds: current.tracks.map((x) => x.trackId) }, { addSuggestionIds: [sid] })
      : await createVoteList(eventId, { title: t("defaultListTitle"), votesPerUser: 3, fromSuggestionIds: [sid] });
    setBusy(null);
    if (!res.ok) return toast(errorText(res), "danger");
    onListChange(res.data);
    toast(t("addedToVote"), "success");
  }

  function addLocal(pid: string, r: SuggestionRow) {
    setPlaylists((ps) => ps.map((p) => (p.id === pid ? { ...p, tracks: [...p.tracks, { id: `tmp-${r.key}`, providerTrackId: r.providerTrackId, title: r.title, artistName: r.artistName, artworkUrl: r.artworkUrl, source: "suggestion" as const }] } : p)));
  }

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 text-xl font-extrabold text-ink">
            {t("suggestions")} {load.status === "ok" ? <span className="text-muted tabular">({rows.length})</span> : null}
          </h2>
          <p className="m-0 text-sm text-muted">{canVote ? t("suggHelpBoth") : t("suggHelp")}</p>
        </span>
        <span className="flex gap-1.5">
          {(["most", "newest"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={sort === s} onClick={() => setSort(s)} className={cn("h-[34px] rounded-full border-[1.5px] px-3 text-xs font-extrabold", sort === s ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink")}>
              {s === "most" ? t("sortMost") : t("sortNewest")}
            </button>
          ))}
        </span>
      </header>
      {load.status === "missing" ? (
        <Notice tone="info" title={t("suggSoon")} />
      ) : load.status === "error" ? (
        <Notice tone="danger" title={t("loadError")} />
      ) : rows.length === 0 ? (
        <EmptyState compact title={t("noSuggTitle")}>
          {t("noSuggBody")}
        </EmptyState>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((r, i) => {
            const saved = savedIn(r);
            const iv = inList(r);
            const open = saveOpen === r.key;
            return (
              <li key={r.key} className="flex flex-col gap-2 rounded-tile bg-bg p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="w-5 shrink-0 text-center text-sm font-extrabold text-muted tabular">{i + 1}</span>
                  <Art src={r.artworkUrl} title={r.title} />
                  <span className="flex min-w-0 flex-[1_1_140px] flex-col">
                    <strong className="truncate text-sm text-ink">{r.title}</strong>
                    <span className="truncate text-xs text-muted">
                      {r.artistName}
                      {sort === "newest" && r.latestAt ? ` · ${formatRelative(r.latestAt, locale)}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-surface px-2.5 py-1 text-xs font-extrabold text-ink tabular">{t("guestsN", { count: r.count, n: r.count })}</span>
                  <span className="flex shrink-0 gap-1.5">
                    {playlists ? (
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setSaveOpen(open ? null : r.key)}
                        className={cn("inline-flex h-9 items-center gap-1 rounded-full border-[1.5px] bg-surface px-3 text-xs font-extrabold", saved.length ? "border-live text-live" : "border-line text-ink")}
                      >
                        <Heart size={14} aria-hidden fill={saved.length ? "currentColor" : "none"} />
                        {saved.length ? t("saved") : t("saveToPlaylist")}
                      </button>
                    ) : null}
                    {canVote ? (
                      <button
                        type="button"
                        disabled={iv || busy === `v:${r.key}`}
                        onClick={() => addToVote(r)}
                        className={cn("inline-flex h-9 items-center rounded-full px-3 text-xs font-extrabold", iv ? "bg-success-soft text-success" : "bg-brand text-white disabled:opacity-60")}
                      >
                        {iv ? t("inVoteList") : t("addToVote")}
                      </button>
                    ) : null}
                  </span>
                </div>
                {open && playlists ? (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-line-soft pt-2">
                    <span className="mr-1 text-xs font-bold text-muted">{t("saveTo")}</span>
                    {playlists.map((p) => {
                      const has = saved.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={has || busy === `p:${p.id}:${r.key}`}
                          onClick={() => act(`p:${p.id}:${r.key}`, () => addPlaylistTrack(p.id, { fromSuggestionId: r.suggestionIds[0] ?? "" }), t("savedTo", { name: p.name }), () => {
                            addLocal(p.id, r);
                            setSaveOpen(null);
                          })}
                          className={cn("h-[34px] rounded-full border-[1.5px] px-3 text-xs font-extrabold", has ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink")}
                        >
                          {has ? `✓ ${p.name}` : p.name}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      disabled={busy === `n:${r.key}`}
                      onClick={() =>
                        act(`n:${r.key}`, () => createPlaylist(t("newPlaylistN", { n: playlists.length + 1 }), { fromSuggestionIds: r.suggestionIds.slice(0, 1) }), t("playlistCreated"), () => setSaveOpen(null))
                      }
                      className="inline-flex h-[34px] items-center gap-1 rounded-full border-[1.5px] border-dashed border-line-strong px-3 text-xs font-extrabold text-ink-2"
                    >
                      <Plus size={14} aria-hidden />
                      {t("newPlaylist")}
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Voting list
// ---------------------------------------------------------------------------

function VotingCard({ eventId, lists, current, onPick, onListChange, onDeleted, topSuggestions, playlists, loadError }: { eventId: string; lists: VoteList[]; current: VoteList | null; onPick: (id: string) => void; onListChange: (l: VoteList | null) => void; onDeleted: (id: string) => void; topSuggestions: SuggestionRow[]; playlists: Playlist[] | null; loadError: boolean }) {
  const t = useT("wsMusic");
  const c = useT("common");
  const toast = useToast();
  const errorText = useMusicError();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "remove"; trackId: string; title: string } | { kind: "delete" } | null>(null);
  const [fromPl, setFromPl] = useState("");

  async function run<T>(key: string, fn: () => Promise<Result<T>>, done: string, after?: (d: T) => void) {
    setBusy(key);
    const res = await fn();
    setBusy(null);
    if (!res.ok) return toast(errorText(res), "danger");
    after?.(res.data);
    toast(done, "success");
  }

  const create = (seed: { fromSuggestionIds?: string[]; fromPlaylistId?: string }) =>
    run("create", () => createVoteList(eventId, { title: t("defaultListTitle"), votesPerUser: 3, ...seed }), t("listCreated"), onListChange);

  const change = (key: string, ch: Parameters<typeof changeVoteListTracks>[1], done: string) =>
    current ? run(key, () => changeVoteListTracks({ id: current.id, status: current.status, trackIds: current.tracks.map((x) => x.trackId) }, ch), done, onListChange) : Promise.resolve();

  // Route 342: optimistic, rolled back on failure.
  async function togglePlayed(list: VoteList, trackId: string, title: string, played: boolean) {
    const key = `pl:${trackId}`;
    const patch = (playedAt: string | null) => ({ ...list, tracks: list.tracks.map((x) => (x.trackId === trackId ? { ...x, playedAt } : x)) });
    const before = list.tracks.find((x) => x.trackId === trackId)?.playedAt ?? null;
    setBusy(key);
    onListChange(patch(played ? new Date().toISOString() : null));
    const res = await setTrackPlayed(list.id, trackId, played);
    setBusy(null);
    if (!res.ok) {
      onListChange(patch(before));
      return toast(res.code === "not_found" ? t("errTrackGone") : errorText(res), "danger");
    }
    toast(played ? t("markedPlayed", { title }) : t("markedNotPlayed", { title }), "success");
  }

  const status = current?.status ?? "draft";
  const maxV = Math.max(1, ...(current?.tracks.map((x) => x.voteCount) ?? [0]));
  const full = (current?.tracks.length ?? 0) >= 50;

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 text-xl font-extrabold text-ink">{t("votingList")}</h2>
          <p className="m-0 text-sm text-muted">{t("votingHelp")}</p>
        </span>
        {current ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn("inline-flex h-[30px] items-center rounded-full px-3 text-xs font-extrabold", status === "open" ? "bg-live-soft text-live" : status === "closed" ? "bg-warning-soft text-warning" : "bg-surface-2 text-ink-2")}>
              {status === "open" ? t("statusLive") : status === "closed" ? t("statusPaused") : t("statusIdle")}
            </span>
            <Button
              variant={status === "open" ? "dark" : "primary"}
              className={status === "open" ? "" : "bg-live hover:bg-live-ink"}
              loading={busy === "status"}
              disabled={status === "draft" && current.tracks.length === 0}
              onClick={() => run("status", () => setVoteListStatus(current.id, status === "open" ? "closed" : "open"), status === "open" ? t("votingStopped") : t("votingLive"), onListChange)}
            >
              {status === "open" ? t("stopVoting") : status === "closed" ? t("resumeVoting") : t("startVoting")}
            </Button>
            {status !== "open" ? (
              <Menu
                label={t("listActions")}
                width={220}
                trigger={({ toggle, open }) => (
                  <IconButton aria-label={t("listActions")} aria-expanded={open} size="sm" onClick={toggle}>
                    <MoreHorizontal size={18} />
                  </IconButton>
                )}
                items={[{ label: t("deleteList"), danger: true, onSelect: () => setConfirm({ kind: "delete" }) }]}
              />
            ) : null}
          </span>
        ) : null}
      </header>

      {lists.length > 1 ? (
        <Select aria-label={t("pickList")} value={current?.id ?? ""} onChange={(e) => onPick(e.target.value)} className="h-11">
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {`${l.title} · ${l.status === "open" ? t("statusLive") : l.status === "closed" ? t("statusPaused") : t("statusIdle")}`}
            </option>
          ))}
        </Select>
      ) : null}

      {loadError ? <Notice tone="danger" title={t("loadError")} /> : null}

      {!current ? (
        <div className="flex flex-col gap-3 rounded-panel bg-bg p-5">
          <strong className="text-base text-ink">{t("noListTitle")}</strong>
          <p className="m-0 text-sm text-ink-2">{t("noListBody")}</p>
          <span className="flex flex-wrap gap-2">
            {topSuggestions.length ? (
              <Button loading={busy === "create"} onClick={() => create({ fromSuggestionIds: [...topSuggestions].sort((a, b) => b.count - a.count).slice(0, 5).map((r) => r.suggestionIds[0]).filter((x): x is string => !!x) })}>
                {t("createFromTop")}
              </Button>
            ) : null}
            <Button variant={topSuggestions.length ? "secondary" : "primary"} disabled={busy === "create"} onClick={() => create({})}>
              {t("createEmpty")}
            </Button>
          </span>
          {playlists?.length ? (
            <span className="flex flex-wrap items-center gap-2">
              <Select aria-label={t("fromPlaylist")} value={fromPl} onChange={(e) => setFromPl(e.target.value)} className="h-11 w-auto min-w-[200px]">
                <option value="">{t("fromPlaylist")}</option>
                {playlists.map((p) => (
                  <option key={p.id} value={p.id}>
                    {t("playlistOpt", { name: p.name, n: p.tracks.length })}
                  </option>
                ))}
              </Select>
              <Button variant="secondary" disabled={!fromPl || busy === "create"} onClick={() => create({ fromPlaylistId: fromPl })}>
                {t("createFromPlaylist")}
              </Button>
            </span>
          ) : null}
        </div>
      ) : (
        <>
          {current.tracks.length === 0 ? (
            <p className="m-0 rounded-tile bg-bg px-4 py-3 text-sm text-muted">{t("listEmpty")}</p>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-live={status === "open" ? "polite" : undefined}>
              {[...current.tracks]
                .sort((a, b) => b.voteCount - a.voteCount)
                .map((x, i) => (
                  <li key={x.trackId} className="flex items-center gap-3 rounded-tile bg-bg p-3">
                    <span className="w-5 shrink-0 text-center text-sm font-extrabold text-muted tabular">{i + 1}</span>
                    <Art src={x.artworkUrl} title={x.title} size={40} />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <strong className="truncate text-sm text-ink">{x.title}</strong>
                        <span className="shrink-0 text-xs font-extrabold text-ink tabular">▲ {x.voteCount}</span>
                      </span>
                      <span className="truncate text-xs text-muted">{x.artistName}</span>
                      <span className="block h-1.5 rounded-full bg-surface-2">
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round((x.voteCount / maxV) * 100)}%` }} />
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-pressed={!!x.playedAt}
                      aria-label={x.playedAt ? t("unmarkPlayedAria", { title: x.title }) : t("markPlayedAria", { title: x.title })}
                      title={x.playedAt ? t("unmarkPlayed") : undefined}
                      disabled={busy === `pl:${x.trackId}`}
                      onClick={() => void togglePlayed(current, x.trackId, x.title, !x.playedAt)}
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-extrabold disabled:opacity-60",
                        x.playedAt ? "bg-success-soft text-success" : "border-[1.5px] border-line bg-surface text-ink hover:border-line-strong",
                      )}
                    >
                      <Check size={14} aria-hidden />
                      <span className="max-[400px]:sr-only">{x.playedAt ? t("played") : t("markPlayed")}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={t("removeSong", { title: x.title })}
                      disabled={busy === `rm:${x.trackId}`}
                      onClick={() => (x.voteCount > 0 ? setConfirm({ kind: "remove", trackId: x.trackId, title: x.title }) : change(`rm:${x.trackId}`, { removeTrackIds: [x.trackId] }, t("songRemoved")))}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface hover:text-danger"
                    >
                      <X size={16} />
                    </button>
                  </li>
                ))}
            </ol>
          )}
          <div className="flex flex-col gap-2 border-t border-line-soft pt-4">
            <span className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm text-ink">{t("addSongs")}</strong>
              {playlists?.length ? (
                <Menu
                  label={t("addPlaylist")}
                  width={240}
                  trigger={({ toggle, open }) => (
                    <Button variant="secondary" size="sm" icon={<ListMusic size={16} />} aria-expanded={open} onClick={toggle} disabled={full}>
                      {t("addPlaylist")}
                    </Button>
                  )}
                  items={playlists.map((p) => ({ label: t("playlistOpt", { name: p.name, n: p.tracks.length }), disabled: p.tracks.length === 0, onSelect: () => void change(`pl:${p.id}`, { addPlaylistId: p.id }, t("playlistAdded")) }))}
                />
              ) : null}
            </span>
            {full ? (
              <p className="m-0 text-xs text-muted">{t("errTooMany")}</p>
            ) : (
              <TrackSearch isAdded={(tr) => current.tracks.some((x) => sameTrack({ title: x.title, artistName: x.artistName }, { title: tr.trackTitle, artistName: tr.artistName }))} onAdd={(tr) => change(`add:${tr.deezerTrackId}`, { addTracks: [tr] }, t("songAdded"))} />
            )}
          </div>
        </>
      )}

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        tone="danger"
        size="sm"
        title={confirm?.kind === "delete" ? t("deleteListTitle") : t("removeSongTitle", { title: confirm?.kind === "remove" ? confirm.title : "" })}
        sub={confirm?.kind === "delete" ? t("deleteListSub") : t("removeSongSub")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              {c("cancel")}
            </Button>
            <Button
              variant="danger"
              loading={busy === "confirm"}
              onClick={async () => {
                if (!current || !confirm) return;
                if (confirm.kind === "delete") {
                  await run("confirm", () => deleteVoteList(current.id), t("listDeleted"), () => onDeleted(current.id));
                } else {
                  await change("confirm", { removeTrackIds: [confirm.trackId] }, t("songRemoved"));
                }
                setConfirm(null);
              }}
            >
              {confirm?.kind === "delete" ? t("deleteList") : c("remove")}
            </Button>
          </>
        }
      />
    </section>
  );
}

// ---------------------------------------------------------------------------
// Deezer search
// ---------------------------------------------------------------------------

function TrackSearch({ isAdded, onAdd }: { isAdded: (t: DeezerTrack) => boolean; onAdd: (t: DeezerTrack) => Promise<void> | void }) {
  const t = useT("wsMusic");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<DeezerTrack[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const [adding, setAdding] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setResults([]);
      setState("idle");
      return;
    }
    const id = ++seq.current;
    setState("loading");
    const timer = setTimeout(() => {
      void searchTracks(query).then((r) => {
        if (id !== seq.current) return;
        if (r.ok) {
          setResults(r.data.slice(0, 6));
          setState("idle");
        } else setState("error");
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <div className="flex flex-col gap-2">
      <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPh")} aria-label={t("searchLabel")} />
      {state === "loading" ? <p className="m-0 text-xs text-muted">{t("searching")}</p> : null}
      {state === "error" ? <p className="m-0 text-xs text-danger">{t("errSearch")}</p> : null}
      {state === "idle" && q.trim().length >= 2 && results.length === 0 ? <p className="m-0 text-xs text-muted">{t("noResults")}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {results.map((r) => {
          const added = isAdded(r);
          return (
            <li key={r.deezerTrackId}>
              <button
                type="button"
                disabled={added || adding === r.deezerTrackId}
                onClick={async () => {
                  setAdding(r.deezerTrackId);
                  await onAdd(r);
                  setAdding(null);
                }}
                className={cn("flex w-full items-center gap-3 rounded-field px-3 py-2 text-left", added ? "bg-success-soft text-success" : "bg-bg text-ink hover:bg-surface-2")}
              >
                <Art src={r.artworkUrl} title={r.trackTitle} size={36} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <strong className="truncate text-sm">{r.trackTitle}</strong>
                  <span className="truncate text-xs text-muted">{r.artistName}</span>
                </span>
                <span className="shrink-0 text-xs font-extrabold">{added ? t("added") : t("add")}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Playlists tab
// ---------------------------------------------------------------------------

function PlaylistsTab({ playlists, setPlaylists }: { playlists: Playlist[]; setPlaylists: (p: Playlist[] | ((p: Playlist[]) => Playlist[])) => void }) {
  const t = useT("wsMusic");
  const c = useT("common");
  const toast = useToast();
  const errorText = useMusicError();
  const router = useRouter();
  const [sel, setSel] = useState<string | null>(playlists[0]?.id ?? null);
  const [modal, setModal] = useState<"new" | "rename" | "delete" | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const cur = playlists.find((p) => p.id === sel) ?? playlists[0] ?? null;

  async function run(fn: () => Promise<Result<unknown>>, done: string, after?: (d: unknown) => void) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    if (!r.ok) {
      toast(errorText(r), "danger");
      return false;
    }
    after?.(r.data);
    toast(done, "success");
    router.refresh();
    return true;
  }

  const list: ReactNode = (
    <aside className="flex min-w-0 flex-col gap-2 rounded-card bg-surface p-4 lg:w-[300px] lg:shrink-0">
      <Button
        icon={<Plus size={16} />}
        onClick={() => {
          setName("");
          setModal("new");
        }}
        disabled={playlists.length >= 50}
      >
        {t("newPlaylist")}
      </Button>
      {playlists.length === 0 ? <p className="m-0 px-1 text-sm text-muted">{t("noPlaylists")}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {playlists.map((p) => (
          <li key={p.id}>
            <button type="button" aria-current={cur?.id === p.id ? "true" : undefined} onClick={() => setSel(p.id)} className={cn("flex w-full items-center gap-3 rounded-tile p-2.5 text-left", cur?.id === p.id ? "bg-brand-soft" : "hover:bg-bg")}>
              <Art src={p.tracks[0]?.artworkUrl ?? null} title={p.name} />
              <span className="flex min-w-0 flex-col">
                <strong className="truncate text-sm text-ink">{p.name}</strong>
                <span className="truncate text-xs text-muted">{t("songsN", { count: p.tracks.length, n: p.tracks.length })} · {p.includesSuggestions ? t("includesSugg") : t("byYou")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {list}
      {cur ? (
        <section className="flex min-w-0 flex-1 flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
          <header className="flex items-center gap-3">
            <Art src={cur.tracks[0]?.artworkUrl ?? null} title={cur.name} size={56} />
            <span className="flex min-w-0 flex-1 flex-col">
              <h2 className="m-0 truncate text-xl font-extrabold text-ink">{cur.name}</h2>
              <span className="text-sm text-muted">{t("songsN", { count: cur.tracks.length, n: cur.tracks.length })}</span>
            </span>
            <Menu
              label={t("playlistActions")}
              width={200}
              trigger={({ toggle, open }) => (
                <IconButton aria-label={t("playlistActions")} aria-expanded={open} size="sm" onClick={toggle}>
                  <MoreHorizontal size={18} />
                </IconButton>
              )}
              items={[
                {
                  label: t("rename"),
                  onSelect: () => {
                    setName(cur.name);
                    setModal("rename");
                  },
                },
                { label: t("deletePlaylist"), danger: true, onSelect: () => setModal("delete") },
              ]}
            />
          </header>
          {cur.tracks.length === 0 ? (
            <p className="m-0 rounded-tile bg-bg px-4 py-3 text-sm text-muted">{t("playlistEmpty")}</p>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {cur.tracks.map((x, i) => (
                <li key={x.id} className="flex items-center gap-3 rounded-tile bg-bg p-3">
                  <span className="w-5 shrink-0 text-center text-sm font-extrabold text-muted tabular">{i + 1}</span>
                  <Art src={x.artworkUrl} title={x.title} size={40} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="truncate text-sm text-ink">{x.title}</strong>
                    <span className="truncate text-xs text-muted">{x.artistName}</span>
                  </span>
                  <span className={cn("hidden shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold sm:inline", x.source === "suggestion" ? "bg-brand-soft text-brand-ink" : "bg-surface text-ink-2")}>{x.source === "suggestion" ? t("fromSugg") : t("addedByYou")}</span>
                  <button
                    type="button"
                    aria-label={t("removeSong", { title: x.title })}
                    disabled={x.id.startsWith("tmp-")}
                    onClick={() =>
                      run(() => removePlaylistTrack(cur.id, x.id), t("songRemoved"), () => setPlaylists((ps) => ps.map((p) => (p.id === cur.id ? { ...p, tracks: p.tracks.filter((y) => y.id !== x.id) } : p))))
                    }
                    className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface hover:text-danger disabled:opacity-40"
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="flex flex-col gap-2 border-t border-line-soft pt-4">
            <strong className="text-sm text-ink">{t("addSongs")}</strong>
            {cur.tracks.length >= 200 ? (
              <p className="m-0 text-xs text-muted">{t("errTooMany")}</p>
            ) : (
              <TrackSearch
                isAdded={(tr) => cur.tracks.some((x) => sameTrack(x, { providerTrackId: tr.deezerTrackId, title: tr.trackTitle, artistName: tr.artistName }))}
                onAdd={async (tr) => {
                  await run(() => addPlaylistTrack(cur.id, { track: tr }), t("songAdded"), () =>
                    setPlaylists((ps) => ps.map((p) => (p.id === cur.id ? { ...p, tracks: [...p.tracks, { id: `tmp-${tr.deezerTrackId}`, providerTrackId: tr.deezerTrackId, title: tr.trackTitle, artistName: tr.artistName, artworkUrl: tr.artworkUrl, source: "manual" as const }] } : p))),
                  );
                }}
              />
            )}
          </div>
        </section>
      ) : null}

      <Modal
        open={modal === "new" || modal === "rename"}
        onClose={() => setModal(null)}
        size="sm"
        title={modal === "rename" ? t("renameTitle") : t("newPlaylistTitle")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)}>
              {c("cancel")}
            </Button>
            <Button
              loading={busy}
              disabled={!name.trim()}
              onClick={async () => {
                const okDone =
                  modal === "rename" && cur
                    ? await run(() => renamePlaylist(cur.id, name), c("saved"), () => setPlaylists((ps) => ps.map((p) => (p.id === cur.id ? { ...p, name: name.trim() } : p))))
                    : await run(() => createPlaylist(name), t("playlistCreated"), (d) => {
                        const p = d as Playlist | null;
                        if (p) {
                          setPlaylists((ps) => [...ps, p]);
                          setSel(p.id);
                        }
                      });
                if (okDone) setModal(null);
              }}
            >
              {modal === "rename" ? c("save") : t("create")}
            </Button>
          </>
        }
      >
        <Input label={t("playlistName")} autoFocus maxLength={60} placeholder={t("playlistNamePh")} value={name} onChange={(e) => setName(e.target.value)} />
      </Modal>

      <Modal
        open={modal === "delete"}
        onClose={() => setModal(null)}
        tone="danger"
        size="sm"
        title={t("deletePlaylistTitle", { name: cur?.name ?? "" })}
        sub={t("deletePlaylistSub")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)}>
              {c("cancel")}
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                if (!cur) return;
                const done = await run(() => deletePlaylist(cur.id), t("playlistDeleted"), () => {
                  setPlaylists((ps) => ps.filter((p) => p.id !== cur.id));
                  setSel(null);
                });
                if (done) setModal(null);
              }}
            >
              {t("deletePlaylist")}
            </Button>
          </>
        }
      />
    </div>
  );
}
