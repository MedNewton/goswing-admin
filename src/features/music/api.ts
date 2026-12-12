import "server-only";

import { adminApiCall, attempt, type Attempt } from "@/lib/api/client";
import { extractMusicSettings, mapVoteLists } from "@/lib/mappers/eventMusic";
import type { ApiVoteList } from "@/lib/api/types";
import { arr, bool, items, num, obj, str } from "@/features/venues/read";
import type { MusicEvent, MusicMode, Playlist, PlaylistTrack, SuggestionRow, VoteList } from "./types";

const MODES: MusicMode[] = ["both", "suggest", "vote", "none"];
const mode = (v: unknown): MusicMode | null => {
  const s = str(v);
  if (s === "off") return "none";
  return (MODES as (string | null)[]).includes(s) ? (s as MusicMode) : null;
};

/** Route 75: events that can still use music (live, upcoming, or ended in the last 2 days). */
export function listMusicEvents(): Promise<Attempt<MusicEvent[]>> {
  return attempt(async () => {
    const now = Date.now();
    return items(await adminApiCall<unknown>("/v1/admin/events"))
      .map((x): (MusicEvent & { end: number }) | null => {
        const o = obj(x);
        const id = str(o.id);
        const startsAt = str(o.startsAt);
        const status = str(o.status);
        if (!id || !startsAt || status === "draft" || status === "cancelled" || o.isGuestEvent === true) return null;
        const start = Date.parse(startsAt);
        const end = str(o.endsAt) ? Date.parse(str(o.endsAt) ?? "") : start + 6 * 3600_000;
        const venue = obj(o.venue);
        return {
          id,
          title: str(o.title) ?? "—",
          startsAt,
          venueName: str(venue.name) ?? str(o.venueName),
          musicMode: mode(o.musicMode) ?? mode(obj(o.musicSettings).musicMode),
          isLive: status === "live" || str(o.displayStatus) === "live" || (start <= now && end > now),
          end,
        };
      })
      .filter((e): e is MusicEvent & { end: number } => e !== null && e.end > now - 2 * 86400_000)
      .sort((a, b) => Number(b.isLive) - Number(a.isLive) || a.startsAt.localeCompare(b.startsAt))
      .map(({ end: _end, ...e }) => e);
  });
}

/** Route 76 → `musicSettings.musicMode` (when route 75 does not send it yet). */
export async function getEventMusicMode(eventId: string): Promise<MusicMode | null> {
  const r = await attempt(() => adminApiCall<unknown>(`/v1/admin/events/${encodeURIComponent(eventId)}`));
  if (r.status !== "ok") return null;
  return extractMusicSettings(r.data)?.musicMode ?? null;
}

/** EXT route 108 with `groupBy=track`; a Phase 4 server returns one row per suggestion, grouped here. */
export function getSuggestions(eventId: string): Promise<Attempt<SuggestionRow[]>> {
  return attempt(async () => {
    const raw = items(await adminApiCall<unknown>("/v1/admin/song-suggestions", { query: { eventId, groupBy: "track", sort: "most" } }));
    const grouped = raw.some((r) => "suggestionIds" in obj(r) || "trackKey" in obj(r));
    if (grouped) {
      return raw
        .map((r): SuggestionRow | null => {
          const o = obj(r);
          const title = str(o.title) ?? str(o.trackTitle);
          const artistName = str(o.artistName);
          if (!title || !artistName) return null;
          return {
            key: str(o.trackKey) ?? `${title}|${artistName}`,
            providerTrackId: str(o.providerTrackId) ?? str(o.deezerTrackId),
            title,
            artistName,
            albumTitle: str(o.albumTitle),
            artworkUrl: str(o.artworkUrl),
            deezerLink: str(o.deezerLink),
            count: num(o.suggestionCount) ?? 1,
            latestAt: str(o.latestSuggestedAt) ?? str(o.createdAt) ?? "",
            suggestionIds: arr(o.suggestionIds).map(str).filter((s): s is string => s !== null),
            inVoteList: bool(o.inVoteList),
            savedInPlaylistIds: Array.isArray(o.savedInPlaylistIds) ? arr(o.savedInPlaylistIds).map(str).filter((s): s is string => s !== null) : null,
          };
        })
        .filter((r): r is SuggestionRow => r !== null);
    }
    const map = new Map<string, SuggestionRow>();
    for (const r of raw) {
      const o = obj(r);
      const id = str(o.id);
      const title = str(o.trackTitle) ?? str(o.title);
      const artistName = str(o.artistName);
      if (!id || !title || !artistName || (str(o.eventId) && str(o.eventId) !== eventId)) continue;
      const pid = str(o.deezerTrackId);
      const key = pid ? `deezer:${pid}` : `${title.toLowerCase()}|${artistName.toLowerCase()}`;
      const at = str(o.createdAt) ?? "";
      const row = map.get(key);
      if (row) {
        row.count += 1;
        row.suggestionIds.push(id);
        if (at > row.latestAt) row.latestAt = at;
      } else {
        map.set(key, { key, providerTrackId: pid, title, artistName, albumTitle: str(o.albumTitle), artworkUrl: str(o.artworkUrl), deezerLink: str(o.deezerLink), count: 1, latestAt: at, suggestionIds: [id], inVoteList: null, savedInPlaylistIds: null });
      }
    }
    // Phase 4 § L.7: one row can already carry the distinct-guest count.
    for (const r of raw) {
      const o = obj(r);
      const n = num(o.suggestionCount);
      const pid = str(o.deezerTrackId);
      const t = str(o.trackTitle);
      const a = str(o.artistName);
      const key = pid ? `deezer:${pid}` : t && a ? `${t.toLowerCase()}|${a.toLowerCase()}` : null;
      const row = key ? map.get(key) : undefined;
      if (row && n !== null && n > row.count) row.count = n;
    }
    return [...map.values()];
  });
}

/** Route 176. */
export function getVoteListsFor(eventId: string): Promise<Attempt<VoteList[]>> {
  return attempt(async () => mapVoteLists(items(await adminApiCall<unknown>(`/v1/admin/events/${encodeURIComponent(eventId)}/vote-lists`)) as ApiVoteList[]));
}

export function mapPlaylist(v: unknown): Playlist | null {
  const o = obj(v);
  const id = str(o.id);
  if (!id) return null;
  const tracks = arr(o.tracks)
    .map((x): PlaylistTrack | null => {
      const t = obj(x);
      const tid = str(t.id);
      const title = str(t.title);
      if (!tid || !title) return null;
      return { id: tid, providerTrackId: str(t.providerTrackId), title, artistName: str(t.artistName) ?? "", artworkUrl: str(t.artworkUrl), source: str(t.source) === "suggestion" ? "suggestion" : "manual" };
    })
    .filter((t): t is PlaylistTrack => t !== null);
  return { id, name: str(o.name) ?? "—", tracks, includesSuggestions: bool(o.includesSuggestions) ?? tracks.some((t) => t.source === "suggestion") };
}

/** Route 336 (new). */
export function getPlaylists(): Promise<Attempt<Playlist[]>> {
  return attempt(async () =>
    items(await adminApiCall<unknown>("/v1/admin/playlists"))
      .map(mapPlaylist)
      .filter((p): p is Playlist => p !== null),
  );
}
