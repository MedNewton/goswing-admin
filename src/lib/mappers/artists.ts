// Phase 4 § F / § L.4–L.5: artists and line-ups. Defensive on purpose — the
// routes are new, so any field may be null or missing.

import type {
  ApiAdminArtist,
  ApiArtistLinks,
  ApiLineupItem,
  ApiLineupResponse,
} from "@/lib/api/types";
import type { Artist, ArtistKind, ArtistLinks, LineupEntry } from "@/types";

export const ARTIST_KINDS: readonly ArtistKind[] = [
  "dj",
  "band",
  "live_act",
  "singer",
  "other",
];

export function normalizeArtistKind(kind: string | null | undefined): ArtistKind {
  const lower = (kind ?? "").toLowerCase();
  return (ARTIST_KINDS as readonly string[]).includes(lower)
    ? (lower as ArtistKind)
    : "other";
}

function mapLinks(links: ApiArtistLinks | null | undefined): ArtistLinks | null {
  if (!links) return null;
  return {
    spotifyUrl: links.spotifyUrl ?? null,
    appleMusicUrl: links.appleMusicUrl ?? null,
    soundcloudUrl: links.soundcloudUrl ?? null,
    youtubeUrl: links.youtubeUrl ?? null,
    instagramHandle: links.instagramHandle ?? null,
    websiteUrl: links.websiteUrl ?? null,
  };
}

export function mapArtist(row: ApiAdminArtist): Artist {
  return {
    id: row.id,
    slug: row.slug ?? null,
    name: row.name?.trim() ?? "—",
    kind: normalizeArtistKind(row.kind),
    avatarUrl: row.avatarUrl ?? null,
    genres: Array.isArray(row.genres) ? row.genres.filter(Boolean) : [],
    city: row.city ?? null,
    followerCount: typeof row.followerCount === "number" ? row.followerCount : 0,
    isVerified: row.isVerified === true,
    createdByOrganizerId: row.createdByOrganizerId ?? null,
    isClaimed: row.isClaimed === true || Boolean(row.claimedByUserId),
    links: mapLinks(row.links),
    spotifyArtistId: row.spotifyArtistId ?? null,
  };
}

export function mapArtists(rows: readonly ApiAdminArtist[] | null | undefined): Artist[] {
  return (rows ?? []).filter((r) => r && typeof r.id === "string").map(mapArtist);
}

export function mapLineupItem(item: ApiLineupItem, index: number): LineupEntry | null {
  if (!item.artist || typeof item.artist.id !== "string") return null;
  return {
    artist: mapArtist(item.artist),
    role: item.role ?? null,
    setStartsAt: item.setStartsAt ?? null,
    setEndsAt: item.setEndsAt ?? null,
    isHeadliner: item.isHeadliner === true,
    sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : index,
  };
}

/** Map route 141 / 175 responses; sorted by sortOrder, then setStartsAt (§ F.5). */
export function mapLineup(response: ApiLineupResponse | null | undefined): LineupEntry[] {
  const items = Array.isArray(response?.items) ? response.items : [];
  return items
    .map(mapLineupItem)
    .filter((entry): entry is LineupEntry => entry !== null)
    .sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return (a.setStartsAt ?? "").localeCompare(b.setStartsAt ?? "");
    });
}
