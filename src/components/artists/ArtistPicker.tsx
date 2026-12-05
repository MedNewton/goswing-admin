"use client";

import { useEffect, useRef, useState } from "react";
import { PlusIcon, SearchIcon } from "@/components/icons";
import { ArtistAvatar } from "@/components/artists/ArtistAvatar";
import { ArtistForm, ARTIST_KIND_LABELS } from "@/components/artists/ArtistForm";
import { createArtistAction, searchArtistsAction, type ArtistFormInput } from "@/lib/actions/artists";
import { actionErrorMessage } from "@/lib/i18n/apiErrors";
import { translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import { normalizeArtistKind } from "@/lib/mappers/artists";
import type { Artist } from "@/types";

/**
 * Search (route 172) and get-or-create (route 173) an artist for a line-up.
 * Artists already in the line-up are shown but cannot be picked twice.
 */
export function ArtistPicker({
  locale,
  excludeIds,
  onPick,
}: {
  locale: Locale;
  excludeIds: string[];
  onPick: (artist: Artist) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Artist[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearchError(null);
      return;
    }
    const id = ++requestId.current;
    setSearching(true);
    const timer = setTimeout(() => {
      void searchArtistsAction(q).then((res) => {
        if (id !== requestId.current) return;
        setSearching(false);
        if (res.success) {
          setResults(res.artists);
          setSearchError(null);
        } else {
          setResults([]);
          setSearchError(actionErrorMessage(locale, res));
        }
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [query, locale]);

  const pick = (artist: Artist) => {
    onPick(artist);
    setQuery("");
    setResults([]);
    setNotice(null);
  };

  const handleCreate = (input: ArtistFormInput) => {
    setSaving(true);
    setCreateError(null);
    void createArtistAction(input).then((res) => {
      setSaving(false);
      if (!res.success) {
        setCreateError(actionErrorMessage(locale, res));
        return;
      }
      const artist: Artist = res.artist ?? {
        id: res.artistId,
        slug: null,
        name: input.name.trim(),
        kind: normalizeArtistKind(input.kind),
        avatarUrl: input.avatarUrl?.trim() ? input.avatarUrl.trim() : null,
        genres: [],
        city: input.city?.trim() ? input.city.trim() : null,
        followerCount: 0,
        isVerified: false,
        createdByOrganizerId: null,
        isClaimed: false,
        links: null,
        spotifyArtistId: null,
      };
      setCreating(false);
      pick(artist);
      if (!res.created) setNotice(translate(locale, "artists.existingReused"));
    });
  };

  const exactMatch = results.some((a) => a.name.toLowerCase() === query.trim().toLowerCase());

  return (
    <div className="space-y-3">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCreating(false);
          }}
          placeholder={translate(locale, "lineup.searchPlaceholder")}
          className="block w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
        />
      </div>

      {notice && <p className="text-sm text-sky-700">{notice}</p>}
      {searchError && <p className="text-sm text-red-600">{searchError}</p>}
      {searching && <p className="text-sm text-gray-400">{translate(locale, "common.loading")}</p>}

      {!creating && results.length > 0 && (
        <ul className="max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200 bg-white">
          {results.map((artist) => {
            const already = excludeIds.includes(artist.id);
            return (
              <li key={artist.id}>
                <button
                  type="button"
                  disabled={already}
                  onClick={() => pick(artist)}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ArtistAvatar artist={artist} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-gray-900">{artist.name}</span>
                    <span className="block truncate text-xs text-gray-500">
                      {translate(locale, ARTIST_KIND_LABELS[artist.kind])}
                      {artist.city ? ` • ${artist.city}` : ""}
                      {artist.genres.length > 0 ? ` • ${artist.genres.join(", ")}` : ""}
                    </span>
                  </span>
                  {already && (
                    <span className="text-xs text-gray-400">{translate(locale, "lineup.alreadyInLineup")}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!creating && query.trim().length >= 2 && !searching && !exactMatch && (
        <button
          type="button"
          onClick={() => {
            setCreating(true);
            setCreateError(null);
          }}
          className="inline-flex items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:border-gray-400 hover:bg-gray-50"
        >
          <PlusIcon className="h-4 w-4" />
          {translate(locale, "artists.createNamed").replace("{name}", query.trim())}
        </button>
      )}

      {creating && (
        <ArtistForm
          locale={locale}
          initialName={query.trim()}
          submitting={saving}
          error={createError}
          onSubmit={handleCreate}
          onCancel={() => setCreating(false)}
        />
      )}
    </div>
  );
}
