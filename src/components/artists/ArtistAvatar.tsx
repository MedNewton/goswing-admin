import Image from "next/image";
import type { Artist } from "@/types";

export function ArtistAvatar({ artist, size = 40 }: { artist: Pick<Artist, "name" | "avatarUrl">; size?: number }) {
  if (artist.avatarUrl) {
    return (
      <Image
        src={artist.avatarUrl}
        alt={artist.name}
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const initials = artist.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-semibold text-violet-700"
      style={{ width: size, height: size }}
    >
      {initials || "?"}
    </div>
  );
}
