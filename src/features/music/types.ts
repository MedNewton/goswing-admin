import type { ApiDeezerTrackInput } from "@/lib/api/types";
import type { VoteList } from "@/types";

export type MusicMode = "both" | "suggest" | "vote" | "none";
export type DeezerTrack = ApiDeezerTrackInput;
export type { VoteList };

export type MusicEvent = {
  id: string;
  title: string;
  startsAt: string;
  venueName: string | null;
  /** From route 75 `musicMode` (Phase 5), else null until route 76 is read. */
  musicMode: MusicMode | null;
  isLive: boolean;
};

/** One row per track (route 108 `groupBy=track`, or grouped here from the per-suggestion list). */
export type SuggestionRow = {
  key: string;
  providerTrackId: string | null;
  title: string;
  artistName: string;
  albumTitle: string | null;
  artworkUrl: string | null;
  deezerLink: string | null;
  count: number;
  latestAt: string;
  suggestionIds: string[];
  inVoteList: boolean | null;
  savedInPlaylistIds: string[] | null;
};

export type PlaylistTrack = {
  id: string;
  providerTrackId: string | null;
  title: string;
  artistName: string;
  artworkUrl: string | null;
  source: "suggestion" | "manual";
};

export type Playlist = { id: string; name: string; tracks: PlaylistTrack[]; includesSuggestions: boolean };

/** Same song on both sides: Deezer id when both have one, else title + artist. */
export function sameTrack(a: { providerTrackId?: string | null; title: string; artistName: string }, b: { providerTrackId?: string | null; title: string; artistName: string }) {
  if (a.providerTrackId && b.providerTrackId) return a.providerTrackId === b.providerTrackId;
  const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  return n(a.title) === n(b.title) && n(a.artistName) === n(b.artistName);
}
