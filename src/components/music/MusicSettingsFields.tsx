"use client";

import { Toggle } from "@/components/ui/Toggle";
import { translate } from "@/lib/i18n/client";
import type { Locale, TranslationKey } from "@/lib/i18n";
import { MUSIC_MODES } from "@/lib/mappers/eventMusic";
import { isoToLocalInput, localInputToIso } from "@/lib/utils/datetimeLocal";
import type { MusicMode, MusicSettings } from "@/types";

export const MUSIC_MODE_LABELS: Record<MusicMode, { label: TranslationKey; hint: TranslationKey }> = {
  both: { label: "musicSettings.mode.both", hint: "musicSettings.mode.bothHint" },
  suggest: { label: "musicSettings.mode.suggest", hint: "musicSettings.mode.suggestHint" },
  vote: { label: "musicSettings.mode.vote", hint: "musicSettings.mode.voteHint" },
  none: { label: "musicSettings.mode.none", hint: "musicSettings.mode.noneHint" },
};

const selectClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 shadow-sm focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900";

/**
 * Controlled music settings (§ J.1): mode, suggestion cut-off, per-user
 * limit, walk-in voting. Used by the event create/edit forms and the music
 * page (where the `dj` role can save them).
 */
export function MusicSettingsFields({
  locale,
  value,
  onChange,
}: {
  locale: Locale;
  value: MusicSettings;
  onChange: (next: MusicSettings) => void;
}) {
  const suggestionsOn = value.musicMode === "both" || value.musicMode === "suggest";
  const votingOn = value.musicMode === "both" || value.musicMode === "vote";

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-gray-200 bg-white/80 p-5">
        <label className="mb-1.5 block text-sm font-medium text-gray-700">
          {translate(locale, "musicSettings.modeLabel")}
        </label>
        <select
          value={value.musicMode}
          onChange={(e) => onChange({ ...value, musicMode: e.target.value as MusicMode })}
          className={selectClass}
        >
          {MUSIC_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {translate(locale, MUSIC_MODE_LABELS[mode].label)}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-gray-500">{translate(locale, MUSIC_MODE_LABELS[value.musicMode].hint)}</p>
      </div>

      {suggestionsOn && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-gray-200 bg-white/80 p-5">
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              {translate(locale, "musicSettings.closeAt")}
            </label>
            <input
              type="datetime-local"
              value={isoToLocalInput(value.suggestionsCloseAt)}
              onChange={(e) => onChange({ ...value, suggestionsCloseAt: localInputToIso(e.target.value) })}
              className={selectClass}
            />
            <p className="mt-1 text-xs text-gray-500">{translate(locale, "musicSettings.closeAtHint")}</p>
          </div>
          <div className="rounded-3xl border border-gray-200 bg-white/80 p-5">
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              {translate(locale, "musicSettings.perUser")}
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={value.suggestionsPerUser}
              onChange={(e) => {
                const n = Number(e.target.value);
                onChange({
                  ...value,
                  suggestionsPerUser: Number.isFinite(n) ? Math.min(10, Math.max(1, Math.round(n))) : 1,
                });
              }}
              className={selectClass}
            />
            <p className="mt-1 text-xs text-gray-500">{translate(locale, "musicSettings.perUserHint")}</p>
          </div>
        </div>
      )}

      {votingOn && (
        <div className="rounded-3xl border border-gray-200 bg-white/80 p-5">
          <Toggle
            label={translate(locale, "musicSettings.requiresTicket")}
            checked={value.votingRequiresTicket}
            onChange={(checked) => onChange({ ...value, votingRequiresTicket: checked })}
          />
          <p className="mt-1 text-xs text-gray-500">
            {translate(
              locale,
              value.votingRequiresTicket
                ? "musicSettings.requiresTicketOnHint"
                : "musicSettings.requiresTicketOffHint",
            )}
          </p>
        </div>
      )}
    </div>
  );
}
