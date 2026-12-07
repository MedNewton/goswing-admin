"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Segmented } from "@/ui/Chip";
import { Input, Select } from "@/ui/Field";

export type Period = "7d" | "30d" | "year" | "custom";

/** Period presets, custom dates and event filter, all kept in the URL. */
export function AnalyticsControls({ period, from, to, eventId, events }: { period: Period; from: string; to: string; eventId: string; events: { id: string; label: string }[] }) {
  const t = useT("wsAnalytics");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [f, setF] = useState(from);
  const [tt, setTt] = useState(to);

  function go(patch: Record<string, string | null>) {
    const p = new URLSearchParams(sp.toString());
    p.delete("dd");
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") p.delete(k);
      else p.set(k, v);
    }
    start(() => router.replace(`${pathname}?${p.toString()}`, { scroll: false }));
  }

  return (
    <div className="flex flex-wrap items-end gap-3" aria-busy={pending}>
      <Segmented<Period>
        label={t("periodAria")}
        value={period}
        onChange={(v) => (v === "custom" ? go({ per: "custom", from: f, to: tt }) : go({ per: v === "30d" ? null : v, from: null, to: null }))}
        options={[
          { value: "7d", label: t("per_7d") },
          { value: "30d", label: t("per_30d") },
          { value: "year", label: t("per_year") },
          { value: "custom", label: t("per_custom") },
        ]}
      />
      {period === "custom" ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go({ per: "custom", from: f, to: tt });
          }}
        >
          <Input type="date" label={t("from")} value={f} max={tt} onChange={(e) => setF(e.target.value)} fieldClassName="w-[170px]" />
          <Input type="date" label={t("to")} value={tt} min={f} onChange={(e) => setTt(e.target.value)} fieldClassName="w-[170px]" />
          <Button type="submit" variant="secondary" disabled={!f || !tt || f > tt}>
            {t("apply")}
          </Button>
        </form>
      ) : null}
      {events.length > 0 ? (
        <Select aria-label={t("eventAria")} fieldClassName="min-w-0 max-w-[300px]" value={eventId} onChange={(e) => go({ event: e.target.value || null })}>
          <option value="">{t("allEvents")}</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.label}
            </option>
          ))}
        </Select>
      ) : null}
    </div>
  );
}
