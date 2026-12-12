import { CalendarDays, Lock } from "lucide-react";
import type { ReadyWorkspace } from "../guards";
import { getT } from "@/i18n/server";
import { ButtonLink } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Page, PageHeader } from "@/ui/Page";
import { EmptyState } from "@/ui/States";
import { getPlatformBits } from "@/features/onboarding/platform";
import { SUPPORT_HREF, VERIFICATION_HREF, pendingStatus } from "@/features/onboarding/pending/Hero";

/** Events list while unverified (design newEvents). */
export async function NewEvents({ ws }: { ws: ReadyWorkspace }) {
  const [t, platform] = await Promise.all([getT("wsPending"), getPlatformBits()]);
  const name = ws.partner.name;
  const days = platform.reviewBusinessDays;
  const body =
    pendingStatus(ws) === "review" ? (days ? t("noEventsReview", { name, count: days }) : t("noEventsReviewSoon", { name })) : t("noEventsNeeded", { name });

  return (
    <Page>
      <PageHeader
        title={t("eventsTitle")}
        sub={t("eventsSub")}
        actions={
          <ButtonLink href="/workspace/events/new" variant="secondary" icon={<Lock size={16} aria-hidden />} title={t("lockedHint")}>
            {t("createEvent")}
          </ButtonLink>
        }
      />
      <Card>
        <EmptyState
          icon={<CalendarDays size={26} />}
          title={t("noEvents")}
          actions={
            <>
              <ButtonLink href={VERIFICATION_HREF}>{t("ctaView")}</ButtonLink>
              <ButtonLink href={SUPPORT_HREF} variant="secondary">
                {t("howEvents")}
              </ButtonLink>
            </>
          }
        >
          {body}
        </EmptyState>
      </Card>
    </Page>
  );
}
