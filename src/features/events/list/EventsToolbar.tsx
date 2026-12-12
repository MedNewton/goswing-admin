"use client";

import { CalendarDays } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Button, Input, Modal, Segmented, cn } from "@/ui";
import { dateOnly } from "../time";
import { PillSelect, SearchBox } from "../ui";

type Tab = "upcoming" | "drafts" | "past" | "all";

/** Tabs, search, sort, date range and view toggle. Everything lives in the URL. */
export function EventsToolbar({ tab, counts, q, sort, from, to, view }: { tab: Tab; counts: Record<Tab, number>; q: string; sort: string; from: string | null; to: string | null; view: "list" | "calendar" }) {
  const t = useT("wsEvents");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const [query, setQuery] = useState(q);
  const [datesOpen, setDatesOpen] = useState(false);
  const [dFrom, setDFrom] = useState(from ?? "");
  const [dTo, setDTo] = useState(to ?? "");
  const first = useRef(true);

  const setParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    const s = next.toString();
    start(() => router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false }));
  };

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => setParams({ q: query.trim() || null }), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "upcoming", label: t("tabUpcoming") },
    { id: "drafts", label: t("tabDrafts") },
    { id: "past", label: t("tabPast") },
    { id: "all", label: t("tabAll") },
  ];
  const fmt = (d: string) => formatDate(dateOnly(d).toISOString(), "dayShort", locale, "UTC");
  const datesLabel = from && to ? `${fmt(from)} – ${fmt(to)}` : from ? t("datesFromOnly", { date: fmt(from) }) : to ? t("datesToOnly", { date: fmt(to) }) : t("dates");
  const datesOn = from !== null || to !== null;

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div role="tablist" aria-label={t("tabsLabel")} className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1">
        {tabs.map((x) => {
          const on = tab === x.id;
          return (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setParams({ tab: x.id === "upcoming" ? null : x.id, sort: null })}
              className={cn("flex h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-none px-3.5 text-sm font-extrabold transition-colors", on ? "bg-ink text-white" : "bg-transparent text-ink hover:bg-surface-2")}
            >
              {x.label}
              <span className="tabular opacity-70">{counts[x.id]}</span>
            </button>
          );
        })}
      </div>
      <SearchBox value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchAria")} className="min-w-[200px] flex-[1_1_220px]" />
      <PillSelect aria-label={t("sortLabel")} value={sort} onChange={(e) => setParams({ sort: e.target.value })}>
        <option value="date_asc">{t("sortSoonest")}</option>
        <option value="date_desc">{t("sortLatest")}</option>
        <option value="best_selling">{t("sortBest")}</option>
        <option value="recently_edited">{t("sortEdited")}</option>
      </PillSelect>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setDFrom(from ?? "");
          setDTo(to ?? "");
          setDatesOpen(true);
        }}
        className={cn(
          "flex h-[46px] max-w-full shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] px-4 text-sm font-bold",
          datesOn ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink hover:border-line-strong",
        )}
      >
        <CalendarDays size={16} aria-hidden />
        <span className="truncate">{datesLabel}</span>
      </button>
      <Segmented
        label={t("viewLabel")}
        value={view}
        onChange={(v) => setParams({ view: v === "list" ? null : v })}
        options={[
          { value: "list", label: t("viewList") },
          { value: "calendar", label: t("viewCalendar") },
        ]}
      />
      <Modal
        open={datesOpen}
        onClose={() => setDatesOpen(false)}
        title={t("datesTitle")}
        sub={t("datesSub")}
        size="sm"
        footer={
          <>
            {datesOn ? (
              <Button
                variant="ghost"
                onClick={() => {
                  setParams({ from: null, to: null });
                  setDatesOpen(false);
                }}
              >
                {t("datesClear")}
              </Button>
            ) : null}
            <Button
              onClick={() => {
                const a = dFrom || null;
                const b = dTo || null;
                setParams(a && b && a > b ? { from: b, to: a } : { from: a, to: b });
                setDatesOpen(false);
              }}
            >
              {t("datesApply")}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Input type="date" label={t("datesFrom")} value={dFrom} onChange={(e) => setDFrom(e.target.value)} />
          <Input type="date" label={t("datesTo")} value={dTo} onChange={(e) => setDTo(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
