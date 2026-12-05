"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  TrackSourcePicker,
  type SuggestedTrack,
} from "@/components/music/TrackSourcePicker";
import type { VoteListInput } from "@/lib/actions/eventMusic";
import type { ApiDeezerTrackInput } from "@/lib/api/types";
import { translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import { isoToLocalInput, localInputToIso } from "@/lib/utils/datetimeLocal";
import type { VoteList } from "@/types";

/**
 * Create (route 177) or edit (route 178) a vote list. Tracks can only be
 * changed while the list is a draft; for an open list only the title and
 * limits are sent.
 */
export function VoteListForm({
  locale,
  suggestions,
  existing,
  submitting,
  error,
  onSubmit,
  onCancel,
}: {
  locale: Locale;
  suggestions: SuggestedTrack[];
  existing?: VoteList | null;
  submitting: boolean;
  error: string | null;
  onSubmit: (input: VoteListInput) => void;
  onCancel: () => void;
}) {
  const canEditTracks = !existing || existing.status === "draft";
  const [title, setTitle] = useState(existing?.title ?? translate(locale, "voteLists.defaultTitle"));
  const [votesPerUser, setVotesPerUser] = useState(existing?.votesPerUser ?? 3);
  const [closesAt, setClosesAt] = useState(isoToLocalInput(existing?.closesAt));
  const [keptTrackIds, setKeptTrackIds] = useState<string[]>(existing?.tracks.map((t) => t.trackId) ?? []);
  const [suggestionIds, setSuggestionIds] = useState<string[]>([]);
  const [deezerTracks, setDeezerTracks] = useState<ApiDeezerTrackInput[]>([]);

  const existingKeys = (existing?.tracks ?? [])
    .filter((t) => keptTrackIds.includes(t.trackId))
    .map((t) => `${t.title.trim().toLowerCase()}|${t.artistName.trim().toLowerCase()}`);
  const trackCount = keptTrackIds.length + suggestionIds.length + deezerTracks.length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const base = {
      title,
      votesPerUser,
      closesAt: localInputToIso(closesAt),
    };
    if (!canEditTracks) {
      onSubmit(base);
      return;
    }
    onSubmit({
      ...base,
      ...(existing ? { trackIds: keptTrackIds } : {}),
      fromSuggestionIds: suggestionIds,
      tracks: deezerTracks,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-gray-200 bg-gray-50/70 p-5">
      <div className="grid gap-4 md:grid-cols-3">
        <Input
          label={translate(locale, "voteLists.titleLabel")}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={120}
        />
        <Input
          label={translate(locale, "voteLists.votesPerUser")}
          type="number"
          min={1}
          max={20}
          value={votesPerUser}
          onChange={(e) => setVotesPerUser(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
        />
        <Input
          label={translate(locale, "voteLists.closesAt")}
          type="datetime-local"
          value={closesAt}
          onChange={(e) => setClosesAt(e.target.value)}
        />
      </div>

      {canEditTracks && existing && existing.tracks.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{translate(locale, "voteLists.currentTracks")}</p>
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
            {existing.tracks.map((track) => {
              const kept = keptTrackIds.includes(track.trackId);
              return (
                <li key={track.trackId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className={`truncate ${kept ? "text-gray-800" : "text-gray-400 line-through"}`}>
                    {track.title} — <span className="text-gray-500">{track.artistName}</span>
                  </span>
                  <button
                    type="button"
                    className="text-xs font-medium text-gray-600 hover:text-gray-900"
                    onClick={() =>
                      setKeptTrackIds((prev) =>
                        kept ? prev.filter((id) => id !== track.trackId) : [...prev, track.trackId],
                      )
                    }
                  >
                    {kept ? translate(locale, "common.remove") : translate(locale, "voteLists.keep")}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {canEditTracks ? (
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">{translate(locale, "voteLists.addTracks")}</p>
          <TrackSourcePicker
            locale={locale}
            suggestions={suggestions}
            selectedSuggestionIds={suggestionIds}
            onSuggestionIdsChange={setSuggestionIds}
            deezerTracks={deezerTracks}
            onDeezerTracksChange={setDeezerTracks}
            excludeKeys={existingKeys}
          />
        </div>
      ) : (
        <p className="text-sm text-gray-500">{translate(locale, "voteLists.tracksLocked")}</p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-gray-500">
          {trackCount} {translate(locale, "voteLists.tracksCount")}
        </p>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={submitting}>
            {translate(locale, "common.cancel")}
          </Button>
          <Button type="submit" size="sm" disabled={submitting || !title.trim() || (canEditTracks && !existing && trackCount === 0)}>
            {submitting
              ? translate(locale, "common.saving")
              : existing
                ? translate(locale, "common.save")
                : translate(locale, "voteLists.create")}
          </Button>
        </div>
      </div>
    </form>
  );
}
