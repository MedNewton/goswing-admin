"use client";

import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";

/** "Was this helpful?" (no backend route yet: the answer is only acknowledged). */
export function Helpful() {
  const t = useT("wsHelp");
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3" aria-live="polite">
      {done ? (
        <span className="text-sm font-bold text-success">{t("thanks")}</span>
      ) : (
        <>
          <span className="text-sm font-bold text-ink-2">{t("helpful")}</span>
          <Button variant="secondary" size="sm" icon={<ThumbsUp size={15} aria-hidden />} onClick={() => setDone(true)}>{t("yes")}</Button>
          <Button variant="secondary" size="sm" icon={<ThumbsDown size={15} aria-hidden />} onClick={() => setDone(true)}>{t("no")}</Button>
        </>
      )}
    </div>
  );
}
