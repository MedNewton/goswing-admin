import { Check } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatDate } from "@/i18n/format";
import { ButtonLink } from "@/ui/Button";
import { cn } from "@/ui/cn";
import type { ReadyWorkspace } from "@/workspace/guards";
import { getPlatformBits } from "../platform";

export const SUPPORT_HREF = "/workspace/help";
export const VERIFICATION_HREF = "/workspace/verification";

type Status = "needed" | "review" | "rejected";
/** Pending screens treat anything that isn't "review"/"rejected" as "documents needed". */
export const pendingStatus = (ws: ReadyWorkspace): Status => (ws.partner.verificationStatus === "review" ? "review" : ws.partner.verificationStatus === "rejected" ? "rejected" : "needed");

/** Dark hero of the new-partner screens (design newHome / newCreateBlocked): status, 3-step track, CTAs. */
export async function PendingHero({ ws, title }: { ws: ReadyWorkspace; title?: string }) {
  const [t, locale, platform] = await Promise.all([getT("wsPending"), getLocale(), getPlatformBits()]);
  const status = pendingStatus(ws);
  const kind = ws.partner.partnerType === "venue" ? t("kindVenue") : t("kindOrg");
  const name = ws.partner.name;
  const heading = title ?? (status === "review" ? t("heroReview", { kind }) : status === "rejected" ? t("heroRejected") : t("heroNeeded", { name }));
  const sub = status === "review" ? t("subReview", { kind }) : status === "rejected" ? t("subRejected") : t("subNeeded", { kind });
  const pill = status === "review" ? t("pillReview") : status === "rejected" ? t("pillRejected") : t("pillNeeded");
  const days = platform.reviewBusinessDays;
  const idx = status === "review" ? 1 : 0;
  const track = [
    { label: t("trackDocs"), sub: status === "review" && ws.partner.submittedAt ? t("trackDocsSubmitted", { date: formatDate(ws.partner.submittedAt, "day", locale) }) : t("trackDocsTodo") },
    { label: t("trackReview"), sub: days ? t("trackReviewDays", { count: days }) : t("trackReviewSoon") },
    { label: t("trackVerified"), sub: t("trackVerifiedSub") },
  ];

  return (
    <section className="relative flex flex-col gap-6 overflow-hidden rounded-card bg-ink p-5 text-white sm:p-8">
      <span aria-hidden className="pointer-events-none absolute -right-16 -top-28 size-[340px] rounded-full bg-[radial-gradient(circle,rgba(91,54,242,0.55),transparent_70%)]" />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 max-w-[720px] flex-col gap-1.5">
          <div className="break-words text-xs font-extrabold tracking-[0.1em] text-[#F4B3CC]">{t("eyebrow", { name: name.toUpperCase() })}</div>
          <h1 className="m-0 text-[26px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[34px]">{heading}</h1>
          <p className="m-0 text-[15px] leading-relaxed text-[#CFCBDD]">{sub}</p>
        </div>
        <span
          className={cn(
            "inline-flex h-[34px] shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-extrabold",
            status === "review" ? "bg-brand-soft text-brand-ink" : status === "rejected" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
          )}
        >
          {pill}
        </span>
      </div>
      <ol aria-label={t("trackAria")} className="relative m-0 grid list-none gap-3 p-0 sm:grid-cols-3 sm:gap-2">
        {track.map((s, i) => {
          const done = i < idx;
          const cur = i === idx;
          return (
            <li key={s.label} className="flex min-w-0 items-center gap-3" aria-current={cur ? "step" : undefined}>
              <span
                className={cn(
                  "flex size-[34px] shrink-0 items-center justify-center rounded-full text-sm font-extrabold",
                  done ? "bg-success text-white" : cur ? "bg-surface text-ink" : "bg-ink-2 text-subtle",
                )}
              >
                {done ? <Check size={16} aria-hidden /> : i + 1}
              </span>
              <span className="flex min-w-0 flex-col">
                <b className="text-sm">{s.label}</b>
                <span className="text-[13px] text-[#CFCBDD]">{s.sub}</span>
              </span>
              {i < 2 ? <span aria-hidden className={cn("ml-1 hidden h-[3px] flex-1 rounded-full sm:block", done ? "bg-success" : "bg-ink-2")} /> : null}
            </li>
          );
        })}
      </ol>
      <div className="relative flex flex-wrap gap-2.5">
        <ButtonLink href={VERIFICATION_HREF} variant={status === "review" ? "light" : "primary"}>
          {status === "review" ? t("ctaView") : status === "rejected" ? t("ctaFix") : t("ctaUpload")}
        </ButtonLink>
        <ButtonLink href={SUPPORT_HREF} variant="ghost" className="border-[1.5px] border-white/25 text-white hover:bg-white/10 hover:text-white">
          {t("contactSupport")}
        </ButtonLink>
      </div>
    </section>
  );
}
