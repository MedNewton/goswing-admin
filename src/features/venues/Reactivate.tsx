"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { useToast } from "@/ui/Toast";
import { useErrorText } from "./feedback";
import type { Result } from "./result";

/** "Reactivate" on an inactive venue or organizer page (routes 283 / 294, owner only). */
export function ReactivateButton({ action }: { action: () => Promise<Result> }) {
  const t = useT("wsVenues");
  const toast = useToast();
  const errorText = useErrorText();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="dark"
      size="sm"
      loading={busy}
      onClick={() => {
        setBusy(true);
        void action().then((r) => {
          setBusy(false);
          if (!r.ok) return toast(errorText(r), "danger");
          toast(t("reactivated"), "success");
          router.refresh();
        });
      }}
    >
      {t("reactivate")}
    </Button>
  );
}
