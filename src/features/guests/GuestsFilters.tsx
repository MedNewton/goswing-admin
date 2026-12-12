"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { Chip, ChipRow } from "@/ui/Chip";
import { SearchInput, Select } from "@/ui/Field";
import { GUEST_SORTS, SEGMENTS, type GuestSort, type Segment } from "./types";

export function GuestsFilters({ q, segment, sort, eventId, events, counts }: { q: string; segment: Segment; sort: GuestSort; eventId: string; events: { id: string; label: string }[]; counts: Partial<Record<Segment, number | null>> }) {
  const t = useT("wsGuests");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [text, setText] = useState(q);
  const timer = useRef<number | undefined>(undefined);

  function set(key: string, value: string | null) {
    const p = new URLSearchParams(sp.toString());
    if (value) p.set(key, value);
    else p.delete(key);
    p.delete("cursor");
    p.delete("from");
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <SearchInput
          className="min-w-[220px] flex-1"
          value={text}
          maxLength={100}
          aria-label={t("searchAria")}
          placeholder={t("searchPh")}
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => set("q", v.trim() || null), 350);
          }}
        />
        {events.length > 0 ? (
          <Select aria-label={t("filterEvent")} fieldClassName="min-w-0 max-w-[280px]" value={eventId} onChange={(e) => set("event", e.target.value || null)}>
            <option value="">{t("allEvents")}</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </Select>
        ) : null}
        <Select aria-label={t("sortAria")} fieldClassName="min-w-0" value={sort} onChange={(e) => set("sort", e.target.value === "lastVisit" ? null : e.target.value)}>
          {GUEST_SORTS.map((s) => (
            <option key={s} value={s}>
              {t(`sort_${s}`)}
            </option>
          ))}
        </Select>
      </div>
      <ChipRow label={t("segmentsAria")}>
        {SEGMENTS.map((s) => (
          <Chip key={s} on={segment === s} count={counts[s] ?? undefined} onClick={() => set("seg", s === "all" ? null : s)}>
            {t(`seg_${s}`)}
          </Chip>
        ))}
      </ChipRow>
    </div>
  );
}
