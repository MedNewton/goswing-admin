import { MainLayout } from "@/components/layout/MainLayout";
import { ArtistsPageClient } from "@/components/artists/ArtistsPageClient";
import { isApiError } from "@/lib/api/client";
import { EVENT_SCREEN_ROLES, resolveRoleAccess } from "@/lib/auth/requireAdmin";
import { searchArtists } from "@/lib/data/artists";
import { getAdminContext } from "@/lib/data/role";
import { getLocale, t } from "@/lib/i18n";
import type { Artist } from "@/types";

export const dynamic = "force-dynamic";

/** Artists (routes 172–174) — roles admin and dj. */
export default async function ArtistsPage() {
  const { denied } = await resolveRoleAccess(EVENT_SCREEN_ROLES.artists);
  if (denied) return denied;
  const locale = await getLocale();

  let artists: Artist[] = [];
  let error: string | null = null;
  const [context] = await Promise.all([
    getAdminContext(),
    searchArtists(undefined, 50).then(
      (items) => { artists = items; },
      (err: unknown) => {
        error =
          isApiError(err) && err.status === 403
            ? t(locale, "apiError.forbidden")
            : err instanceof Error
              ? err.message
              : t(locale, "apiError.generic");
      },
    ),
  ]);

  return (
    <MainLayout>
      <h1 className="text-2xl font-semibold text-gray-900">{t(locale, "artists.pageTitle")}</h1>
      <p className="mb-6 mt-1 text-sm text-gray-500">{t(locale, "artists.pageDescription")}</p>
      <ArtistsPageClient
        initialArtists={artists}
        initialError={error}
        organizerId={context?.organizer?.id ?? null}
      />
    </MainLayout>
  );
}
