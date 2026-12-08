import { Lock } from "lucide-react";
import type { ReadyWorkspace } from "../guards";
import { getT } from "@/i18n/server";
import { ButtonLink } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { Page } from "@/ui/Page";
import { EmptyState } from "@/ui/States";
import { VERIFICATION_HREF } from "@/features/onboarding/pending/Hero";

const AREAS = ["page", "partners", "bookings", "door", "guests", "reviews", "music", "analytics", "marketing"] as const;
type Area = (typeof AREAS)[number];

/** Locked area while unverified (design newLocked). `from` = the workspace section that was opened. */
export async function NewLocked({ ws, from }: { ws: ReadyWorkspace; from?: string }) {
  const t = await getT("wsPending");
  const name = ws.partner.name;
  const area = (AREAS as readonly string[]).includes(from ?? "") ? (from as Area) : null;
  return (
    <Page width="narrow">
      <Card className="mt-4 sm:mt-10">
        <EmptyState
          icon={<Lock size={26} />}
          title={t("lockedTitle")}
          actions={
            <>
              <ButtonLink href="/workspace" variant="secondary">
                {t("backSetup")}
              </ButtonLink>
              <ButtonLink href={VERIFICATION_HREF}>{t("ctaView")}</ButtonLink>
            </>
          }
        >
          {area ? t(`locked_${area}`, { name }) : t("lockedBody", { name })}
        </EmptyState>
      </Card>
    </Page>
  );
}
