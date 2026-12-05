"use client";

import { ChevronDownIcon } from "@/components/icons";
import { ArtistAvatar } from "@/components/artists/ArtistAvatar";
import { ARTIST_KIND_LABELS } from "@/components/artists/ArtistForm";
import { ArtistPicker } from "@/components/artists/ArtistPicker";
import { Toggle } from "@/components/ui/Toggle";
import { translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import type { LineupItemInput } from "@/lib/actions/artists";
import { isoToLocalInput, localInputToIso } from "@/lib/utils/datetimeLocal";
import type { Artist, LineupEntry } from "@/types";

/** Editable line-up row: set times are kept as datetime-local strings. */
export type LineupDraftRow = {
  artist: Artist;
  role: string;
  setStartsAt: string;
  setEndsAt: string;
  isHeadliner: boolean;
};

export function lineupToDraft(entries: LineupEntry[]): LineupDraftRow[] {
  return entries.map((e) => ({
    artist: e.artist,
    role: e.role ?? "",
    setStartsAt: isoToLocalInput(e.setStartsAt),
    setEndsAt: isoToLocalInput(e.setEndsAt),
    isHeadliner: e.isHeadliner,
  }));
}

/** Rows → the § L.1 `lineup` array (order = running order). */
export function draftToLineupInput(rows: LineupDraftRow[]): LineupItemInput[] {
  return rows.map((row) => ({
    artistId: row.artist.id,
    role: row.role.trim() || null,
    setStartsAt: localInputToIso(row.setStartsAt),
    setEndsAt: localInputToIso(row.setEndsAt),
    isHeadliner: row.isHeadliner,
  }));
}

/** First problem in the rows, as a translation key (null when valid). */
export function lineupDraftError(rows: LineupDraftRow[]): "lineup.errorSetTimes" | null {
  for (const row of rows) {
    const start = localInputToIso(row.setStartsAt);
    const end = localInputToIso(row.setEndsAt);
    if (start && end && start >= end) return "lineup.errorSetTimes";
  }
  return null;
}

const inputClass =
  "block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900";

/** Controlled line-up editor: used by the line-up page and the create-event form. */
export function LineupFields({
  locale,
  rows,
  onChange,
}: {
  locale: Locale;
  rows: LineupDraftRow[];
  onChange: (rows: LineupDraftRow[]) => void;
}) {
  const update = (index: number, patch: Partial<LineupDraftRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  };
  const remove = (index: number) => onChange(rows.filter((_, i) => i !== index));

  return (
    <div className="space-y-4">
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
          {translate(locale, "lineup.empty")}
        </p>
      ) : (
        <ol className="space-y-3">
          {rows.map((row, index) => (
            <li key={row.artist.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex flex-col items-center gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={translate(locale, "lineup.moveUp")}
                    className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                  >
                    <ChevronDownIcon className="h-4 w-4 rotate-180" />
                  </button>
                  <span className="text-xs font-semibold text-gray-400">{index + 1}</span>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === rows.length - 1}
                    aria-label={translate(locale, "lineup.moveDown")}
                    className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
                  >
                    <ChevronDownIcon className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <ArtistAvatar artist={row.artist} size={40} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-gray-900">{row.artist.name}</p>
                        <p className="truncate text-xs text-gray-500">
                          {translate(locale, ARTIST_KIND_LABELS[row.artist.kind])}
                          {row.artist.city ? ` • ${row.artist.city}` : ""}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="text-sm font-medium text-red-600 hover:text-red-700"
                    >
                      {translate(locale, "common.remove")}
                    </button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-gray-600">{translate(locale, "lineup.role")}</span>
                      <input
                        value={row.role}
                        onChange={(e) => update(index, { role: e.target.value })}
                        placeholder={translate(locale, "lineup.rolePlaceholder")}
                        maxLength={80}
                        className={inputClass}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-gray-600">{translate(locale, "lineup.setStart")}</span>
                      <input
                        type="datetime-local"
                        value={row.setStartsAt}
                        onChange={(e) => update(index, { setStartsAt: e.target.value })}
                        className={inputClass}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-medium text-gray-600">{translate(locale, "lineup.setEnd")}</span>
                      <input
                        type="datetime-local"
                        value={row.setEndsAt}
                        onChange={(e) => update(index, { setEndsAt: e.target.value })}
                        className={inputClass}
                      />
                    </label>
                  </div>
                  <div className="max-w-xs">
                    <Toggle
                      label={translate(locale, "lineup.headliner")}
                      checked={row.isHeadliner}
                      onChange={(checked) => update(index, { isHeadliner: checked })}
                    />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="rounded-2xl border border-gray-200 bg-gray-50/60 p-4">
        <p className="mb-2 text-sm font-medium text-gray-700">{translate(locale, "lineup.addArtist")}</p>
        <ArtistPicker
          locale={locale}
          excludeIds={rows.map((r) => r.artist.id)}
          onPick={(artist) =>
            onChange([...rows, { artist, role: "", setStartsAt: "", setEndsAt: "", isHeadliner: false }])
          }
        />
      </div>
    </div>
  );
}
