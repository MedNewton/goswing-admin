import { MainLayout } from "@/components/layout/MainLayout";
import { EventPickerList } from "@/components/eventOps/EventPickerList";
import { MusicPageClient } from "@/components/music/MusicPageClient";
import { getManageableEvents } from "@/lib/data/eventContext";
import { getSongSuggestions } from "@/lib/data/music";
import { getLocale, t } from "@/lib/i18n";
import type { EventHeader } from "@/types";

export const dynamic = "force-dynamic";

/** How many events the "line-up & live voting" list shows (upcoming first). */
const EVENT_LIST_LIMIT = 8;

export default async function MusicPage() {
  const locale = await getLocale();
  let songs: Awaited<ReturnType<typeof getSongSuggestions>> = [];
  let events: EventHeader[] = [];

  await Promise.all([
    getSongSuggestions().then(
      (items) => { songs = items; },
      () => { /* Will show empty state */ },
    ),
    getManageableEvents().then(
      (items) => { events = items.slice(0, EVENT_LIST_LIMIT); },
      () => { /* No event list */ },
    ),
  ]);

  return (
    <MainLayout>
      <h1 className="mb-6 text-2xl font-semibold text-gray-900">{t(locale, "musicPage.title")}</h1>
      <section className="mb-6 rounded-[2rem] border border-gray-200 bg-white shadow-lg shadow-gray-100">
        <div className="border-b border-gray-100 px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gray-500">
            {t(locale, "musicPage.manageEyebrow")}
          </p>
          <h2 className="mt-1 text-xl font-semibold text-gray-950">{t(locale, "musicPage.manageTitle")}</h2>
          <p className="mt-1 text-sm text-gray-500">{t(locale, "musicPage.manageDesc")}</p>
        </div>
        <EventPickerList
          locale={locale}
          events={events}
          links={[
            { label: "eventNav.lineup", href: (id) => `/events/${id}/lineup` },
            { label: "eventNav.music", href: (id) => `/events/${id}/music` },
          ]}
          emptyKey="eventPicker.empty"
        />
      </section>
      <MusicPageClient songs={songs} />
    </MainLayout>
  );
}
