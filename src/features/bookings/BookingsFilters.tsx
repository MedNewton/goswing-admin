"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatNumber } from "@/i18n/format";
import { cn } from "@/ui/cn";
import { Select, SearchInput } from "@/ui/Field";
import { Spinner } from "@/ui/Button";
import type { BookingTab } from "./types";
import { BOOKING_TABS } from "./types";

type Params = { q: string; event: string; tt: string; sort: string; tab: BookingTab; pending: boolean };

const TAB_KEY: Record<BookingTab, "tab_all" | "tab_confirmed" | "tab_checkedIn" | "tab_payAtVenue" | "tab_refunds" | "tab_cancelled" | "tab_pendingApproval"> = {
  all: "tab_all",
  confirmed: "tab_confirmed",
  checkedIn: "tab_checkedIn",
  payAtVenue: "tab_payAtVenue",
  refunds: "tab_refunds",
  cancelled: "tab_cancelled",
  pendingApproval: "tab_pendingApproval",
};

/** Search, event / ticket type / sort selects, status tabs and the pending-approval toggle. All state lives in the URL. */
export function BookingsFilters({
  params,
  events,
  tiers,
  tabCounts,
  timeZone,
}: {
  params: Params;
  events: { id: string; title: string; startsAt: string }[];
  tiers: { id: string; name: string }[];
  tabCounts: Partial<Record<BookingTab, number>>;
  timeZone: string;
}) {
  const t = useT("wsBookings");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(params.q);
  const [busy, startTransition] = useTransition();
  const first = useRef(true);

  function push(patch: Partial<Record<keyof Params, string | null>>) {
    const next = new URLSearchParams();
    const merged: Record<string, string | null> = { q: params.q, event: params.event, tt: params.tt, sort: params.sort, tab: params.tab, pending: params.pending ? "1" : null, ...patch };
    for (const [k, v] of Object.entries(merged)) {
      if (v && !(k === "tab" && v === "all") && !(k === "sort" && v === "newest")) next.set(k, v);
    }
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  useEffect(() => setQ(params.q), [params.q]);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (q.trim() === params.q) return;
    const h = setTimeout(() => push({ q: q.trim() || null }), 350);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const pendingCount = tabCounts.pendingApproval ?? 0;
  const eventTitle = events.find((e) => e.id === params.event)?.title;

  return (
    <div className="flex flex-col gap-3.5">
      {eventTitle ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-10 max-w-full items-center gap-2.5 rounded-full bg-brand-soft py-1 pl-4 pr-1.5 text-sm font-extrabold text-brand-ink">
            <span className="truncate">{eventTitle}</span>
            <button type="button" onClick={() => push({ event: null, tt: null })} aria-label={t("clearEvent")} className="flex size-[30px] shrink-0 items-center justify-center rounded-full border-none bg-surface text-brand-ink">
              <X size={14} strokeWidth={3} />
            </button>
          </span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("searchAria")} placeholder={t("searchPlaceholder")} className="min-w-[220px] flex-[1_1_260px] rounded-full border-[1.5px] border-line bg-surface" />
        <Select aria-label={t("filterEvent")} value={params.event} onChange={(e) => push({ event: e.target.value || null, tt: null })} className="h-11 w-auto min-w-0 max-w-[260px] rounded-full font-bold">
          <option value="">{t("allEvents")}</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} · {formatDate(e.startsAt, "dayShort", locale, timeZone)}
            </option>
          ))}
        </Select>
        <Select aria-label={t("filterTicketType")} value={params.tt} onChange={(e) => push({ tt: e.target.value || null })} className="h-11 w-auto min-w-0 max-w-[220px] rounded-full font-bold">
          <option value="">{t("allTicketTypes")}</option>
          {tiers.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
          <option value="payAtVenue">{t("tab_payAtVenue")}</option>
        </Select>
        <Select aria-label={t("sortAria")} value={params.sort} onChange={(e) => push({ sort: e.target.value })} className="h-11 w-auto rounded-full font-bold">
          <option value="newest">{t("sortNewest")}</option>
          <option value="oldest">{t("sortOldest")}</option>
          <option value="amount_desc">{t("sortAmount")}</option>
        </Select>
        {busy ? <Spinner className="text-brand" /> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div role="group" aria-label={t("statusAria")} className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface-2 p-1">
          {BOOKING_TABS.map((tab) => {
            const on = !params.pending && params.tab === tab;
            const n = tabCounts[tab];
            return (
              <button
                key={tab}
                type="button"
                aria-pressed={on}
                onClick={() => push({ tab, pending: null })}
                className={cn("flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-none px-3.5 text-[13px] font-extrabold text-ink", on ? "bg-surface shadow-[0_1px_4px_rgba(20,18,31,0.12)]" : "bg-transparent hover:bg-surface/60")}
              >
                {t(TAB_KEY[tab])}
                {n !== undefined ? <span className="tabular opacity-70">{formatNumber(n, locale)}</span> : null}
              </button>
            );
          })}
        </div>
        {pendingCount > 0 || params.pending ? (
          <button
            type="button"
            aria-pressed={params.pending}
            onClick={() => push({ pending: params.pending ? null : "1", tab: null })}
            className={cn("flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] px-3.5 text-[13px] font-extrabold", params.pending ? "border-warning bg-warning text-white" : "border-warning/40 bg-warning-soft text-warning")}
          >
            <span aria-hidden className="size-2 rounded-full bg-current" />
            {t("pendingToggle", { count: pendingCount })}
          </button>
        ) : null}
      </div>
    </div>
  );
}
