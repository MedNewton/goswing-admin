"use client";

import { Search } from "lucide-react";
import { useT } from "@/i18n/client";

/**
 * Global workspace search (design WS_FIND). Owned by the bookings/door/guests agent:
 * results drop down while typing, max 4 per group, keyboard navigation, Enter opens.
 */
export function WorkspaceSearch() {
  const t = useT("ws");
  return (
    <label className="flex h-11 min-w-0 max-w-[420px] flex-[1_1_200px] items-center gap-2.5 rounded-input bg-bg px-3.5">
      <Search size={18} className="shrink-0 text-muted" aria-hidden />
      <input type="search" autoComplete="off" aria-label={t("searchAria")} placeholder={t("searchPlaceholder")} className="min-w-0 flex-1 border-none bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
    </label>
  );
}
