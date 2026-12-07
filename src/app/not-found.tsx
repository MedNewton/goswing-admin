import { getT } from "@/i18n/server";
import { ButtonLink } from "@/ui/Button";
import { EmptyState } from "@/ui/States";

export default async function NotFound() {
  const t = await getT("common");
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-bg p-4">
      <EmptyState title={t("notFoundTitle")} actions={<ButtonLink href="/">{t("goHome")}</ButtonLink>}>
        {t("notFoundBody")}
      </EmptyState>
    </div>
  );
}
