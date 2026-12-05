"use client";

import { useState, useTransition } from "react";
import { SettingsIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { MusicSettingsFields } from "@/components/music/MusicSettingsFields";
import { updateMusicSettingsAction } from "@/lib/actions/eventMusic";
import { actionErrorMessage } from "@/lib/i18n/apiErrors";
import { translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import { DEFAULT_MUSIC_SETTINGS } from "@/lib/mappers/eventMusic";
import type { MusicSettings } from "@/types";

/** Music settings with their own save (PATCH route 79 with only `musicSettings`). */
export function MusicSettingsCard({
  locale,
  eventId,
  initial,
  source,
}: {
  locale: Locale;
  eventId: string;
  initial: MusicSettings | null;
  source: "admin" | "public" | null;
}) {
  const [saved, setSaved] = useState<MusicSettings>(initial ?? DEFAULT_MUSIC_SETTINGS);
  const [value, setValue] = useState<MusicSettings>(saved);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();
  const dirty = JSON.stringify(value) !== JSON.stringify(saved);

  const save = () => {
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await updateMusicSettingsAction(eventId, value);
      if (!res.success) {
        setError(actionErrorMessage(locale, res));
        return;
      }
      setSaved(res.settings);
      setValue(res.settings);
      setSuccess(true);
    });
  };

  return (
    <section className="rounded-[2rem] border border-gray-200 bg-white p-6 shadow-lg shadow-gray-100">
      <div className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gray-950 text-white shadow-sm">
          <SettingsIcon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gray-500">
            {translate(locale, "musicSettings.eyebrow")}
          </p>
          <h2 className="mt-1 text-xl font-semibold text-gray-950">{translate(locale, "musicSettings.title")}</h2>
          <p className="mt-1 text-sm text-gray-500">{translate(locale, "musicSettings.description")}</p>
        </div>
      </div>

      {source === null && (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {translate(locale, "musicSettings.notLoaded")}
        </p>
      )}
      {source === "public" && (
        <p className="mt-4 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-800">
          {translate(locale, "musicSettings.partialLoaded")}
        </p>
      )}

      <div className="mt-6">
        <MusicSettingsFields
          locale={locale}
          value={value}
          onChange={(next) => {
            setValue(next);
            setSuccess(false);
          }}
        />
      </div>

      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {success && !dirty && (
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {translate(locale, "musicSettings.saved")}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <Button onClick={save} disabled={isPending || !dirty}>
          {isPending ? translate(locale, "common.saving") : translate(locale, "musicSettings.save")}
        </Button>
      </div>
    </section>
  );
}
