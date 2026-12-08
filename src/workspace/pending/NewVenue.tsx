import Link from "next/link";
import { Lock } from "lucide-react";
import type { ReadyWorkspace } from "../guards";
import { getT } from "@/i18n/server";
import { Badge } from "@/ui/Badge";
import { ButtonLink } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { loadSetup } from "@/features/onboarding/pending/data";
import { VERIFICATION_HREF } from "@/features/onboarding/pending/Hero";
import { PagePreview } from "@/features/onboarding/pending/PagePreview";

/** Venue page while unverified (design newVenue): read-only preview + locked editing. */
export async function NewVenue({ ws }: { ws: ReadyWorkspace }) {
  const [t, setup] = await Promise.all([getT("wsPending"), loadSetup()]);
  const preview = setup.status === "ok" ? setup.data.preview : null;
  const venue = ws.partner.partnerType === "venue";
  return (
    <Page width="narrow">
      <Link href="/workspace" className="self-start text-sm font-extrabold text-muted no-underline hover:text-ink">
        {t("venueBack")}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[34px]">{venue ? t("venueTitle") : t("previewTitleOrg")}</h1>
        <Badge tone="warning">{t("notLive")}</Badge>
      </div>
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_280px]">
        <PagePreview ws={ws} preview={preview} size="lg" footer={<span className="text-[13px] text-muted">{venue ? t("venueSetupLine") : t("taskPageSubOrg")}</span>} />
        <div className="flex flex-col items-start gap-2.5 rounded-card bg-surface p-5 sm:p-6">
          <span aria-hidden className="flex size-11 items-center justify-center rounded-tile bg-bg text-muted">
            <Lock size={22} />
          </span>
          <b className="text-ink">{t("editOpens")}</b>
          <span className="text-sm leading-relaxed text-muted">{t("editOpensSub")}</span>
          <ButtonLink href={VERIFICATION_HREF} size="sm" className="mt-1">
            {t("ctaView")}
          </ButtonLink>
        </div>
      </div>
    </Page>
  );
}
