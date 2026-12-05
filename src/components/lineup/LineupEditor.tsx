"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { UsersIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import {
  LineupFields,
  draftToLineupInput,
  lineupDraftError,
  lineupToDraft,
  type LineupDraftRow,
} from "@/components/lineup/LineupFields";
import { saveLineupAction } from "@/lib/actions/artists";
import { actionErrorMessage } from "@/lib/i18n/apiErrors";
import { getClientLocale, translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import type { LineupEntry } from "@/types";

/** Line-up page body: edit, reorder and save the whole line-up (route 175). */
export function LineupEditor({
  eventId,
  initialLineup,
  loadError,
}: {
  eventId: string;
  initialLineup: LineupEntry[];
  loadError: boolean;
}) {
  const [locale, setLocale] = useState<Locale>("fr");
  useEffect(() => { setLocale(getClientLocale()); }, []);

  const [saved, setSaved] = useState<LineupDraftRow[]>(() => lineupToDraft(initialLineup));
  const [rows, setRows] = useState<LineupDraftRow[]>(saved);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  const dirty = useMemo(
    () => JSON.stringify(draftToLineupInput(rows)) !== JSON.stringify(draftToLineupInput(saved)),
    [rows, saved],
  );

  const handleSave = () => {
    const invalid = lineupDraftError(rows);
    if (invalid) {
      setError(translate(locale, invalid));
      return;
    }
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      const res = await saveLineupAction(eventId, draftToLineupInput(rows));
      if (!res.success) {
        setError(actionErrorMessage(locale, res));
        return;
      }
      // Keep the local rows when the server answers without items.
      const next = res.lineup.length > 0 || rows.length === 0 ? lineupToDraft(res.lineup) : rows;
      setSaved(next);
      setRows(next);
      setSuccess(true);
    });
  };

  return (
    <section className="rounded-[2rem] border border-gray-200 bg-white p-6 shadow-lg shadow-gray-100">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gray-950 text-white shadow-sm">
            <UsersIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gray-500">
              {translate(locale, "lineup.eyebrow")}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-gray-950">{translate(locale, "lineup.title")}</h2>
            <p className="mt-1 text-sm text-gray-500">{translate(locale, "lineup.description")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <Button variant="ghost" size="sm" onClick={() => setRows(saved)} disabled={isPending}>
              {translate(locale, "lineup.discard")}
            </Button>
          )}
          <Button onClick={handleSave} disabled={isPending || !dirty}>
            {isPending ? translate(locale, "common.saving") : translate(locale, "lineup.save")}
          </Button>
        </div>
      </div>

      {loadError && (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {translate(locale, "lineup.loadError")}
        </p>
      )}
      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {success && !dirty && (
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {translate(locale, "lineup.saved")}
        </p>
      )}

      <div className="mt-6">
        <LineupFields
          locale={locale}
          rows={rows}
          onChange={(next) => {
            setRows(next);
            setSuccess(false);
          }}
        />
      </div>
    </section>
  );
}
