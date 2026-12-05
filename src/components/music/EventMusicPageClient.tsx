"use client";

import { useEffect, useState } from "react";
import { MusicIcon } from "@/components/icons";
import { MusicSettingsCard } from "@/components/music/MusicSettingsCard";
import { VenueCodePanel } from "@/components/music/VenueCodePanel";
import { VoteListsManager } from "@/components/music/VoteListsManager";
import { getClientLocale, translate } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n";
import type { MusicSettings, Song, VenueCode, VoteList } from "@/types";

type LoadFailure = { code: string; status: number; error: string } | null;

function failureText(locale: Locale, failure: LoadFailure): string | null {
  if (!failure) return null;
  if (failure.status === 403) return translate(locale, "apiError.forbidden");
  return failure.error || translate(locale, "apiError.generic");
}

/** Music & voting screen: settings, vote lists, venue code. */
export function EventMusicPageClient({
  eventId,
  settings,
  settingsSource,
  voteLists,
  voteListsError,
  venueCode,
  venueCodeError,
  songs,
}: {
  eventId: string;
  settings: MusicSettings | null;
  settingsSource: "admin" | "public" | null;
  voteLists: VoteList[];
  voteListsError: LoadFailure;
  venueCode: VenueCode | null;
  venueCodeError: LoadFailure;
  songs: Song[];
}) {
  const [locale, setLocale] = useState<Locale>("fr");
  useEffect(() => { setLocale(getClientLocale()); }, []);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
      <div className="space-y-6">
        <VoteListsManager
          locale={locale}
          eventId={eventId}
          initialVoteLists={voteLists}
          initialError={failureText(locale, voteListsError)}
          songs={songs}
        />
      </div>
      <div className="space-y-6">
        <section className="rounded-[2rem] border border-gray-200 bg-white p-6 shadow-lg shadow-gray-100">
          <div className="mb-4 flex items-center gap-2">
            <MusicIcon className="h-5 w-5 text-gray-500" />
            <h2 className="text-lg font-semibold text-gray-950">{translate(locale, "venueCode.title")}</h2>
          </div>
          <p className="mb-4 text-sm text-gray-500">{translate(locale, "venueCode.description")}</p>
          <VenueCodePanel
            eventId={eventId}
            initial={venueCode}
            initialError={failureText(locale, venueCodeError)}
          />
        </section>
        <MusicSettingsCard locale={locale} eventId={eventId} initial={settings} source={settingsSource} />
      </div>
    </div>
  );
}
