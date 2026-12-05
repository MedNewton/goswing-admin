"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { fetchMusicGenresAction, type ArtistFormInput, type GenreOption } from "@/lib/actions/artists";
import { translate } from "@/lib/i18n/client";
import type { Locale, TranslationKey } from "@/lib/i18n";
import { ARTIST_KINDS } from "@/lib/mappers/artists";
import type { Artist, ArtistKind } from "@/types";

export const ARTIST_KIND_LABELS: Record<ArtistKind, TranslationKey> = {
  dj: "artists.kind.dj",
  band: "artists.kind.band",
  live_act: "artists.kind.live_act",
  singer: "artists.kind.singer",
  other: "artists.kind.other",
};

const MAX_GENRES = 5;

let genresCache: Promise<GenreOption[]> | null = null;
function loadGenres(): Promise<GenreOption[]> {
  genresCache ??= fetchMusicGenresAction().catch(() => []);
  return genresCache;
}

/**
 * Create / edit form for an artist (routes 173–174). `genres` are sent as
 * music_style tag ids; when editing, the card only carries genre labels, so
 * they are matched back to tag ids by label.
 */
export function ArtistForm({
  locale,
  initialName = "",
  artist,
  submitting,
  error,
  onSubmit,
  onCancel,
}: {
  locale: Locale;
  initialName?: string;
  artist?: Artist | null;
  submitting: boolean;
  error: string | null;
  onSubmit: (input: ArtistFormInput) => void;
  onCancel: () => void;
}) {
  const [genres, setGenres] = useState<GenreOption[]>([]);
  const [name, setName] = useState(artist?.name ?? initialName);
  const [kind, setKind] = useState<ArtistKind>(artist?.kind ?? "dj");
  const [city, setCity] = useState(artist?.city ?? "");
  const [avatarUrl, setAvatarUrl] = useState(artist?.avatarUrl ?? "");
  const [spotifyArtistId, setSpotifyArtistId] = useState(artist?.spotifyArtistId ?? "");
  const [spotifyUrl, setSpotifyUrl] = useState(artist?.links?.spotifyUrl ?? "");
  const [soundcloudUrl, setSoundcloudUrl] = useState(artist?.links?.soundcloudUrl ?? "");
  const [instagramHandle, setInstagramHandle] = useState(artist?.links?.instagramHandle ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(artist?.links?.websiteUrl ?? "");
  const [genreIds, setGenreIds] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    void loadGenres().then((options) => {
      if (cancelled) return;
      setGenres(options);
      if (artist?.genres.length) {
        const wanted = new Set(artist.genres.map((g) => g.toLowerCase()));
        setGenreIds(options.filter((o) => wanted.has(o.label.toLowerCase())).map((o) => o.id));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [artist]);

  const toggleGenre = (id: string) => {
    setGenreIds((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : prev.length >= MAX_GENRES ? prev : [...prev, id],
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      kind,
      genres: genreIds,
      city,
      avatarUrl,
      spotifyArtistId,
      links: {
        spotifyUrl,
        // Keep links the form does not edit.
        appleMusicUrl: artist?.links?.appleMusicUrl ?? "",
        youtubeUrl: artist?.links?.youtubeUrl ?? "",
        soundcloudUrl,
        instagramHandle,
        websiteUrl,
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-gray-200 bg-gray-50 p-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label={translate(locale, "artists.form.name")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={120}
        />
        <Select
          label={translate(locale, "artists.form.kind")}
          value={kind}
          onChange={(e) => setKind(e.target.value as ArtistKind)}
          options={ARTIST_KINDS.map((k) => ({ value: k, label: translate(locale, ARTIST_KIND_LABELS[k]) }))}
        />
        <Input
          label={translate(locale, "artists.form.city")}
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
        <Input
          label={translate(locale, "artists.form.avatarUrl")}
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
          placeholder="https://"
          type="url"
        />
      </div>

      <div>
        <p className="mb-1.5 text-sm font-medium text-gray-700">
          {translate(locale, "artists.form.genres")}{" "}
          <span className="font-normal text-gray-400">({genreIds.length}/{MAX_GENRES})</span>
        </p>
        {genres.length === 0 ? (
          <p className="text-sm text-gray-400">{translate(locale, "artists.form.noGenres")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {genres.map((g) => {
              const selected = genreIds.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => toggleGenre(g.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? "border-violet-300 bg-violet-100 text-violet-800"
                      : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <details className="rounded-xl border border-gray-200 bg-white p-3">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">
          {translate(locale, "artists.form.links")}
        </summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <Input label="Spotify URL" value={spotifyUrl} onChange={(e) => setSpotifyUrl(e.target.value)} type="url" placeholder="https://open.spotify.com/artist/…" />
          <Input label={translate(locale, "artists.form.spotifyId")} value={spotifyArtistId} onChange={(e) => setSpotifyArtistId(e.target.value)} />
          <Input label="SoundCloud URL" value={soundcloudUrl} onChange={(e) => setSoundcloudUrl(e.target.value)} type="url" placeholder="https://soundcloud.com/…" />
          <Input label="Instagram" value={instagramHandle} onChange={(e) => setInstagramHandle(e.target.value)} placeholder="@handle" />
          <Input label={translate(locale, "artists.form.website")} value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} type="url" placeholder="https://" />
        </div>
      </details>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={submitting}>
          {translate(locale, "common.cancel")}
        </Button>
        <Button type="submit" size="sm" disabled={submitting || !name.trim()}>
          {submitting
            ? translate(locale, "common.saving")
            : artist
              ? translate(locale, "common.save")
              : translate(locale, "artists.form.create")}
        </Button>
      </div>
    </form>
  );
}
