"use client";

import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { EmptyState } from "@/ui/States";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT("common");
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-bg p-4">
      <EmptyState title={t("errorGeneric")} actions={<Button onClick={reset}>{t("continue")}</Button>} />
    </div>
  );
}
