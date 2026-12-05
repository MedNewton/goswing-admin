"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { MusicIcon, PlusIcon, SearchIcon } from "@/components/icons";
import { searchDeezerTracksAction } from "@/lib/actions/eventMusic";
import { actionErrorMessage } from "@/lib/i18n/apiErrors";
import { translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import type { ApiDeezerTrackInput } from "@/lib/api/types";
import type { Song } from "@/types";

/** One track as suggested by the crowd (suggestions grouped per track). */
export type SuggestedTrack = {
  key: string;
  suggestionId: string;
  title: string;
  artist: string;
  artworkUrl: string | null;
  count: number;
};

/**
 * Group per-user suggestions (route 108) into tracks. `suggestionCount`
 * (Phase 4 EXT) wins over the local row count when the server sends it.
 */
export function groupSuggestions(songs: Song[]): SuggestedTrack[] {
  const groups = new Map<string, SuggestedTrack>();
  for (const song of songs) {
    const key = `${song.title.trim().toLowerCase()}|${song.artist.trim().toLowerCase()}`;
    const existing = groups.get(key);
    if (existing) {
      existing.count = Math.max(existing.count + 1, song.suggestionCount ?? 0);
    } else {
      groups.set(key, {
        key,
        suggestionId: song.id,
        title: song.title,
        artist: song.artist,
        artworkUrl: song.artworkUrl ?? null,
        count: Math.max(1, song.suggestionCount ?? 0),
      });
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

function Artwork({ url, alt }: { url: string | null; alt: string }) {
  return url ? (
    <Image src={url} alt={alt} width={36} height={36} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
  ) : (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
      <MusicIcon className="h-4 w-4" />
    </div>
  );
}

/**
 * Pick tracks for a vote list: from the event's suggestions
 * (`fromSuggestionIds`) or straight from Deezer (`tracks`).
 */
export function TrackSourcePicker({
  locale,
  suggestions,
  selectedSuggestionIds,
  onSuggestionIdsChange,
  deezerTracks,
  onDeezerTracksChange,
  excludeKeys = [],
}: {
  locale: Locale;
  suggestions: SuggestedTrack[];
  selectedSuggestionIds: string[];
  onSuggestionIdsChange: (ids: string[]) => void;
  deezerTracks: ApiDeezerTrackInput[];
  onDeezerTracksChange: (tracks: ApiDeezerTrackInput[]) => void;
  /** "title|artist" keys already on the list (hidden from the pickers). */
  excludeKeys?: string[];
}) {
  const [tab, setTab] = useState<"suggestions" | "deezer">(suggestions.length > 0 ? "suggestions" : "deezer");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ApiDeezerTrackInput[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const available = useMemo(
    () => suggestions.filter((s) => !excludeKeys.includes(s.key)),
    [suggestions, excludeKeys],
  );

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const id = ++requestId.current;
    setSearching(true);
    const timer = setTimeout(() => {
      void searchDeezerTracksAction(q).then((res) => {
        if (id !== requestId.current) return;
        setSearching(false);
        if (res.success) {
          setResults(res.tracks);
          setError(null);
        } else {
          setError(actionErrorMessage(locale, res));
        }
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [query, locale]);

  const toggleSuggestion = (id: string) =>
    onSuggestionIdsChange(
      selectedSuggestionIds.includes(id)
        ? selectedSuggestionIds.filter((s) => s !== id)
        : [...selectedSuggestionIds, id],
    );

  const tabClass = (active: boolean) =>
    `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
      active ? "bg-white text-gray-900 shadow-sm" : "text-gray-600 hover:text-gray-900"
    }`;

  return (
    <div className="space-y-3">
      <div className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1">
        <button type="button" className={tabClass(tab === "suggestions")} onClick={() => setTab("suggestions")}>
          {translate(locale, "voteLists.fromSuggestions")} ({available.length})
        </button>
        <button type="button" className={tabClass(tab === "deezer")} onClick={() => setTab("deezer")}>
          {translate(locale, "voteLists.searchDeezer")}
        </button>
      </div>

      {tab === "suggestions" ? (
        available.length === 0 ? (
          <p className="text-sm text-gray-500">{translate(locale, "voteLists.noSuggestions")}</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-3 text-sm">
              <button
                type="button"
                className="font-medium text-gray-700 hover:text-gray-900"
                onClick={() => onSuggestionIdsChange(available.slice(0, 10).map((s) => s.suggestionId))}
              >
                {translate(locale, "voteLists.selectTop10")}
              </button>
              {selectedSuggestionIds.length > 0 && (
                <button
                  type="button"
                  className="font-medium text-gray-500 hover:text-gray-900"
                  onClick={() => onSuggestionIdsChange([])}
                >
                  {translate(locale, "voteLists.clearSelection")}
                </button>
              )}
            </div>
            <ul className="max-h-80 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-white">
              {available.map((s) => (
                <li key={s.key}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-gray-50">
                    <input
                      type="checkbox"
                      checked={selectedSuggestionIds.includes(s.suggestionId)}
                      onChange={() => toggleSuggestion(s.suggestionId)}
                      className="h-4 w-4 rounded border-gray-300"
                    />
                    <Artwork url={s.artworkUrl} alt={s.title} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-gray-900">{s.title}</span>
                      <span className="block truncate text-xs text-gray-500">{s.artist}</span>
                    </span>
                    <span
                      className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-700"
                      title={translate(locale, "voteLists.suggestedBy")}
                    >
                      ×{s.count}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={translate(locale, "voteLists.deezerPlaceholder")}
              className="block w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            />
          </div>
          {searching && <p className="text-sm text-gray-400">{translate(locale, "common.loading")}</p>}
          {error && <p className="text-sm text-red-600">{error}</p>}
          {results.length > 0 && (
            <ul className="max-h-64 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-white">
              {results.map((track) => {
                const added = deezerTracks.some((t) => t.deezerTrackId === track.deezerTrackId);
                return (
                  <li key={track.deezerTrackId} className="flex items-center gap-3 px-3 py-2">
                    <Artwork url={track.artworkUrl} alt={track.trackTitle} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-gray-900">{track.trackTitle}</span>
                      <span className="block truncate text-xs text-gray-500">{track.artistName}</span>
                    </span>
                    <button
                      type="button"
                      disabled={added}
                      onClick={() => onDeezerTracksChange([...deezerTracks, track])}
                      className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                    >
                      <PlusIcon className="h-3 w-3" />
                      {added ? translate(locale, "voteLists.added") : translate(locale, "voteLists.add")}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {deezerTracks.length > 0 && (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
            {translate(locale, "voteLists.addedFromDeezer")}
          </p>
          <ul className="space-y-1">
            {deezerTracks.map((track) => (
              <li key={track.deezerTrackId} className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate text-gray-800">
                  {track.trackTitle} — <span className="text-gray-500">{track.artistName}</span>
                </span>
                <button
                  type="button"
                  className="text-xs font-medium text-red-600 hover:text-red-700"
                  onClick={() =>
                    onDeezerTracksChange(deezerTracks.filter((t) => t.deezerTrackId !== track.deezerTrackId))
                  }
                >
                  {translate(locale, "common.remove")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
