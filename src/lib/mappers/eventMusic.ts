// Phase 4 § J.1 / § L.6–L.8: music settings, vote lists, venue code.

import type {
  ApiEventMusicState,
  ApiMusicSettings,
  ApiVenueCode,
  ApiVoteList,
  ApiVoteListTrack,
} from "@/lib/api/types";
import type {
  MusicMode,
  MusicSettings,
  VenueCode,
  VoteList,
  VoteListStatus,
  VoteListTrack,
} from "@/types";

export const MUSIC_MODES: readonly MusicMode[] = ["both", "suggest", "vote", "none"];

/** Spec defaults (§ J.1 example) used when the server sends nothing. */
export const DEFAULT_MUSIC_SETTINGS: MusicSettings = {
  musicMode: "both",
  suggestionsCloseAt: null,
  suggestionsPerUser: 3,
  votingRequiresTicket: false,
};

export function normalizeMusicMode(mode: unknown): MusicMode {
  return typeof mode === "string" && (MUSIC_MODES as readonly string[]).includes(mode)
    ? (mode as MusicMode)
    : DEFAULT_MUSIC_SETTINGS.musicMode;
}

function clampPerUser(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_MUSIC_SETTINGS.suggestionsPerUser;
  }
  return Math.min(10, Math.max(1, Math.round(value)));
}

/**
 * Read music settings from an admin event detail (route 76). The spec says
 * "the same fields appear in route 76", without saying where, so accept a
 * `musicSettings` object at the top level or on `event`, or flat fields on
 * `event`. Returns null when nothing is there.
 */
export function extractMusicSettings(detail: unknown): MusicSettings | null {
  if (!detail || typeof detail !== "object") return null;
  const root = detail as Record<string, unknown>;
  const event = (root.event && typeof root.event === "object"
    ? root.event
    : {}) as Record<string, unknown>;
  const candidate =
    (root.musicSettings as Partial<ApiMusicSettings> | undefined) ??
    (event.musicSettings as Partial<ApiMusicSettings> | undefined) ??
    ("musicMode" in event ? (event as Partial<ApiMusicSettings>) : undefined);
  if (!candidate || typeof candidate !== "object") return null;
  return mapMusicSettings(candidate);
}

export function mapMusicSettings(raw: Partial<ApiMusicSettings>): MusicSettings {
  return {
    musicMode: normalizeMusicMode(raw.musicMode),
    suggestionsCloseAt:
      typeof raw.suggestionsCloseAt === "string" ? raw.suggestionsCloseAt : null,
    suggestionsPerUser: clampPerUser(raw.suggestionsPerUser),
    votingRequiresTicket: raw.votingRequiresTicket === true,
  };
}

/**
 * Partial settings from the public music state (route 160). It has no
 * `votingRequiresTicket`, so that one falls back to the default.
 */
export function mapMusicStateToSettings(state: ApiEventMusicState): MusicSettings {
  return {
    musicMode: normalizeMusicMode(state.musicMode),
    suggestionsCloseAt: state.suggestions?.closesAt ?? null,
    suggestionsPerUser: clampPerUser(state.suggestions?.perUserLimit),
    votingRequiresTicket: DEFAULT_MUSIC_SETTINGS.votingRequiresTicket,
  };
}

function normalizeVoteListStatus(status: unknown): VoteListStatus {
  if (status === "open" || status === "closed") return status;
  return "draft";
}

function mapVoteListTrack(track: ApiVoteListTrack, index: number): VoteListTrack {
  return {
    trackId: track.trackId ?? `track-${index}`,
    title: track.title?.trim() ?? "—",
    artistName: track.artistName?.trim() ?? "",
    artworkUrl: track.artworkUrl ?? null,
    voteCount: typeof track.voteCount === "number" ? track.voteCount : 0,
    fromSuggestionId: track.fromSuggestionId ?? null,
    // Phase 5: absent on servers that don't send it yet (kept `undefined` so a poll doesn't wipe a local "played").
    ...(track.playedAt !== undefined ? { playedAt: typeof track.playedAt === "string" && track.playedAt ? track.playedAt : null } : {}),
  };
}

export function mapVoteList(row: ApiVoteList): VoteList | null {
  const id = row.voteListId ?? row.id;
  if (!id) return null;
  const tracks = (Array.isArray(row.items) ? row.items : [])
    .map(mapVoteListTrack)
    .sort((a, b) => b.voteCount - a.voteCount);
  return {
    id,
    title: row.title?.trim() ?? "",
    status: normalizeVoteListStatus(row.status),
    opensAt: row.opensAt ?? null,
    closesAt: row.closesAt ?? null,
    votesPerUser: typeof row.votesPerUser === "number" ? row.votesPerUser : 3,
    tracks,
  };
}

export function mapVoteLists(rows: readonly ApiVoteList[] | null | undefined): VoteList[] {
  return (rows ?? [])
    .map(mapVoteList)
    .filter((list): list is VoteList => list !== null);
}

export function mapVenueCode(raw: ApiVenueCode | null | undefined): VenueCode | null {
  if (!raw?.venueCode) return null;
  return { venueCode: raw.venueCode, rotatesAt: raw.rotatesAt ?? null };
}
