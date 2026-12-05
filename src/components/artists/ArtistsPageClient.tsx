"use client";

import { useEffect, useRef, useState } from "react";
import { PlusIcon, SearchIcon } from "@/components/icons";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ArtistAvatar } from "@/components/artists/ArtistAvatar";
import { ArtistForm, ARTIST_KIND_LABELS } from "@/components/artists/ArtistForm";
import {
  createArtistAction,
  searchArtistsAction,
  updateArtistAction,
  type ArtistFormInput,
} from "@/lib/actions/artists";
import { actionErrorMessage } from "@/lib/i18n/apiErrors";
import { getClientLocale, translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import type { Artist } from "@/types";

/**
 * Artist directory (route 172, global) with get-or-create (173) and edit
 * (174: only artists this organizer created and nobody has claimed).
 */
export function ArtistsPageClient({
  initialArtists,
  initialError,
  organizerId,
}: {
  initialArtists: Artist[];
  initialError: string | null;
  organizerId: string | null;
}) {
  const [locale, setLocale] = useState<Locale>("fr");
  useEffect(() => { setLocale(getClientLocale()); }, []);

  const [artists, setArtists] = useState<Artist[]>(initialArtists);
  const [error, setError] = useState<string | null>(initialError);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Artist | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const firstRun = useRef(true);
  const requestId = useRef(0);

  const runSearch = (q: string) => {
    const id = ++requestId.current;
    setLoading(true);
    void searchArtistsAction(q).then((res) => {
      if (id !== requestId.current) return;
      setLoading(false);
      if (res.success) {
        setArtists(res.artists);
        setError(null);
      } else {
        setError(actionErrorMessage(locale, res));
      }
    });
  };

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = setTimeout(() => runSearch(query), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const canEdit = (artist: Artist) =>
    !artist.isClaimed && organizerId !== null && artist.createdByOrganizerId === organizerId;

  const submit = (input: ArtistFormInput) => {
    setSaving(true);
    setFormError(null);
    setNotice(null);
    const editingArtist = editing !== "new" ? editing : null;
    const request = editingArtist
      ? updateArtistAction(editingArtist.id, input)
      : createArtistAction(input);
    void request.then((res) => {
      setSaving(false);
      if (!res.success) {
        setFormError(
          actionErrorMessage(locale, res, editingArtist ? { "status:403": "artists.errorNotEditable" } : {}),
        );
        return;
      }
      if ("created" in res && !res.created) setNotice(translate(locale, "artists.existingReused"));
      else setNotice(translate(locale, editingArtist ? "artists.updated" : "artists.created"));
      setEditing(null);
      runSearch(editingArtist ? query : input.name);
      if (!editingArtist) setQuery(input.name);
    });
  };

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-gray-200 bg-white p-6 shadow-lg shadow-gray-100">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={translate(locale, "artists.searchPlaceholder")}
              className="block w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            />
          </div>
          {editing === null && (
            <Button onClick={() => { setEditing("new"); setFormError(null); }}>
              <PlusIcon className="h-4 w-4" />
              {translate(locale, "artists.new")}
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs text-gray-500">{translate(locale, "artists.globalHint")}</p>

        {notice && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}

        {editing !== null && (
          <div className="mt-6">
            <ArtistForm
              key={editing === "new" ? "new" : editing.id}
              locale={locale}
              initialName={editing === "new" ? query.trim() : ""}
              artist={editing === "new" ? null : editing}
              submitting={saving}
              error={formError}
              onSubmit={submit}
              onCancel={() => setEditing(null)}
            />
          </div>
        )}
      </section>

      <section className="rounded-[2rem] border border-gray-200 bg-white shadow-lg shadow-gray-100">
        {error && <p className="mx-6 mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {loading && <p className="px-6 pt-4 text-sm text-gray-400">{translate(locale, "common.loading")}</p>}
        {artists.length === 0 && !loading ? (
          <p className="px-6 py-12 text-center text-sm text-gray-500">{translate(locale, "artists.empty")}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {artists.map((artist) => (
              <li key={artist.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <ArtistAvatar artist={artist} size={44} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-gray-900">
                      <span className="truncate">{artist.name}</span>
                      {artist.isVerified && <Badge variant="info">{translate(locale, "common.verified")}</Badge>}
                      {artist.isClaimed && <Badge variant="secondary">{translate(locale, "artists.claimed")}</Badge>}
                    </p>
                    <p className="truncate text-sm text-gray-500">
                      {translate(locale, ARTIST_KIND_LABELS[artist.kind])}
                      {artist.city ? ` • ${artist.city}` : ""}
                      {artist.genres.length > 0 ? ` • ${artist.genres.join(", ")}` : ""}
                    </p>
                    <p className="text-xs text-gray-400">
                      {artist.followerCount.toLocaleString()} {translate(locale, "artists.followers")}
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  {canEdit(artist) ? (
                    <Button size="sm" variant="outline" onClick={() => { setEditing(artist); setFormError(null); }}>
                      {translate(locale, "common.edit")}
                    </Button>
                  ) : (
                    <span className="text-xs text-gray-400">
                      {artist.isClaimed
                        ? translate(locale, "artists.lockedClaimed")
                        : translate(locale, "artists.lockedOtherOrganizer")}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
