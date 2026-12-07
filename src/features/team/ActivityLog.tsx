"use client";

import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import { exportActivityAction, loadMoreActivityAction } from "./actions";
import { activitySentence, errorText } from "./labels";
import type { ActivityPage } from "./types";

const DOT: Record<string, string> = {
  door: "bg-success",
  team: "bg-brand",
  reviews: "bg-brand",
  music: "bg-live",
  events: "bg-warning",
  verification: "bg-ink-3",
  settings: "bg-ink-3",
};

/** Export button for the card header (route 215, kind `activity`). */
export function ActivityExportButton() {
  const t = useT("wsTeam");
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await exportActivityAction();
          toast(r.ok ? t("exportStarted") : errorText(t, r.code), r.ok ? "success" : "danger");
        })
      }
    >
      {t("export")}
    </Button>
  );
}

/** Activity rows (route 252) with "Show more". */
export function ActivityLog({ initial, timeZone }: { initial: ActivityPage; timeZone: string }) {
  const t = useT("wsTeam");
  const locale = useLocale();
  const toast = useToast();
  const [page, setPage] = useState(initial);
  const [pending, startTransition] = useTransition();

  if (page.items.length === 0) return <p className="m-0 rounded-tile bg-bg px-4 py-3.5 text-sm text-muted">{t("activityEmpty")}</p>;

  const more = () => {
    if (!page.nextCursor) return;
    const cursor = page.nextCursor;
    startTransition(async () => {
      const r = await loadMoreActivityAction(cursor);
      if (r.ok) setPage((p) => ({ items: [...p.items, ...r.data.items.filter((x) => !p.items.some((y) => y.id === x.id))], nextCursor: r.data.nextCursor }));
      else toast(errorText(t, r.code), "danger");
    });
  };

  return (
    <>
      <ul className="m-0 flex list-none flex-col p-0">
        {page.items.map((a) => (
          <li key={a.id} className="flex items-start gap-3 py-2">
            <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", DOT[a.category] ?? "bg-brand")} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="break-words text-sm font-bold text-ink">{activitySentence(t, a)}</span>
              <time dateTime={a.occurredAt} className="text-xs text-muted">{formatDate(a.occurredAt, "dayTime", locale, timeZone)}</time>
            </span>
          </li>
        ))}
      </ul>
      {page.nextCursor ? (
        <Button variant="ghost" size="sm" className="self-start" loading={pending} onClick={more}>
          {t("loadMore")}
        </Button>
      ) : null}
    </>
  );
}
