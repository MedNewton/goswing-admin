import { Clock, Lock, Smartphone, Sparkles, WifiOff } from "lucide-react";
import { getT } from "@/i18n/server";
import { ButtonLink } from "@/ui/Button";
import { Card } from "@/ui/Card";
import { EmptyState } from "@/ui/States";
import { Page, PageHeader } from "@/ui/Page";

/** Route not deployed on the server yet (Attempt status "missing"). */
export async function NotAvailableYet({ compact }: { compact?: boolean }) {
  const t = await getT("ws");
  return (
    <Card>
      <EmptyState compact={compact} icon={<Clock size={26} />} title={t("notAvailableTitle")}>
        {t("notAvailableBody")}
      </EmptyState>
    </Card>
  );
}

/** Test mode (§ A.9): finance, payouts, payment methods and commission. */
export async function ComingSoonPayments({ title, sub }: { title: string; sub?: string }) {
  const t = await getT("ws");
  return (
    <Page>
      <PageHeader title={title} sub={sub} />
      <Card>
        <EmptyState icon={<Sparkles size={26} />} title={t("comingSoon")} actions={<ButtonLink href="/workspace" variant="secondary">{t("backHome")}</ButtonLink>}>
          {t("comingSoonPayments")}
        </EmptyState>
      </Card>
    </Page>
  );
}

/** Generic "Coming soon" page (Marketing). */
export async function ComingSoonPage({ title, sub, body }: { title: string; sub?: string; body: string }) {
  const t = await getT("ws");
  return (
    <Page>
      <PageHeader title={title} sub={sub} />
      <Card>
        <EmptyState icon={<Sparkles size={26} />} title={t("comingSoon")} actions={<ButtonLink href="/workspace" variant="secondary">{t("backHome")}</ButtonLink>}>
          {body}
        </EmptyState>
      </Card>
    </Page>
  );
}

export async function NoAccess({ partnerName }: { partnerName: string }) {
  const t = await getT("ws");
  return (
    <Page>
      <Card>
        <EmptyState icon={<Lock size={26} />} title={t("noAccessTitle")} actions={<ButtonLink href="/workspace" variant="secondary">{t("backHome")}</ButtonLink>}>
          {t("noAccessBody", { name: partnerName })}
        </EmptyState>
      </Card>
    </Page>
  );
}

export async function MemberUseApp({ partnerName }: { partnerName: string }) {
  const t = await getT("ws");
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg p-4">
      <Card className="w-full max-w-[560px]">
        <EmptyState icon={<Smartphone size={26} />} title={t("memberTitle")} actions={<ButtonLink href="/app">{t("memberCta")}</ButtonLink>}>
          {t("memberBody", { name: partnerName })}
        </EmptyState>
      </Card>
    </div>
  );
}

export async function ApiDown() {
  const t = await getT("ws");
  return (
    <Page>
      <Card>
        <EmptyState icon={<WifiOff size={26} />} title={t("apiDownTitle")} actions={<ButtonLink href="/workspace">{t("retry")}</ButtonLink>}>
          {t("apiDownBody")}
        </EmptyState>
      </Card>
    </Page>
  );
}
