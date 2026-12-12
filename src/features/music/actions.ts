"use server";

import { revalidatePath } from "next/cache";
import { adminApiCall } from "@/lib/api/client";
import { searchDeezerTracksAction } from "@/lib/actions/eventMusic";
import type { ApiVoteList } from "@/lib/api/types";
import { mapVoteList, mapVoteLists } from "@/lib/mappers/eventMusic";
import { fail, invalid, ok, type Result } from "@/features/venues/result";
import { items, obj, str } from "@/features/venues/read";
import { mapPlaylist } from "./api";
import type { DeezerTrack, Playlist, VoteList } from "./types";

const ID = /^[\w-]{1,64}$/;
const e = encodeURIComponent;
const refresh = () => revalidatePath("/workspace/music");
const okIds = (ids?: string[]) => !ids || (ids.length <= 200 && ids.every((i) => ID.test(i)));
const okTracks = (t?: DeezerTrack[]) => !t || (t.length <= 50 && t.every((x) => !!x.deezerTrackId && !!x.trackTitle && !!x.artistName));

/** Deezer search through the server (Deezer has no CORS). */
export async function searchTracks(q: string): Promise<Result<DeezerTrack[]>> {
  const r = await searchDeezerTracksAction(q.slice(0, 100));
  return r.success ? ok(r.tracks) : { ok: false, code: "search_failed", message: "" };
}

/** Route 176 again (polled every 5 s while a list is live). */
export async function reloadVoteLists(eventId: string): Promise<Result<VoteList[]>> {
  if (!ID.test(eventId)) return invalid();
  try {
    return ok(mapVoteLists(items(await adminApiCall<unknown>(`/v1/admin/events/${e(eventId)}/vote-lists`)) as ApiVoteList[]));
  } catch (err) {
    return fail(err);
  }
}

/** Route 177. `fromPlaylistId` is Phase 5 (§ N.2). */
export async function createVoteList(eventId: string, input: { title: string; votesPerUser: number; fromSuggestionIds?: string[]; tracks?: DeezerTrack[]; fromPlaylistId?: string }): Promise<Result<VoteList | null>> {
  const title = input.title.trim();
  if (!ID.test(eventId) || !title || title.length > 120 || !Number.isInteger(input.votesPerUser) || input.votesPerUser < 1 || input.votesPerUser > 20) return invalid();
  if (!okIds(input.fromSuggestionIds) || !okTracks(input.tracks) || (input.fromPlaylistId && !ID.test(input.fromPlaylistId))) return invalid();
  const body: Record<string, unknown> = { title, votesPerUser: input.votesPerUser };
  if (input.fromSuggestionIds?.length) body.fromSuggestionIds = input.fromSuggestionIds;
  if (input.tracks?.length) body.tracks = input.tracks;
  if (input.fromPlaylistId) body.fromPlaylistId = input.fromPlaylistId;
  try {
    const res = await adminApiCall<ApiVoteList | undefined>(`/v1/admin/events/${e(eventId)}/vote-lists`, { method: "POST", body });
    refresh();
    return ok(res ? mapVoteList(res) : null);
  } catch (err) {
    return fail(err);
  }
}

/**
 * Route 178, tracks. A draft uses the Phase 4 fields (`trackIds` = the tracks
 * to keep, plus new ones); an open or paused list uses the Phase 5 add/remove
 * fields, which keep the votes of the other tracks.
 */
export async function changeVoteListTracks(
  list: { id: string; status: VoteList["status"]; trackIds: string[] },
  change: { addTracks?: DeezerTrack[]; addSuggestionIds?: string[]; addPlaylistId?: string; removeTrackIds?: string[] },
): Promise<Result<VoteList | null>> {
  if (!ID.test(list.id) || !okIds(list.trackIds) || !okIds(change.addSuggestionIds) || !okIds(change.removeTrackIds) || !okTracks(change.addTracks) || (change.addPlaylistId && !ID.test(change.addPlaylistId))) return invalid();
  let body: Record<string, unknown>;
  if (list.status === "draft") {
    const remove = new Set(change.removeTrackIds ?? []);
    body = { trackIds: list.trackIds.filter((id) => !remove.has(id)) };
    if (change.addTracks?.length) body.tracks = change.addTracks;
    if (change.addSuggestionIds?.length) body.fromSuggestionIds = change.addSuggestionIds;
    if (change.addPlaylistId) body.addPlaylistId = change.addPlaylistId;
  } else {
    body = {};
    if (change.addTracks?.length) body.addTracks = change.addTracks;
    if (change.addSuggestionIds?.length) body.addSuggestionIds = change.addSuggestionIds;
    if (change.addPlaylistId) body.addPlaylistId = change.addPlaylistId;
    if (change.removeTrackIds?.length) body.removeTrackIds = change.removeTrackIds;
  }
  try {
    const res = await adminApiCall<ApiVoteList | undefined>(`/v1/admin/vote-lists/${e(list.id)}`, { method: "PATCH", body });
    refresh();
    return ok(res ? mapVoteList(res) : null);
  } catch (err) {
    return fail(err);
  }
}

/** Route 178 `{status}`: Start (draft → open), Stop (open → closed), Resume (closed → open, Phase 5). */
export async function setVoteListStatus(id: string, status: "open" | "closed"): Promise<Result<VoteList | null>> {
  if (!ID.test(id) || (status !== "open" && status !== "closed")) return invalid();
  try {
    const res = await adminApiCall<ApiVoteList | undefined>(`/v1/admin/vote-lists/${e(id)}`, { method: "PATCH", body: { status } });
    refresh();
    return ok(res ? mapVoteList(res) : null);
  } catch (err) {
    return fail(err);
  }
}

/**
 * Route 342 "Mark played": `{played}` sets or clears `playedAt` (any list status).
 * Returns the track's `playedAt` (176 item shape; read defensively, now/null if absent).
 */
export async function setTrackPlayed(listId: string, trackId: string, played: boolean): Promise<Result<string | null>> {
  if (!ID.test(listId) || !ID.test(trackId) || typeof played !== "boolean") return invalid();
  try {
    const res = obj(await adminApiCall<unknown>(`/v1/admin/vote-lists/${e(listId)}/tracks/${e(trackId)}`, { method: "PATCH", body: { played } }));
    const track = "playedAt" in res ? res : obj(res.track ?? res.item);
    refresh();
    return ok(!played ? null : (str(track.playedAt) ?? new Date().toISOString()));
  } catch (err) {
    return fail(err);
  }
}

/** Route 179: draft or closed lists (409 invalid_state while open). */
export async function deleteVoteList(id: string): Promise<Result> {
  if (!ID.test(id)) return invalid();
  try {
    await adminApiCall(`/v1/admin/vote-lists/${e(id)}`, { method: "DELETE" });
    refresh();
    return ok();
  } catch (err) {
    return fail(err);
  }
}

// ---------------------------------------------------------------------------
// Playlists (routes 336–341, new)
// ---------------------------------------------------------------------------

const toPayload = (t: DeezerTrack) => ({
  provider: "deezer",
  providerTrackId: t.deezerTrackId,
  title: t.trackTitle,
  artistName: t.artistName,
  albumTitle: t.albumTitle,
  artworkUrl: t.artworkUrl,
  previewUrl: t.previewUrl,
  durationSec: t.durationSec,
  deezerLink: t.deezerLink,
});

export async function createPlaylist(name: string, seed?: { track?: DeezerTrack; fromSuggestionIds?: string[] }): Promise<Result<Playlist | null>> {
  const n = name.trim();
  if (!n || n.length > 60 || !okIds(seed?.fromSuggestionIds) || (seed?.track && !okTracks([seed.track]))) return invalid();
  const body: Record<string, unknown> = { name: n };
  if (seed?.track) body.tracks = [toPayload(seed.track)];
  if (seed?.fromSuggestionIds?.length) body.fromSuggestionIds = seed.fromSuggestionIds;
  try {
    const res = await adminApiCall<unknown>("/v1/admin/playlists", { method: "POST", body });
    refresh();
    return ok(mapPlaylist(res));
  } catch (err) {
    return fail(err);
  }
}

export async function renamePlaylist(id: string, name: string): Promise<Result> {
  const n = name.trim();
  if (!ID.test(id) || !n || n.length > 60) return invalid();
  try {
    await adminApiCall(`/v1/admin/playlists/${e(id)}`, { method: "PATCH", body: { name: n } });
    refresh();
    return ok();
  } catch (err) {
    return fail(err);
  }
}

export async function deletePlaylist(id: string): Promise<Result> {
  if (!ID.test(id)) return invalid();
  try {
    await adminApiCall(`/v1/admin/playlists/${e(id)}`, { method: "DELETE" });
    refresh();
    return ok();
  } catch (err) {
    return fail(err);
  }
}

/** Route 340: `{track}` or `{fromSuggestionId}`; idempotent per song. */
export async function addPlaylistTrack(id: string, add: { track: DeezerTrack } | { fromSuggestionId: string }): Promise<Result> {
  if (!ID.test(id)) return invalid();
  if ("track" in add && !okTracks([add.track])) return invalid();
  if ("fromSuggestionId" in add && !ID.test(add.fromSuggestionId)) return invalid();
  try {
    await adminApiCall(`/v1/admin/playlists/${e(id)}/tracks`, { method: "POST", body: "track" in add ? { track: toPayload(add.track) } : { fromSuggestionId: add.fromSuggestionId } });
    refresh();
    return ok();
  } catch (err) {
    return fail(err);
  }
}

export async function removePlaylistTrack(id: string, trackId: string): Promise<Result> {
  if (!ID.test(id) || !ID.test(trackId)) return invalid();
  try {
    await adminApiCall(`/v1/admin/playlists/${e(id)}/tracks/${e(trackId)}`, { method: "DELETE" });
    refresh();
    return ok();
  } catch (err) {
    return fail(err);
  }
}
