"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";

/** Top banner when a newer Partner agreement must be accepted (route 60 `agreement.mustAccept`). */
export function AgreementBanner({ acceptBy, timeZone }: { acceptBy: string | null; timeZone?: string }) {
  const t = useT("ws");
  const locale = useLocale();
  const [later, setLater] = useState(false);
  if (later) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 bg-[#FDEFE3] px-4 py-3 text-ink sm:px-7">
      <span className="flex flex-[1_1_320px] flex-col gap-0.5">
        <b className="text-sm">{t("agreementTitle")}</b>
        <span className="text-[13px] text-muted">{acceptBy ? t("agreementBodyBy", { date: formatDate(acceptBy, "day", locale, timeZone) }) : t("agreementBody")}</span>
      </span>
      <Link href="/workspace/verification" className="flex h-10 items-center whitespace-nowrap rounded-full bg-brand px-4 text-[13px] font-extrabold text-white no-underline hover:bg-brand-deep hover:text-white">
        {t("agreementCta")}
      </Link>
      <button type="button" onClick={() => setLater(true)} className="h-10 rounded-full border-none bg-transparent px-3.5 text-[13px] font-extrabold text-ink">
        {t("later")}
      </button>
    </div>
  );
}
