import { getT } from "@/i18n/server";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import type { ReadyWorkspace } from "@/workspace/guards";
import { VENUE_TYPES, type VenueTypeKey } from "../wizard/model";
import type { Setup } from "./data";

/** Guest-facing summary of the partner page, from route 231 `preview` (fallback: the workspace partner). */
export async function PagePreview({ ws, preview, size = "sm", footer }: { ws: ReadyWorkspace; preview: Setup["preview"]; size?: "sm" | "lg"; footer?: React.ReactNode }) {
  const [t, to] = await Promise.all([getT("wsPending"), getT("onboarding")]);
  const venue = (preview?.partnerType ?? ws.partner.partnerType) === "venue";
  const name = preview?.name ?? ws.partner.name;
  const logo = preview?.logoUrl ?? ws.partner.logoUrl;
  const vt = preview?.venueType && (VENUE_TYPES as readonly string[]).includes(preview.venueType) ? to(`vt.${preview.venueType as VenueTypeKey}`) : null;
  const meta = (venue ? [vt, preview?.priceLevel ? "€".repeat(Math.min(4, Math.max(1, preview.priceLevel))) : null, preview?.area ?? preview?.city] : [t("organizer"), preview?.city]).filter(Boolean).join(" · ");
  const cover = preview?.coverImageUrl;

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-card bg-surface shadow-[0_4px_16px_rgba(20,18,31,0.05)]">
      {size === "lg" ? (
        <div
          className="flex h-36 items-center justify-center bg-surface-3 text-[13px] font-bold text-subtle sm:h-44"
          style={cover ? { backgroundImage: `url(${JSON.stringify(cover)})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
        >
          {cover ? null : t("coverPhoto")}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-5 pt-5">
          <b className="min-w-0 truncate text-ink">{venue ? t("previewTitleVenue") : t("previewTitleOrg")}</b>
          <Badge tone="warning" size="sm">
            {t("notLive")}
          </Badge>
        </div>
      )}
      <div className="flex flex-col gap-3 p-5">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={name} src={logo} size={size === "lg" ? 64 : 52} shape={venue ? "square" : "circle"} />
          <div className="flex min-w-0 flex-col">
            <b className="break-words text-lg leading-tight text-ink">{name}</b>
            {meta ? <span className="text-[13px] text-muted">{meta}</span> : null}
          </div>
        </div>
        {preview?.musicStyles.length ? (
          <div className="flex flex-wrap gap-1.5">
            {preview.musicStyles.slice(0, 4).map((m) => (
              <Badge key={m} tone="brand" size="sm">
                {m}
              </Badge>
            ))}
          </div>
        ) : null}
        {footer}
      </div>
    </div>
  );
}
