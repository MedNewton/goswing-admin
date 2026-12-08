"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { useToast } from "@/ui/Toast";
import { submitVerificationAction } from "./actions";
import { errKey } from "./shared";

/** Footer note + "Submit for review" (route 241). */
export function SubmitBar({ status, canSubmit, note }: { status: "needed" | "review" | "verified" | "rejected"; canSubmit: boolean; note: string }) {
  const t = useT("wsVerification");
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const label = status === "review" ? t("inReview") : status === "verified" ? t("stVerified") : busy ? t("submitting") : t("submit");

  async function submit() {
    setBusy(true);
    const r = await submitVerificationAction();
    setBusy(false);
    if (r.ok) {
      toast(t("submitted"), "success");
      router.refresh();
    } else {
      toast(t(errKey(r.code)), "danger");
      if (r.code === "incomplete") router.refresh();
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface p-5 sm:p-6">
      <p className="m-0 min-w-0 flex-1 basis-[260px] text-sm leading-relaxed text-muted">{note}</p>
      <Button size="lg" className="h-[52px] px-[26px] text-[15px]" disabled={!canSubmit || busy} loading={busy} onClick={() => void submit()}>
        {label}
      </Button>
    </div>
  );
}
